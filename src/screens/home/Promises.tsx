import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Button, Empty, Sheet, TabBar } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { RULE_TYPES, alternateNext, nameOf, nextMoneyDue, nextTurns, ruleSummary } from '../../lib/logic'
import { WEEK, relativeLabel, weekday } from '../../lib/date'
import type { MoneyConfig, Rule } from '../../lib/types'

export default function Promises() {
  const app = useApp()
  const { data, uid: me, members, mate, today, openSheet } = app
  const nav = useNavigate()
  const [cancel, setCancel] = useState<Rule | null>(null)
  const sent = data.rules.filter((r) => r.status === 'proposed' && r.proposed_by === me)
  const received = data.rules.filter((r) => r.status === 'proposed' && r.proposed_by !== me)
  const active = data.rules.filter((r) => r.status === 'active')
  const mateName = mate?.name ?? '룸메이트'
  const who = (id: string | null) => (id === me ? '나' : nameOf(members, id))

  const rightOf = (r: Rule): string => {
    if (r.type === 'turn') {
      const n = nextTurns(r, today, members, 1)[0]
      if (!n) return ''
      const d = n.date === today ? `${WEEK[weekday(n.date)]}(오늘)` : relativeLabel(n.date, today).replace(/^\d+월 /, '')
      return `다음: ${d} ${who(n.who)}`
    }
    if (r.type === 'always') return '늘'
    const c = r.config as MoneyConfig
    if (c.mode === 'fixed') { const d = nextMoneyDue(c, today); return d ? `다음: ${relativeLabel(d, today)}` : '' }
    return `다음: ${who(alternateNext(r, data.expenses, members))}`
  }

  return (
    <div className="screen screen-gray">
      <AppBar back title="우리 약속" />
      <main className="scroll scroll-fab">
        {(sent.length > 0 || received.length > 0) && (
          <section className="proposal-zone">
            <div className="pz-head">
              <Icon name="sparkle" size={18} />
              <h2 className="t-t2">진행 중인 제안</h2>
              <span className="pz-count">{received.length + sent.length}</span>
            </div>
            <p className="t-c1 pz-sub">아직 약속이 아니에요 · 둘 다 좋다고 하면 아래 ‘함께 정한 약속’으로 옮겨져요</p>
            {received.length > 0 && (
              <>
                <p className="pz-label">받은 제안 · 내가 답할 차례</p>
                {received.map((r) => (
                  <button key={r.id} className="pz-card pz-received" onClick={() => openSheet({ type: 'respond', rule: r })}>
                    <span className="row-text"><span className="t-c1-m pz-kicker">{nameOf(members, r.proposed_by)}님이 답을 기다려요{r.config.end ? ' · 그만하자는 제안' : r.replaces ? ' · 변경 제안' : ''}</span><span className="t-b1-m">{r.title}</span></span>
                    <span className="pz-cta">답하기</span>
                  </button>
                ))}
              </>
            )}
            {sent.length > 0 && (
              <>
                <p className="pz-label">보낸 제안 · 답 기다리는 중</p>
                {sent.map((r) => (
                  <button key={r.id} className="pz-card" onClick={() => setCancel(r)}>
                    <span className="row-text"><span className="t-c1 muted">{mate ? `${mateName}님 답 기다리는 중` : '룸메이트가 들어오면 보여요'}{r.config.end ? ' · 그만하자는 제안' : r.replaces ? ' · 변경 제안' : ''}</span><span className="t-b1-m">{r.title}</span></span>
                    <Icon name="right" size={18} className="muted-2" />
                  </button>
                ))}
              </>
            )}
          </section>
        )}

        <section style={{ padding: '20px var(--space-gutter)' }}>
          <h2 className="t-t2" style={{ marginBottom: 12 }}>함께 정한 약속</h2>
          {active.length === 0 && <div className="group"><Empty icon="list" title="아직 정한 약속이 없어요" desc="분리수거 차례, 밤 소음, 관리비처럼 함께 정할 것을 제안해보세요" /></div>}
          {RULE_TYPES.map((t) => {
            const list = active.filter((r) => r.type === t.type)
            if (!list.length) return null
            return (
              <div key={t.type} style={{ marginBottom: 20 }}>
                <p className="t-c1-m muted" style={{ margin: '0 4px 8px' }}>{t.group}</p>
                <div className="group">
                  {list.map((r) => (
                    <button key={r.id} className="row" onClick={() => nav(`/promises/${r.id}`)}>
                      <span className="row-text"><span className="t-b1-m">{r.title}</span><span className="t-b2 muted">{ruleSummary(r)}</span></span>
                      <span className="t-b2-m ink">{rightOf(r)}</span>
                      <Icon name="right" size={18} className="muted-2" />
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </section>
      </main>
      <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 430, bottom: 'calc(64px + 12px + env(safe-area-inset-bottom))', padding: '0 20px', zIndex: 25 }}>
        <Button onClick={() => openSheet({ type: 'propose' })}><Icon name="plus" size={18} stroke={2.6} />새 약속 제안하기</Button>
      </div>
      <TabBar />

      <Sheet open={!!cancel} onClose={() => setCancel(null)} title="보낸 제안" footer={
        <>
          <Button variant="danger" onClick={async () => { if (cancel) { await app.cancelProposal(cancel); app.toast('제안을 취소했어요') } setCancel(null) }}>제안 취소</Button>
          {cancel && !cancel.config.end
            ? <Button variant="outline" onClick={() => { const r = cancel; setCancel(null); openSheet({ type: 'propose', editOf: r }) }}>고치기</Button>
            : <Button variant="outline" onClick={() => setCancel(null)}>그대로 두기</Button>}
        </>
      }>
        {cancel && (
          <div className="stack-16">
            <h3 className="t-t1">{cancel.title}</h3>
            <div className="wrap"><span className="tag">{RULE_TYPES.find((t) => t.type === cancel.type)?.group}</span><span className="tag">{ruleSummary(cancel)}</span></div>
            {cancel.message && <div className="card-gray t-b1 ink">“{cancel.message}”</div>}
            <p className="t-b2 muted">고치면 {mateName}님에게 고친 내용으로 보여요. 취소하면 {mateName}님 화면에서도 사라져요.</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
