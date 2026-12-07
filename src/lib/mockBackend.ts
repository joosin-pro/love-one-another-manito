// Demo backend kept entirely in this browser's localStorage.
// Only used when no Supabase URL is configured (UI preview / rehearsal).
// It mirrors the server rules so the screens behave the same as the live app.
import { ApiError, type AdminOverview, type Backend, type NewParticipant, type ResetScope } from './types'
import { derangement } from './derangement'

type P = { id: string; no: number; name: string; label: string | null; code: string; createdAt: string }
type DB = {
  participants: P[]
  assignments: Record<string, string>
  revealed: Record<string, string>
  locked: boolean
  seq: number
  password: string
  rosters?: { id: string; name: string; members: { name: string; label: string | null; code: string }[]; createdAt: string }[]
}

const KEY = 'manito-demo-db-v1'
const DEMO_TOKEN = 'demo-admin-token'
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms))
const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase()

function seed(): DB {
  const names = ['김철수', '이영희', '박민수', '최지은', '정하늘', '강도윤', '윤서아', '임재현', '한소희', '오준호', '김철수', '송예린']
  const labels: Record<number, string> = { 0: '청년1부', 10: '청년2부' }
  const db: DB = { participants: [], assignments: {}, revealed: {}, locked: false, seq: 0, password: 'love2026' }
  names.forEach((n, i) => {
    db.seq++
    db.participants.push({ id: crypto.randomUUID(), no: db.seq, name: n, label: labels[i] ?? null, code: newCode(db), createdAt: new Date().toISOString() })
  })
  return db
}

function newCode(db: DB): string {
  const used = new Set(db.participants.map((p) => p.code))
  for (;;) {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    const c = String(buf[0] % 1_000_000).padStart(6, '0')
    if (!used.has(c)) return c
  }
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* ignore */
  }
  const db = seed()
  save(db)
  return db
}
function save(db: DB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* ignore */
  }
}

function auth(token: string) {
  if (token !== DEMO_TOKEN) throw new ApiError('UNAUTHORIZED', '관리자 인증이 만료되었습니다. 다시 로그인해 주세요.')
}

function find(db: DB, name: string, code: string): P {
  const p = db.participants.find((x) => norm(x.name) === norm(name) && x.code === code.trim())
  if (!p) throw new ApiError('NOT_FOUND', '이름 또는 확인코드가 일치하지 않습니다.')
  return p
}

