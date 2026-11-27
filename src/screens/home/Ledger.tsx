import { useState } from 'react'
import { useApp } from '../../lib/store'
import { AppBar, Button, Empty, Sheet } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { ledger, nameOf } from '../../lib/logic'
import { fromISO, shortLabel, won } from '../../lib/date'
import type { Expense, MoneyConfig } from '../../lib/types'

export default function Ledger() {
  const app = useApp()
  const { data, uid: me, members, mate, today, openSheet } = app
  const [month, setMonth] = useState(today.slice(0, 7))
  const [del, setDel] = useState<Expense | null>(null)
  const L = ledger(data.expenses, data.rules, me!, members, month)
  const [y, m] = month.split('-').map(Number)
  const shift = (n: number) => { const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }
  const mateName = mate?.name ?? '룸메이트'
  const share = L.total ? Math.round((L.myPaid / L.total) * 100) : 0
  const ruleOf = (id: string | null) => data.rules.find((r) => r.id === id)
  const who = (id: string | null) => (id === me ? '나' : nameOf(members, id))

  return (
    <div className="screen">
      <AppBar back title="우리 집 장부" />
      <main className="scroll">
        <section className="section stack-16" style={{ paddingTop: 4 }}>
          <div className="hstack" style={{ justifyContent: 'space-between' }}>
            <button className="icon-btn" aria-label="이전 달" onClick={() => shift(-1)}><Icon name="left" size={18} /></button>
            <span className="t-b2-m muted">{y}년 {m}월 우리 집 돈</span>
            <button className="icon-btn" aria-label="다음 달" onClick={() => shift(1)} disabled={month >= today.slice(0, 7)} style={{ opacity: month >= today.slice(0, 7) ? 0.3 : 1 }}><Icon name="right" size={18} /></button>
          </div>
          <div>
            <h2 className="t-h1">함께 쓴 돈 {won(L.total)}</h2>
            <p className="t-b2 muted" style={{ marginTop: 4 }}>
              {L.myFixed > 0 ? `매달 내 몫 ${won(L.myFixed)}` : '각자 금액 약속 없음'}
              {L.alt.map((a) => ` · ${a.rule.title}은 ${a.next === me ? '내' : `${nameOf(members, a.next)}님`} 차례`).join('')}
            </p>
          </div>
          <div className="bar2"><i style={{ width: `${share}%` }} /></div>
          <div className="legend"><span>내가 낸 돈 {won(L.myPaid)}</span><span className="l2">{mateName}님이 낸 돈 {won(L.theirPaid)}</span></div>
          {L.settle !== 0 && mate && (
            <div className="card-mint t-b2-m mint">
              반반 나누는 지출 기준으로 {L.settle > 0 ? `${mateName}님이 나에게 ${won(L.settle)}` : `내가 ${mateName}님에게 ${won(-L.settle)}`}을 보내면 딱 맞아요
            </div>
          )}
          <Button onClick={() => openSheet({ type: 'expense' })}>지출 기록하기</Button>
        </section>
        <div className="band" />
        <section className="section">
          <h2 className="t-t2" style={{ marginBottom: 4 }}>{m}월에 함께 쓴 돈</h2>
          {L.list.length === 0 ? <Empty icon="receipt" title="이 달에 기록한 지출이 없어요" /> : L.list.map((e) => {
            const r = ruleOf(e.rule_id)
            const fixed = r && (r.config as MoneyConfig).mode === 'fixed'
            return (
              <button key={e.id} className="row" onClick={() => setDel(e)}>
                <span className={`icon-tile ${fixed ? 'tone-sky' : r ? 'tone-mint' : 'tone-lavender'}`}><Icon name={fixed ? 'home' : r ? 'cart' : 'receipt'} size={20} /></span>
                <span className="row-text">
                  <span className="t-b1-m">{e.title}</span>
                  <span className="t-c1 muted">{fromISO(e.date).getMonth() + 1}월 {fromISO(e.date).getDate()}일 · {e.payer_id === me ? '내가' : `${who(e.payer_id)}님이`} 냄 · {r ? `${r.title}${fixed ? ' 각자' : ' 번갈아'}` : '반반'}</span>
                </span>
                <span className="t-b1-m">{won(e.amount)}</span>
              </button>
            )
          })}
        </section>
        <div className="band" />
        <section className="section"><div className="card-gray t-b2 ink">내는 방식은 '우리 약속'의 함께 내는 돈 약속을 따라요. 약속에 없는 지출은 반반으로 계산해요.</div></section>
      </main>

      <Sheet open={!!del} onClose={() => setDel(null)} title="지출 기록" footer={
        <>
          <Button variant="danger" onClick={async () => { if (del) { await app.removeRow('expenses', del.id); app.toast('기록을 지웠어요') } setDel(null) }}>기록 지우기</Button>
          <Button variant="outline" onClick={() => setDel(null)}>닫기</Button>
        </>
      }>
        {del && (
          <div className="stack" style={{ gap: 8 }}>
            <h3 className="t-h2">{won(del.amount)}</h3>
            <p className="t-b1-m">{del.title}</p>
            <p className="t-b2 muted">{shortLabel(del.date)} · {del.payer_id === me ? '내가' : `${who(del.payer_id)}님이`} 냈어요 · 기록: {who(del.created_by)}</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
