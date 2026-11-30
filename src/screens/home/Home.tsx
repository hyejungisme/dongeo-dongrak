import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Button, Row, SectionHead, TabBar, cx } from '../../components/ui'
import { EventCard, TaskCard, WeekStrip } from '../../components/cards'
import { Icon } from '../../components/Icon'
import { diffDays, fromISO, longLabel, won } from '../../lib/date'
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
  const loc = useLocation()
  const actionsRef = useRef<HTMLDivElement>(null)
  const [showFab, setShowFab] = useState(false)

  // 위쪽 '일정 알리기 · 약속 제안' 버튼이 화면 밖으로 나가면 그때 플로팅 버튼을 보여줘요
  useEffect(() => {
    const el = actionsRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([en]) => setShowFab(!en.isIntersecting && en.boundingClientRect.top < 0))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const dayEvents = useMemo(() => sortEvents(data.events.filter((e) => e.date === sel), today), [data.events, sel, today])
  const tasks = useMemo(() => tasksFor(sel, me!, data.rules, data.checks, members, today), [sel, me, data.rules, data.checks, members, today])
  const left = tasks.filter((t) => !t.check).length
  const pendingToMe = data.rules.filter((r) => r.status === 'proposed' && r.proposed_by !== me).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const sentByMe = data.rules.filter((r) => r.status === 'proposed' && r.proposed_by === me)
  const activeRules = data.rules.filter((r) => r.status === 'active')
  const L = ledger(data.expenses, data.rules, me!, members, today.slice(0, 7))
  const mateName = mate?.name ?? '룸메이트'

  // 오늘 → 다른 날: 기록을 쌓아 휴대폰 '뒤로'로 오늘에 돌아와요. 다른 날끼리 이동은 기록을 바꿔치기해요
  const fromToday = !!(loc.state as { fromToday?: boolean } | null)?.fromToday
  const select = (d: string) => {
    if (d === sel) return
    if (d === today) { if (fromToday) nav(-1); else setSp({}, { replace: true }); return }
    if (isToday) setSp({ d }, { state: { fromToday: true } })
    else setSp({ d }, { replace: true, state: { fromToday } })
  }
  const dots = (d: string) => data.events.filter((e) => e.date === d).length

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); app.toast('계좌번호를 복사했어요') } catch { app.toast(`복사하지 못했어요 · ${text}`, { tone: 'info' }) }
  }

  const ack = async (id: string) => {
    const e = data.events.find((x) => x.id === id)
    if (e) { await app.ackEvent(e); app.toast(`${nameOf(members, e.author_id)}님에게 확인했다고 알렸어요`) }
  }

  // 같은 약속이 이미 있으면 그 약속을 보여주고, 없을 때만 새로 제안해요
  const promiseFrom = (title: string) => {
    const same = data.rules.find((r) => r.title === title && (r.status === 'active' || r.status === 'proposed'))
    if (same) { nav(same.status === 'active' ? `/promises/${same.id}` : '/promises'); app.toast(same.status === 'active' ? '이미 정한 약속이에요' : '이미 제안한 약속이에요', { tone: 'info' }); return }
    openSheet({ type: 'propose', preset: { type: 'always', title } as Partial<Rule> })
  }

  const removeEvent = async (id: string) => {
    const e = data.events.find((x) => x.id === id)
    if (!e) return
    await app.removeRow('events', id)
    app.toast('일정을 지웠어요', { action: { label: '되돌리기', run: () => { app.mutate('events', e); app.toast('되돌렸어요') } } })
  }

  // 장부 요약 문구
  const altLine = L.alt.map((a) => `${a.rule.title} 다음: ${a.next === me ? '나' : nameOf(members, a.next)}`).join(' · ')
  const ledgerTitle = `이번 달 함께 쓴 돈 ${won(L.total)}`
  const ledgerSub = [L.settle !== 0 && mate ? (L.settle > 0 ? `받을 돈 ${won(L.settle)}` : `보낼 돈 ${won(-L.settle)}`) : null, altLine].filter(Boolean).join(' · ') || '지출을 기록하면 정산해줘요'
  const dayLabel = `${fromISO(sel).getMonth() + 1}월 ${fromISO(sel).getDate()}일`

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
              <SectionHead title="오늘 일정" badge={`${dayEvents.length}개`} />
            ) : (
              <SectionHead title={longLabel(sel)} badge={`${dayEvents.length}개`} right={
                <button className="more-btn hit" onClick={() => select(today)}><Icon name="left" size={14} />오늘로</button>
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
                onPromise={e.kind === 'guest' ? () => promiseFrom('손님이 오면 하루 전에 알리기') : e.kind === 'late' ? () => promiseFrom('늦게 들어올 땐 조용히 들어오기') : undefined}
                onDelete={() => removeEvent(e.id)}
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
          <div className="pad home-actions" ref={actionsRef} style={{ marginTop: 12 }}>
            <Button variant="outline" onClick={() => openSheet({ type: 'announce', date: sel })}><Icon name="calendar" size={18} />일정 알리기</Button>
            <Button variant="outline" onClick={() => openSheet({ type: 'propose' })}><Icon name="sparkle" size={18} />약속 제안</Button>
          </div>
          <p className="pad t-c1 muted" style={{ marginTop: 8 }}>일정은 그날만 알리는 일, 약속은 둘이 함께 정해 계속 지키는 규칙이에요</p>
        </section>
        <div className="band" />

        {/* 다가오는 일주일 */}
        <section className="section">
          <SectionHead title="다가오는 일주일" sub="날짜를 누르면 그날 일정과 할 일이 보여요" />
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
                  <span className="grow"><span className="banner-kicker">{nameOf(members, r.proposed_by)}님의 {r.config.end ? '그만하자는 ' : r.replaces ? '변경 ' : ''}제안 · 답할 차례</span><br /><span className="t-b1-m">{r.config.end ? `'${r.title}' 그만하기` : r.title}</span></span>
                  <Icon name="right" size={18} className="muted-2" />
                </button>
              ))}
            </section>
          </>
        )}
        <div className="band" />

        {/* 오늘 할 일: 약속 중 내 차례 */}
        <section className="section">
          <SectionHead title={isToday ? '오늘 할 일' : `${dayLabel} 할 일`}
            badge={tasks.length ? (left ? `${left}개 남음` : '다 했어요') : undefined}
            right={<button className="more-btn hit" onClick={() => nav('/promises')}>우리 약속<Icon name="right" size={14} /></button>} />
          {tasks.length === 0 ? (
            <p className="t-b2 muted" style={{ padding: '4px 0 8px' }}>{isToday ? '오늘은 내 차례인 할 일이 없어요' : '이 날은 내 차례인 할 일이 없어요'}</p>
          ) : (
            <div className="stack">
              {tasks.map((t) => (
                <TaskCard key={t.key} t={t}
                  onCopy={t.account ? () => copy(t.account!) : undefined}
                  onToggle={async () => {
                    await app.toggleTask(t.rule, t.date, t.check, t.amount)
                    if (!t.check) app.toast(t.kind === 'money' ? '냈어요 · 장부에 기록했어요' : `했어요 · ${mateName}님에게 보여요`)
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
            <Button small full={false} variant="secondary" onClick={() => openSheet({ type: 'expense' })}><Icon name="plus" size={14} />지출</Button>
          </div>
          <Row icon="list" iconTone="mint" title={`우리 약속 ${activeRules.length}개`}
            sub={sentByMe.length ? `보낸 제안 ${sentByMe.length}개 · 답 기다리는 중` : pendingToMe.length ? `답할 제안 ${pendingToMe.length}개` : '함께 정한 약속을 모아 봐요'}
            onClick={() => nav('/promises')} />
        </section>
      </main>
      <button className={cx('fab', !showFab && 'fab-hidden')} aria-hidden={!showFab} tabIndex={showFab ? 0 : -1} onClick={() => openSheet({ type: 'propose' })}><Icon name="plus" size={18} stroke={2.6} />약속 제안</button>
      <TabBar />
    </div>
  )
}

