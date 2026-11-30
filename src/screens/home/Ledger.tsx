import { useState } from 'react'
import { useApp } from '../../lib/store'
import { AppBar, Button, Empty, Sheet } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { SETTLE_PREFIX, isSettle, ledger, nameOf } from '../../lib/logic'
import { fromISO, shortLabel, toISO, won } from '../../lib/date'
import type { Expense, MoneyConfig } from '../../lib/types'

export default function Ledger() {
  const app = useApp()
  const { data, uid: me, members, mate, today, openSheet } = app
  const [month, setMonth] = useState(today.slice(0, 7))
  const [sel, setSel] = useState<Expense | null>(null)
  const [settleOpen, setSettleOpen] = useState(false)
  const L = ledger(data.expenses, data.rules, me!, members, month)
  const [y, m] = month.split('-').map(Number)
  const shift = (n: number) => { const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }
  const isThisMonth = month === today.slice(0, 7)
  const mateName = mate?.name ?? '룸메이트'
  const share = L.total ? Math.round((L.myPaid / L.total) * 100) : 0
  const ruleOf = (id: string | null) => data.rules.find((r) => r.id === id)
  const who = (id: string | null) => (id === me ? '나' : nameOf(members, id))
  const paidBy = (id: string | null) => (id === me ? '내가' : `${who(id)}님이`)
  const iOwe = L.settle < 0
  const owe = Math.abs(L.settle)

  const fixedLine = L.fixedRules.map((r) => `${r.title} 각자 ${won((r.config as MoneyConfig).amounts?.[me!] ?? 0)}`)
  const altLine = L.alt.map((a) => `${a.rule.title} 다음: ${who(a.next)}`)

  const recordSettle = async () => {
    // 지난 달을 보고 있으면 그 달 마지막 날로 기록해요
    const date = isThisMonth ? today : toISO(new Date(y, m, 0))
    await app.addExpense({ title: `${SETTLE_PREFIX}정산`, amount: owe, date, rule_id: null, payer_id: iOwe ? me! : mate!.id })
    setSettleOpen(false)
    app.toast(iOwe ? `${mateName}님에게 보낸 걸로 기록했어요` : `${mateName}님에게 받은 걸로 기록했어요`)
  }

  return (
    <div className="screen">
      <AppBar back title="우리 집 장부" />
      <main className="scroll">
        <section className="section stack-16" style={{ paddingTop: 4 }}>
          <div className="hstack" style={{ justifyContent: 'space-between' }}>
            <button className="icon-btn" aria-label="이전 달" onClick={() => shift(-1)}><Icon name="left" size={20} /></button>
            <span className="t-t1">{y !== Number(today.slice(0, 4)) ? `${y}년 ` : ''}{m}월</span>
            <button className="icon-btn" aria-label="다음 달" onClick={() => shift(1)} disabled={isThisMonth} style={{ opacity: isThisMonth ? 0.3 : 1 }}><Icon name="right" size={20} /></button>
          </div>
          <div>
            <p className="t-b2 muted">함께 쓴 돈</p>
            <h2 className="t-h1">{won(L.total)}</h2>
            {(fixedLine.length > 0 || altLine.length > 0) && <p className="t-b2 muted" style={{ marginTop: 4 }}>{[...fixedLine, ...altLine].join(' · ')}</p>}
          </div>
          <div className="bar2" aria-hidden="true"><i style={{ width: `${share}%` }} /></div>
          <div className="legend"><span>내가 낸 돈 {won(L.myPaid)}</span><span className="l2">{mateName}님이 낸 돈 {won(L.theirPaid)}</span></div>
          {mate && (L.settle !== 0 ? (
            <div className="card-info stack" style={{ gap: 10 }}>
              <p className="t-b2-m">반반 나누는 지출 기준으로 {iOwe ? `내가 ${mateName}님에게` : `${mateName}님이 나에게`} <b>{won(owe)}</b>을 보내면 딱 맞아요</p>
              <Button small variant="outline" onClick={() => setSettleOpen(true)}>{iOwe ? '보냈어요' : '받았어요'}</Button>
            </div>
          ) : L.splitTotal > 0 || L.transfers.length > 0 ? (
            <div className="card-gray t-b2-m ink"><Icon name="check" size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{m}월 정산이 맞아요</div>
          ) : null)}
          <Button onClick={() => openSheet({ type: 'expense' })}><Icon name="plus" size={18} />지출 기록하기</Button>
        </section>
        <div className="band" />
        <section className="section">
          <h2 className="t-t2" style={{ marginBottom: 4 }}>{m}월에 함께 쓴 돈</h2>
          {L.list.length === 0 ? <Empty icon="receipt" title="이 달에 기록한 지출이 없어요" /> : L.list.map((e) => {
            const r = ruleOf(e.rule_id)
            const fixed = r && (r.config as MoneyConfig).mode === 'fixed'
            return (
              <button key={e.id} className="row" onClick={() => setSel(e)}>
                <span className={`icon-tile ${fixed ? 'tone-sky' : r ? 'tone-mint' : 'tone-lavender'}`}><Icon name={fixed ? 'home' : r ? 'cart' : 'receipt'} size={20} /></span>
                <span className="row-text">
                  <span className="t-b1-m">{e.title}</span>
                  <span className="t-c1 muted">{fromISO(e.date).getMonth() + 1}월 {fromISO(e.date).getDate()}일 · {paidBy(e.payer_id)} 냄 · {r ? `${r.title}${fixed ? ' 각자' : ' 번갈아'}` : '반반'}</span>
                </span>
                <span className="t-b1-m">{won(e.amount)}</span>
              </button>
            )
          })}
          {L.transfers.length > 0 && (
            <>
              <h3 className="t-b2-m muted" style={{ marginTop: 16 }}>정산 기록</h3>
              {L.transfers.map((e) => (
                <button key={e.id} className="row" onClick={() => setSel(e)}>
                  <span className="icon-tile tone-gray"><Icon name="swap" size={20} /></span>
                  <span className="row-text">
                    <span className="t-b1-m">{e.payer_id === me ? `${mateName}님에게 보냄` : `${mateName}님에게 받음`}</span>
                    <span className="t-c1 muted">{shortLabel(e.date)}</span>
                  </span>
                  <span className="t-b1-m">{won(e.amount)}</span>
                </button>
              ))}
            </>
          )}
        </section>
        <div className="band" />
        <section className="section"><div className="card-gray t-b2 ink">내는 방식은 '우리 약속'의 함께 내는 돈 약속을 따라요. 약속에 없는 지출은 반반으로 계산해요.</div></section>
      </main>

      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel && isSettle(sel) ? '정산 기록' : '지출 기록'} footer={
        <>
          <Button variant="danger" onClick={async () => { if (sel) { const e = sel; await app.removeRow('expenses', e.id); app.toast('기록을 지웠어요', { action: { label: '되돌리기', run: () => { app.mutate('expenses', e); app.toast('되돌렸어요') } } }) } setSel(null) }}>지우기</Button>
          {sel && !isSettle(sel)
            ? <Button variant="outline" onClick={() => { const e = sel; setSel(null); openSheet({ type: 'expense', edit: e }) }}>고치기</Button>
            : <Button variant="outline" onClick={() => setSel(null)}>닫기</Button>}
        </>
      }>
        {sel && (
          <div className="stack" style={{ gap: 8 }}>
            <h3 className="t-h2">{won(sel.amount)}</h3>
            <p className="t-b1-m">{isSettle(sel) ? (sel.payer_id === me ? `${mateName}님에게 보낸 정산` : `${mateName}님에게 받은 정산`) : sel.title}</p>
            <p className="t-b2 muted">{shortLabel(sel.date)} · {paidBy(sel.payer_id)} {isSettle(sel) ? '보냈어요' : '냈어요'} · 기록: {who(sel.created_by)}</p>
          </div>
        )}
      </Sheet>

      <Sheet open={settleOpen} onClose={() => setSettleOpen(false)} title={iOwe ? `${mateName}님에게 보냈나요?` : `${mateName}님에게 받았나요?`} footer={
        <>
          <Button onClick={recordSettle}>{won(owe)} {iOwe ? '보냈어요' : '받았어요'}</Button>
          <Button variant="outline" onClick={() => setSettleOpen(false)}>아직이에요</Button>
        </>
      }>
        <p className="t-b1 ink">정산 기록으로 남기면 {m}월 정산 금액이 0원이 돼요. {mateName}님 장부에도 바로 보여요.</p>
      </Sheet>
    </div>
  )
}
