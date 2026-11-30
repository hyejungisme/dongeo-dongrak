import { useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Avatar, Button, Empty } from '../../components/ui'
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
  const r = data.rules.find((x) => x.id === id)
  if (!r || (r.status !== 'active' && r.status !== 'ended')) return <div className="screen"><AppBar back title="약속" /><Empty title="약속을 찾을 수 없어요" desc="지워졌거나 주소가 잘못됐어요" action={<Button small full={false} variant="outline" onClick={() => nav('/promises', { replace: true })}>우리 약속 보기</Button>} /></div>
  const who = (x: string | null) => (x === me ? '나' : nameOf(members, x))
  const pending = data.rules.find((x) => x.status === 'proposed' && x.replaces === r.id)
  const pendingEnd = !!pending?.config.end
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
              {c.account && <div className="hstack" style={{ justifyContent: 'space-between', gap: 12 }}><span className="t-b2 muted">계좌</span><button className="t-b1-m mint" style={{ textAlign: 'right' }} onClick={async () => { try { await navigator.clipboard.writeText(c.account!); app.toast('계좌번호를 복사했어요') } catch { app.toast(`복사하지 못했어요 · ${c.account}`, { tone: 'info' }) } }}>{c.account} <Icon name="copy" size={14} /></button></div>}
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

        {r.status === 'ended' && <div className="card-gray t-b2-m ink">둘이 합의해서 그만한 약속이에요</div>}
        {r.status === 'active' && <div className="stack" style={{ paddingBottom: 24 }}>
          {pending ? (
            <button className="banner" onClick={() => (pending.proposed_by === me ? nav('/promises') : openSheet({ type: 'respond', rule: pending }))}>
              <span className="grow t-b2-m">{pendingEnd ? '그만하자는 제안' : `변경 제안 '${pending.title}'`}이 {pending.proposed_by === me ? `${mate?.name ?? '룸메이트'}님 답을 기다리는 중이에요` : '내 답을 기다려요'}</span>
              <Icon name="right" size={18} className="muted-2" />
            </button>
          ) : (
            <Button variant="secondary" onClick={() => openSheet({ type: 'propose', replaces: r })}>바꾸자고 제안하기</Button>
          )}
          {!pending && <Button variant="ghost" onClick={() => openSheet({ type: 'propose', ending: r })}>그만하자고 제안하기</Button>}
        </div>}
      </main>

    </div>
  )
}
