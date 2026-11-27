export const WEEK = ['일', '월', '화', '수', '목', '금', '토']

const pad = (n: number) => String(n).padStart(2, '0')

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayISO(): string {
  return toISO(new Date())
}

export function addDays(s: string, n: number): string {
  const d = fromISO(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function diffDays(a: string, b: string): number {
  return Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 86400000)
}

export function weekday(s: string): number {
  return fromISO(s).getDay()
}

/** 10월 16일 금요일 */
export function longLabel(s: string): string {
  const d = fromISO(s)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`
}

/** 10월 16일 (금) */
export function shortLabel(s: string): string {
  const d = fromISO(s)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`
}

/** 10/16 */
export function slashLabel(s: string): string {
  const d = fromISO(s)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

/** 오늘 · 내일 · 모레 · 10월 20일 (화) */
export function relativeLabel(s: string, today = todayISO()): string {
  const n = diffDays(s, today)
  if (n === 0) return '오늘'
  if (n === 1) return '내일'
  if (n === 2) return '모레'
  if (n === -1) return '어제'
  return shortLabel(s)
}

export function monthKey(s: string): string {
  return s.slice(0, 7)
}

export function hourLabel(h: number): string {
  if (h === 0) return '밤 12시'
  if (h < 6) return `새벽 ${h}시`
  if (h < 11) return `아침 ${h}시`
  if (h < 12) return `오전 ${h}시`
  if (h === 12) return '낮 12시'
  if (h < 17) return `오후 ${h - 12}시`
  if (h < 21) return `저녁 ${h - 12}시`
  return `밤 ${h - 12}시`
}

export function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return '방금 전'
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`
  if (diff < 86400 * 2) return '어제'
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}일 전`
  const d = new Date(iso)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

export function won(n: number): string {
  return `${n.toLocaleString('ko-KR')}원`
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}
