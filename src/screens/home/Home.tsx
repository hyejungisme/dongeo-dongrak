import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Button, Row, SectionHead, TabBar, cx } from '../../components/ui'
import { EventCard, TaskCard, WeekStrip } from '../../components/cards'
import { Icon } from '../../components/Icon'
import { diffDays, longLabel, won } from '../../lib/date'
import { ledger, nameOf, sortEvents, tasksFor } from '../../lib/logic'
import { useUnseen } from './Notifications'
import type { Rule } from '../../lib/types'

export default function Home() {
  const app = useApp()
  const { uid: me, members, mate, data, today, house, openSheet } = app
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const selRaw = sp.get('d')
  const sel = selRaw && diffDays(selRaw, today) >= 0 && diffDays(selRaw, today) < 7 ? selRaw : today
  const isToday = sel === today
  const unseen = useUnseen()

  const dayEvents = useMemo(() => sortEvents(data.events.filter((e) => e.date === sel)), [data.events, sel])
  const tasks = useMemo(() => tasksFor(sel, me!, data.rules, data.checks, members, today), [sel, me, data.rules, data.checks, members, today])
  const left = tasks.filter((t) => !t.check).length
  const pendingToMe = data.rules.filter((r) => r.status === 'proposed' && r.proposed_by !== me).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const sentByMe = data.rules.filter((r) => r.status === 'proposed' && r.proposed_by === me)
  const activeRules = data.rules.filter((r) => r.status === 'active')
  const L = ledger(data.expenses, data.rules, me!, members, today.slice(0, 7))
  const mateName = mate?.name ?? '룸메이트'

  const select = (d: string) => setSp(d === today ? {} : { d }, { replace: true })
  const dots = (d: string) => data.events.filter((e) => e.date === d).length

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); app.toast('계좌번호를 복사했어요') } catch { app.toast(text) }
  }

  const ack = async (id: string) => {
    const e = data.events.find((x) => x.id === id)
    if (e) { await app.ackEvent(e); app.toast(`${nameOf(members, e.author_id)}님에게 확인했다고 알렸어요`) }
  }

  const promiseFrom = (title: string): Partial<Rule> => ({ type: 'always', title })

  // 장부 요약 문구
  const dueFixed = L.fixedRules.map((r) => r.title).join('·')
  const altLine = L.alt.map((a) => `${a.rule.title}은 ${a.next === me ? '내' : `${nameOf(members, a.next)}님`} 차례`).join(' · ')
  const ledgerTitle = L.myFixed > 0 ? `이번 달 낼 돈 · ${dueFixed}` : '이번 달 함께 쓴 돈'
  const ledgerSub = [L.myFixed > 0 ? `내 몫 ${won(L.myFixed)}` : `${won(L.total)}`, altLine].filter(Boolean).join(' · ')

  return (
    <div className="screen">
      <AppBar large title={house?.name || '우리 집'} right={
        <button className="icon-btn" aria-label="알림" onClick={() => nav('/notifications')}>
          <Icon name="bell" size={24} fill />{unseen > 0 && <span className="dot-badge" />}
        </button>
      } />
      <main className="scroll scroll-fab">
        {!mate && (
          <div className="pad" style={{ marginBottom: 16 }}>
            <button className="banner banner-orange" onClick={() => nav('/my/profile')}>
              <Icon name="users" size={20} className="orange" />
              <span className="grow"><span className="banner-kicker">아직 혼자예요</span><br /><span className="t-b2-m">초대 코드 {house?.invite_code}를 룸메이트에게 보내주세요</span></span>
              <Icon name="right" size={18} className="muted-2" />
            </button>
          </div>
        )}

        {/* 오늘 우리 집 — 카드 캐러셀 */}
        <section style={{ paddingBottom: 20 }}>
          <div className="pad">
            {isToday ? (
              <SectionHead title="오늘 우리 집" badge={`일정 ${dayEvents.length}개`} />
            ) : (
              <SectionHead title={longLabel(sel)} badge={`일정 ${dayEvents.length}개`} right={
                <button className="more-btn" onClick={() => select(today)}><Icon name="left" size={14} />오늘로</button>
              } />
            )}
          </div>
          <div className="carousel">
            {dayEvents.length === 0 && (
              <div className="ev-empty">
                <Icon name="home" size={28} className="muted-2" />
                <p className="t-b1-m">{isToday ? '오늘은 알린 일정이 없어요' : '이 날은 알린 일정이 없어요'}</p>
                <p className="t-b2 muted">손님이나 늦은 귀가처럼 {mateName}님에게 영향을 주는 일이 있으면 알려주세요</p>
              </div>
            )}
            {dayEvents.map((e) => (
              <EventCard key={e.id} e={e} me={me!} members={members} today={today}
                onAck={() => ack(e.id)}
                onPromise={e.kind === 'guest' ? () => openSheet({ type: 'propose', preset: promiseFrom('손님이 오면 하루 전에 알리기') }) : e.kind === 'late' ? () => openSheet({ type: 'propose', preset: promiseFrom('늦게 들어올 땐 조용히 들어오기') }) : undefined}
                onDelete={async () => { await app.removeRow('events', e.id); app.toast('일정을 지웠어요') }}
              />
            ))}
            {dayEvents.length >= 2 && (
              <button className="ev-all" onClick={() => openSheet({ type: 'todayAll', date: sel })}>
                <span className="icon-tile"><Icon name="list" size={26} /></span>
                <span className="t-b1-m">{isToday ? '오늘' : '이 날'} 일정 {dayEvents.length}개<br />한 번에 보기</span>
                <span className="btn btn-sm btn-outline">전체 보기 <Icon name="right" size={14} /></span>
              </button>
            )}
            <div style={{ flex: 'none', width: 10 }} />
          </div>
          <div className="pad" style={{ marginTop: 12 }}>
            <Button variant="outline" onClick={() => openSheet({ type: 'announce', date: sel })}><Icon name="plus" size={18} />이벤트 알리기</Button>
          </div>
        </section>
        <div className="band" />

        {/* 다가오는 일주일 */}
        <section className="section">
          <SectionHead title="다가오는 일주일" right={<span className="t-c1 muted">날짜를 누르면 그날 일정이 보여요</span>} />
          <WeekStrip today={today} selected={sel} onSelect={select} dots={dots} />
        </section>

        {/* 답할 제안 */}
        {pendingToMe.length > 0 && (
          <>
            <div className="band" />
            <section className="section stack">
              {pendingToMe.slice(0, 2).map((r) => (
                <button key={r.id} className="banner" onClick={() => openSheet({ type: 'respond', rule: r })}>
                  <Icon name="sparkle" size={20} className="mint" />
                  <span className="grow"><span className="banner-kicker">{nameOf(members, r.proposed_by)}님의 {r.replaces ? '변경 ' : ''}제안 · 답할 차례</span><br /><span className="t-b1-m">{r.title}</span></span>
                  <Icon name="right" size={18} className="muted-2" />
                </button>
              ))}
            </section>
          </>
        )}
        <div className="band" />

        {/* 오늘 지킬 약속 */}
        <section className="section">
          <SectionHead title={isToday ? '오늘 지킬 약속' : `${Number(sel.slice(8))}일 지킬 약속`}
            badge={tasks.length ? (left ? `${left}개 남음` : '다 지켰어요') : undefined}
            right={<button className="more-btn" onClick={() => nav('/promises')}>전체<Icon name="right" size={14} /></button>} />
          {tasks.length === 0 ? (
            <p className="t-b2 muted" style={{ padding: '4px 0 8px' }}>{isToday ? '오늘은 내 차례인 약속이 없어요' : '이 날은 내 차례인 약속이 없어요'}</p>
          ) : (
            <div className="stack">
              {tasks.map((t) => (
                <TaskCard key={t.key} t={t}
                  onCopy={t.account ? () => copy(t.account!) : undefined}
                  onToggle={async () => {
                    await app.toggleTask(t.rule, t.date, t.check, t.amount)
                    if (!t.check) app.toast(t.kind === 'money' ? '냈어요 · 장부에 기록했어요' : `지켰어요 · ${mateName}님에게 보여요`)
                  }} />
              ))}
            </div>
          )}
        </section>
        <div className="band" />

        {/* 우리 집 관리 */}
        <section className="section" style={{ paddingBottom: 8 }}>
          <SectionHead title="우리 집 관리" />
          <div className="row" style={{ paddingTop: 4 }}>
            <button className="hstack grow" style={{ textAlign: 'left', gap: 12 }} onClick={() => nav('/ledger')}>
              <span className="icon-tile tone-butter"><Icon name="wallet" size={20} /></span>
              <span className="row-text"><span className="t-b1-m">{ledgerTitle}</span><span className="t-b2 muted">{ledgerSub}</span></span>
            </button>
            <Button small full={false} variant="secondary" onClick={() => openSheet({ type: 'expense' })}>지출 기록</Button>
          </div>
          <Row icon="list" iconTone="mint" title={`우리 약속 ${activeRules.length}개`}
            sub={sentByMe.length ? `보낸 제안 ${sentByMe.length}개 · 답 기다리는 중` : pendingToMe.length ? `답할 제안 ${pendingToMe.length}개` : '함께 정한 약속을 모아 봐요'}
            onClick={() => nav('/promises')} />
        </section>
      </main>
      <button className={cx('fab')} onClick={() => openSheet({ type: 'propose' })}><Icon name="plus" size={18} stroke={2.6} />약속 제안</button>
      <TabBar />
    </div>
  )
}

