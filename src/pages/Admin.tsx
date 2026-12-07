import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getBackend, IS_DEMO } from '../lib/api'
import { downloadCsv, parseFile, parsePasted } from '../lib/files'
import { ApiError, type AdminOverview, type AdminParticipant, type NewParticipant, type ResetScope, type RosterLoadMode, type SavedRoster } from '../lib/types'

const TOKEN_KEY = 'manito-admin-token'
const excelText = (s: string) => `="${s}"` // keeps leading zeros of codes in Excel

export default function Admin() {
  const [token, setToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  })
  const saveToken = (t: string | null) => {
    setToken(t)
    try {
      if (t) sessionStorage.setItem(TOKEN_KEY, t)
      else sessionStorage.removeItem(TOKEN_KEY)
    } catch {
      /* ignore */
    }
  }
  return token ? <Dashboard token={token} onLogout={() => saveToken(null)} /> : <Login onLogin={saveToken} />
}

/* ------------------------------------------------------------------ Login */

function Login({ onLogin }: { onLogin: (t: string) => void }) {
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      const b = await getBackend()
      onLogin(await b.adminLogin(id.trim(), pw))
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : '로그인에 실패했습니다.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mx-auto flex min-h-[100svh] max-w-sm flex-col justify-center px-5">
      <div className="card p-7">
        <p className="eyebrow text-center">Admin</p>
        <h1 className="mt-2 text-center text-2xl font-bold">관리자 로그인</h1>
        <p className="mt-1 text-center text-sm text-cream/55">LOVE ONE ANOTHER · 마니또 운영 페이지</p>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input className="input text-base" placeholder="관리자 ID" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" />
          <input className="input text-base" placeholder="비밀번호" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
          {err && <p className="rounded-xl bg-berry-700/40 px-4 py-2.5 text-sm">{err}</p>}
          <button className="btn-gold w-full" disabled={busy || !id || !pw}>
            {busy ? '확인 중…' : '로그인'}
          </button>
        </form>
        {IS_DEMO && <p className="mt-4 text-center text-xs text-cream/50">미리보기 계정: admin / love2026</p>}
      </div>
      <Link to="/" className="mt-6 text-center text-sm text-cream/50 hover:text-gold-200">
        ← 이벤트 페이지로
      </Link>
    </div>
  )
}

/* -------------------------------------------------------------- Dashboard */

type Tab = 'status' | 'people' | 'results' | 'settings'
const TABS: { id: Tab; label: string }[] = [
  { id: 'status', label: '진행 현황' },
  { id: 'people', label: '참가자' },
  { id: 'results', label: '배정 결과' },
  { id: 'settings', label: '초기화·설정' },
]

type Toast = { kind: 'ok' | 'err'; text: string } | null

