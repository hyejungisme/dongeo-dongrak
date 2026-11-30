export type ID = string

export interface Profile {
  id: ID
  name: string
  area: string
}

export interface House {
  id: ID
  name: string
  invite_code: string
}

export interface Member extends Profile {
  joined_at: string
}

/** 이벤트 알리기 — 나에게 영향을 주는 예외 일정 */
export type EventKind = 'guest' | 'late' | 'home' | 'etc'

export interface HouseEvent {
  id: ID
  house_id: ID
  author_id: ID
  kind: EventKind
  date: string // YYYY-MM-DD
  hour: number | null // 0~23, 대략적인 시각
  duration: string | null // '1시간쯤' | '2~3시간' | '반나절' | '하루 종일'
  guests: number | null
  title: string | null // 기타일 때 직접 입력
  note: string | null
  acked_by: ID | null
  acked_at: string | null
  created_at: string
}

/** 약속 */
export type RuleType = 'turn' | 'always' | 'money'
export type RuleStatus = 'active' | 'proposed' | 'declined' | 'cancelled' | 'ended'

/** 모든 약속 설정에 공통: end=true 이면 '이 약속 그만하자'는 제안이에요 */
interface ConfigBase { end?: boolean }

export interface TurnConfig extends ConfigBase {
  start: string // YYYY-MM-DD
  repeat: 'daily' | 'weekly'
  weekdays: number[] // 0=일 … 6=토 (weekly)
  rotate: 'each' | 'week' // 할 때마다 / 주마다 교대
  first: ID
}

export interface AlwaysConfig extends ConfigBase {
  start: string
  when: string // '항상', '매일 밤' …
}

export interface MoneyConfig extends ConfigBase {
  start: string
  mode: 'alternate' | 'fixed'
  day: number | null // fixed: 매달 n일
  amounts: Record<ID, number> // fixed
  first: ID | null // alternate
  account: string | null
}

export type RuleConfig = TurnConfig | AlwaysConfig | MoneyConfig

export interface Rule {
  id: ID
  house_id: ID
  type: RuleType
  title: string
  status: RuleStatus
  proposed_by: ID
  message: string | null // 상대에게 남길 말 / 왜 필요한지
  config: RuleConfig
  replaces: ID | null // 변경 제안일 때 바뀌는 약속
  responded_at: string | null
  created_at: string
  updated_at: string
}

export interface TaskCheck {
  id: ID
  house_id: ID
  rule_id: ID
  date: string
  user_id: ID
  expense_id: ID | null
  created_at: string
}

export interface Expense {
  id: ID
  house_id: ID
  payer_id: ID
  rule_id: ID | null
  title: string
  amount: number
  date: string
  created_by: ID
  created_at: string
}

export interface HouseData {
  events: HouseEvent[]
  rules: Rule[]
  checks: TaskCheck[]
  expenses: Expense[]
}

export type HouseTable = 'events' | 'rules' | 'task_checks' | 'expenses'

/** 커뮤니티 */
export type PostCategory = '동거 고민' | '자취 꿀팁' | '정산·돈' | '질문'

export interface Post {
  id: ID
  category: PostCategory
  title: string
  body: string
  area: string | null
  author_name: string
  is_mine: boolean
  comment_count: number
  like_count: number
  liked: boolean
  created_at: string
}

export interface Comment {
  id: ID
  post_id: ID
  author_name: string
  is_mine: boolean
  body: string
  created_at: string
}
