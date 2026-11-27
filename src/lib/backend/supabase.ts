import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Backend } from './types'
import type { Comment, House, HouseData, ID, Member, Post } from '../types'

/** Supabase 모드: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 가 있으면 켜져요 */

const KOR_ERR: [RegExp, string][] = [
  [/Invalid login credentials/i, '이메일 또는 비밀번호가 맞지 않아요'],
  [/User already registered/i, '이미 가입된 이메일이에요'],
  [/Password should be at least/i, '비밀번호는 6자 이상이어야 해요'],
  [/Email not confirmed/i, '메일함에서 인증 링크를 먼저 눌러주세요'],
  [/invalid_code|not found/i, '초대 코드를 다시 확인해주세요'],
  [/house_full/i, '이미 두 명이 함께 살고 있는 집이에요'],
  [/already_in_house/i, '이미 다른 집에 들어가 있어요'],
  [/rate limit/i, '잠시 후 다시 시도해주세요'],
]

function fail(e: { message: string } | null): never {
  const msg = e?.message ?? '알 수 없는 오류'
  const hit = KOR_ERR.find(([re]) => re.test(msg))
  throw new Error(hit ? hit[1] : msg)
}

export function createSupabaseBackend(url: string, key: string): Backend {
  const sb: SupabaseClient = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })

  return {
    mode: 'supabase',

    async currentUserId() {
      const { data } = await sb.auth.getSession()
      return data.session?.user.id ?? null
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, s) => cb(s?.user.id ?? null))
      return () => data.subscription.unsubscribe()
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
      if (error) fail(error)
      return { needsConfirm: !data.session }
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (error) fail(error)
    },
    async signOut() {
      await sb.auth.signOut()
    },

    async getProfile(id) {
      const { data, error } = await sb.from('profiles').select('id,name,area').eq('id', id).maybeSingle()
      if (error) fail(error)
      return data
    },
    async saveProfile(p) {
      const { error } = await sb.from('profiles').upsert(p)
      if (error) fail(error)
    },
    async getMyHouse(me) {
      const { data: m, error } = await sb.from('house_members').select('house_id').eq('user_id', me).limit(1).maybeSingle()
      if (error) fail(error)
      if (!m) return null
      const { data: house, error: e2 } = await sb.from('houses').select('id,name,invite_code').eq('id', m.house_id).single()
      if (e2) fail(e2)
      const { data: rows, error: e3 } = await sb.from('house_members').select('user_id,joined_at').eq('house_id', m.house_id)
      if (e3) fail(e3)
      const ids = (rows ?? []).map((r) => r.user_id as ID)
      const { data: profs, error: e4 } = await sb.from('profiles').select('id,name,area').in('id', ids)
      if (e4) fail(e4)
      const members: Member[] = (rows ?? []).map((r) => {
        const p = (profs ?? []).find((x) => x.id === r.user_id)
        return { id: r.user_id, name: p?.name || '룸메이트', area: p?.area ?? '', joined_at: r.joined_at }
      })
      return { house: house as House, members }
    },
    async createHouse(name) {
      const { data, error } = await sb.rpc('create_house', { p_name: name || '우리 집' })
      if (error) fail(error)
      return data as House
    },
    async joinHouse(code) {
      const { data, error } = await sb.rpc('join_house', { p_code: code.trim().toUpperCase() })
      if (error) fail(error)
      return data as House
    },
    async leaveHouse(houseId) {
      const me = (await sb.auth.getUser()).data.user?.id
      const { error } = await sb.from('house_members').delete().eq('house_id', houseId).eq('user_id', me!)
      if (error) fail(error)
    },

    async loadHouseData(houseId): Promise<HouseData> {
      const [ev, ru, ch, ex] = await Promise.all([
        sb.from('events').select('*').eq('house_id', houseId),
        sb.from('rules').select('*').eq('house_id', houseId),
        sb.from('task_checks').select('*').eq('house_id', houseId),
        sb.from('expenses').select('*').eq('house_id', houseId),
      ])
      for (const r of [ev, ru, ch, ex]) if (r.error) fail(r.error)
      return { events: ev.data ?? [], rules: ru.data ?? [], checks: ch.data ?? [], expenses: ex.data ?? [] }
    },
    async upsert(table, row) {
      const { error } = await sb.from(table).upsert(row)
      if (error) fail(error)
    },
    async remove(table, id) {
      const { error } = await sb.from(table).delete().eq('id', id)
      if (error) fail(error)
    },
    subscribe(houseId, onChange) {
      let t: ReturnType<typeof setTimeout> | undefined
      const ping = () => { clearTimeout(t); t = setTimeout(onChange, 150) }
      const ch = sb.channel(`house-${houseId}`)
      for (const table of ['events', 'rules', 'task_checks', 'expenses', 'house_members']) {
        ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `house_id=eq.${houseId}` }, ping)
      }
      ch.subscribe()
      const onFocus = () => document.visibilityState === 'visible' && ping()
      document.addEventListener('visibilitychange', onFocus)
      return () => { sb.removeChannel(ch); document.removeEventListener('visibilitychange', onFocus) }
    },

    async listPosts() {
      const { data, error } = await sb.from('post_feed').select('*').order('created_at', { ascending: false }).limit(200)
      if (error) fail(error)
      return (data ?? []) as Post[]
    },
    async getPost(id) {
      const { data, error } = await sb.from('post_feed').select('*').eq('id', id).maybeSingle()
      if (error) fail(error)
      return data as Post | null
    },
    async listComments(postId) {
      const { data, error } = await sb.from('comment_feed').select('*').eq('post_id', postId).order('created_at')
      if (error) fail(error)
      return (data ?? []) as Comment[]
    },
    async createPost(p) {
      const { data, error } = await sb.from('posts').insert(p).select('id').single()
      if (error) fail(error)
      return data.id as ID
    },
    async deletePost(id) {
      const { error } = await sb.from('posts').delete().eq('id', id)
      if (error) fail(error)
    },
    async createComment(c) {
      const { error } = await sb.from('comments').insert(c)
      if (error) fail(error)
    },
    async toggleLike(postId, like) {
      const me = (await sb.auth.getUser()).data.user?.id
      const q = like
        ? sb.from('post_likes').insert({ post_id: postId, user_id: me })
        : sb.from('post_likes').delete().eq('post_id', postId).eq('user_id', me!)
      const { error } = await q
      if (error && !/duplicate/i.test(error.message)) fail(error)
    },
  }
}
