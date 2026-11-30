import type { Backend } from './types'
import type { Comment, House, HouseData, HouseTable, ID, Member, Post, PostCategory, Profile, Rule } from '../types'
import { todayISO, uid } from '../date'
import { SEED_POSTS, seedHouseData } from '../../data/seed'

/**
 * 데모 모드: 서버 없이 이 브라우저(localStorage)에만 저장돼요.
 * 룸메이트 '유진'이 함께 사는 것처럼 확인·수락을 흉내 내요.
 */

const KEY = 'dgdr-demo-v1'
const MATE: ID = '00000000-0000-4000-8000-00000000a001'

interface PostRow { id: ID; author_id: ID | null; anonymous: boolean; author_name: string; area: string | null; category: PostCategory; title: string; body: string; created_at: string; seedLikes: number }
interface CommentRow { id: ID; post_id: ID; author_id: ID | null; anonymous: boolean; author_name: string; body: string; created_at: string }

interface DB {
  session: ID | null
  accounts: { email: string; password: string; id: ID }[]
  profiles: Profile[]
  houses: House[]
  members: { house_id: ID; user_id: ID; joined_at: string }[]
  events: HouseData['events']
  rules: HouseData['rules']
  task_checks: HouseData['checks']
  expenses: HouseData['expenses']
  posts: PostRow[]
  comments: CommentRow[]
  likes: { post_id: ID; user_id: ID }[]
}

function fresh(): DB {
  const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString()
  const posts: PostRow[] = []
  const comments: CommentRow[] = []
  for (const p of SEED_POSTS) {
    const id = uid()
    posts.push({ id, author_id: null, anonymous: p.author_name === '익명', author_name: p.author_name, area: p.hoursAgo < 30 ? '서울 마포구 망원동' : null, category: p.category, title: p.title, body: p.body, created_at: ago(p.hoursAgo), seedLikes: p.likes })
    p.comments.forEach(([name, body], i) => comments.push({ id: uid(), post_id: id, author_id: null, anonymous: name === '익명', author_name: name, body, created_at: ago(p.hoursAgo - 0.5 - i * 0.3) }))
  }
  return { session: null, accounts: [], profiles: [{ id: MATE, name: '유진', area: '서울 마포구 망원동' }], houses: [], members: [], events: [], rules: [], task_checks: [], expenses: [], posts, comments, likes: [] }
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as DB
  } catch { /* 저장소를 못 쓰면 새로 시작 */ }
  return fresh()
}

let db: DB = load()
const listeners = new Set<() => void>()
const authListeners = new Set<(id: ID | null) => void>()

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* 무시 */ }
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { db = load(); listeners.forEach((l) => l()) }
  })
}

const tableKey = (t: HouseTable) => t as 'events' | 'rules' | 'task_checks' | 'expenses'
const later = (ms: number, fn: () => void) => setTimeout(() => { db = load(); fn(); save() }, ms)

function inviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

function makeHouse(name: string): House {
  const me = db.session!
  const house: House = { id: uid(), name: name || '우리 집', invite_code: inviteCode() }
  db.houses.push(house)
  const joined = new Date(Date.now() - 1000 * 60 * 60 * 24 * 240).toISOString()
  db.members.push({ house_id: house.id, user_id: me, joined_at: joined }, { house_id: house.id, user_id: MATE, joined_at: joined })
  const seed = seedHouseData(house.id, me, MATE, todayISO())
  db.events.push(...seed.events)
  db.rules.push(...seed.rules)
  db.expenses.push(...seed.expenses)
  save()
  return house
}

function toPost(p: PostRow): Post {
  const me = db.session
  const likes = db.likes.filter((l) => l.post_id === p.id)
  return {
    id: p.id, category: p.category, title: p.title, body: p.body, area: p.area,
    author_name: p.anonymous ? '익명' : p.author_name, is_mine: !!me && p.author_id === me,
    comment_count: db.comments.filter((c) => c.post_id === p.id).length,
    like_count: p.seedLikes + likes.length, liked: likes.some((l) => l.user_id === me), created_at: p.created_at,
  }
}