function Dashboard({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('status')
  const [data, setData] = useState<AdminOverview | null>(null)
  const [toast, setToast] = useState<Toast>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const notify = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text })
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const handleErr = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.code === 'UNAUTHORIZED') return onLogout()
      notify('err', e instanceof ApiError ? e.message : '요청을 처리하지 못했습니다.')
    },
    [notify, onLogout],
  )

  const refresh = useCallback(async () => {
    try {
      const b = await getBackend()
      setData(await b.adminOverview(token))
    } catch (e) {
      handleErr(e)
    }
  }, [token, handleErr])

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 5000) // near-real-time dashboard
    return () => clearInterval(t)
  }, [refresh])

  const run = useCallback(
    async (fn: (b: Awaited<ReturnType<typeof getBackend>>) => Promise<unknown>, ok?: string) => {
      try {
        const b = await getBackend()
        await fn(b)
        if (ok) notify('ok', ok)
        await refresh()
        return true
      } catch (e) {
        handleErr(e)
        return false
      }
    },
    [notify, refresh, handleErr],
  )

  const logout = async () => {
    const b = await getBackend()
    await b.adminLogout(token)
    onLogout()
  }

  return (
    <div className="mx-auto min-h-[100svh] max-w-5xl px-4 pb-16 pt-5 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Love One Another · Admin</p>
          <h1 className="mt-1 text-xl font-bold sm:text-2xl">
            2026 주일 3부 <span className="gold-text font-display">LAST</span> 전체모임
          </h1>
        </div>
        <div className="flex gap-2">
          <Link to="/" target="_blank" className="btn-ghost px-4 py-2 text-xs">
            이벤트 페이지
          </Link>
          <button onClick={logout} className="btn-ghost px-4 py-2 text-xs">
            로그아웃
          </button>
        </div>
      </header>

      <nav className="sticky top-0 z-20 -mx-4 mt-5 overflow-x-auto bg-pine-950/85 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-full sm:px-2">
        <div className="flex min-w-max gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t.id ? 'bg-gold-400 text-pine-950' : 'text-cream/70 hover:bg-gold-400/10'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {!data ? (
        <p className="mt-16 text-center text-cream/50">불러오는 중…</p>
      ) : (
        <div className="mt-5">
          {tab === 'status' && <StatusTab data={data} token={token} run={run} goto={setTab} />}
          {tab === 'people' && <PeopleTab data={data} token={token} run={run} notify={notify} />}
          {tab === 'results' && <ResultsTab data={data} />}
          {tab === 'settings' && <SettingsTab data={data} token={token} run={run} />}
        </div>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className={`w-full max-w-md rounded-2xl px-5 py-3.5 text-center text-sm font-semibold shadow-2xl ${toast.kind === 'ok' ? 'bg-gold-300 text-pine-950' : 'bg-berry-600 text-cream'}`}
              role="status"
            >
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

type Run = (fn: (b: Awaited<ReturnType<typeof getBackend>>) => Promise<unknown>, ok?: string) => Promise<boolean>

/* ----------------------------------------------------------------- Status */

function StatusTab({ data, token, run, goto }: { data: AdminOverview; token: string; run: Run; goto: (t: Tab) => void }) {
  const { stats } = data
  const pct = stats.total ? Math.round((stats.revealed / stats.total) * 100) : 0
  const [confirm, setConfirm] = useState(false)
  const canAssign = !data.assignmentLocked && stats.total >= 2

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="전체 참가자" value={stats.total} />
        <StatCard label="배정 완료" value={stats.assigned} />
        <StatCard label="추첨 완료" value={stats.revealed} gold />
        <StatCard label="미추첨" value={stats.remaining} red />
      </div>

      <div className="card flex flex-col items-center gap-6 p-6 sm:flex-row">
        <ProgressRing pct={pct} />
        <div className="w-full flex-1">
          <p className="eyebrow">Progress</p>
          <h2 className="mt-1 text-lg font-bold">추첨 진행률</h2>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-pine-950">
            <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg,#a8802c,#F2D38B)' }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8 }} />
          </div>
          <p className="mt-2 text-sm text-cream/60">
            {stats.revealed} / {stats.total}명 확인 완료 · 5초마다 자동 갱신
          </p>
        </div>
      </div>

      <div className="card p-6">
        <p className="eyebrow">Assignment</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">마니또 배정</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${data.assignmentLocked ? 'bg-gold-400/20 text-gold-200' : 'bg-cream/10 text-cream/70'}`}>
            {data.assignmentLocked ? '🔒 배정 완료 · 잠금' : '배정 전'}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-cream/65">
          자기 자신을 제외한 무작위 순열(Derangement)로 서버에서 배정합니다. 모든 참가자가 정확히 한 명에게 선물하고 한 명에게 받습니다. 배정 후에는 결과가 잠기며, 다시 배정하려면 ‘초기화·설정’에서 배정 초기화를 해야 합니다.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-gold px-6 py-3 text-sm" disabled={!canAssign} onClick={() => setConfirm(true)}>
            🎁 마니또 랜덤 배정
          </button>
          {data.assignmentLocked && (
            <button className="btn-ghost" onClick={() => goto('results')}>
              배정 결과 보기
            </button>
          )}
        </div>
        {!data.assignmentLocked && stats.total < 2 && <p className="mt-3 text-sm text-berry-500">참가자가 2명 이상이어야 배정할 수 있습니다.</p>}
      </div>

      <ConfirmModal
        open={confirm}
        title="마니또를 배정할까요?"
        body={`현재 참가자 ${stats.total}명으로 배정합니다. 배정 후에는 명단 추가·삭제가 잠기고 결과가 고정됩니다.`}
        confirmLabel="배정하기"
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          const ok = await run((b) => b.adminAssign(token), '마니또 배정이 완료되어 잠겼습니다.')
          if (ok) setConfirm(false)
        }}
      />
    </div>
  )
}

