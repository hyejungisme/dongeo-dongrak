import { useState } from 'react'
import { useApp } from '../../lib/store'
import { Button, Chip, Field, Segmented, Sheet, cx } from '../../components/ui'
import { Calendar } from '../../components/cards'
import { Icon } from '../../components/Icon'
import { DEFAULT_NOTE, DURATIONS, EVENT_KINDS, SLOTS, eventTitle, eventWhen, kindLabel, slotOf } from '../../lib/logic'
import { addDays, hourLabel, relativeLabel, shortLabel } from '../../lib/date'
import type { EventKind, HouseEvent } from '../../lib/types'

/** 날짜 고르기 UI는 이 컴포넌트 하나로 통일해요 (일정 알리기 · 지출 공통)
 *  past=true 이면 지난 날짜용: 오늘·어제·그제 + 오늘 이전만 고를 수 있는 달력 */
export function WhenPicker({ date, setDate, today, label = '언제', past = false }: { date: string; setDate: (d: string) => void; today: string; label?: string; past?: boolean }) {
  const [cal, setCal] = useState(false)
  const quick = [0, 1, 2].map((n) => addDays(today, past ? -n : n))
  const names = past ? ['오늘', '어제', '그제'] : ['오늘', '내일', '모레']
  const custom = !quick.includes(date)
  return (
    <Field label={label}>
      <div className="wrap">
        {names.map((l, i) => <Chip key={l} on={date === quick[i]} onClick={() => setDate(quick[i])}>{l}</Chip>)}
        <Chip on={custom} onClick={() => setCal(true)}>{custom ? shortLabel(date) : '날짜 고르기'}</Chip>
      </div>
      <Sheet open={cal} onClose={() => setCal(false)} title="날짜 고르기" footer={<Button onClick={() => setCal(false)}>{shortLabel(date)} 선택</Button>}>
        <Calendar value={date} onChange={setDate} min={past ? undefined : today} max={past ? today : undefined} />
      </Sheet>
    </Field>
  )
}

export function HourPicker({ hour, setHour, label }: { hour: number | null; setHour: (h: number) => void; label: string }) {
  const [slot, setSlot] = useState(slotOf(hour))
  const hours = SLOTS.find((s) => s.label === slot)!.hours
  return (
    <Field label={label}>
      <div className="wrap">
        {SLOTS.map((s) => <Chip key={s.label} on={slot === s.label} onClick={() => { setSlot(s.label); setHour(s.hours[1]) }}>{s.label}</Chip>)}
      </div>
      <Segmented options={hours.map((h) => ({ value: h, label: `${hourLabel(h).replace(/^\S+ /, '')}쯤` }))} value={hour ?? hours[1]} onChange={setHour} />
    </Field>
  )
}

