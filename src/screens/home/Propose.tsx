import { useState } from 'react'
import { useApp } from '../../lib/store'
import { Avatar, Button, Chip, Field, Segmented, Sheet, cx } from '../../components/ui'
import { Calendar } from '../../components/cards'
import { Icon } from '../../components/Icon'
import { RULE_TYPES, memberOrder, nextTurns, ruleSummary, weekdaysLabel } from '../../lib/logic'
import { WEEK, fromISO, shortLabel, slashLabel, weekday, won } from '../../lib/date'
import type { AlwaysConfig, ID, MoneyConfig, Rule, RuleType, TurnConfig } from '../../lib/types'

const ALWAYS_WHEN = ['항상', '매일 밤', '평일 아침', '주말', '손님 올 때']

export default function ProposeSheet({ preset, replaces, counterTo, editOf, ending, onClose }: { preset?: Partial<Rule>; replaces?: Rule; counterTo?: Rule; editOf?: Rule; ending?: Rule; onClose: () => void }) {
  const app = useApp()
  const { today, uid: me, members, mate } = app
  const base = editOf ?? counterTo ?? replaces ?? ending ?? preset
  const mateName = mate?.name ?? '룸메이트'
  const meId = me!
  const mateId = mate?.id ?? meId

  const [step, setStep] = useState(ending ? 3 : base?.type ? 2 : 1)
  const [dayHint, setDayHint] = useState(false)
  const [type, setType] = useState<RuleType | null>(base?.type ?? null)
  const [title, setTitle] = useState(base?.title ?? '')
  const [message, setMessage] = useState(counterTo || ending ? '' : base?.message ?? '')
  const [calOpen, setCalOpen] = useState(false)

  const bc = base?.config as Partial<TurnConfig & AlwaysConfig & MoneyConfig> | undefined
  const [start, setStart] = useState<string>(bc?.start && bc.start > today ? bc.start : today)
  // 차례
  const [repeat, setRepeat] = useState<'daily' | 'weekly'>(bc?.repeat ?? 'weekly')
  const [weekdays, setWeekdays] = useState<number[]>(bc?.weekdays?.length ? bc.weekdays : [weekday(today)])
  const [rotate, setRotate] = useState<'each' | 'week'>(bc?.rotate ?? 'each')
  const [first, setFirst] = useState<ID>(bc?.first ?? meId)
  // 늘
  const [when, setWhen] = useState(bc?.when ?? '항상')
  // 돈
  const [mode, setMode] = useState<'alternate' | 'fixed'>(bc?.mode ?? 'fixed')
  const [amounts, setAmounts] = useState<Record<ID, string>>(() => {
    const a = bc?.amounts ?? {}
    return { [meId]: a[meId] ? String(a[meId]) : '', [mateId]: a[mateId] ? String(a[mateId]) : '' }
  })
  const [account, setAccount] = useState(bc?.account ?? '')
  const [busy, setBusy] = useState(false)

  const total = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0)
  const config = (): Rule['config'] => {
    if (type === 'turn') return { start, repeat, weekdays: repeat === 'weekly' ? weekdays : [], rotate, first } satisfies TurnConfig
    if (type === 'always') return { start, when } satisfies AlwaysConfig
    const nums: Record<ID, number> = {}
    for (const [k, v] of Object.entries(amounts)) nums[k] = Number(v) || 0
    return { start, mode, day: mode === 'fixed' ? fromISO(start).getDate() : null, amounts: mode === 'fixed' ? nums : {}, first: mode === 'alternate' ? first : null, account: account.trim() || null } satisfies MoneyConfig
  }
  const draft: Rule | null = type ? {
    id: 'draft', house_id: '', type, title: title.trim(), status: 'proposed', proposed_by: meId, message: message.trim() || null,
    config: config(), replaces: null, responded_at: null, created_at: '', updated_at: '',
  } : null

  const step2Missing = !title.trim() ? '약속 이름을 적어주세요'
    : type === 'turn' && repeat === 'weekly' && weekdays.length === 0 ? '요일을 하나 이상 골라주세요'
    : type === 'money' && mode === 'fixed' && total === 0 ? '각자 낼 금액을 적어주세요' : null
  const step2Valid = !step2Missing
  const toggleDay = (i: number) => {
    if (weekdays.includes(i)) {
      if (weekdays.length === 1) { setDayHint(true); return } // 마지막 요일은 끌 수 없어요
      setWeekdays(weekdays.filter((x) => x !== i))
    } else setWeekdays([...weekdays, i].sort())
    setDayHint(false)
  }

  const submit = async () => {
    setBusy(true)
    try {
      if (ending) {
        await app.propose({ type: ending.type, title: ending.title, message: message.trim() || null, config: { ...ending.config, end: true }, replaces: ending.id })
        app.toast(mate ? `${mateName}님께 그만하자고 제안했어요` : '제안을 저장했어요')
      } else if (draft) {
        await app.propose({ type: draft.type, title: draft.title, message: draft.message, config: draft.config, replaces: editOf ? editOf.replaces : counterTo?.replaces ?? replaces?.id ?? null }, counterTo, editOf)
        app.toast(editOf ? '제안을 고쳤어요' : mate ? `${mateName}님께 제안했어요` : '제안을 저장했어요')
      }
      onClose()
    } finally { setBusy(false) }
  }

  /* 그만하자는 제안: 확인 한 화면 */
  if (ending) {
    return (
      <Sheet open onClose={onClose} title="그만하자고 제안할까요?" footer={
        <div className="stack grow" style={{ gap: 8 }}>
          <Button onClick={submit} disabled={busy}>{mate ? `${mateName}님께 제안하기` : '제안 저장하기'}</Button>
          <p className="t-c1 muted center">{mate ? `${mateName}님이 좋다고 하면 약속이 끝나요` : '룸메이트가 들어오면 바로 볼 수 있어요'}</p>
        </div>
      }>
        <div className="stack-24">
          <div className="card-gray stack" style={{ gap: 8 }}>
            <div className="t-c1 muted">그만할 약속</div>
            <div className="t-b1-m">{ending.title}</div>
            <div className="t-b2 muted">{ruleSummary(ending)}</div>
          </div>
          <Field label={`${mateName}님에게 남길 말 (선택)`}>
            <input className="input" maxLength={60} placeholder="예: 요즘은 각자 하는 게 더 편할 것 같아요" value={message} onChange={(e) => setMessage(e.target.value)} />
          </Field>
        </div>
      </Sheet>
    )
  }

  /* 1단계: 어떤 약속인가요? */
  if (step === 1) {
    return (
      <Sheet open onClose={onClose} title="어떤 약속인가요?" progress={[1, 3]}
        footHint={!type ? '약속 종류를 골라주세요' : undefined}
        footer={<Button disabled={!type} onClick={() => setStep(2)}>다음</Button>}>
        <div className="stack">
          {RULE_TYPES.map((t) => (
            <button key={t.type} className={cx('option', type === t.type && 'option-on')} onClick={() => setType(t.type)}>
              <span className="row-text"><span className="t-t2">{t.title}</span><span className="t-b2 muted">{t.ex}</span></span>
              <span className="radio" />
            </button>
          ))}
        </div>
      </Sheet>
    )
  }

  const startLabel = (() => {
    if (type === 'turn') return { main: `${shortLabel(start)}부터`, sub: repeat === 'daily' ? '매일' : weekdays.length ? `매주 ${weekdaysLabel(weekdays)}요일` : '요일을 골라주세요' }
    if (type === 'always') return { main: start === today ? '오늘부터' : `${shortLabel(start)}부터`, sub: when }
    return { main: `${shortLabel(start)}부터`, sub: mode === 'fixed' ? `매달 ${fromISO(start).getDate()}일 · 각자 정한 금액` : '필요할 때마다 번갈아' }
  })()

  /* 2단계: 어떻게 할까요? */
  if (step === 2 && type) {
    return (
      <Sheet open onClose={onClose} onBack={replaces ? undefined : () => setStep(1)} title={type === 'money' ? '어떻게 낼까요?' : '어떻게 할까요?'} progress={[2, 3]} tall
        footHint={step2Missing ?? undefined}
        footer={<Button disabled={!step2Valid} onClick={() => setStep(3)}>다음</Button>}>
        <div className="stack-24">
          {(replaces || counterTo) && (
            <div className="card-gray t-b2 ink">{counterTo ? `${mateName}님 제안: ${counterTo.title}` : `지금 약속: ${replaces!.title} · ${ruleSummary(replaces!)}`}</div>
          )}
          <Field label="약속 이름">
            <input className="input" maxLength={30} placeholder={type === 'turn' ? '예: 냉장고 정리 번갈아 하기' : type === 'always' ? '예: 밤 11시 이후 이어폰 쓰기' : '예: 인터넷 요금'} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>

          {type === 'money' && (
            <Field label="내는 방식">
              <div className="hstack" style={{ gap: 8 }}>
                {([['alternate', 'swap', '번갈아 내기'], ['fixed', 'coins', '각자 금액']] as const).map(([v, ic, l]) => (
                  <button key={v} className={cx('option', mode === v && 'option-on')} style={{ flexDirection: 'column', gap: 6, padding: 16 }} onClick={() => setMode(v)}>
                    <Icon name={ic} size={22} className={mode === v ? 'mint' : 'muted-2'} /><span className="t-b1-m">{l}</span>
                  </button>
                ))}
              </div>
              <span className="field-hint t-c1">{mode === 'fixed' ? '정해진 날마다 각자 정한 금액만큼 내요' : '살 때마다 번갈아 내요 · 장부에 기록하면 다음 차례를 알려줘요'}</span>
            </Field>
          )}

          {type === 'money' && mode === 'fixed' && (
            <Field label="각자 낼 금액">
              {[meId, ...(mate ? [mateId] : [])].map((id) => (
                <div key={id} className="money-row">
                  <Avatar label={id === meId ? '나' : mateName} mine={id === meId} size={36} />
                  <span className="t-b1-m" style={{ width: 48 }}>{id === meId ? '나' : mateName}</span>
                  <label className="money-input">
                    <input inputMode="numeric" placeholder="0" value={amounts[id] ? Number(amounts[id]).toLocaleString('ko-KR') : ''} onChange={(e) => setAmounts({ ...amounts, [id]: e.target.value.replace(/\D/g, '').slice(0, 9) })} />
                    <span className="muted">원</span>
                  </label>
                </div>
              ))}
              <div className="hstack" style={{ justifyContent: 'space-between', marginTop: 4 }}><span className="t-b2 muted">합계</span><span className="t-t1 mint">{won(total)}</span></div>
            </Field>
          )}

          <Field label={type === 'always' ? '언제 지키나요?' : type === 'money' ? (mode === 'fixed' ? '언제 내나요?' : '언제부터') : '언제'}>
            <button className="picker-row" onClick={() => setCalOpen(true)}>
              <span className="icon-tile"><Icon name="calendar" size={20} /></span>
              <span className="row-text"><span className="t-b1-m">{startLabel.main}</span><span className="t-c1 muted">{startLabel.sub}</span></span>
              <Icon name="right" size={18} className="muted-2" />
            </button>
          </Field>

          {type === 'turn' && (
            <>
              <Field label="얼마나 자주">
                <Segmented options={[{ value: 'weekly', label: '요일마다' }, { value: 'daily', label: '매일' }]} value={repeat} onChange={setRepeat} />
                {repeat === 'weekly' && (
                  <>
                    <div className="wrap">{WEEK.map((w, i) => <Chip key={w} on={weekdays.includes(i)} onClick={() => toggleDay(i)}>{w}</Chip>)}</div>
                    <span className={cx('field-hint t-c1', dayHint && 'orange-ink')}>{dayHint ? '요일은 하나 이상 있어야 해요 · 다른 요일을 먼저 고른 뒤 꺼주세요' : '여러 요일을 고를 수 있어요'}</span>
                  </>
                )}
              </Field>
              <Field label="어떻게 번갈아 할까요?">
                <Segmented options={[{ value: 'each', label: '할 때마다' }, { value: 'week', label: '주마다' }]} value={rotate} onChange={setRotate} />
              </Field>
            </>
          )}

          {type === 'always' && (
            <Field label="어떤 때">
              <div className="wrap">{ALWAYS_WHEN.map((w) => <Chip key={w} on={when === w} onClick={() => setWhen(w)}>{w}</Chip>)}</div>
            </Field>
          )}

          {(type === 'turn' || (type === 'money' && mode === 'alternate')) && mate && (
            <Field label={type === 'turn' ? '누가 먼저 할까요?' : '누가 먼저 낼까요?'}>
              <div className="who">
                {[meId, mateId].map((id) => (
                  <button key={id} className={cx(first === id && 'on')} onClick={() => setFirst(id)}>
                    <Avatar label={id === meId ? '나' : mateName} mine={id === meId} size={48} />{id === meId ? '나' : mateName}
                  </button>
                ))}
              </div>
            </Field>
          )}

          {type === 'money' && mode === 'fixed' && (
            <Field label="보낼 계좌 (선택)" hint="오늘 지킬 약속에서 '계좌 복사'로 바로 복사할 수 있어요">
              <input className="input" placeholder="예: 카카오뱅크 3333-01-1234567" value={account} onChange={(e) => setAccount(e.target.value)} />
            </Field>
          )}

          {type === 'always' && (
            <Field label="왜 필요한지 남기기 (선택)">
              <input className="input" maxLength={60} placeholder="예: 갑자기 손님이 오면 당황스러워서요" value={message} onChange={(e) => setMessage(e.target.value)} />
            </Field>
          )}
        </div>

        <Sheet open={calOpen} onClose={() => setCalOpen(false)} title={type === 'money' && mode === 'fixed' ? '매달 며칠에 낼까요?' : '언제부터 할까요?'}
          footer={<Button onClick={() => setCalOpen(false)}>{shortLabel(start)} 선택</Button>}>
          <Calendar value={start} onChange={setStart} min={today} />
          {type === 'turn' && repeat === 'weekly' && !weekdays.includes(weekday(start)) && (
            <p className="t-c1 muted center" style={{ marginTop: 8 }}>시작일 이후 처음 오는 {weekdaysLabel(weekdays)}요일부터 시작해요</p>
          )}
        </Sheet>
      </Sheet>
    )
  }

  /* 3단계: 이렇게 제안할까요? */
  const flow = draft && draft.type === 'turn' && mate ? nextTurns(draft, start, members.length ? members : [], 4) : []
  const order = draft && draft.type === 'money' && (draft.config as MoneyConfig).mode === 'alternate' ? memberOrder(members, first) : []
  return (
    <Sheet open onClose={onClose} onBack={() => setStep(2)} title="이렇게 제안할까요?" progress={[3, 3]}
      footer={
        <div className="stack grow" style={{ gap: 8 }}>
          <Button onClick={submit} disabled={busy}>{editOf ? '고친 제안 보내기' : mate ? `${mateName}님께 ${counterTo ? '다른 안 보내기' : '제안하기'}` : '제안 저장하기'}</Button>
          <p className="t-c1 muted center">{mate ? `${mateName}님이 좋다고 하면 약속이 시작돼요` : '룸메이트가 들어오면 바로 볼 수 있어요'}</p>
        </div>
      }>
      {draft && (
        <div className="stack-24">
          <div className="card-gray stack" style={{ gap: 12 }}>
            <div><div className="t-c1 muted">약속</div><div className="t-b1-m">{draft.title}</div></div>
            <div><div className="t-c1 muted">언제</div><div className="t-b1-m">{startLabel.main} · {ruleSummary(draft)}</div></div>
            {draft.type === 'money' && (draft.config as MoneyConfig).mode === 'fixed' && (
              <div><div className="t-c1 muted">각자 낼 금액</div><div className="t-b1-m">나 {won(Number(amounts[meId]) || 0)}{mate ? ` · ${mateName} ${won(Number(amounts[mateId]) || 0)}` : ''}</div></div>
            )}
            {replaces && <div><div className="t-c1 muted">바뀌는 약속</div><div className="t-b1-m">{replaces.title} · {ruleSummary(replaces)}</div></div>}
          </div>
          {flow.length > 0 && (
            <Field label="앞으로의 차례">
              <div className="flow">
                {flow.map((f, i) => (
                  <div key={f.date} className="hstack" style={{ gap: 4 }}>
                    <div className="flow-item"><Avatar label={f.who === meId ? '나' : mateName} mine={f.who === meId} size={30} />{slashLabel(f.date)} {WEEK[weekday(f.date)]}</div>
                    {i < flow.length - 1 && <Icon name="right" size={14} className="flow-arrow" />}
                  </div>
                ))}
              </div>
            </Field>
          )}
          {order.length > 1 && (
            <Field label="내는 순서"><p className="t-b1-m">{order.map((id) => (id === meId ? '나' : mateName)).join(' → ')} → … 번갈아</p></Field>
          )}
          <Field label={`${mateName}님에게 남길 말 (선택)`}>
            <input className="input" maxLength={60} placeholder="예: 이렇게 해보면 어떨까?" value={message} onChange={(e) => setMessage(e.target.value)} />
          </Field>
        </div>
      )}
    </Sheet>
  )
}
