import type { Backend } from './types'
import { demoBackend } from './demo'
import { createSupabaseBackend } from './supabase'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** 서버(Supabase)가 연결돼 있는지 */
export const hasServer = !!(url && key)

const server: Backend | null = hasServer ? createSupabaseBackend(url!, key!) : null

const MODE_KEY = 'dgdr-mode'

function readMode(): 'demo' | 'supabase' {
  if (!server) return 'demo'
  try { return localStorage.getItem(MODE_KEY) === 'demo' ? 'demo' : 'supabase' } catch { return 'supabase' }
}

let current: Backend = readMode() === 'demo' || !server ? demoBackend : server

export function backend(): Backend {
  return current
}

/** 서버가 있어도 '둘러보기'를 누르면 데모로 전환해요 */
export function setDemoMode(on: boolean) {
  current = on || !server ? demoBackend : server
  try { if (on) localStorage.setItem(MODE_KEY, 'demo'); else localStorage.removeItem(MODE_KEY) } catch { /* 무시 */ }
}
