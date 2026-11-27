import type { Expense, HouseEvent, ID, Rule, TaskCheck } from '../lib/types'
import { addDays, uid, weekday } from '../lib/date'

/** 데모 모드에서 쓰는 예시 데이터 — 오늘 날짜를 기준으로 만들어져요 */
export function seedHouseData(houseId: ID, me: ID, mate: ID, today: string) {
  const now = new Date().toISOString()
  const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString()
  const ev = (p: Partial<HouseEvent>): HouseEvent => ({
    id: uid(), house_id: houseId, author_id: mate, kind: 'etc', date: today, hour: null, duration: null,
    guests: null, title: null, note: null, acked_by: null, acked_at: null, created_at: ago(90), ...p,
  })
  const events: HouseEvent[] = [
    ev({ kind: 'home', duration: '하루 종일', note: '낮엔 조용히 부탁해요', acked_by: me, acked_at: ago(60) }),
    ev({ author_id: me, kind: 'etc', title: '오후에 외출해요', hour: 14, duration: '2~3시간', note: '오후엔 유진님 혼자 있어요', acked_by: mate, acked_at: ago(30) }),
    ev({ kind: 'guest', hour: 19, duration: '2~3시간', guests: 2, note: '저녁 동안 거실을 함께 써요', created_at: ago(20) }),
    ev({ kind: 'late', date: addDays(today, 1), hour: 23, note: '늦게 문 여는 소리가 날 수 있어요' }),
    ev({ author_id: me, kind: 'guest', date: addDays(today, 2), hour: 18, duration: '2~3시간', guests: 1, note: '저녁 같이 먹어요', acked_by: mate, acked_at: ago(10) }),
    ev({ kind: 'home', date: addDays(today, 3), duration: '하루 종일', note: '화상회의가 있어서 오전엔 조용히 부탁해요' }),
    ev({ kind: 'etc', date: addDays(today, 5), title: '본가에 다녀와요', duration: '하루 종일', note: '밤에 혼자 있어요' }),
  ]

  const rule = (p: Partial<Rule>): Rule => ({
    id: uid(), house_id: houseId, type: 'always', title: '', status: 'active', proposed_by: mate, message: null,
    config: { start: addDays(today, -60), when: '항상' }, replaces: null, responded_at: ago(60 * 24 * 30),
    created_at: ago(60 * 24 * 40), updated_at: ago(60 * 24 * 30), ...p,
  })
  const wd = weekday(today)
  const start = addDays(today, -56)
  const rules: Rule[] = [
    rule({ type: 'turn', title: '분리수거 내놓기', proposed_by: me, config: { start, repeat: 'weekly', weekdays: [wd, (wd + 3) % 7], rotate: 'each', first: me } }),
    rule({ type: 'turn', title: '화장실 청소', config: { start, repeat: 'weekly', weekdays: [6], rotate: 'each', first: mate } }),
    rule({ type: 'turn', title: '설거지', config: { start, repeat: 'daily', weekdays: [], rotate: 'each', first: mate } }),
    rule({ type: 'always', title: '밤 11시 이후 이어폰 쓰기', config: { start, when: '매일 밤' } }),
    rule({ type: 'always', title: '욕실 쓴 뒤 환기하기', proposed_by: me, config: { start, when: '욕실 쓸 때마다' } }),
    rule({ type: 'always', title: '손님이 오면 하루 전에 알리기', config: { start, when: '손님 올 때' } }),
    rule({
      type: 'money', title: '관리비', proposed_by: me,
      config: { start, mode: 'fixed', day: Number(today.slice(8, 10)), amounts: { [me]: 64000, [mate]: 64000 }, first: null, account: '카카오뱅크 3333-01-2345678 (관리사무소)' },
    }),
    rule({ type: 'money', title: '생필품', config: { start, mode: 'alternate', day: null, amounts: {}, first: me, account: null } }),
    // 유진님이 보낸 제안 — 내가 답할 차례
    rule({
      type: 'always', title: '밤 12시 이후 세탁기 돌리지 않기', status: 'proposed', proposed_by: mate,
      message: '밤에 세탁기 소리가 방까지 울려서요!', config: { start: today, when: '매일 밤' }, responded_at: null,
      created_at: ago(60 * 5), updated_at: ago(60 * 5),
    }),
  ]
  const dish = rules[2]
  rules.push(rule({
    type: 'always', title: '설거지는 다음 날 오전까지 하기', status: 'proposed', proposed_by: me, replaces: dish.id,
    message: '퇴근이 늦는 날이 많아서 다음 날 오전까지 해도 괜찮을까요?', config: { start: today, when: '매일' }, responded_at: null,
    created_at: ago(60 * 26), updated_at: ago(60 * 26),
  }))

  const living = rules.find((r) => r.title === '생필품')!
  const ex = (p: Partial<Expense>): Expense => ({
    id: uid(), house_id: houseId, payer_id: me, rule_id: null, title: '', amount: 0, date: today, created_by: me, created_at: now, ...p,
  })
  const thisMonth = today.slice(0, 8)
  const d = (n: number) => `${thisMonth}${String(Math.max(1, Math.min(n, Number(today.slice(8, 10))))).padStart(2, '0')}`
  const expenses: Expense[] = [
    ex({ title: '장보기', amount: 37600, payer_id: mate, created_by: mate, rule_id: living.id, date: d(3), created_at: ago(60 * 24 * 9) }),
    ex({ title: '휴지·세제', amount: 24800, payer_id: me, rule_id: living.id, date: d(6), created_at: ago(60 * 24 * 5) }),
    ex({ title: '인터넷 요금', amount: 33000, payer_id: mate, created_by: mate, date: d(8), created_at: ago(60 * 24 * 3) }),
  ]
  const checks: TaskCheck[] = []
  return { events, rules, expenses, checks }
}

