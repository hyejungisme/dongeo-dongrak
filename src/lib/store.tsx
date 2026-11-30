import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { backend } from './backend'
import type { Expense, House, HouseData, HouseEvent, HouseTable, ID, Member, Profile, Rule, TaskCheck } from './types'
import { todayISO, uid } from './date'

export type Phase = 'loading' | 'signedOut' | 'profile' | 'house' | 'ready'

export type SheetState =
  | { type: 'announce'; date?: string }
  | { type: 'propose'; preset?: Partial<Rule>; replaces?: Rule; counterTo?: Rule; editOf?: Rule; ending?: Rule }
  | { type: 'respond'; rule: Rule }
  | { type: 'expense'; ruleId?: ID | null; edit?: Expense }
  | { type: 'todayAll'; date: string }

export interface ToastMsg { text: string; tone: 'success' | 'error' | 'info'; action?: { label: string; run: () => void } }
export interface ToastOpts { tone?: ToastMsg['tone']; action?: ToastMsg['action'] }

const EMPTY: HouseData = { events: [], rules: [], checks: [], expenses: [] }
const TABLE_KEY: Record<HouseTable, keyof HouseData> = { events: 'events', rules: 'rules', task_checks: 'checks', expenses: 'expenses' }

interface Ctx {
  phase: Phase
  uid: ID | null
  profile: Profile | null
  house: House | null
  members: Member[]
  mate: Member | null
  data: HouseData
  today: string
  toastMsg: ToastMsg | null
  sheet: SheetState | null
  openSheet: (s: SheetState) => void
  closeSheet: () => void
  toast: (m: string, opts?: ToastOpts) => void
  boot: () => Promise<void>
  reload: () => Promise<void>
  saveProfile: (p: Omit<Profile, 'id'>) => Promise<void>
  mutate: <T extends { id: ID }>(table: HouseTable, row: T) => Promise<void>
  removeRow: (table: HouseTable, id: ID) => Promise<void>
  // 편의 동작
  addEvent: (e: Omit<HouseEvent, 'id' | 'house_id' | 'author_id' | 'acked_by' | 'acked_at' | 'created_at'>) => Promise<void>
  ackEvent: (e: HouseEvent) => Promise<void>
  propose: (r: Pick<Rule, 'type' | 'title' | 'message' | 'config' | 'replaces'>, counterTo?: Rule, editOf?: Rule) => Promise<void>
  accept: (r: Rule) => Promise<void>
  cancelProposal: (r: Rule) => Promise<void>
  endRule: (r: Rule) => Promise<void>
  toggleTask: (rule: Rule, date: string, check: TaskCheck | null, amount: number | null) => Promise<void>
  addExpense: (e: Omit<Expense, 'id' | 'house_id' | 'created_by' | 'created_at'>) => Promise<ID>
}

const AppCtx = createContext<Ctx | null>(null)

