import type {
  AlwaysConfig, EventKind, Expense, HouseEvent, ID, Member, MoneyConfig, Rule, TaskCheck, TurnConfig,
} from './types'
import { WEEK, addDays, diffDays, fromISO, hourLabel, monthKey, weekday, won } from './date'

/* ───────── 이벤트 ───────── */

export const EVENT_KINDS: { kind: EventKind; label: string; desc: string; icon: string }[] = [
  { kind: 'guest', label: '손님', desc: '친구나 가족이 놀러 와요', icon: 'users' },
  { kind: 'late', label: '늦게', desc: '늦게 들어와요', icon: 'moon' },
  { kind: 'home', label: '재택', desc: '집에서 일하거나 공부해요', icon: 'laptop' },
  { kind: 'etc', label: '기타', desc: '그 밖에 알려두고 싶은 일', icon: 'dots' },
]

export const kindLabel = (k: EventKind) => EVENT_KINDS.find((x) => x.kind === k)?.label ?? ''
export const kindIcon = (k: EventKind) => EVENT_KINDS.find((x) => x.kind === k)?.icon ?? 'dots'

export const DEFAULT_NOTE: Record<EventKind, string> = {
  guest: '거실을 함께 써요',
  late: '늦게 문 여는 소리가 날 수 있어요',
  home: '낮엔 조용히 부탁해요',
  etc: '',
}

export const DURATIONS = ['1시간쯤', '2~3시간', '반나절', '하루 종일']
const DURATION_HOURS: Record<string, number> = { '1시간쯤': 1, '2~3시간': 3, '반나절': 5, '하루 종일': 24 }

export const SLOTS: { label: string; hours: number[] }[] = [
  { label: '아침', hours: [7, 8, 9, 10] },
  { label: '점심', hours: [11, 12, 13, 14] },
  { label: '오후', hours: [14, 15, 16, 17] },
  { label: '저녁', hours: [18, 19, 20, 21] },
  { label: '밤', hours: [22, 23, 0, 1] },
]

export function slotOf(hour: number | null): string {
  if (hour === null) return '저녁'
  if (hour >= 22 || hour <= 5) return '밤'
  if (hour >= 18) return '저녁'
  if (hour >= 15) return '오후'
  if (hour >= 11) return '점심'
  return '아침'
}

export function nameOf(members: Member[], id: ID | null | undefined): string {
  return members.find((m) => m.id === id)?.name ?? '룸메이트'
}

export function eventTitle(e: HouseEvent, me: ID, members: Member[]): string {
  const mine = e.author_id === me
  const who = mine ? '내가' : `${nameOf(members, e.author_id)}님이`
  switch (e.kind) {
    case 'guest': {
      const n = e.guests ?? 1
      const cnt = n >= 3 ? '3명 이상' : `${n}명이`
      const whose = mine ? '내' : `${nameOf(members, e.author_id)}님`
      return n >= 3 ? `${whose} 친구 ${cnt} 와요` : `${whose} 친구 ${cnt} 와요`
    }
    case 'late':
      return `${who} 늦게 들어와요`
    case 'home':
      return `${who} 재택해요`
    default:
      return e.title?.trim() || `${who} 알릴 일이 있어요`
  }
}

/** '저녁 7시쯤부터 2~3시간' / '밤 11시쯤' / '하루 종일' */
export function eventWhen(e: Pick<HouseEvent, 'kind' | 'hour' | 'duration'>): string {
  if (e.duration === '하루 종일') return '하루 종일'
  if (e.hour === null) return e.duration ?? ''
  if (e.kind === 'late') return `${hourLabel(e.hour)}쯤`
  return `${hourLabel(e.hour)}쯤부터${e.duration ? ' ' + e.duration : ''}`
}

/** 오늘 일정에 붙는 상태: 지금 / 이따 / 지난 */
export function eventPhase(e: HouseEvent, today: string, now = new Date()): '지금' | '이따' | '지난' | null {
  if (e.date !== today) return null
  if (e.duration === '하루 종일' || e.hour === null) return '지금'
  const start = e.hour < 5 ? e.hour + 24 : e.hour
  const span = e.kind === 'late' ? 1 : DURATION_HOURS[e.duration ?? ''] ?? 2
  const h = now.getHours() + now.getMinutes() / 60
  if (h < start) return '이따'
  if (h < start + span) return '지금'
  return '지난'
}

