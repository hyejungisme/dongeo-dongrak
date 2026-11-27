import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Avatar, Button, Empty, Sheet } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { RULE_TYPES, alternateNext, nameOf, nextMoneyDue, nextTurns, ruleSummary } from '../../lib/logic'
import { WEEK, shortLabel, slashLabel, weekday, won } from '../../lib/date'
import type { AlwaysConfig, MoneyConfig } from '../../lib/types'
import { ruleSentence } from './SheetHost'

export default function PromiseDetail() {
  const { id } = useParams()
  const app = useApp()
  const { data, uid: me, members, mate, today, openSheet } = app
  const nav = useNavigate()
  const [end, setEnd] = useState(false)
  const r = data.rules.find((x) => x.id === id)
  if (!r) return <div className="screen"><AppBar back title="약속" /><Empty title="약속을 찾을 수 없어요" /></div>
  const who = (x: string | null) => (x === me ? '나' : nameOf(members, x))
  const pending = data.rules.find((x) => x.status === 'proposed' && x.replaces === r.id)
  const turns = r.type === 'turn' ? nextTurns(r, today, members, 4) : []
  const c = r.config as MoneyConfig
  const recent = data.expenses.filter((e) => e.rule_id === r.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)

  return (
    <div className="screen">
      <AppBar back title="" />
      <main className="scroll pad stack-24" style={{ paddingTop: 8 }}>
        <div className="stack" style={{ gap: 8 }}>
          <span className="tag tag-mint" style={{ alignSelf: 'flex-start' }}>{RULE_TYPES.find((t) => t.type === r.type)?.group}</span>
          <h1 className="t-h1">{r.title}</h1>
          <p className="t-b1 muted">{ruleSentence(r)}</p>
        </div>

        <div className="card-gray stack" style={{ gap: 12 }}>
          <div className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">언제</span><span className="t-b1-m">{ruleSummary(r)}</span></div>
          <div className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">시작</span><span className="t-b1-m">{shortLabel((r.config as AlwaysConfig).start)}</span></div>
          <div className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">제안</span><span className="t-b1-m">{who(r.proposed_by)}</span></div>
          {r.type === 'money' && c.mode === 'fixed' && (
            <>
              {members.map((m) => <div key={m.id} className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">{who(m.id)} 몫</span><span className="t-b1-m">{won(c.amounts?.[m.id] ?? 0)}</span></div>)}
              {nextMoneyDue(c, today) && <div className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">다음에 낼 날</span><span className="t-b1-m">{shortLabel(nextMoneyDue(c, today)!)}</span></div>}
              {c.account && <div className="hstack" style={{ justifyContent: 'space-between', gap: 12 }}><span className="t-b2 muted">계좌</span><button className="t-b1-m mint" style={{ textAlign: 'right' }} onClick={async () => { try { await navigator.clipboard.writeText(c.account!); app.toast('계좌번호를 복사했어요') } catch { app.toast(c.account!) } }}>{c.account} <Icon name="copy" size={14} /></button></div>}
            </>
          )}
          {r.type === 'money' && c.mode === 'alternate' && (
            <div className="hstack" style={{ justifyContent: 'space-between' }}><span className="t-b2 muted">다음 차례</span><span className="t-b1-m">{who(alternateNext(r, data.expenses, members))}</span></div>
          )}
        </div>

        {turns.length > 0 && (
          <div>
            <p className="t-c1-m muted" style={{ marginBottom: 12 }}>앞으로의 차례</p>
            <div className="flow">
              {turns.map((f, i) => (
                <div key={f.date} className="hstack" style={{ gap: 4 }}>
                  <div className="flow-item"><Avatar label={f.who === me ? '나' : nameOf(members, f.who)} mine={f.who === me} size={30} />{f.date === today ? '오늘' : `${slashLabel(f.date)} ${WEEK[weekday(f.date)]}`}</div>
                  {i < turns.length - 1 && <Icon name="right" size={14} className="flow-arrow" />}
                </div>
              ))}
            </div>
          </div>
        )}

        {recent.length > 0 && (
          <div>
            <p className="t-c1-m muted" style={{ marginBottom: 4 }}>최근 기록</p>
            {recent.map((e) => <div key={e.id} className="row"><span className="row-text"><span className="t-b1-m">{e.title}</span><span className="t-b2 muted">{shortLabel(e.date)} · {who(e.payer_id)}</span></span><span className="t-b1-m">{won(e.amount)}</span></div>)}
          </div>
        )}

        {r.message && <div><p className="t-c1-m muted" style={{ marginBottom: 6 }}>처음 제안할 때 남긴 말</p><div className="card-gray t-b1 ink">“{r.message}”</div></div>}

        <div className="stack" style={{ paddingBottom: 24 }}>
          {pending ? (
            <div className="card-mint t-b2-m mint">변경 제안 '{pending.title}'이 {pending.proposed_by === me ? `${mate?.name ?? '룸메이트'}님 답을 기다리는 중` : '답을 기다려요'}이에요</div>
          ) : (
            <Button variant="secondary" onClick={() => openSheet({ type: 'propose', replaces: r })}>바꾸자고 제안하기</Button>
          )}
          <Button variant="ghost" onClick={() => setEnd(true)}>이 약속 그만하기</Button>
        </div>
      </main>

      <Sheet open={end} onClose={() => setEnd(false)} title="이 약속을 그만할까요?" footer={
        <>
          <Button variant="danger" onClick={async () => { await app.endRule(r); app.toast('약속을 그만했어요'); setEnd(false); nav('/promises', { replace: true }) }}>그만하기</Button>
          <Button variant="outline" onClick={() => setEnd(false)}>취소</Button>
        </>
      }>
        <p className="t-b1 ink">'{r.title}' 약속이 우리 약속 목록과 오늘 할 일에서 사라져요. {mate ? `${mate.name}님에게도 바로 반영돼요.` : ''}</p>
      </Sheet>
    </div>
  )
}
