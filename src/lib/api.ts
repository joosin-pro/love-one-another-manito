import type { Backend } from './types'
import { liveBackend } from './liveBackend'

const isLive = !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_ANON_KEY

let backendPromise: Promise<Backend> | null = null

/** Live Supabase backend when configured; otherwise a local demo (preview only). */
export function getBackend(): Promise<Backend> {
  if (!backendPromise) {
    backendPromise = isLive ? Promise.resolve(liveBackend) : import('./mockBackend').then((m) => m.mockBackend)
  }
  return backendPromise
}

export const IS_DEMO = !isLive
