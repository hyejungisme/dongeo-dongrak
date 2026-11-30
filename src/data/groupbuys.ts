/** 공동구매 — 시연용 예시 상품 (실제 결제·주문은 되지 않아요) */
export interface GroupBuy {
  id: string
  title: string
  category: '생활용품' | '식품·건강' | '주방'
  emoji: string
  tone: string
  price: number
  original: number
  joined: number
  goal: number
  /** 오늘 0시 기준 몇 시간 뒤 마감 */
  closesAtHour: number
  unit: string
  desc: string
  living?: boolean // 생필품 번갈아 사기와 연결
}

export const GROUP_BUYS: GroupBuy[] = [
  { id: 'tissue', title: '3겹 화장지 30롤', category: '생활용품', emoji: '🧻', tone: 'var(--color-sky)', price: 25920, original: 36000, joined: 8, goal: 10, closesAtHour: 23.9, unit: '30롤 × 1팩', desc: '도톰한 3겹 천연펄프 화장지예요. 두 사람이 한 달 반 정도 써요.', living: true },
  { id: 'vitamin', title: '비타민C 1000 120정', category: '식품·건강', emoji: '💊', tone: 'var(--color-butter)', price: 22320, original: 37800, joined: 14, goal: 20, closesAtHour: 22.5, unit: '120정 × 1통', desc: '하루 한 알, 4개월분이에요. 나눠 먹기 좋아요.' },
  { id: 'detergent', title: '주방세제 리필 1.2L × 2', category: '주방', emoji: '🧴', tone: 'var(--color-lavender)', price: 17040, original: 22100, joined: 5, goal: 8, closesAtHour: 21.2, unit: '1.2L × 2개', desc: '향 없는 저자극 주방세제 대용량 리필이에요.', living: true },
  { id: 'rice', title: '햇반 210g × 24개', category: '식품·건강', emoji: '🍚', tone: 'var(--color-peach)', price: 21900, original: 28800, joined: 11, goal: 15, closesAtHour: 36, unit: '24개 × 1박스', desc: '바쁜 날 저녁용으로 쟁여두기 좋아요.' },
  { id: 'laundry', title: '캡슐 세탁세제 60개입', category: '생활용품', emoji: '🫧', tone: 'var(--color-primary-soft)', price: 19800, original: 26900, joined: 6, goal: 12, closesAtHour: 44, unit: '60개 × 1통', desc: '한 번에 하나씩, 계량 없이 쓰는 캡슐 세제예요.', living: true },
  { id: 'pan', title: '인덕션 겸용 프라이팬 28cm', category: '주방', emoji: '🍳', tone: 'var(--color-gray-50)', price: 24900, original: 39000, joined: 3, goal: 6, closesAtHour: 60, unit: '1개', desc: '코팅이 튼튼한 28cm 프라이팬이에요. 공용 주방에 하나면 충분해요.' },
]

export function closesAt(g: GroupBuy, now = new Date()): Date {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const t = new Date(base.getTime() + g.closesAtHour * 3600000)
  // 이미 지난 마감은 다음 날 같은 시각으로 굴려요 (시연용)
  while (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1)
  return t
}

export function remaining(g: GroupBuy, now = new Date()): string {
  const ms = closesAt(g, now).getTime() - now.getTime()
  const s = Math.max(0, Math.floor(ms / 1000))
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60
  if (hh >= 24) return `${Math.floor(hh / 24)}일 ${hh % 24}시간 남음`
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} 남음`
}

export const discount = (g: GroupBuy) => Math.round((1 - g.price / g.original) * 100)

const JOIN_KEY = 'dgdr-joined-gb'
export interface Joined { qty: number; expenseId: string | null }
/** 참여 정보: 수량 + 장부에 함께 기록한 지출 id (취소할 때 같이 지워요) */
export function joinedList(): Record<string, Joined> {
  try {
    const raw = JSON.parse(localStorage.getItem(JOIN_KEY) ?? '{}') as Record<string, number | Joined>
    const out: Record<string, Joined> = {}
    for (const [k, v] of Object.entries(raw)) out[k] = typeof v === 'number' ? { qty: v, expenseId: null } : v
    return out
  } catch { return {} }
}
export function saveJoined(id: string, j: Joined | null) {
  const all = joinedList()
  if (j && j.qty > 0) all[id] = j; else delete all[id]
  try { localStorage.setItem(JOIN_KEY, JSON.stringify(all)) } catch { /* 무시 */ }
}