/** 날짜순 → 같은 날은 지금 · 이따 · 지난 순 → 시간순 */
export function sortEvents(list: HouseEvent[], today?: string): HouseEvent[] {
  const key = (e: HouseEvent) => (e.duration === '하루 종일' || e.hour === null ? -1 : e.hour < 5 ? e.hour + 24 : e.hour)
  const rank = (e: HouseEvent) => { const p = today ? eventPhase(e, today) : null; return p === '지난' ? 2 : p === '이따' ? 1 : 0 }
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || rank(a) - rank(b) || key(a) - key(b))
}

/* ───────── 약속 ───────── */

export const RULE_TYPES = [
  { type: 'turn' as const, title: '정해진 날 번갈아 하는 일', ex: '예: 분리수거, 화장실 청소', group: '차례로 하는 일' },
  { type: 'always' as const, title: '늘 함께 지키는 것', ex: '예: 밤 11시 이후 조용히, 손님은 미리 알리기', group: '늘 지키는 것' },
  { type: 'money' as const, title: '함께 나눠 내는 돈', ex: '예: 관리비, 인터넷 요금', group: '함께 내는 돈' },
]

export function memberOrder(members: Member[], first: ID | null): ID[] {
  const ids = members.map((m) => m.id)
  if (!first || !ids.includes(first)) return ids
  return [first, ...ids.filter((x) => x !== first)]
}

export function turnOccursOn(c: TurnConfig, date: string): boolean {
  if (date < c.start) return false
  return c.repeat === 'daily' || c.weekdays.includes(weekday(date))
}

function turnIndex(c: TurnConfig, date: string): number {
  if (c.rotate === 'week') {
    const startWeek = addDays(c.start, -weekday(c.start))
    return Math.floor(diffDays(date, startWeek) / 7)
  }
  if (c.repeat === 'daily') return diffDays(date, c.start)
  let n = 0
  for (let d = c.start; d < date; d = addDays(d, 1)) if (c.weekdays.includes(weekday(d))) n++
  return n
}

export function turnAssignee(rule: Rule, date: string, members: Member[]): ID | null {
  const c = rule.config as TurnConfig
  if (!turnOccursOn(c, date)) return null
  const order = memberOrder(members, c.first)
  if (order.length === 0) return null
  return order[turnIndex(c, date) % order.length]
}

export function nextTurns(rule: Rule, from: string, members: Member[], count = 4): { date: string; who: ID }[] {
  const out: { date: string; who: ID }[] = []
  for (let i = 0, d = from; i < 400 && out.length < count; i++, d = addDays(d, 1)) {
    const who = turnAssignee(rule, d, members)
    if (who) out.push({ date: d, who })
  }
  return out
}

export function weekdaysLabel(days: number[]): string {
  return [...days].sort().map((d) => WEEK[d]).join('·')
}

export function ruleSummary(rule: Rule): string {
  if (rule.type === 'turn') {
    const c = rule.config as TurnConfig
    const when = c.repeat === 'daily' ? '매일' : c.weekdays.length === 0 ? '요일 미정' : c.weekdays.length === 1 ? `${WEEK[c.weekdays[0]]}요일` : weekdaysLabel(c.weekdays)
    return `${when} ${c.rotate === 'week' ? '주마다' : ''} 번갈아`.replace('  ', ' ')
  }
  if (rule.type === 'always') return (rule.config as AlwaysConfig).when || '항상'
  const c = rule.config as MoneyConfig
  if (c.mode === 'fixed') return `매달 ${c.day}일 · 각자 정한 금액`
  return '번갈아 내기'
}

function lastDayOfMonth(date: string): number {
  const d = fromISO(date)
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
}

export function moneyDueOn(c: MoneyConfig, date: string): boolean {
  if (c.mode !== 'fixed' || !c.day || date < c.start) return false
  const day = Math.min(c.day, lastDayOfMonth(date))
  return fromISO(date).getDate() === day
}

export function nextMoneyDue(c: MoneyConfig, from: string): string | null {
  if (c.mode !== 'fixed') return null
  for (let i = 0, d = from; i < 62; i++, d = addDays(d, 1)) if (moneyDueOn(c, d)) return d
  return null
}

