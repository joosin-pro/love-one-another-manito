// Live backend: every call goes to the `manito` Supabase Edge Function.
// The browser never reads tables directly (RLS blocks it) and never holds a service key.
import { ApiError, type Backend, type SavedRoster } from './types'

const URL_BASE = import.meta.env.VITE_SUPABASE_URL as string
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string
const ENDPOINT = `${URL_BASE}/functions/v1/manito`

async function call<T>(action: string, body: Record<string, unknown> = {}, token?: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: ANON,
        ...(ANON.startsWith('eyJ') ? { Authorization: `Bearer ${ANON}` } : {}),
        ...(token ? { 'x-admin-token': token } : {}),
      },
      body: JSON.stringify({ action, ...body }),
    })
  } catch {
    throw new ApiError('NETWORK', '네트워크 연결을 확인해 주세요.')
  }
  let data: { ok?: boolean; error?: string; message?: string } & Record<string, unknown>
  try {
    data = await res.json()
  } catch {
    throw new ApiError('SERVER', '서버 응답을 읽을 수 없습니다. 잠시 후 다시 시도해 주세요.')
  }
  if (!res.ok || data.ok === false) {
    throw new ApiError(data.error ?? 'SERVER', data.message ?? '요청을 처리하지 못했습니다.')
  }
  return data as T
}

export const liveBackend: Backend = {
  mode: 'live',
  publicStats: () => call('public_stats'),
  verify: (name, code) => call('verify', { name, code }),
  reveal: (name, code) => call('reveal', { name, code }),
  adminLogin: async (username, password) => (await call<{ token: string }>('admin_login', { username, password })).token,
  adminLogout: async (token) => {
    await call('admin_logout', {}, token).catch(() => undefined)
  },
  adminOverview: (token) => call('admin_overview', {}, token),
  adminAddParticipants: (token, list) => call('admin_add', { list }, token),
  adminUpdateParticipant: async (token, id, patch) => {
    await call('admin_update', { id, ...patch }, token)
  },
  adminDeleteParticipant: async (token, id) => {
    await call('admin_delete', { id }, token)
  },
  adminRegenerateCode: async (token, id) => (await call<{ code: string }>('admin_regen_code', { id }, token)).code,
  adminAssign: (token) => call('admin_assign', {}, token),
  adminReset: async (token, scope, confirmText) => {
    await call('admin_reset', { scope, confirmText }, token)
  },
  adminChangePassword: async (token, current, next) => {
    await call('admin_change_password', { current, next }, token)
  },
  adminRostersList: async (token) => (await call<{ rosters: SavedRoster[] }>('admin_rosters_list', {}, token)).rosters,
  adminRosterSave: (token, name) => call('admin_roster_save', { name }, token),
  adminRosterLoad: (token, id, mode, keepCodes) => call('admin_roster_load', { id, mode, keepCodes }, token),
  adminRosterDelete: async (token, id) => {
    await call('admin_roster_delete', { id }, token)
  },
}
