// LOVE ONE ANOTHER manito API — single Edge Function, all data access goes through here.
// Uses the service role key (server-side only). Participants only ever receive their own result.
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

// ---------------------------------------------------------------- crypto utils
const enc = new TextEncoder()
const toHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b))
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

let keys: Promise<{ hmac: CryptoKey; aes: CryptoKey }> | null = null
function getKeys() {
  if (!keys) {
    keys = (async () => {
      const { data, error } = await db.from('app_secrets').select('code_secret').eq('id', 1).single()
      if (error || !data) throw new Error('secret missing')
      const raw = enc.encode(data.code_secret)
      const material = await crypto.subtle.digest('SHA-256', raw)
      const hmac = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      const aes = await crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt'])
      return { hmac, aes }
    })()
    keys.catch(() => (keys = null))
  }
  return keys
}

async function hashCode(code: string) {
  const { hmac } = await getKeys()
  return toHex(await crypto.subtle.sign('HMAC', hmac, enc.encode('code:' + code)))
}
async function encryptCode(code: string) {
  const { aes } = await getKeys()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, enc.encode(code)))
  return toB64(iv) + '.' + toB64(ct)
}
async function decryptCode(s: string) {
  const { aes } = await getKeys()
  const [iv, ct] = s.split('.')
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, aes, fromB64(ct)))
}
async function sha256(s: string) {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
}

function randomInt(max: number) {
  const limit = Math.floor(0x100000000 / max) * max
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0] < limit) return buf[0] % max
  }
}
const newCodeValue = () => String(randomInt(1_000_000)).padStart(6, '0')

/** Uniform random derangement: Fisher–Yates + rejection until no fixed point. */
function derangement(ids: string[]): [string, string][] {
  const n = ids.length
  const idx = ids.map((_, i) => i)
  for (let attempt = 0; attempt < 10000; attempt++) {
    for (let i = n - 1; i > 0; i--) {
      const j = randomInt(i + 1)
      ;[idx[i], idx[j]] = [idx[j], idx[i]]
    }
    if (idx.every((v, i) => v !== i)) return ids.map((g, i) => [g, ids[idx[i]]])
  }
  throw new HttpError(500, 'SERVER', '배정 생성에 실패했습니다.')
}

const normName = (s: string) => s.replace(/\s+/g, '').toLowerCase()

// ---------------------------------------------------------------- rate limiting
const WINDOW_MIN = 10
async function checkLimit(bucket: string, max: number) {
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString()
  const { count } = await db.from('failed_attempts').select('id', { count: 'exact', head: true }).eq('bucket', bucket).gte('at', since)
  if ((count ?? 0) >= max) throw new HttpError(429, 'TOO_MANY', `시도 횟수가 너무 많습니다. ${WINDOW_MIN}분 후 다시 시도해 주세요.`)
}
async function recordFail(...buckets: string[]) {
  await db.from('failed_attempts').insert(buckets.map((bucket) => ({ bucket })))
}