export const demoBackend: Backend = {
  mode: 'demo',

  async currentUserId() { return db.session },
  onAuthChange(cb) { authListeners.add(cb); return () => authListeners.delete(cb) },
  async signUp(email, password) {
    if (db.accounts.some((a) => a.email === email)) throw new Error('이미 가입된 이메일이에요')
    const id = uid()
    db.accounts.push({ email, password, id })
    db.session = id
    save(); authListeners.forEach((l) => l(id))
    return { needsConfirm: false }
  },
  async signIn(email, password) {
    const a = db.accounts.find((x) => x.email === email && x.password === password)
    if (!a) throw new Error('이메일 또는 비밀번호가 맞지 않아요')
    db.session = a.id
    save(); authListeners.forEach((l) => l(a.id))
  },
  async signOut() {
    db.session = null
    save(); authListeners.forEach((l) => l(null))
  },

  async getProfile(id) { return db.profiles.find((p) => p.id === id) ?? null },
  async saveProfile(p) {
    db.profiles = [...db.profiles.filter((x) => x.id !== p.id), p]
    save()
  },
  async getMyHouse(me) {
    const m = db.members.find((x) => x.user_id === me)
    if (!m) return null
    const house = db.houses.find((h) => h.id === m.house_id)
    if (!house) return null
    const members: Member[] = db.members
      .filter((x) => x.house_id === house.id)
      .map((x) => ({ ...(db.profiles.find((p) => p.id === x.user_id) ?? { id: x.user_id, name: '룸메이트', area: '' }), joined_at: x.joined_at }))
    return { house, members }
  },
  async createHouse(name) { return makeHouse(name) },
  async joinHouse(code) {
    if (!/^[A-Z0-9]{6}$/.test(code.trim().toUpperCase())) throw new Error('초대 코드 6자리를 확인해주세요')
    // 데모: 어떤 코드든 '유진'의 집에 들어가요
    const h = makeHouse('우리 집')
    h.invite_code = code.trim().toUpperCase()
    save()
    return h
  },
  async leaveHouse(houseId) {
    db.members = db.members.filter((m) => m.house_id !== houseId)
    db.houses = db.houses.filter((h) => h.id !== houseId)
    db.events = db.events.filter((x) => x.house_id !== houseId)
    db.rules = db.rules.filter((x) => x.house_id !== houseId)
    db.task_checks = db.task_checks.filter((x) => x.house_id !== houseId)
    db.expenses = db.expenses.filter((x) => x.house_id !== houseId)
    save()
  },

  async loadHouseData(houseId) {
    db = load()
    return {
      events: db.events.filter((x) => x.house_id === houseId),
      rules: db.rules.filter((x) => x.house_id === houseId),
      checks: db.task_checks.filter((x) => x.house_id === houseId),
      expenses: db.expenses.filter((x) => x.house_id === houseId),
    }
  },
  async upsert(table, row) {
    const k = tableKey(table)
    const list = db[k] as unknown as { id: ID }[]
    const i = list.findIndex((x) => x.id === row.id)
    const isNew = i < 0
    if (isNew) list.push(row as never)
    else list[i] = { ...list[i], ...row }
    save()

    // ── 룸메이트 흉내 ──
    const me = db.session
    if (table === 'events' && isNew && (row as { author_id?: ID }).author_id === me) {
      later(4000, () => {
        const e = db.events.find((x) => x.id === row.id)
        if (e && !e.acked_by) { e.acked_by = MATE; e.acked_at = new Date().toISOString() }
      })
    }
    if (table === 'rules' && (row as Partial<Rule>).status === 'proposed' && (row as Partial<Rule>).proposed_by === me) {
      later(8000, () => {
        const r = db.rules.find((x) => x.id === row.id)
        if (r && r.status === 'proposed') {
          r.status = r.config.end ? 'ended' : 'active'; r.responded_at = new Date().toISOString(); r.updated_at = r.responded_at
          if (r.replaces) { const old = db.rules.find((x) => x.id === r.replaces); if (old) old.status = 'ended' }
        }
      })
    }
  },
  async remove(table, id) {
    const k = tableKey(table)
    const next = (db[k] as unknown as { id: ID }[]).filter((x) => x.id !== id)
    ;(db as unknown as Record<string, unknown>)[k] = next
    save()
  },
  subscribe(_houseId, onChange) {
    listeners.add(onChange)
    return () => listeners.delete(onChange)
  },

  async listPosts() { return db.posts.map(toPost).sort((a, b) => b.created_at.localeCompare(a.created_at)) },
  async getPost(id) { const p = db.posts.find((x) => x.id === id); return p ? toPost(p) : null },
  async listComments(postId): Promise<Comment[]> {
    return db.comments.filter((c) => c.post_id === postId).sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((c) => ({ id: c.id, post_id: c.post_id, author_name: c.anonymous ? '익명' : c.author_name, is_mine: c.author_id === db.session, body: c.body, created_at: c.created_at }))
  },
  async createPost(p) {
    const id = uid()
    db.posts.push({ id, author_id: db.session, seedLikes: 0, created_at: new Date().toISOString(), ...p })
    save()
    return id
  },
  async deletePost(id) {
    db.posts = db.posts.filter((p) => p.id !== id)
    db.comments = db.comments.filter((c) => c.post_id !== id)
    save()
  },
  async createComment(c) {
    db.comments.push({ id: uid(), author_id: db.session, created_at: new Date().toISOString(), ...c })
    save()
  },
  async toggleLike(postId, like) {
    const me = db.session!
    db.likes = db.likes.filter((l) => !(l.post_id === postId && l.user_id === me))
    if (like) db.likes.push({ post_id: postId, user_id: me })
    save()
  },
}

/** 가입 없이 바로 둘러보기: 데모 계정 + 지민 프로필 + 집까지 한 번에 */
export async function startQuickDemo() {
  const email = `demo-${Date.now()}@local`
  await demoBackend.signUp(email, 'demo')
  const me = db.session!
  await demoBackend.saveProfile({ id: me, name: '지민', area: '서울 마포구 망원동' })
  makeHouse('우리 집')
  authListeners.forEach((l) => l(me))
}

export function resetDemo() {
  db = fresh()
  save()
  authListeners.forEach((l) => l(null))
}