export default function AnnounceSheet({ date: initDate, onClose }: { date?: string; onClose: () => void }) {
  const app = useApp()
  const { today, uid: me, members, mate, data } = app
  const [kind, setKind] = useState<EventKind | null>(null)
  const [date, setDate] = useState(initDate ?? today)
  const [hour, setHour] = useState<number | null>(19)
  const [duration, setDuration] = useState<string>('2~3시간')
  const [guests, setGuests] = useState(1)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const mateName = mate?.name ?? '룸메이트'

  const pick = (k: EventKind) => {
    setKind(k)
    if (k === 'late') setHour(23)
    if (k === 'home') { setDuration('하루 종일'); setHour(9) }
    if (k === 'guest') { setHour(19); setDuration('2~3시간') }
    if (k === 'etc') { setHour(14); setDuration('2~3시간') }
  }

  if (!kind) {
    return (
      <Sheet open onClose={onClose} title="일정 알리기">
        <p className="t-b2 muted" style={{ marginBottom: 16 }}>그날만 생기는 일 중 {mateName}님에게 영향을 주는 일을 알려요. 알리면 바로 공유돼요.</p>
        <div className="stack">
          {EVENT_KINDS.map((k) => (
            <button key={k.kind} className="option" onClick={() => pick(k.kind)}>
              <span className="icon-tile tone-mint"><Icon name={k.icon} size={22} /></span>
              <span className="row-text"><span className="t-t2">{k.label}</span><span className="t-b2 muted">{k.desc}</span></span>
              <Icon name="right" size={18} className="muted-2" />
            </button>
          ))}
        </div>
      </Sheet>
    )
  }

  const draft: HouseEvent = {
    id: 'draft', house_id: '', author_id: me!, kind, date, hour: duration === '하루 종일' && kind !== 'late' ? null : hour,
    duration: kind === 'late' ? null : duration, guests: kind === 'guest' ? guests : null,
    title: kind === 'etc' ? title.trim() : null, note: note.trim() || DEFAULT_NOTE[kind] || null,
    acked_by: null, acked_at: null, created_at: '',
  }
  // 룸메이트 화면에서 보일 문장 그대로 미리 보여줘요
  const preview = eventTitle(draft, mate?.id ?? me!, members)
  const clash = data.events.filter((e) => e.date === date && e.author_id !== me && (kind === 'guest' ? e.kind === 'guest' : kind === 'home' && e.kind === 'home'))
  const valid = kind !== 'etc' || title.trim().length > 0
  const titles: Record<EventKind, string> = { guest: '손님 와요', late: '늦게 들어와요', home: '재택해요', etc: '알릴 일이 있어요' }

  const submit = async () => {
    setBusy(true)
    try {
      await app.addEvent({ kind: draft.kind, date: draft.date, hour: draft.hour, duration: draft.duration, guests: draft.guests, title: draft.title, note: draft.note })
      app.toast(mate ? `${mateName}님에게 알렸어요` : '일정을 등록했어요')
      onClose()
    } finally { setBusy(false) }
  }

  return (
    <Sheet open onClose={onClose} onBack={() => setKind(null)} title={titles[kind]} tall
      footHint={!valid ? '무슨 일인지 적어주세요' : undefined}
      footer={<Button onClick={submit} disabled={!valid || busy}>{mate ? `${mateName}님에게 알리기` : '알리기'}</Button>}>
      <div className="stack-24">
        {kind === 'etc' && (
          <Field label="무슨 일인가요?">
            <input className="input" autoFocus maxLength={30} placeholder="예: 오후에 외출해요, 택배가 와요" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        )}
        <WhenPicker date={date} setDate={setDate} today={today} />
        {!(kind !== 'late' && duration === '하루 종일') && (
          <HourPicker hour={hour} setHour={setHour} label={kind === 'late' ? '몇 시쯤 들어와요?' : '몇 시쯤부터'} />
        )}
        {kind !== 'late' && (
          <Field label="얼마나">
            <div className="wrap">{DURATIONS.map((d) => <Chip key={d} on={duration === d} onClick={() => setDuration(d)}>{d}</Chip>)}</div>
          </Field>
        )}
        {kind === 'guest' && (
          <Field label="몇 명">
            <Segmented options={[{ value: 1, label: '1명' }, { value: 2, label: '2명' }, { value: 3, label: '3명 이상' }]} value={guests} onChange={setGuests} />
          </Field>
        )}
        <Field label={`${mateName}님에게 한마디 (선택)`}>
          <input className="input" maxLength={40} placeholder={DEFAULT_NOTE[kind] || '예: 밤엔 조용히 들어올게요'} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>

        {clash.length > 0 && (
          <div className={cx('card-peach')}>
            <p className="t-b1-m">같은 날 {mateName}님도 {kind === 'guest' ? '손님이 와요' : '재택해요'}</p>
            <p className="t-b2 ink" style={{ marginTop: 4 }}>{clash.map((c) => eventWhen(c)).join(', ')} · 다른 날로 바꾸거나 그대로 알려도 돼요</p>
            <button className="link-btn hit" style={{ marginTop: 8 }} onClick={() => document.querySelector('.sheet-tall .sheet-body')?.scrollTo({ top: 0, behavior: 'smooth' })}>날짜 바꾸기</button>
          </div>
        )}

        <div className="card-info stack" style={{ gap: 4 }}>
          <span className="t-c1-m">{mateName}님에게 이렇게 보여요</span>
          <span className="t-b2">{relativeLabel(date, today)} {eventWhen(draft)} · {kindLabel(kind)}</span>
          <span className="t-b1-m" style={{ color: 'var(--color-gray-900)' }}>{preview}</span>
          {draft.note && <span className="t-b2" style={{ color: 'var(--color-gray-700)' }}>{draft.note}</span>}
        </div>
      </div>
    </Sheet>
  )
}
