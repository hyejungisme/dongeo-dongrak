import type { Comment, House, HouseData, HouseTable, ID, Member, Post, PostCategory, Profile } from '../types'

export interface Backend {
  mode: 'demo' | 'supabase'

  /* 계정 */
  currentUserId(): Promise<ID | null>
  onAuthChange(cb: (uid: ID | null) => void): () => void
  signUp(email: string, password: string): Promise<{ needsConfirm: boolean }>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>

  /* 프로필 · 집 */
  getProfile(uid: ID): Promise<Profile | null>
  saveProfile(p: Profile): Promise<void>
  getMyHouse(uid: ID): Promise<{ house: House; members: Member[] } | null>
  createHouse(name: string): Promise<House>
  joinHouse(code: string): Promise<House>
  leaveHouse(houseId: ID): Promise<void>

  /* 우리 집 데이터 */
  loadHouseData(houseId: ID): Promise<HouseData>
  upsert(table: HouseTable, row: { id: ID } & Record<string, unknown>): Promise<void>
  remove(table: HouseTable, id: ID): Promise<void>
  subscribe(houseId: ID, onChange: () => void): () => void

  /* 커뮤니티 */
  listPosts(): Promise<Post[]>
  getPost(id: ID): Promise<Post | null>
  listComments(postId: ID): Promise<Comment[]>
  createPost(p: { category: PostCategory; title: string; body: string; anonymous: boolean; author_name: string; area: string | null }): Promise<ID>
  deletePost(id: ID): Promise<void>
  createComment(c: { post_id: ID; body: string; anonymous: boolean; author_name: string }): Promise<void>
  toggleLike(postId: ID, like: boolean): Promise<void>
}
