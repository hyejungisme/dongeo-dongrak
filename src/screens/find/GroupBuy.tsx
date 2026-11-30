import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Avatar, Button, Chip, Empty, Sheet, TabBar } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { GROUP_BUYS, closesAt, discount, joinedList, remaining, saveJoined, type GroupBuy, type Joined } from '../../data/groupbuys'
import { won } from '../../lib/date'
import { alternateNext, nameOf } from '../../lib/logic'
import type { MoneyConfig } from '../../lib/types'

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t) }, [ms])
  return now
}

export function GbCard({ g, now }: { g: GroupBuy; now: Date }) {
  const nav = useNavigate()
  return (
    <button className="gb-card" onClick={() => nav(`/find/groupbuy/${g.id}`)}>
      <div className="gb-thumb" style={{ background: g.tone }}>
        <span aria-hidden="true">{g.emoji}</span>
        <span className="gb-timer">{remaining(g, now)}</span>
      </div>
      <div className="gb-title">{g.title}</div>
      <div className="gb-price"><b>{discount(g)}%</b>{won(g.price)}</div>
      <div className="t-c1 muted">{g.joined}/{g.goal}명 참여</div>
    </button>
  )
}

const CATS = ['전체', '마감 임박', '생활용품', '식품·건강', '주방'] as const

export function GroupBuyList() {
  const [sp, setSp] = useSearchParams()
  const cat = (sp.get('cat') ?? '전체') as (typeof CATS)[number]
  const now = useNow()
  const list = GROUP_BUYS
    .filter((g) => cat === '전체' || (cat === '마감 임박' ? closesAt(g, now).getTime() - now.getTime() < 24 * 3600000 : g.category === cat))
    .sort((a, b) => closesAt(a, now).getTime() - closesAt(b, now).getTime())
  return (
    <div className="screen">
      <AppBar back title="공동구매" />
      <div className="chips-scroll" style={{ paddingBottom: 12 }}>
        {CATS.map((c) => <Chip key={c} on={cat === c} onClick={() => setSp(c === '전체' ? {} : { cat: c }, { replace: true })}>{c}</Chip>)}
      </div>
      <main className="scroll pad">
        {list.length === 0 ? <Empty icon="cart" title="이 분류에는 진행 중인 공동구매가 없어요" /> : <div className="gb-list">{list.map((g) => <GbCard key={g.id} g={g} now={now} />)}</div>}
        <p className="t-c1 muted center" style={{ marginTop: 24 }}>시연용 공동구매예요 · 실제 결제는 되지 않아요</p>
      </main>
      <TabBar />
    </div>
  )
}