function clientIp(req: Request) {
  return (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
}

// ---------------------------------------------------------------- participant auth
async function findParticipant(req: Request, nameRaw: unknown, codeRaw: unknown) {
  const name = String(nameRaw ?? '').trim()
  const code = String(codeRaw ?? '').trim()
  if (!name || !/^\d{6}$/.test(code)) throw new HttpError(400, 'BAD_INPUT', '이름과 6자리 확인코드를 입력해 주세요.')
  const nameBucket = 'p:' + normName(name)
  const ipBucket = 'ip:' + clientIp(req)
  await checkLimit(nameBucket, 8)
  await checkLimit(ipBucket, 40)
  const { data, error } = await db
    .from('participants')
    .select('id, name, label, name_key')
    .eq('access_code_hash', await hashCode(code))
    .eq('is_active', true)
    .maybeSingle()
  if (error) throw error
  if (!data || data.name_key !== normName(name)) {
    await recordFail(nameBucket, ipBucket)
    throw new HttpError(401, 'NOT_FOUND', '이름 또는 확인코드가 일치하지 않습니다.')
  }
  return data
}

async function isLocked() {
  const { data } = await db.from('event_settings').select('assignment_locked').eq('id', 1).single()
  return !!data?.assignment_locked
}

// ---------------------------------------------------------------- admin auth
const SESSION_HOURS = 12
async function requireAdmin(req: Request) {
  const token = req.headers.get('x-admin-token')
  if (!token) throw new HttpError(401, 'UNAUTHORIZED', '관리자 로그인이 필요합니다.')
  const { data } = await db.from('admin_sessions').select('admin_id, expires_at').eq('token_hash', await sha256(token)).maybeSingle()
  if (!data || new Date(data.expires_at) < new Date()) throw new HttpError(401, 'UNAUTHORIZED', '관리자 인증이 만료되었습니다. 다시 로그인해 주세요.')
  return data.admin_id as string
}

function rpcError(e: { message?: string } | null): never {
  const m = e?.message ?? ''
  const map: Record<string, [number, string]> = {
    LOCKED: [409, '이미 배정이 완료되어 잠겨 있습니다. 재배정하려면 배정 초기화를 먼저 진행해 주세요.'],
    ALREADY_REVEALED: [409, '이미 결과를 확인한 참가자가 있어 재배정할 수 없습니다. 전체 추첨 기록 초기화 후 진행해 주세요.'],
    NEED_TWO: [400, '참가자가 2명 이상이어야 배정할 수 있습니다.'],
    INVALID_ASSIGNMENT: [500, '배정 검증에 실패했습니다. 다시 시도해 주세요.'],
    NOT_ASSIGNED: [409, '아직 마니또 배정이 완료되지 않았습니다.'],
  }
  for (const k of Object.keys(map)) if (m.includes(k)) throw new HttpError(map[k][0], k, map[k][1])
  throw new HttpError(500, 'SERVER', '서버 오류가 발생했습니다.')
}

async function insertParticipants(list: { name: string; label: string | null }[]) {
  const { data: existing } = await db.from('participants').select('access_code_hash')
  const used = new Set((existing ?? []).map((r) => r.access_code_hash))
  const rows = []
  for (const p of list) {
    let code = newCodeValue()
    let h = await hashCode(code)
    while (used.has(h)) {
      code = newCodeValue()
      h = await hashCode(code)
    }
    used.add(h)
    rows.push({ name: p.name, label: p.label, access_code_hash: h, access_code_enc: await encryptCode(code) })
  }
  if (rows.length) {
    const { error } = await db.from('participants').insert(rows)
    if (error) throw error
  }
}

// ---------------------------------------------------------------- handlers
type Body = Record<string, unknown>
const handlers: Record<string, (req: Request, b: Body) => Promise<unknown>> = {
  async public_stats() {
    const [{ count: total }, { count: revealed }, locked] = await Promise.all([
      db.from('participants').select('id', { count: 'exact', head: true }).eq('is_active', true),
      db.from('draw_status').select('participant_id', { count: 'exact', head: true }).eq('is_revealed', true),
      isLocked(),
    ])
    return { total: total ?? 0, revealed: revealed ?? 0, remaining: (total ?? 0) - (revealed ?? 0), assigned: locked }
  },

  async verify(req, b) {
    const p = await findParticipant(req, b.name, b.code)
    const { data: ds } = await db.from('draw_status').select('is_revealed').eq('participant_id', p.id).maybeSingle()
    return { name: p.name, label: p.label, revealed: !!ds?.is_revealed, assigned: await isLocked() }
  },

  async reveal(req, b) {
    const p = await findParticipant(req, b.name, b.code)
    const { data, error } = await db.rpc('manito_reveal', { pid: p.id })
    if (error) rpcError(error)
    const r = (data as { receiver_name: string; receiver_label: string | null; receiver_dup: boolean; revealed_at: string; already: boolean }[])[0]
    if (!r) throw new HttpError(409, 'NOT_ASSIGNED', '아직 마니또 배정이 완료되지 않았습니다.')
    // Only the caller's own receiver is returned. Label only when needed to tell same-name people apart.
    return { giverName: p.name, receiverName: r.receiver_name, receiverLabel: r.receiver_dup ? r.receiver_label : null, revealedAt: r.revealed_at, alreadyRevealed: r.already }
  },

  async admin_login(req, b) {
    const username = String(b.username ?? '').trim()
    const password = String(b.password ?? '')
    const bucket = 'admin:' + username.toLowerCase()
    const ipBucket = 'adminip:' + clientIp(req)
    await checkLimit(bucket, 10)
    await checkLimit(ipBucket, 20)
    const { data: adminId } = await db.rpc('manito_admin_check', { p_username: username, p_password: password })
    if (!adminId) {
      await recordFail(bucket, ipBucket)
      throw new HttpError(401, 'BAD_LOGIN', '관리자 ID 또는 비밀번호가 올바르지 않습니다.')
    }
    const token = toHex(crypto.getRandomValues(new Uint8Array(32)).buffer)
    await db.from('admin_sessions').delete().lt('expires_at', new Date().toISOString())
    await db.from('admin_sessions').insert({ token_hash: await sha256(token), admin_id: adminId, expires_at: new Date(Date.now() + SESSION_HOURS * 3600_000).toISOString() })
    return { token }
  },

  async admin_logout(req) {
    const token = req.headers.get('x-admin-token')
    if (token) await db.from('admin_sessions').delete().eq('token_hash', await sha256(token))
    return {}
  },

  async admin_overview(req) {
    await requireAdmin(req)
    const [{ data: ps, error: e1 }, { data: as, error: e2 }, { data: ds, error: e3 }, { data: st, error: e4 }] = await Promise.all([
      db.from('participants').select('id, no, name, label, access_code_enc, created_at').eq('is_active', true).order('no'),
      db.from('assignments').select('giver_id, receiver_id'),
      db.from('draw_status').select('participant_id, is_revealed, revealed_at'),
      db.from('event_settings').select('assignment_locked, event_status').eq('id', 1).single(),
    ])
    if (e1 || e2 || e3 || e4) throw e1 ?? e2 ?? e3 ?? e4
    const dsMap = new Map((ds ?? []).map((d) => [d.participant_id, d]))
    const byId = new Map((ps ?? []).map((p) => [p.id, p]))
    const participants = await Promise.all(
      (ps ?? []).map(async (p) => ({
        id: p.id,
        no: p.no,
        name: p.name,
        label: p.label,
        code: await decryptCode(p.access_code_enc),
        revealed: !!dsMap.get(p.id)?.is_revealed,
        revealedAt: dsMap.get(p.id)?.revealed_at ?? null,
        createdAt: p.created_at,
      })),
    )
    const order = new Map((ps ?? []).map((p, i) => [p.id, i]))
    const assignments = (as ?? [])
      .filter((a) => byId.has(a.giver_id) && byId.has(a.receiver_id))
      .sort((a, b) => order.get(a.giver_id)! - order.get(b.giver_id)!)
      .map((a) => {
        const g = byId.get(a.giver_id)!
        const r = byId.get(a.receiver_id)!
        const d = dsMap.get(a.giver_id)
        return { giverId: g.id, giverName: g.name, giverLabel: g.label, receiverId: r.id, receiverName: r.name, receiverLabel: r.label, revealed: !!d?.is_revealed, revealedAt: d?.revealed_at ?? null }
      })
    const total = participants.length
    const revealed = participants.filter((p) => p.revealed).length
    return {
      participants,
      assignments,
      assignmentLocked: st!.assignment_locked,
      eventStatus: st!.event_status,
      stats: { total, assigned: assignments.length, revealed, remaining: total - revealed },
    }
  },

  async admin_add(req, b) {
    await requireAdmin(req)
    if (await isLocked()) throw new HttpError(409, 'LOCKED', '배정이 잠겨 있어 명단을 추가할 수 없습니다. 배정 초기화 후 다시 시도해 주세요.')
    const list = Array.isArray(b.list) ? b.list : []
    if (list.length > 500) throw new HttpError(400, 'BAD_INPUT', '한 번에 500명까지 등록할 수 있습니다.')
    const ok: { name: string; label: string | null }[] = []
    const skipped: string[] = []
    for (const item of list as { name?: unknown; label?: unknown }[]) {
      const name = String(item?.name ?? '').trim()
      const label = String(item?.label ?? '').trim() || null
      if (!name || name.length > 30 || (label && label.length > 30)) skipped.push(name || '(빈 이름)')
      else ok.push({ name, label })
    }
    await insertParticipants(ok)
    return { added: ok.length, skipped }
  },

  async admin_update(req, b) {
    await requireAdmin(req)
    const name = String(b.name ?? '').trim()
    const label = String(b.label ?? '').trim() || null
    if (!name || name.length > 30 || (label && label.length > 30)) throw new HttpError(400, 'BAD_INPUT', '이름은 1~30자로 입력해 주세요.')
    const { error, count } = await db.from('participants').update({ name, label }, { count: 'exact' }).eq('id', String(b.id))
    if (error) throw error
    if (!count) throw new HttpError(404, 'NOT_FOUND', '참가자를 찾을 수 없습니다.')
    return {}
  },

  async admin_delete(req, b) {
    await requireAdmin(req)
    if (await isLocked()) throw new HttpError(409, 'LOCKED', '배정이 잠겨 있어 삭제할 수 없습니다. 배정 초기화 후 다시 시도해 주세요.')
    const { error } = await db.from('participants').delete().eq('id', String(b.id))
    if (error) throw error
    return {}
  },

  async admin_regen_code(req, b) {
    await requireAdmin(req)
    const { data: existing } = await db.from('participants').select('access_code_hash')
    const used = new Set((existing ?? []).map((r) => r.access_code_hash))
    let code = newCodeValue()
    let h = await hashCode(code)
    while (used.has(h)) {
      code = newCodeValue()
      h = await hashCode(code)
    }
    const { error, count } = await db.from('participants').update({ access_code_hash: h, access_code_enc: await encryptCode(code) }, { count: 'exact' }).eq('id', String(b.id))
    if (error) throw error
    if (!count) throw new HttpError(404, 'NOT_FOUND', '참가자를 찾을 수 없습니다.')
    return { code }
  },

  async admin_assign(req) {
    await requireAdmin(req)
    const { data: ps, error } = await db.from('participants').select('id').eq('is_active', true)
    if (error) throw error
    const ids = (ps ?? []).map((p) => p.id)
    if (ids.length < 2) throw new HttpError(400, 'NEED_TWO', '참가자가 2명 이상이어야 배정할 수 있습니다.')
    const pairs = derangement(ids).map(([g, r]) => ({ g, r }))
    const { data, error: e } = await db.rpc('manito_assign', { pairs })
    if (e) rpcError(e)
    return { count: data }
  },

  async admin_reset(req, b) {
    await requireAdmin(req)
    if (b.confirmText !== '초기화') throw new HttpError(400, 'CONFIRM', "확인 문구 '초기화'를 정확히 입력해 주세요.")
    const scope = String(b.scope)
    if (!['draws', 'assignments', 'participants'].includes(scope)) throw new HttpError(400, 'BAD_INPUT', '잘못된 초기화 범위입니다.')
    const { error } = await db.rpc('manito_reset', { scope })
    if (error) rpcError(error)
    return {}
  },

  // ------------------------------------------------------------ roster archive
  async admin_rosters_list(req) {
    await requireAdmin(req)
    const { data, error } = await db.from('rosters').select('id, name, members, created_at').order('created_at', { ascending: false })
    if (error) throw error
    return {
      rosters: (data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        count: (r.members as unknown[]).length,
        preview: (r.members as { name: string }[]).slice(0, 6).map((m) => m.name),
        createdAt: r.created_at,
      })),
    }
  },

  async admin_roster_save(req, b) {
    await requireAdmin(req)
    const name = String(b.name ?? '').trim()
    if (!name || name.length > 40) throw new HttpError(400, 'BAD_INPUT', '보관할 명단 이름을 1~40자로 입력해 주세요.')
    const { data: ps, error } = await db.from('participants').select('name, label, access_code_enc').eq('is_active', true).order('no')
    if (error) throw error
    if (!ps?.length) throw new HttpError(400, 'EMPTY', '보관할 참가자가 없습니다.')
    const members = ps.map((p) => ({ name: p.name, label: p.label, code_enc: p.access_code_enc }))
    const { error: e2 } = await db.from('rosters').insert({ name, members })
    if (e2) throw e2
    return { count: members.length }
  },

  async admin_roster_load(req, b) {
    await requireAdmin(req)
    if (await isLocked()) throw new HttpError(409, 'LOCKED', '배정이 잠겨 있어 명단을 불러올 수 없습니다. 배정 초기화 후 다시 시도해 주세요.')
    const mode = b.mode === 'replace' ? 'replace' : 'append'
    const keepCodes = b.keepCodes !== false
    const { data: r, error } = await db.from('rosters').select('members').eq('id', String(b.id)).maybeSingle()
    if (error) throw error
    if (!r) throw new HttpError(404, 'NOT_FOUND', '보관된 명단을 찾을 수 없습니다.')
    if (mode === 'replace') {
      const { error: e } = await db.rpc('manito_reset', { scope: 'participants' })
      if (e) rpcError(e)
    }
    const { data: existing } = await db.from('participants').select('access_code_hash')
    const used = new Set((existing ?? []).map((x) => x.access_code_hash))
    const rows = []
    let regenerated = 0
    for (const m of r.members as { name: string; label: string | null; code_enc: string }[]) {
      let code: string | null = null
      if (keepCodes) {
        try {
          code = await decryptCode(m.code_enc)
        } catch {
          code = null
        }
      }
      let h = code ? await hashCode(code) : ''
      if (!code || used.has(h)) {
        if (keepCodes) regenerated++
        do {
          code = newCodeValue()
          h = await hashCode(code)
        } while (used.has(h))
      }
      used.add(h)
      rows.push({ name: m.name, label: m.label, access_code_hash: h, access_code_enc: await encryptCode(code!) })
    }
    if (rows.length) {
      const { error: e3 } = await db.from('participants').insert(rows)
      if (e3) throw e3
    }
    return { added: rows.length, regenerated }
  },

  async admin_roster_delete(req, b) {
    await requireAdmin(req)
    const { error } = await db.from('rosters').delete().eq('id', String(b.id))
    if (error) throw error
    return {}
  },

  async admin_change_password(req, b) {
    const adminId = await requireAdmin(req)
    const current = String(b.current ?? '')
    const next = String(b.next ?? '')
    if (next.length < 8) throw new HttpError(400, 'BAD_INPUT', '새 비밀번호는 8자 이상이어야 합니다.')
    const { data: admin } = await db.from('admin_users').select('username').eq('id', adminId).single()
    const { data: ok } = await db.rpc('manito_admin_check', { p_username: admin!.username, p_password: current })
    if (!ok) throw new HttpError(401, 'BAD_LOGIN', '현재 비밀번호가 올바르지 않습니다.')
    const { error } = await db.rpc('manito_admin_set_password', { p_admin: adminId, p_password: next })
    if (error) throw error
    // sign out other sessions
    const token = req.headers.get('x-admin-token')!
    await db.from('admin_sessions').delete().eq('admin_id', adminId).neq('token_hash', await sha256(token))
    return {}
  },
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ ok: false, error: 'METHOD', message: 'POST only' }, 405)
  try {
    const body = (await req.json().catch(() => ({}))) as Body
    const handler = handlers[String(body.action)]
    if (!handler) throw new HttpError(400, 'BAD_ACTION', '알 수 없는 요청입니다.')
    const result = await handler(req, body)
    return json({ ok: true, ...(result as object) })
  } catch (e) {
    if (e instanceof HttpError) return json({ ok: false, error: e.code, message: e.message }, e.status)
    console.error(e)
    return json({ ok: false, error: 'SERVER', message: '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' }, 500)
  }
})