export const mockBackend: Backend = {
  mode: 'demo',
  async publicStats() {
    await delay(150)
    const db = load()
    const total = db.participants.length
    const revealed = Object.keys(db.revealed).length
    return { total, revealed, remaining: total - revealed, assigned: db.locked }
  },
  async verify(name, code) {
    await delay()
    const db = load()
    const p = find(db, name, code)
    return { name: p.name, label: p.label, revealed: !!db.revealed[p.id], assigned: db.locked }
  },
  async reveal(name, code) {
    await delay(400)
    const db = load()
    const p = find(db, name, code)
    if (!db.locked) throw new ApiError('NOT_ASSIGNED', '아직 마니또 배정이 완료되지 않았습니다.')
    const already = !!db.revealed[p.id]
    if (!already) db.revealed[p.id] = new Date().toISOString()
    save(db)
    const r = db.participants.find((x) => x.id === db.assignments[p.id])!
    const dup = db.participants.filter((x) => norm(x.name) === norm(r.name)).length > 1
    return { giverName: p.name, receiverName: r.name, receiverLabel: dup ? r.label : null, revealedAt: db.revealed[p.id], alreadyRevealed: already }
  },
  async adminLogin(username, password) {
    await delay()
    const db = load()
    if (username !== 'admin' || password !== db.password) throw new ApiError('BAD_LOGIN', '관리자 ID 또는 비밀번호가 올바르지 않습니다.')
    return DEMO_TOKEN
  },
  async adminLogout() {},
  async adminOverview(token) {
    await delay(150)
    auth(token)
    const db = load()
    const byId = new Map(db.participants.map((p) => [p.id, p]))
    const participants = db.participants.map((p) => ({ ...p, revealed: !!db.revealed[p.id], revealedAt: db.revealed[p.id] ?? null }))
    const assignments = db.locked
      ? db.participants.map((g) => {
          const r = byId.get(db.assignments[g.id])!
          return { giverId: g.id, giverName: g.name, giverLabel: g.label, receiverId: r.id, receiverName: r.name, receiverLabel: r.label, revealed: !!db.revealed[g.id], revealedAt: db.revealed[g.id] ?? null }
        })
      : []
    const revealed = Object.keys(db.revealed).length
    const total = db.participants.length
    const o: AdminOverview = {
      participants,
      assignments,
      assignmentLocked: db.locked,
      eventStatus: db.locked ? 'assigned' : 'setup',
      stats: { total, assigned: assignments.length, revealed, remaining: total - revealed },
    }
    return o
  },
  async adminAddParticipants(token, list: NewParticipant[]) {
    await delay()
    auth(token)
    const db = load()
    if (db.locked) throw new ApiError('LOCKED', '배정이 잠겨 있어 명단을 추가할 수 없습니다. 배정 초기화 후 다시 시도해 주세요.')
    const skipped: string[] = []
    let added = 0
    for (const item of list) {
      const name = item.name.trim()
      if (!name || name.length > 30) {
        skipped.push(item.name)
        continue
      }
      db.seq++
      db.participants.push({ id: crypto.randomUUID(), no: db.seq, name, label: item.label?.trim() || null, code: newCode(db), createdAt: new Date().toISOString() })
      added++
    }
    save(db)
    return { added, skipped }
  },
  async adminUpdateParticipant(token, id, patch) {
    await delay()
    auth(token)
    const db = load()
    const p = db.participants.find((x) => x.id === id)
    if (!p) throw new ApiError('NOT_FOUND', '참가자를 찾을 수 없습니다.')
    if (!patch.name.trim()) throw new ApiError('BAD_INPUT', '이름을 입력해 주세요.')
    p.name = patch.name.trim()
    p.label = patch.label?.trim() || null
    save(db)
  },
  async adminDeleteParticipant(token, id) {
    await delay()
    auth(token)
    const db = load()
    if (db.locked) throw new ApiError('LOCKED', '배정이 잠겨 있어 삭제할 수 없습니다.')
    db.participants = db.participants.filter((x) => x.id !== id)
    save(db)
  },
  async adminRegenerateCode(token, id) {
    await delay()
    auth(token)
    const db = load()
    const p = db.participants.find((x) => x.id === id)
    if (!p) throw new ApiError('NOT_FOUND', '참가자를 찾을 수 없습니다.')
    p.code = newCode(db)
    save(db)
    return p.code
  },
  async adminAssign(token) {
    await delay(600)
    auth(token)
    const db = load()
    if (db.locked) throw new ApiError('LOCKED', '이미 배정이 완료되어 잠겨 있습니다.')
    if (db.participants.length < 2) throw new ApiError('NEED_TWO', '참가자가 2명 이상이어야 배정할 수 있습니다.')
    const map = derangement(db.participants.map((p) => p.id))
    db.assignments = Object.fromEntries(map)
    db.locked = true
    db.revealed = {}
    save(db)
    return { count: map.size }
  },
  async adminReset(token, scope: ResetScope, confirmText) {
    await delay(400)
    auth(token)
    if (confirmText !== '초기화') throw new ApiError('CONFIRM', "확인 문구 '초기화'를 정확히 입력해 주세요.")
    const db = load()
    if (scope === 'draws') {
      db.revealed = {}
    } else if (scope === 'assignments') {
      db.revealed = {}
      db.assignments = {}
      db.locked = false
    } else {
      db.revealed = {}
      db.assignments = {}
      db.locked = false
      db.participants = []
      db.seq = 0
    }
    save(db)
  },
  async adminChangePassword(token, current, next) {
    await delay()
    auth(token)
    const db = load()
    if (current !== db.password) throw new ApiError('BAD_LOGIN', '현재 비밀번호가 올바르지 않습니다.')
    if (next.length < 8) throw new ApiError('BAD_INPUT', '새 비밀번호는 8자 이상이어야 합니다.')
    db.password = next
    save(db)
  },
  async adminRostersList(token) {
    await delay(150)
    auth(token)
    return (load().rosters ?? []).map((r) => ({ id: r.id, name: r.name, count: r.members.length, preview: r.members.slice(0, 6).map((m) => m.name), createdAt: r.createdAt }))
  },
  async adminRosterSave(token, name) {
    await delay()
    auth(token)
    const db = load()
    if (!name.trim()) throw new ApiError('BAD_INPUT', '보관할 명단 이름을 입력해 주세요.')
    if (!db.participants.length) throw new ApiError('EMPTY', '보관할 참가자가 없습니다.')
    db.rosters = [{ id: crypto.randomUUID(), name: name.trim(), members: db.participants.map((p) => ({ name: p.name, label: p.label, code: p.code })), createdAt: new Date().toISOString() }, ...(db.rosters ?? [])]
    save(db)
    return { count: db.participants.length }
  },
  async adminRosterLoad(token, id, mode, keepCodes) {
    await delay(400)
    auth(token)
    const db = load()
    if (db.locked) throw new ApiError('LOCKED', '배정이 잠겨 있어 명단을 불러올 수 없습니다. 배정 초기화 후 다시 시도해 주세요.')
    const r = (db.rosters ?? []).find((x) => x.id === id)
    if (!r) throw new ApiError('NOT_FOUND', '보관된 명단을 찾을 수 없습니다.')
    if (mode === 'replace') {
      db.participants = []
      db.revealed = {}
      db.assignments = {}
      db.seq = 0
    }
    let regenerated = 0
    for (const m of r.members) {
      const used = new Set(db.participants.map((p) => p.code))
      let code = keepCodes ? m.code : ''
      if (!code || used.has(code)) {
        if (keepCodes) regenerated++
        code = newCode(db)
      }
      db.seq++
      db.participants.push({ id: crypto.randomUUID(), no: db.seq, name: m.name, label: m.label, code, createdAt: new Date().toISOString() })
    }
    save(db)
    return { added: r.members.length, regenerated }
  },
  async adminRosterDelete(token, id) {
    await delay()
    auth(token)
    const db = load()
    db.rosters = (db.rosters ?? []).filter((r) => r.id !== id)
    save(db)
  },
}