export function useApp(): Ctx {
  const c = useContext(AppCtx)
  if (!c) throw new Error('AppProvider 밖에서 useApp 사용')
  return c
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('loading')
  const [me, setMe] = useState<ID | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [house, setHouse] = useState<House | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [data, setData] = useState<HouseData>(EMPTY)
  const [toastMsg, setToast] = useState<ToastMsg | null>(null)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [today, setToday] = useState(todayISO())
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const toast = useCallback((m: string, opts?: ToastOpts) => {
    setToast({ text: m, tone: opts?.tone ?? 'success', action: opts?.action })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), opts?.action ? 5000 : opts?.tone === 'error' ? 3200 : 2400)
  }, [])
  const err = useCallback((e: unknown) => toast((e as Error).message, { tone: 'error' }), [toast])

  // 자정이 지나면 '오늘'을 바꿔요
  useEffect(() => {
    const t = setInterval(() => setToday(todayISO()), 60000)
    return () => clearInterval(t)
  }, [])

  const boot = useCallback(async () => {
    const b = backend()
    try {
      const id = await b.currentUserId()
      setMe(id)
      if (!id) { setPhase('signedOut'); return }
      const p = await b.getProfile(id)
      setProfile(p)
      if (!p || !p.name) { setPhase('profile'); return }
      const h = await b.getMyHouse(id)
      if (!h) { setHouse(null); setMembers([]); setPhase('house'); return }
      setHouse(h.house)
      setMembers(h.members)
      setData(await b.loadHouseData(h.house.id))
      setPhase('ready')
    } catch (e) {
      err(e)
      setPhase('signedOut')
    }
  }, [err])

  // 화면 단계가 바뀌면(로그인 성공 등) 이전 단계의 오류 토스트를 지워요
  useEffect(() => { setToast((t) => (t?.tone === 'error' ? null : t)) }, [phase])

  useEffect(() => {
    boot()
    return backend().onAuthChange(() => { boot() })
  }, [boot])

  const reload = useCallback(async () => {
    if (!house) return
    const b = backend()
    try {
      const [d, h] = await Promise.all([b.loadHouseData(house.id), me ? b.getMyHouse(me) : null])
      setData(d)
      if (h) setMembers(h.members)
    } catch { /* 네트워크 오류는 다음 새로고침에 */ }
  }, [house, me])

  useEffect(() => {
    if (phase !== 'ready' || !house) return
    return backend().subscribe(house.id, () => { reload() })
  }, [phase, house, reload])

  const mutate = useCallback(async <T extends { id: ID }>(table: HouseTable, row: T) => {
    const k = TABLE_KEY[table]
    setData((d) => {
      const list = d[k] as unknown as { id: ID }[]
      const i = list.findIndex((x) => x.id === row.id)
      const next = i < 0 ? [...list, row] : list.map((x) => (x.id === row.id ? { ...x, ...row } : x))
      return { ...d, [k]: next }
    })
    try {
      await backend().upsert(table, row as unknown as { id: ID } & Record<string, unknown>)
    } catch (e) {
      err(e)
      reload()
      throw e
    }
  }, [err, reload])

  const removeRow = useCallback(async (table: HouseTable, id: ID) => {
    const k = TABLE_KEY[table]
    setData((d) => ({ ...d, [k]: (d[k] as unknown as { id: ID }[]).filter((x) => x.id !== id) }))
    try { await backend().remove(table, id) } catch (e) { err(e); reload() }
  }, [err, reload])

  const saveProfile = useCallback(async (p: Omit<Profile, 'id'>) => {
    if (!me) return
    const full = { id: me, ...p }
    await backend().saveProfile(full)
    setProfile(full)
    setMembers((ms) => ms.map((m) => (m.id === me ? { ...m, ...p } : m)))
  }, [me])

  const now = () => new Date().toISOString()

  const value = useMemo<Ctx>(() => {
    const houseId = house?.id ?? ''
    return {
      phase, uid: me, profile, house, members, data, today, toastMsg, sheet,
      mate: members.find((m) => m.id !== me) ?? null,
      openSheet: setSheet,
      closeSheet: () => setSheet(null),
      toast, boot, reload, saveProfile, mutate, removeRow,

      addEvent: async (e) => {
        await mutate('events', { ...e, id: uid(), house_id: houseId, author_id: me!, acked_by: null, acked_at: null, created_at: now() })
      },
      ackEvent: async (e) => {
        await mutate('events', { ...e, acked_by: me, acked_at: now() })
      },
      propose: async (r, counterTo, editOf) => {
        if (editOf) { await mutate('rules', { ...editOf, ...r, updated_at: now() }); return }
        if (counterTo) await mutate('rules', { ...counterTo, status: 'declined', responded_at: now(), updated_at: now() })
        await mutate('rules', {
          id: uid(), house_id: houseId, status: 'proposed', proposed_by: me!, responded_at: null,
          created_at: now(), updated_at: now(), ...r,
        } as Rule)
      },
      accept: async (r) => {
        // 그만하자는 제안이면 제안 자체도 '끝남'으로 남겨요
        await mutate('rules', { ...r, status: r.config.end ? 'ended' : 'active', responded_at: now(), updated_at: now() })
        if (r.replaces) {
          const old = data.rules.find((x) => x.id === r.replaces)
          if (old) await mutate('rules', { ...old, status: 'ended', updated_at: now() })
        }
      },
      cancelProposal: async (r) => {
        await mutate('rules', { ...r, status: 'cancelled', updated_at: now() })
      },
      endRule: async (r) => {
        await mutate('rules', { ...r, status: 'ended', updated_at: now() })
      },
      toggleTask: async (rule, date, check, amount) => {
        if (check) {
          await removeRow('task_checks', check.id)
          if (check.expense_id) await removeRow('expenses', check.expense_id)
          return
        }
        let expenseId: ID | null = null
        if (rule.type === 'money' && amount) {
          expenseId = uid()
          await mutate('expenses', { id: expenseId, house_id: houseId, payer_id: me!, rule_id: rule.id, title: rule.title, amount, date, created_by: me!, created_at: now() })
        }
        await mutate('task_checks', { id: uid(), house_id: houseId, rule_id: rule.id, date, user_id: me!, expense_id: expenseId, created_at: now() })
      },
      addExpense: async (e) => {
        const id = uid()
        await mutate('expenses', { ...e, id, house_id: houseId, created_by: me!, created_at: now() })
        return id
      },
    }
  }, [phase, me, profile, house, members, data, today, toastMsg, sheet, toast, boot, reload, saveProfile, mutate, removeRow])

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}