export function GroupBuyDetail() {
  const { id } = useParams()
  const g = GROUP_BUYS.find((x) => x.id === id)
  const app = useApp()
  const { data, members, uid: me, mate, today } = app
  const nav = useNavigate()
  const now = useNow()
  const [joinedInfo, setJoinedInfo] = useState<Joined | null>(() => joinedList()[id ?? ''] ?? null)
  const joined = joinedInfo?.qty ?? 0
  const [sheet, setSheet] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [qty, setQty] = useState(1)
  const [toLedger, setToLedger] = useState(true)
  if (!g) return <div className="screen"><AppBar back title="공동구매" /><Empty title="상품을 찾을 수 없어요" /></div>

  const livingRule = data.rules.find((r) => r.status === 'active' && r.type === 'money' && (r.config as MoneyConfig).mode === 'alternate')
  const next = livingRule ? alternateNext(livingRule, data.expenses, members) : null
  const count = g.joined + (joined ? 1 : 0)
  const names = ['서', '하', '지', '민', '도', '윤', '준', '아']

  const join = async () => {
    let expenseId: string | null = null
    if (toLedger && g.living && livingRule) {
      expenseId = await app.addExpense({ title: g.title, amount: g.price * qty, date: today, rule_id: livingRule.id, payer_id: me! })
    }
    const info = { qty, expenseId }
    saveJoined(g.id, info)
    setJoinedInfo(info)
    setSheet(false)
    app.toast(expenseId ? '참여했어요 · 장부에도 기록했어요' : '참여했어요 · 인원이 모이면 알려드릴게요')
  }

  const cancel = async () => {
    if (joinedInfo?.expenseId) await app.removeRow('expenses', joinedInfo.expenseId)
    saveJoined(g.id, null)
    setJoinedInfo(null)
    setCancelOpen(false)
    app.toast(joinedInfo?.expenseId ? '참여를 취소했어요 · 장부 기록도 지웠어요' : '참여를 취소했어요')
  }

  return (
    <div className="screen screen-gray">
      <div style={{ background: g.tone, position: 'relative', paddingTop: 'env(safe-area-inset-top)' }}>
        <button className="icon-btn" aria-label="뒤로" style={{ position: 'absolute', top: 'calc(env(safe-area-inset-top) + 12px)', left: 12, background: 'var(--color-white)' }} onClick={() => nav(-1)}><Icon name="left" size={22} /></button>
        <div style={{ height: 300, display: 'grid', placeItems: 'center', fontSize: 120 }} aria-hidden="true">{g.emoji}</div>
        <span className="gb-timer" style={{ left: 20, bottom: 16, fontSize: 13, padding: '5px 10px', borderRadius: 999 }}>{remaining(g, now)}</span>
      </div>
      <main className="scroll" style={{ paddingBottom: 'calc(96px + env(safe-area-inset-bottom))' }}>
        <section className="section stack" style={{ gap: 6 }}>
          <h1 className="t-h2">{g.title}</h1>
          <div className="hstack"><span className="t-h2 orange">{discount(g)}%</span><span className="t-h2">{won(g.price)}</span><span className="t-b2 muted-2" style={{ textDecoration: 'line-through' }}>{won(g.original)}</span></div>
        </section>
        <div className="pad stack" style={{ gap: 12 }}>
          <div className="card stack" style={{ gap: 12 }}>
            <div className="hstack">
              <span className="hstack" style={{ gap: 0 }}>{names.slice(0, Math.min(5, count)).map((n, i) => <span key={i} style={{ marginLeft: i ? -6 : 0 }}><Avatar label={n} size={26} /></span>)}</span>
              <span className="t-b1-m">{count}/{g.goal}명 참여 · {Math.max(0, g.goal - count)}자리 남았어요</span>
            </div>
            <div className="progress"><i style={{ width: `${Math.min(100, (count / g.goal) * 100)}%` }} /></div>
            <p className="t-b2 muted">인원이 모이면 결제가 진행돼요. 마감까지 모이지 않으면 자동으로 취소돼요.</p>
          </div>
          {g.living && livingRule && mate && (
            <div className="card-info stack" style={{ gap: 4 }}>
              <span className="t-c1-m mint">함께 사는 룸메이트와</span>
              <span className="t-b1-m">{mate.name}님과 번갈아 사는 {livingRule.title}이에요</span>
              <span className="t-b2 ink">이번엔 {next === me ? '내' : `${nameOf(members, next)}님`} 차례 · 참여하면 '{livingRule.title} 번갈아 사기'에 기록돼요</span>
            </div>
          )}
          <div className="card stack" style={{ gap: 10 }}>
            <div className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">구성</span><span className="t-b1-m">{g.unit}</span></div>
            <div className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">마감</span><span className="t-b1-m">{closesAt(g, now).getMonth() + 1}월 {closesAt(g, now).getDate()}일 {closesAt(g, now).getHours()}시 {closesAt(g, now).getMinutes()}분</span></div>
            <div className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">받는 곳</span><span className="t-b1-m">우리 집 · {app.profile?.area?.split(' ').slice(-1)[0] || '우리 동네'}</span></div>
            <p className="t-b2 ink">{g.desc}</p>
          </div>
          <p className="t-c1 muted center">시연용 공동구매예요 · 실제 결제는 되지 않아요</p>
        </div>
      </main>
      <div className="bottom-cta">
        <div><div className="t-c1 muted">{joined ? `${joined}개 참여 중` : '1개'}</div><div className="t-t2">{won(g.price * (joined || 1))}</div></div>
        <div className="grow">{joined ? (
          <div className="hstack" style={{ gap: 8 }}>
            <div className="btn btn-secondary btn-full" role="status" style={{ cursor: 'default' }}><Icon name="check" size={18} />참여 중 · {count}/{g.goal}명</div>
            <button className="btn btn-ghost hit" style={{ flex: 'none', padding: '0 8px' }} onClick={() => setCancelOpen(true)}>취소</button>
          </div>
        ) : <Button onClick={() => setSheet(true)}>참여하기</Button>}</div>
      </div>

      <Sheet open={cancelOpen} onClose={() => setCancelOpen(false)} title="참여를 취소할까요?" footer={
        <>
          <Button variant="danger" onClick={cancel}>참여 취소</Button>
          <Button variant="outline" onClick={() => setCancelOpen(false)}>계속 참여</Button>
        </>
      }>
        <p className="t-b1 ink">{joinedInfo?.expenseId ? '우리 집 장부에 기록된 지출도 함께 지워져요.' : '자리가 다시 다른 이웃에게 열려요.'}</p>
      </Sheet>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="참여하기" footer={<Button onClick={join}>{won(g.price * qty)} 참여하기</Button>}>
        <div className="stack-16">
          <div className="hstack" style={{ justifyContent: 'space-between' }}>
            <span className="t-b1-m">{g.title}</span>
            <span className="hstack" style={{ gap: 12 }}>
              <button className="icon-btn icon-btn-soft" aria-label="빼기" onClick={() => setQty(Math.max(1, qty - 1))}><Icon name="minus" size={16} /></button>
              <span className="t-t2">{qty}</span>
              <button className="icon-btn icon-btn-soft" aria-label="더하기" onClick={() => setQty(Math.min(5, qty + 1))}><Icon name="plus" size={16} /></button>
            </span>
          </div>
          {g.living && livingRule && (
            <button className="hstack" onClick={() => setToLedger(!toLedger)} style={{ textAlign: 'left' }}>
              <span className={`check ${toLedger ? 'check-on' : ''}`}><Icon name="check" size={14} stroke={3} /></span>
              <span className="t-b2 ink">우리 집 장부에 '{livingRule.title}' 지출로 기록하기</span>
            </button>
          )}
          <div className="demo-note"><Icon name="info" size={16} />시연용이라 실제 결제·배송은 되지 않아요.</div>
        </div>
      </Sheet>
    </div>
  )
}