/** 번갈아 내는 돈: 마지막으로 낸 사람의 반대가 다음 차례 */
export function alternateNext(rule: Rule, expenses: Expense[], members: Member[]): ID | null {
  const c = rule.config as MoneyConfig
  const mine = expenses.filter((e) => e.rule_id === rule.id && !isSettle(e)).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
  if (mine.length === 0) return c.first ?? members[0]?.id ?? null
  const last = mine[0].payer_id
  return members.find((m) => m.id !== last)?.id ?? last
}

/* ───────── 오늘 지킬 약속 ───────── */

export interface Task {
  key: string
  rule: Rule
  date: string
  kind: 'turn' | 'money'
  title: string
  sub: string
  amount: number | null
  account: string | null
  check: TaskCheck | null
}

export function tasksFor(date: string, me: ID, rules: Rule[], checks: TaskCheck[], members: Member[], today: string): Task[] {
  const out: Task[] = []
  const dueText = date === today ? '오늘까지' : `${fromISO(date).getMonth() + 1}월 ${fromISO(date).getDate()}일까지`
  for (const r of rules) {
    if (r.status !== 'active') continue
    if (r.type === 'turn' && turnAssignee(r, date, members) === me) {
      out.push({
        key: `${r.id}:${date}`, rule: r, date, kind: 'turn', title: r.title,
        sub: `${ruleSummary(r)} · ${dueText}`, amount: null, account: null,
        check: checks.find((c) => c.rule_id === r.id && c.date === date && c.user_id === me) ?? null,
      })
    }
    if (r.type === 'money') {
      const c = r.config as MoneyConfig
      const amount = c.amounts?.[me] ?? 0
      if (moneyDueOn(c, date) && amount > 0) {
        out.push({
          key: `${r.id}:${date}`, rule: r, date, kind: 'money', title: `${r.title} 내기`,
          sub: `${dueText} · 내 몫 ${won(amount)}`, amount, account: c.account,
          check: checks.find((x) => x.rule_id === r.id && x.date === date && x.user_id === me) ?? null,
        })
      }
    }
  }
  return out // 체크해도 자리를 바꾸지 않아요 (누른 카드가 사라진 것처럼 보이지 않게)
}

/* ───────── 장부 ───────── */

/** 정산 송금 기록: 지출 표에 '⇄ ' 로 시작하는 제목으로 저장해요 (보낸 사람 = payer) */
export const SETTLE_PREFIX = '⇄ '
export const isSettle = (e: Pick<Expense, 'title'>) => e.title.startsWith(SETTLE_PREFIX)

export function ledger(expenses: Expense[], rules: Rule[], me: ID, members: Member[], month: string) {
  const all = expenses.filter((e) => monthKey(e.date) === month).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
  const list = all.filter((e) => !isSettle(e))
  const transfers = all.filter(isSettle)
  const total = list.reduce((s, e) => s + e.amount, 0)
  const myPaid = list.filter((e) => e.payer_id === me).reduce((s, e) => s + e.amount, 0)
  const theirPaid = total - myPaid
  const split = list.filter((e) => !e.rule_id)
  const splitMine = split.filter((e) => e.payer_id === me).reduce((s, e) => s + e.amount, 0)
  const splitTheirs = split.reduce((s, e) => s + e.amount, 0) - splitMine
  const sent = transfers.filter((e) => e.payer_id === me).reduce((s, e) => s + e.amount, 0)
  const received = transfers.reduce((s, e) => s + e.amount, 0) - sent
  // +: 상대가 나에게 보낼 돈 / -: 내가 상대에게 보낼 돈 (정산 송금 반영)
  const settle = Math.round((splitMine - splitTheirs) / 2) + sent - received
  const fixedRules = rules.filter((r) => r.status === 'active' && r.type === 'money' && (r.config as MoneyConfig).mode === 'fixed')
  const myFixed = fixedRules.reduce((s, r) => s + ((r.config as MoneyConfig).amounts?.[me] ?? 0), 0)
  const altRules = rules.filter((r) => r.status === 'active' && r.type === 'money' && (r.config as MoneyConfig).mode === 'alternate')
  const alt = altRules.map((r) => ({ rule: r, next: alternateNext(r, expenses, members) }))
  return { list, transfers, total, myPaid, theirPaid, settle, splitTotal: splitMine + splitTheirs, fixedRules, myFixed, alt }
}
