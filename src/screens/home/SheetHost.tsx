import { useState } from 'react'
import { useApp } from '../../lib/store'
import { Avatar, Button, Chip, Field, Segmented, Sheet } from '../../components/ui'
import { MiniEvent } from '../../components/cards'
import { Icon } from '../../components/Icon'
import AnnounceSheet, { WhenPicker } from './Announce'
import ProposeSheet from './Propose'
import { RULE_TYPES, alternateNext, eventPhase, isSettle, nameOf, ruleSummary, sortEvents } from '../../lib/logic'
import { longLabel, shortLabel, won } from '../../lib/date'
import type { Expense, ID, MoneyConfig, Rule } from '../../lib/types'

export default function SheetHost() {
  const { sheet, closeSheet } = useApp()
  if (!sheet) return null
  switch (sheet.type) {
    case 'announce': return <AnnounceSheet key="a" date={sheet.date} onClose={closeSheet} />
    case 'propose': return <ProposeSheet key="p" preset={sheet.preset} replaces={sheet.replaces} counterTo={sheet.counterTo} editOf={sheet.editOf} ending={sheet.ending} onClose={closeSheet} />
    case 'respond': return <RespondSheet rule={sheet.rule} onClose={closeSheet} />
    case 'expense': return <ExpenseSheet ruleId={sheet.ruleId} edit={sheet.edit} onClose={closeSheet} />
    case 'todayAll': return <TodayAllSheet date={sheet.date} onClose={closeSheet} />
  }
}

function TodayAllSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const app = useApp()
  const { data, uid: me, members, today } = app
  const [showPast, setShowPast] = useState(false)
  const all = sortEvents(data.events.filter((e) => e.date === date), today)
  const past = all.filter((e) => eventPhase(e, today) === '지난')
  const list = all.filter((e) => eventPhase(e, today) !== '지난')
  return (
    <Sheet open onClose={onClose} title={date === today ? '오늘 일정' : longLabel(date)}>
      <p className="t-b2 muted" style={{ marginTop: -4, marginBottom: 16 }}>{longLabel(date)} · 일정 {all.length}개</p>
      <div className="stack">
        {list.map((e) => <MiniEvent key={e.id} e={e} me={me!} members={members} today={today} onAck={() => app.ackEvent(e)} />)}
      </div>
      {past.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <button className="more-btn" onClick={() => setShowPast(!showPast)} aria-expanded={showPast}>
            지난 일정 {past.length}개 <Icon name="down" size={14} style={{ transform: showPast ? 'rotate(180deg)' : undefined }} />
          </button>
          {showPast && (
            <div className="stack" style={{ marginTop: 10, opacity: 0.6 }}>
              {past.map((e) => <MiniEvent key={e.id} e={e} me={me!} members={members} today={today} onAck={() => app.ackEvent(e)} />)}
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}

export function ruleSentence(r: Rule): string {
  if (r.type === 'always') { const w = (r.config as { when: string }).when; return `${w === '항상' ? '언제나' : w} 함께 지켜요` }
  if (r.type === 'turn') return `${ruleSummary(r)} 해요`
  const c = r.config as MoneyConfig
  return c.mode === 'fixed' ? `매달 ${c.day}일, 각자 정한 금액만큼 내요` : '필요할 때마다 번갈아 내요'
}

function RespondSheet({ rule, onClose }: { rule: Rule; onClose: () => void }) {
  const app = useApp()
  const { members, data, uid: me } = app
  const [busy, setBusy] = useState(false)
  const from = nameOf(members, rule.proposed_by)
  const old = rule.replaces ? data.rules.find((r) => r.id === rule.replaces) : null
  const ending = !!rule.config.end
  const typeLabel = RULE_TYPES.find((t) => t.type === rule.type)?.group ?? ''
  const c = rule.config as MoneyConfig
  const kind = ending ? '그만하자는 제안' : old ? '변경 제안' : '제안'
  const accept = async () => {
    setBusy(true)
    try {
      await app.accept(rule)
      app.toast(ending ? '약속을 그만했어요' : old ? '약속이 바뀌었어요 · 우리 약속에서 볼 수 있어요' : '약속이 정해졌어요 · 우리 약속에서 볼 수 있어요')
      onClose()
    } finally { setBusy(false) }
  }
  return (
    <Sheet open onClose={onClose} title={`${from}님의 ${kind}`} footer={
      <>
        <Button onClick={accept} disabled={busy}>{ending ? '그만해요' : '좋아요'}</Button>
        {ending ? (
          <Button variant="outline" onClick={async () => { await app.cancelProposal(rule); app.toast(`약속을 계속 지켜요 · ${from}님에게 알렸어요`); onClose() }}>계속 지켜요</Button>
        ) : (
          <Button variant="outline" onClick={() => app.openSheet({ type: 'propose', counterTo: rule })}>다른 안 제안</Button>
        )}
      </>
    }>
      <div className="stack-16">
        <div className="hstack"><Avatar label={from} size={26} /><span className="t-b2 muted">{shortLabel(rule.created_at.slice(0, 10))}에 보냈어요</span></div>
        <h3 className="t-t1">{ending ? `'${rule.title}' 그만하기` : rule.title}</h3>
        <div className="wrap"><span className="tag">{typeLabel}</span><span className="tag">{ruleSummary(rule)}</span></div>
        {rule.message && <div className="card-gray t-b1 ink">“{rule.message}”</div>}
        {old && !ending && <div className="card-peach"><span className="t-c1-m orange-ink">바뀌는 약속</span><p className="t-b1-m" style={{ marginTop: 4 }}>{old.title} · {ruleSummary(old)}</p></div>}
        <div>
          <p className="t-b2 muted">{ending ? '좋다고 하면' : '이 약속이 정해지면'}</p>
          <p className="t-b1-m" style={{ marginTop: 4 }}>{ending ? '우리 약속과 오늘 지킬 약속에서 사라져요' : ruleSentence(rule)}</p>
          {!ending && rule.type === 'money' && c.mode === 'fixed' && <p className="t-b2 ink" style={{ marginTop: 4 }}>내 몫 {won(c.amounts?.[me!] ?? 0)} · 정한 날에 '오늘 지킬 약속'으로 알려줘요</p>}
        </div>
      </div>
    </Sheet>
  )
}

function ExpenseSheet({ ruleId, edit, onClose }: { ruleId?: ID | null; edit?: Expense; onClose: () => void }) {
  const app = useApp()
  const { data, uid: me, members, mate, today } = app
  const moneyRules = data.rules.filter((r) => r.status === 'active' && r.type === 'money')
  const [amount, setAmount] = useState(edit ? String(edit.amount) : '')
  const [title, setTitle] = useState(edit?.title ?? '')
  const [date, setDate] = useState(edit?.date ?? today)
  const [rid, setRid] = useState<ID | null>(edit ? edit.rule_id : ruleId ?? moneyRules.find((r) => (r.config as MoneyConfig).mode === 'alternate')?.id ?? null)
  const [payer, setPayer] = useState<ID>(edit?.payer_id ?? me!)
  const [busy, setBusy] = useState(false)
  const mateName = mate?.name ?? '룸메이트'
  const rule = moneyRules.find((r) => r.id === rid) ?? null
  const n = Number(amount) || 0
  const others = data.expenses.filter((e) => e.id !== edit?.id && !isSettle(e))

  let info = ''
  if (rule && (rule.config as MoneyConfig).mode === 'alternate') {
    const next = alternateNext(rule, others, members)
    const who = (id: ID | null) => (id === me ? '내' : `${nameOf(members, id)}님`)
    const other = payer === me ? mate?.id ?? null : me
    info = next === payer
      ? `이번엔 ${who(payer)} 차례였어요 · 다음은 ${who(other)} 차례예요`
      : `원래 ${who(next)} 차례였지만 ${payer === me ? '내가' : `${mateName}님이`} 냈어요 · 다음은 ${who(other)} 차례예요`
  } else if (!rule && mate) {
    info = n ? `반반 나눠요 · ${payer === me ? `${mateName}님이 ${won(Math.round(n / 2))}을 보내주면 돼요` : `${mateName}님에게 ${won(Math.round(n / 2))}을 보내면 돼요`}` : '약속에 없는 지출은 반반 나눠요'
  }

  const submit = async () => {
    setBusy(true)
    try {
      const row = { title: title.trim() || rule?.title || '함께 쓴 돈', amount: n, date, rule_id: rid, payer_id: payer }
      if (edit) { await app.mutate('expenses', { ...edit, ...row }); app.toast('지출을 고쳤어요') }
      else { await app.addExpense(row); app.toast('지출을 기록했어요') }
      onClose()
    } finally { setBusy(false) }
  }

  return (
    <Sheet open onClose={onClose} title={edit ? '지출 고치기' : '지출 기록'} tall
      footHint={!n ? '금액을 적어주세요' : undefined}
      footer={<Button onClick={submit} disabled={!n || busy}>{edit ? '고치기' : '기록하기'}</Button>}>
      <div className="stack-24">
        <Field label="금액">
          <div className="amount-wrap">
            <input className="input-line num" autoFocus={!edit} inputMode="numeric" placeholder="0" value={n ? n.toLocaleString('ko-KR') : ''} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 9))} />
            <span>원</span>
          </div>
        </Field>
        <Field label="내용">
          <input className="input" maxLength={30} placeholder="예: 휴지·세제" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <WhenPicker date={date} setDate={setDate} today={today} label="언제 썼나요?" past />
        <Field label="어떤 약속의 지출인가요?">
          <div className="wrap">
            {moneyRules.map((r) => <Chip key={r.id} on={rid === r.id} onClick={() => setRid(r.id)}>{r.title} {(r.config as MoneyConfig).mode === 'alternate' ? '번갈아' : ''}</Chip>)}
            <Chip on={rid === null} onClick={() => setRid(null)}>기타 · 반반</Chip>
          </div>
        </Field>
        {mate && (
          <Field label="누가 냈나요?">
            <Segmented options={[{ value: me!, label: '내가 냈어요' }, { value: mate.id, label: `${mateName}님이 냈어요` }]} value={payer} onChange={setPayer} />
          </Field>
        )}
        {info && <div className="card-info t-b2-m"><Icon name="info" size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{info}</div>}
      </div>
    </Sheet>
  )
}
