import { useState } from 'react'
import type { HouseEvent, Member } from '../lib/types'
import { eventPhase, eventTitle, eventWhen, kindIcon, kindLabel, nameOf } from '../lib/logic'
import { WEEK, addDays, fromISO, toISO, todayISO, weekday } from '../lib/date'
import type { Task } from '../lib/logic'
import { Avatar, cx } from './ui'
import { Icon } from './Icon'

/* ── 이벤트 카드: 룸메이트 = navy, 나 = 민트 소프트 ── */
export function EventCard({ e, me, members, today, onAck, onPromise, onDelete }: {
  e: HouseEvent; me: string; members: Member[]; today: string
  onAck?: () => void; onPromise?: () => void; onDelete?: () => void
}) {
  const mine = e.author_id === me
  const phase = eventPhase(e, today)
  const when = [phase, eventWhen(e)].filter(Boolean).join(' · ')
  const mateName = nameOf(members, members.find((m) => m.id !== me)?.id)
  return (
    <article className={cx('ev-card', mine ? 'ev-mine' : 'ev-mate')}>
      <div className="ev-top">
        <span className="ev-icon"><Icon name={kindIcon(e.kind)} size={24} /></span>
        <span className="ev-chip">{kindLabel(e.kind)}</span>
      </div>
      <div className="ev-when">{when}</div>
      <div className="ev-title"><Avatar label={mine ? '나' : nameOf(members, e.author_id)} mine={mine} />{eventTitle(e, me, members)}</div>
      {e.note && <p className="ev-note">{e.note}</p>}
      <div className="ev-actions">
        {mine ? (
          <>
            {e.acked_by ? (
              <span className="ev-status"><Icon name="check" size={16} stroke={2.6} />{mateName}님이 확인했어요</span>
            ) : (
              <span className="ev-status wait"><Icon name="clock" size={16} />{mateName}님이 아직 못 봤어요</span>
            )}
            {onDelete && <button className="ev-link hit" onClick={onDelete}>지우기</button>}
          </>
        ) : (
          <>
            <AckButton done={!!e.acked_by} onClick={onAck} />
            {onPromise && <button className="ev-link hit" onClick={onPromise}>이 일로 약속 정하기</button>}
          </>
        )}
      </div>
    </article>
  )
}

export function AckButton({ done, onClick }: { done: boolean; onClick?: () => void }) {
  return done ? (
    <span className="ack-done-text"><Icon name="check" size={16} stroke={2.6} />확인함</span>
  ) : (
    <button className="ack ack-todo" onClick={onClick}>확인하기</button>
  )
}

/* 오늘 전체 보기용 작은 카드 — 큰 카드와 색·문구가 같아요 */
export function MiniEvent({ e, me, members, today, onAck }: { e: HouseEvent; me: string; members: Member[]; today: string; onAck?: () => void }) {
  const mine = e.author_id === me
  const phase = eventPhase(e, today)
  const mateName = nameOf(members, members.find((m) => m.id !== me)?.id)
  return (
    <div className={cx('mini', mine ? 'ev-mine' : 'ev-mate')}>
      <Avatar label={mine ? '나' : nameOf(members, e.author_id)} mine={mine} size={30} />
      <div className="grow">
        <div className="ev-when">{[phase, eventWhen(e)].filter(Boolean).join(' · ')}</div>
        <div className="mini-title">{eventTitle(e, me, members)}</div>
        {e.note && <div className="ev-note">{e.note}</div>}
        {mine && (
          e.acked_by ? <span className="ev-status t-c1-m" style={{ marginTop: 4 }}><Icon name="check" size={14} stroke={2.6} />{mateName}님이 확인했어요</span>
            : <span className="ev-status wait t-c1-m" style={{ marginTop: 4 }}>{mateName}님이 아직 못 봤어요</span>
        )}
      </div>
      {!mine && <AckButton done={!!e.acked_by} onClick={onAck} />}
    </div>
  )
}

/* ── 오늘 지킬 약속 카드 ── */
export function TaskCard({ t, onToggle, onCopy }: { t: Task; onToggle: () => void; onCopy?: () => void }) {
  const done = !!t.check
  return (
    <div className={cx('task', done && 'task-done')} role="button" tabIndex={0} aria-pressed={done}
      aria-label={`${t.title} ${done ? '완료됨, 눌러서 취소' : '눌러서 완료'}`}
      onClick={onToggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() } }}>
      <div className="grow">
        <span className={cx('tag task-chip', t.kind === 'money' ? 'tag-orange' : 'tag-mint')}>{t.kind === 'money' ? '함께 내는 돈' : '차례'}</span>
        <div className="task-title">{t.title}</div>
        <div className="task-sub">{done ? (t.kind === 'money' ? '냈어요 · 장부에 기록했어요' : '했어요') : t.sub}</div>
        {!done && t.account && onCopy && (
          <button className="task-link hit" onClick={(e) => { e.stopPropagation(); onCopy() }}><Icon name="copy" size={15} />계좌 복사</button>
        )}
      </div>
      <span className={cx('check', done && 'check-on')} aria-hidden="true">
        <Icon name="check" size={16} stroke={3} />
      </span>
    </div>
  )
}

/* ── 다가오는 일주일: 오늘이 맨 왼쪽 ── */
export function WeekStrip({ today, selected, onSelect, dots }: { today: string; selected: string; onSelect: (d: string) => void; dots: (d: string) => number }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  return (
    <div className="week">
      {days.map((d) => {
        const n = Math.min(3, dots(d))
        return (
          <button key={d} className={cx('day', d === today && 'today', d === selected && 'on', weekday(d) === 0 && 'sun')} onClick={() => onSelect(d)}>
            <span className="day-num">{fromISO(d).getDate()}</span>
            <span className="day-wd">{d === today ? '오늘' : WEEK[weekday(d)]}</span>
            <span className="day-dots">{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ── 달력: 날짜 고르기 공통 ── */
export function Calendar({ value, onChange, min, max }: { value: string; onChange: (d: string) => void; min?: string; max?: string }) {
  const [cursor, setCursor] = useState(() => { const d = fromISO(value || todayISO()); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const y = cursor.getFullYear(), m = cursor.getMonth()
  const first = new Date(y, m, 1).getDay()
  const last = new Date(y, m + 1, 0).getDate()
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: last }, (_, i) => toISO(new Date(y, m, i + 1)))]
  const today = todayISO()
  return (
    <div>
      <div className="cal-head">
        <button className="icon-btn" aria-label="이전 달" onClick={() => setCursor(new Date(y, m - 1, 1))}><Icon name="left" size={20} /></button>
        <span className="t-t2">{y}년 {m + 1}월</span>
        <button className="icon-btn" aria-label="다음 달" onClick={() => setCursor(new Date(y, m + 1, 1))}><Icon name="right" size={20} /></button>
      </div>
      <div className="cal">
        {WEEK.map((w, i) => <div key={w} className={cx('cal-wd', i === 0 && 'sun')}>{w}</div>)}
        {cells.map((d, i) => d === null ? <div key={`b${i}`} /> : (
          <button key={d} disabled={(!!min && d < min) || (!!max && d > max)} className={cx('cal-d', ((!!min && d < min) || (!!max && d > max)) && 'off', d === value && 'on', d === today && 'today', weekday(d) === 0 && 'sun')} onClick={() => onChange(d)}>
            <span>{fromISO(d).getDate()}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