function StatCard({ label, value, gold, red }: { label: string; value: number; gold?: boolean; red?: boolean }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-cream/55">{label}</p>
      <p className={`mt-1 font-serif text-3xl font-bold ${gold ? 'text-gold-300' : red ? 'text-berry-500' : 'text-cream'}`}>{value}</p>
    </div>
  )
}

function ProgressRing({ pct }: { pct: number }) {
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <svg width="140" height="140" viewBox="0 0 140 140" className="flex-none">
      <defs>
        <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset="1" stopColor="#d9a940" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="70" r={r} stroke="#082520" strokeWidth="14" fill="none" />
      <motion.circle cx="70" cy="70" r={r} stroke="url(#ring)" strokeWidth="14" fill="none" strokeLinecap="round" transform="rotate(-90 70 70)" strokeDasharray={c} animate={{ strokeDashoffset: c - (c * pct) / 100 }} transition={{ duration: 0.8 }} />
      <text x="70" y="78" textAnchor="middle" className="fill-cream font-serif" fontSize="26" fontWeight="700">
        {pct}%
      </text>
    </svg>
  )
}

/* ----------------------------------------------------------------- People */

function PeopleTab({ data, token, run, notify }: { data: AdminOverview; token: string; run: Run; notify: (k: 'ok' | 'err', t: string) => void }) {
  const [q, setQ] = useState('')
  const [name, setName] = useState('')
  const [label, setLabel] = useState('')
  const [showCodes, setShowCodes] = useState(false)
  const [bulk, setBulk] = useState<NewParticipant[] | null>(null)
  const [paste, setPaste] = useState('')
  const [editing, setEditing] = useState<AdminParticipant | null>(null)
  const [deleting, setDeleting] = useState<AdminParticipant | null>(null)
  const [regen, setRegen] = useState<AdminParticipant | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const locked = data.assignmentLocked

  const dupNames = useMemo(() => {
    const count = new Map<string, number>()
    data.participants.forEach((p) => count.set(p.name.replace(/\s+/g, ''), (count.get(p.name.replace(/\s+/g, '')) ?? 0) + 1))
    return new Set([...count].filter(([, n]) => n > 1).map(([k]) => k))
  }, [data.participants])

  const list = data.participants.filter((p) => !q || p.name.includes(q.trim()) || (p.label ?? '').includes(q.trim()) || p.code.includes(q.trim()))

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const ok = await run((b) => b.adminAddParticipants(token, [{ name, label }]), `${name.trim()}님을 추가했습니다.`)
    if (ok) {
      setName('')
      setLabel('')
    }
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const rows = await parseFile(f)
      if (!rows.length) return notify('err', '파일에서 이름을 찾지 못했습니다. 첫 열에 이름을 넣어 주세요.')
      setBulk(rows)
    } catch {
      notify('err', '파일을 읽지 못했습니다. CSV 또는 XLSX 파일인지 확인해 주세요.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const exportCodes = () =>
    downloadCsv(
      `참가자_확인코드_${new Date().toISOString().slice(0, 10)}.csv`,
      ['번호', '이름', '구분', '확인코드', '상태'],
      data.participants.map((p) => [p.no, p.name, p.label ?? '', excelText(p.code), p.revealed ? '추첨완료' : '미추첨']),
    )

  return (
    <div className="space-y-4">
      {locked && <div className="rounded-2xl border border-gold-400/30 bg-gold-400/10 px-4 py-3 text-sm text-gold-200">🔒 배정이 잠겨 있어 참가자 추가·삭제가 제한됩니다. 이름·구분 수정과 확인코드 재발급은 가능합니다.</div>}

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={add} className="card p-5">
          <h3 className="font-bold">참가자 추가</h3>
          <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
            <input className="admin-input" placeholder="이름" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} disabled={locked} />
            <input className="admin-input" placeholder="구분(선택)" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={30} disabled={locked} />
            <button className="btn-gold px-4 py-2.5 text-sm" disabled={locked || !name.trim()}>
              추가
            </button>
          </div>
          <p className="mt-2 text-xs text-cream/45">동명이인은 ‘구분’(예: 청년1부, 010-xx12)으로 구별해 주세요. 확인코드는 자동 생성됩니다.</p>
        </form>

        <div className="card p-5">
          <h3 className="font-bold">일괄 등록 (엑셀/CSV/붙여넣기)</h3>
          <textarea
            className="admin-input mt-3 h-20 resize-none"
            placeholder={'한 줄에 한 명: 이름, 구분\n예) 김철수, 청년1부'}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            disabled={locked}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-ghost px-4 py-2 text-xs"
              disabled={locked || !paste.trim()}
              onClick={() => {
                const rows = parsePasted(paste)
                if (!rows.length) return notify('err', '등록할 이름이 없습니다.')
                setBulk(rows)
              }}
            >
              붙여넣은 명단 확인
            </button>
            <button type="button" className="btn-ghost px-4 py-2 text-xs" disabled={locked} onClick={() => fileRef.current?.click()}>
              파일 선택 (.xlsx, .csv)
            </button>
            <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
          <p className="mt-2 text-xs text-cream/45">첫 행에 ‘이름’, ‘구분’ 제목이 있으면 자동 인식합니다.</p>
        </div>
      </div>

      <RosterArchive token={token} run={run} notify={notify} locked={locked} current={data.participants.length} />

      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto font-bold">
            참가자 명단 <span className="text-gold-300">{data.participants.length}</span>명
          </h3>
          <input className="admin-input w-full sm:w-56" placeholder="이름·구분·코드 검색" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-ghost px-4 py-2 text-xs" onClick={() => setShowCodes((v) => !v)}>
            {showCodes ? '코드 숨기기' : '코드 보기'}
          </button>
          <button className="btn-ghost px-4 py-2 text-xs" onClick={exportCodes} disabled={!data.participants.length}>
            코드 명단 CSV
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-xs text-cream/50">
              <tr className="border-b border-gold-400/15">
                <th className="py-2 pr-2">번호</th>
                <th className="py-2 pr-2">이름</th>
                <th className="py-2 pr-2">구분</th>
                <th className="py-2 pr-2">확인코드</th>
                <th className="py-2 pr-2">상태</th>
                <th className="py-2 text-right">관리</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-b border-gold-400/10">
                  <td className="py-2.5 pr-2 text-cream/50">{p.no}</td>
                  <td className="py-2.5 pr-2 font-semibold">
                    {p.name}
                    {dupNames.has(p.name.replace(/\s+/g, '')) && <span className="ml-1.5 rounded bg-berry-600/60 px-1.5 py-0.5 text-[10px] font-bold">동명이인</span>}
                  </td>
                  <td className="py-2.5 pr-2 text-cream/70">{p.label ?? '–'}</td>
                  <td className="py-2.5 pr-2 font-mono tracking-widest text-gold-200">{showCodes ? p.code : '••••••'}</td>
                  <td className="py-2.5 pr-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${p.revealed ? 'bg-gold-400/20 text-gold-200' : 'bg-cream/10 text-cream/60'}`}>{p.revealed ? '추첨완료' : '미추첨'}</span>
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex gap-1">
                      <IconBtn onClick={() => setEditing(p)}>수정</IconBtn>
                      <IconBtn onClick={() => setRegen(p)}>코드 재발급</IconBtn>
                      <IconBtn onClick={() => setDeleting(p)} disabled={locked} danger>
                        삭제
                      </IconBtn>
                    </div>
                  </td>
                </tr>
              ))}
              {!list.length && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-cream/45">
                    {data.participants.length ? '검색 결과가 없습니다.' : '아직 등록된 참가자가 없습니다.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* bulk preview */}
      <Modal open={!!bulk} onClose={() => setBulk(null)} title={`일괄 등록 확인 (${bulk?.length ?? 0}명)`}>
        <div className="max-h-64 overflow-y-auto rounded-xl bg-pine-950/60 p-3 text-sm">
          {bulk?.map((p, i) => (
            <div key={i} className="flex justify-between border-b border-gold-400/10 py-1.5 last:border-0">
              <span>
                {i + 1}. {p.name}
              </span>
              <span className="text-cream/50">{p.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setBulk(null)}>
            취소
          </button>
          <button
            className="btn-gold px-5 py-3 text-sm"
            onClick={async () => {
              const rows = bulk!
              const ok = await run(async (b) => {
                const r = await b.adminAddParticipants(token, rows)
                notify('ok', `${r.added}명 등록 완료${r.skipped.length ? ` · ${r.skipped.length}건 제외` : ''}`)
              })
              if (ok) {
                setBulk(null)
                setPaste('')
              }
            }}
          >
            등록하기
          </button>
        </div>
      </Modal>

      <EditModal p={editing} onClose={() => setEditing(null)} onSave={(n, l) => run((b) => b.adminUpdateParticipant(token, editing!.id, { name: n, label: l }), '수정했습니다.')} />

      <ConfirmModal
        open={!!deleting}
        title={`${deleting?.name}님을 삭제할까요?`}
        body="삭제한 참가자는 되돌릴 수 없습니다."
        confirmLabel="삭제"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (await run((b) => b.adminDeleteParticipant(token, deleting!.id), '삭제했습니다.')) setDeleting(null)
        }}
      />
      <ConfirmModal
        open={!!regen}
        title={`${regen?.name}님 확인코드를 재발급할까요?`}
        body="기존 코드는 즉시 사용할 수 없게 됩니다. 새 코드를 참가자에게 다시 전달해 주세요."
        confirmLabel="재발급"
        onClose={() => setRegen(null)}
        onConfirm={async () => {
          if (
            await run(async (b) => {
              const c = await b.adminRegenerateCode(token, regen!.id)
              notify('ok', `새 확인코드: ${c}`)
            })
          )
            setRegen(null)
        }}
      />
    </div>
  )
}

function IconBtn({ children, onClick, danger, disabled }: { children: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-30 ${danger ? 'text-berry-500 hover:bg-berry-600/20' : 'text-gold-200 hover:bg-gold-400/10'}`}>
      {children}
    </button>
  )
}

function EditModal({ p, onClose, onSave }: { p: AdminParticipant | null; onClose: () => void; onSave: (n: string, l: string | null) => Promise<boolean> }) {
  const [n, setN] = useState('')
  const [l, setL] = useState('')
  useEffect(() => {
    if (p) {
      setN(p.name)
      setL(p.label ?? '')
    }
  }, [p])
  return (
    <Modal open={!!p} onClose={onClose} title="참가자 수정">
      <div className="space-y-2">
        <input className="admin-input" value={n} onChange={(e) => setN(e.target.value)} placeholder="이름" maxLength={30} />
        <input className="admin-input" value={l} onChange={(e) => setL(e.target.value)} placeholder="구분(선택)" maxLength={30} />
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          취소
        </button>
        <button
          className="btn-gold px-5 py-3 text-sm"
          disabled={!n.trim()}
          onClick={async () => {
            if (await onSave(n, l || null)) onClose()
          }}
        >
          저장
        </button>
      </div>
    </Modal>
  )
}


/* --------------------------------------------------------- Roster archive */

function RosterArchive({ token, run, notify, locked, current }: { token: string; run: Run; notify: (k: 'ok' | 'err', t: string) => void; locked: boolean; current: number }) {
  const [list, setList] = useState<SavedRoster[] | null>(null)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState<SavedRoster | null>(null)
  const [deleting, setDeleting] = useState<SavedRoster | null>(null)
  const [mode, setMode] = useState<RosterLoadMode>('replace')
  const [keepCodes, setKeepCodes] = useState(true)
  const [open, setOpen] = useState(false)

  const reload = useCallback(async () => {
    try {
      const b = await getBackend()
      setList(await b.adminRostersList(token))
    } catch {
      setList([])
    }
  }, [token])
  useEffect(() => {
    reload()
  }, [reload])

  const defaultName = () => {
    const d = new Date()
    return `${d.getMonth() + 1}월 ${d.getDate()}일 명단 (${current}명)`
  }
  const fmt = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="card p-5">
      <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setOpen((v) => !v)}>
        <div>
          <h3 className="font-bold">
            명단 보관함 <span className="text-gold-300">{list?.length ?? 0}</span>
          </h3>
          <p className="mt-0.5 text-xs text-cream/50">현재 명단을 이름 붙여 보관하고, 언제든 다시 불러올 수 있어요. 확인코드도 함께 보관돼요.</p>
        </div>
        <span className={`ml-3 text-gold-300 transition ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>

      {open && (
        <div className="mt-4 space-y-4">
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault()
              const n = name.trim() || defaultName()
              const ok = await run(async (b) => {
                const r = await b.adminRosterSave(token, n)
                notify('ok', `‘${n}’ ${r.count}명을 보관했습니다.`)
              })
              if (ok) {
                setName('')
                reload()
              }
            }}
          >
            <input className="admin-input" placeholder={current ? defaultName() : '보관할 명단 이름'} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            <button className="btn-gold flex-none px-4 py-2.5 text-sm" disabled={!current}>
              현재 명단 보관
            </button>
          </form>

          {list === null ? (
            <p className="text-sm text-cream/45">불러오는 중…</p>
          ) : list.length === 0 ? (
            <p className="rounded-xl bg-pine-950/50 px-4 py-6 text-center text-sm text-cream/45">아직 보관된 명단이 없습니다.</p>
          ) : (
            <ul className="space-y-2">
              {list.map((r) => (
                <li key={r.id} className="rounded-2xl border border-gold-300/15 bg-pine-950/40 p-3.5">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{r.name}</p>
                      <p className="mt-0.5 text-xs text-cream/50">
                        {r.count}명 · {fmt(r.createdAt)} 보관
                      </p>
                      <p className="mt-1 truncate text-xs text-cream/40">
                        {r.preview.join(', ')}
                        {r.count > r.preview.length ? ' …' : ''}
                      </p>
                    </div>
                    <div className="flex flex-none gap-1">
                      <IconBtn
                        onClick={() => {
                          setMode(current ? 'replace' : 'append')
                          setKeepCodes(true)
                          setLoading(r)
                        }}
                        disabled={locked}
                      >
                        불러오기
                      </IconBtn>
                      <IconBtn onClick={() => setDeleting(r)} danger>
                        삭제
                      </IconBtn>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {locked && <p className="text-xs text-gold-200/80">배정이 잠겨 있는 동안에는 불러올 수 없습니다. (보관은 가능)</p>}
        </div>
      )}

      <Modal open={!!loading} onClose={() => setLoading(null)} title={`‘${loading?.name}’ 불러오기`}>
        <p className="text-sm text-cream/70">{loading?.count}명의 명단을 불러옵니다.</p>
        {current > 0 && (
          <div className="mt-4 space-y-2">
            {(
              [
                ['replace', '현재 명단을 지우고 교체', `지금 등록된 ${current}명과 배정·추첨 기록이 삭제됩니다.`],
                ['append', '현재 명단에 추가', `지금 등록된 ${current}명 뒤에 이어서 추가합니다.`],
              ] as const
            ).map(([v, t, d]) => (
              <label key={v} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${mode === v ? 'border-gold-300/60 bg-gold-300/10' : 'border-gold-300/15'}`}>
                <input type="radio" className="mt-1 accent-[#F6C75D]" checked={mode === v} onChange={() => setMode(v)} />
                <span>
                  <span className="block text-sm font-semibold">{t}</span>
                  <span className="block text-xs text-cream/55">{d}</span>
                </span>
              </label>
            ))}
          </div>
        )}
        <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 accent-[#F6C75D]" checked={keepCodes} onChange={(e) => setKeepCodes(e.target.checked)} />
          <span>
            보관 당시 확인코드 그대로 사용
            <span className="block text-xs text-cream/50">이미 코드를 나눠준 경우 체크하세요. 해제하면 모두 새 코드가 발급됩니다.</span>
          </span>
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setLoading(null)}>
            취소
          </button>
          <button
            className={mode === 'replace' && current > 0 ? 'btn-red' : 'btn-gold px-5 py-3 text-sm'}
            onClick={async () => {
              const r = loading!
              const ok = await run(async (b) => {
                const res = await b.adminRosterLoad(token, r.id, current ? mode : 'append', keepCodes)
                notify('ok', `${res.added}명을 불러왔습니다.${res.regenerated ? ` (코드 중복 ${res.regenerated}명은 새 코드 발급)` : ''}`)
              })
              if (ok) setLoading(null)
            }}
          >
            {mode === 'replace' && current > 0 ? '교체해서 불러오기' : '불러오기'}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={!!deleting}
        title={`‘${deleting?.name}’ 보관 명단을 삭제할까요?`}
        body="보관함에서만 삭제되며, 현재 등록된 참가자에는 영향이 없습니다."
        confirmLabel="삭제"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (await run((b) => b.adminRosterDelete(token, deleting!.id), '보관 명단을 삭제했습니다.')) {
            setDeleting(null)
            reload()
          }
        }}
      />
    </div>
  )
}

/* ---------------------------------------------------------------- Results */

function ResultsTab({ data }: { data: AdminOverview }) {
  const [visible, setVisible] = useState(false)
  const [q, setQ] = useState('')
  const rows = data.assignments.filter((a) => !q || a.giverName.includes(q.trim()) || a.receiverName.includes(q.trim()))
  const lbl = (n: string, l: string | null) => (l ? `${n} (${l})` : n)

  if (!data.assignmentLocked)
    return (
      <div className="card p-10 text-center text-cream/60">
        아직 배정되지 않았습니다.
        <br />
        ‘진행 현황’ 탭에서 마니또 랜덤 배정을 실행해 주세요.
      </div>
    )

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-bold">최종 배정 결과</h3>
        <input className="admin-input w-full sm:w-48" placeholder="이름 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-ghost px-4 py-2 text-xs" onClick={() => setVisible((v) => !v)}>
          {visible ? '결과 가리기' : '결과 보기'}
        </button>
        <button
          className="btn-ghost px-4 py-2 text-xs"
          onClick={() =>
            downloadCsv(
              `마니또_배정결과_${new Date().toISOString().slice(0, 10)}.csv`,
              ['참가자', '참가자 구분', '배정된 마니또', '마니또 구분', '추첨 여부', '확인 시각'],
              data.assignments.map((a) => [a.giverName, a.giverLabel ?? '', a.receiverName, a.receiverLabel ?? '', a.revealed ? '완료' : '미완료', a.revealedAt ? new Date(a.revealedAt).toLocaleString('ko-KR') : '']),
            )
          }
        >
          CSV 다운로드
        </button>
      </div>
      {!visible && <p className="mt-3 rounded-xl bg-pine-950/60 px-4 py-2.5 text-xs text-cream/55">화면 공유 중 노출을 막기 위해 마니또 이름이 가려져 있습니다. ‘결과 보기’를 눌러 확인하세요.</p>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-cream/50">
            <tr className="border-b border-gold-400/15">
              <th className="py-2 pr-2">참가자</th>
              <th className="py-2 pr-2" />
              <th className="py-2 pr-2">배정된 마니또</th>
              <th className="py-2 text-right">추첨</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.giverId} className="border-b border-gold-400/10">
                <td className="py-2.5 pr-2 font-semibold">{lbl(a.giverName, a.giverLabel)}</td>
                <td className="py-2.5 pr-2 text-gold-400">→</td>
                <td className={`py-2.5 pr-2 font-semibold transition ${visible ? 'text-gold-200' : 'select-none blur-sm'}`}>{lbl(a.receiverName, a.receiverLabel)}</td>
                <td className="py-2.5 text-right">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${a.revealed ? 'bg-gold-400/20 text-gold-200' : 'bg-cream/10 text-cream/60'}`}>{a.revealed ? '완료' : '미완료'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* --------------------------------------------------------------- Settings */

const RESETS: { scope: ResetScope; title: string; desc: string }[] = [
  { scope: 'draws', title: '참가자 추첨 상태 초기화', desc: '배정 결과는 그대로 두고, 모든 참가자를 ‘미추첨’으로 되돌립니다. (리허설 후 본행사 전에 사용)' },
  { scope: 'assignments', title: '전체 배정 결과 초기화', desc: '배정 결과와 추첨 기록을 모두 지우고 잠금을 해제합니다. 이후 다시 랜덤 배정할 수 있습니다.' },
  { scope: 'participants', title: '참가자 명단 초기화', desc: '참가자 명단, 확인코드, 배정 결과, 추첨 기록을 모두 삭제합니다.' },
]

function SettingsTab({ data, token, run }: { data: AdminOverview; token: string; run: Run }) {
  const [target, setTarget] = useState<(typeof RESETS)[number] | null>(null)
  const [typed, setTyped] = useState('')
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="card p-5">
        <h3 className="font-bold">추첨 초기화</h3>
        <p className="mt-1 text-xs text-cream/50">모든 초기화는 되돌릴 수 없으며, 확인 문구 입력이 필요합니다.</p>
        {data.stats.revealed > 0 && <p className="mt-3 rounded-xl bg-berry-700/30 px-3 py-2 text-xs">이미 {data.stats.revealed}명이 결과를 확인했습니다. 재배정하면 이 사람들의 결과도 바뀝니다.</p>}
        <div className="mt-4 space-y-3">
          {RESETS.map((r) => (
            <div key={r.scope} className="rounded-2xl border border-gold-400/15 bg-pine-950/40 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-cream/55">{r.desc}</p>
                </div>
                <button
                  className="btn-red flex-none px-4 py-2 text-xs"
                  onClick={() => {
                    setTyped('')
                    setTarget(r)
                  }}
                >
                  초기화
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form
        className="card p-5"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await run((b) => b.adminChangePassword(token, cur, next), '비밀번호를 변경했습니다.')) {
            setCur('')
            setNext('')
          }
        }}
      >
        <h3 className="font-bold">관리자 비밀번호 변경</h3>
        <div className="mt-3 space-y-2">
          <input className="admin-input" type="password" placeholder="현재 비밀번호" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
          <input className="admin-input" type="password" placeholder="새 비밀번호 (8자 이상)" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </div>
        <button className="btn-gold mt-3 px-5 py-3 text-sm" disabled={!cur || next.length < 8}>
          변경
        </button>
      </form>

      <Modal open={!!target} onClose={() => setTarget(null)} title={`${target?.title}`}>
        <p className="text-sm leading-relaxed text-cream/75">{target?.desc}</p>
        <p className="mt-4 text-sm">
          계속하려면 <b className="text-gold-200">초기화</b>를 입력하세요.
        </p>
        <input className="admin-input mt-2" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="초기화" />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setTarget(null)}>
            취소
          </button>
          <button
            className="btn-red"
            disabled={typed !== '초기화'}
            onClick={async () => {
              if (await run((b) => b.adminReset(token, target!.scope, typed), `${target!.title} 완료`)) setTarget(null)
            }}
          >
            초기화 실행
          </button>
        </div>
      </Modal>
    </div>
  )
}

/* ----------------------------------------------------------------- Modals */

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal
            className="card w-full max-w-md p-6"
            style={{ background: 'linear-gradient(180deg,#10392F,#0c2f27)' }}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-3 text-lg font-bold">{title}</h3>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function ConfirmModal({ open, title, body, confirmLabel, danger, onClose, onConfirm }: { open: boolean; title: string; body: string; confirmLabel: string; danger?: boolean; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm leading-relaxed text-cream/75">{body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          취소
        </button>
        <button
          className={danger ? 'btn-red' : 'btn-gold px-5 py-3 text-sm'}
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await onConfirm()
            setBusy(false)
          }}
        >
          {busy ? '처리 중…' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