export const SEED_POSTS = [
  { category: '동거 고민', title: '룸메한테 설거지 얘기, 어떻게 꺼내요?', body: '같이 산 지 3개월 됐는데 설거지를 거의 제가 해요. 말 꺼내면 분위기가 어색해질까 봐 계속 미루게 되네요.\n\n규칙을 정하자고 하면 제가 예민해 보일까요? 다들 처음에 어떻게 이야기하셨는지 궁금해요.', author_name: '익명', likes: 41, hoursAgo: 2,
    comments: [['자취 3년차', "저는 '우리 같이 정하자'로 시작했어요. 누가 잘못했다는 얘기 말고 앞으로의 규칙으로요."], ['망원동 자취러', '앱에서 약속으로 제안하니까 훨씬 덜 어색하더라고요!']] },
  { category: '정산·돈', title: '공과금 정산 다들 어떻게 하세요?', body: '관리비랑 인터넷은 반반인데 전기세는 재택하는 쪽이 더 내야 할지 고민이에요.', author_name: '익명', likes: 32, hoursAgo: 5,
    comments: [['재택러', '저희는 재택 많은 달엔 제가 만 원 더 내기로 했어요.']] },
  { category: '자취 꿀팁', title: '원룸 습기 잡는 법 정리했어요', body: '제습제 위치, 환기 시간, 빨래 건조까지 한 번에 정리했어요.\n\n1. 제습제는 옷장 아래쪽에\n2. 샤워 후 30분 환기\n3. 빨래는 선풍기랑 같이', author_name: '망원동 자취러', likes: 57, hoursAgo: 26,
    comments: [['익명', '샤워 후 환기 꿀팁 감사해요!']] },
  { category: '동거 고민', title: '친구랑 같이 살아보니 좋은 점·힘든 점', body: '좋은 점: 외롭지 않아요. 힘든 점: 생활 리듬이 다르면 생각보다 힘들어요. 처음에 소리, 손님, 청소 세 가지는 꼭 정하고 시작하세요.', author_name: '익명', likes: 24, hoursAgo: 30, comments: [] },
  { category: '질문', title: '손님 자고 가는 거 몇 번까지 괜찮으세요?', body: '룸메 애인이 주 2~3회 자고 가는데 이 정도면 얘기해도 될까요?', author_name: '익명', likes: 18, hoursAgo: 50,
    comments: [['연남동', '미리 알려주기만 해도 훨씬 낫더라고요. 횟수 정하는 것도 좋아요.']] },
] as const
