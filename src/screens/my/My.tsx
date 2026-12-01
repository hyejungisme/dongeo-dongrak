import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Avatar, Button, Field, Row, Sheet, TabBar, cx } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { backend, hasServer, setDemoMode } from '../../lib/backend'
import { resetDemo } from '../../lib/backend/demo'
import { useUnseen } from '../home/Notifications'

function monthsTogether(joined: string): number {
  const d = (Date.now() - new Date(joined).getTime()) / (1000 * 60 * 60 * 24 * 30.4)
  return Math.max(1, Math.round(d))
}

function InviteBox() {
  const { house, mate, toast } = useApp()
  if (!house) return null
  const text = `동거동락에서 우리 집에 들어와요! 초대 코드: ${house.invite_code}\n${window.location.origin}`
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: '동거동락 초대', text })
      else { await navigator.clipboard.writeText(text); toast('초대 문구를 복사했어요') }
    } catch { /* 공유 취소 */ }
  }
  return (
    <div className="invite">
      <div><div className="t-c1 muted">{mate ? '우리 집 초대 코드' : '룸메이트에게 보내주세요'}</div><div className="invite-code">{house.invite_code}</div></div>
      <Button small full={false} variant="secondary" onClick={share}><Icon name="share" size={16} />보내기</Button>
    </div>
  )
}

function useLogout() {
  const app = useApp()
  const nav = useNavigate()
  return async () => {
    const isDemo = backend().mode === 'demo'
    await backend().signOut()
    if (isDemo && hasServer) setDemoMode(false)
    await app.boot()
    nav('/start', { replace: true })
  }
}

export function MyHome() {
  const { profile, mate, members, uid: me } = useApp()
  const nav = useNavigate()
  const logout = useLogout()
  const unseen = useUnseen()
  const meM = members.find((m) => m.id === me)
  return (
    <div className="screen screen-gray">
      <AppBar large title="마이" right={<>
        {backend().mode === 'demo' && <span className="mode-pill">데모</span>}
        <button className="icon-btn" aria-label="알림" onClick={() => nav('/notifications')}><Icon name="bell" size={24} fill />{unseen > 0 && <span className="dot-badge" />}</button>
      </>} />
      <main className="scroll pad stack" style={{ paddingTop: 8, gap: 12 }}>
        <div className="profile-card stack-16">
          <button className="hstack" style={{ gap: 14, textAlign: 'left' }} onClick={() => nav('/my/profile')}>
            <Avatar label="나" mine size={56} />
            <span className="row-text"><span className="t-t1">{profile?.name}</span><span className="t-b2 muted">{profile?.area || '동네 미설정'}</span></span>
            <Icon name="right" size={18} className="muted-2" />
          </button>
          {mate ? (
            <div className="card-mint hstack" style={{ padding: '10px 12px' }}><Avatar label={mate.name} size={24} /><span className="t-c1-m mint">{mate.name}님과 함께 살고 있어요 · {monthsTogether(meM?.joined_at ?? mate.joined_at)}개월째</span></div>
          ) : <InviteBox />}
        </div>
        <div className="group">
          <Row icon="bell" iconTone="sky" title="알림" sub={unseen ? `새 소식 ${unseen}개` : '새 소식이 없어요'} onClick={() => nav('/notifications')} />
          <Row icon="list" iconTone="mint" title="우리 약속" onClick={() => nav('/promises')} />
          <Row icon="wallet" iconTone="butter" title="우리 집 장부" onClick={() => nav('/ledger')} />
        </div>
        <div className="group">
          <Row title="알림 설정" onClick={() => nav('/my/notify')} />
          <Row title="개인정보 · 보안" onClick={() => nav('/my/privacy')} />
          <Row title="고객센터" onClick={() => nav('/my/help')} />
        </div>
        <button className="btn btn-ghost" style={{ alignSelf: 'center' }} onClick={logout}>로그아웃</button>
      </main>
      <TabBar />
    </div>
  )
}

export function MyProfile() {
  const app = useApp()
  const { profile, mate, house } = app
  const [name, setName] = useState(profile?.name ?? '')
  const [area, setArea] = useState(profile?.area ?? '')
  const dirty = name.trim() !== profile?.name || area.trim() !== profile?.area
  return (
    <div className="screen">
      <AppBar back title="프로필" />
      <main className="scroll pad stack-24" style={{ paddingTop: 8 }}>
        <div className="center"><Avatar label="나" mine size={80} /></div>
        <Field label="이름"><input className="input" maxLength={10} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="동네"><input className="input" value={area} onChange={(e) => setArea(e.target.value)} /></Field>
        <Button disabled={!dirty || !name.trim()} onClick={async () => { await app.saveProfile({ name: name.trim(), area: area.trim() }); app.toast('프로필을 저장했어요') }}>저장하기</Button>
        <div>
          <p className="t-c1-m muted" style={{ marginBottom: 8 }}>함께 사는 사람 · {house?.name}</p>
          {mate ? (
            <div className="card-gray hstack" style={{ gap: 12 }}><Avatar label={mate.name} size={40} /><span className="row-text"><span className="t-b1-m">{mate.name}</span><span className="t-b2 muted">{mate.area || '동네 미설정'}</span></span></div>
          ) : <p className="t-b2 muted" style={{ marginBottom: 8 }}>아직 혼자예요. 초대 코드를 보내 룸메이트를 불러주세요.</p>}
        </div>
        {!mate && <InviteBox />}
      </main>
    </div>
  )
}

const NOTI = [
  { k: 'event', t: '룸메이트 일정', d: '손님, 늦은 귀가, 재택을 알리면' },
  { k: 'proposal', t: '약속 제안 · 응답', d: '새 제안이나 답이 오면' },
  { k: 'task', t: '오늘 지킬 약속', d: '내 차례인 날 아침에' },
  { k: 'money', t: '돈 내는 날', d: '관리비처럼 정한 날 아침에' },
  { k: 'community', t: '커뮤니티 댓글', d: '내 글에 댓글이 달리면' },
]

export function NotifySettings() {
  const [on, setOn] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem('dgdr-noti') ?? '{}') } catch { return {} } })
  const toggle = (k: string) => {
    const next = { ...on, [k]: !(on[k] ?? true) }
    setOn(next)
    try { localStorage.setItem('dgdr-noti', JSON.stringify(next)) } catch { /* 무시 */ }
  }
  return (
    <div className="screen">
      <AppBar back title="알림 설정" />
      <main className="scroll pad">
        {NOTI.map((n) => (
          <div key={n.k} className="row">
            <span className="row-text"><span className="t-b1-m">{n.t}</span><span className="t-b2 muted">{n.d}</span></span>
            <button role="switch" aria-checked={on[n.k] ?? true} aria-label={n.t} className={cx('switch', (on[n.k] ?? true) && 'on')} onClick={() => toggle(n.k)} />
          </div>
        ))}
        <div className="demo-note" style={{ marginTop: 16 }}><Icon name="info" size={16} />휴대폰 푸시 알림은 준비 중이에요. 지금은 앱을 열면 종 모양 알림에 모여요.</div>
      </main>
    </div>
  )
}

export function Privacy() {
  const app = useApp()
  const nav = useNavigate()
  const [leave, setLeave] = useState(false)
  const isDemo = backend().mode === 'demo'
  const logout = async () => {
    await backend().signOut()
    if (isDemo && hasServer) setDemoMode(false)
    await app.boot()
    nav('/start', { replace: true })
  }
  return (
    <div className="screen">
      <AppBar back title="개인정보 · 보안" />
      <main className="scroll pad">
        <div className="card-gray t-b2 ink" style={{ margin: '8px 0 12px' }}>
          {isDemo ? '데모 모드예요. 모든 기록은 이 브라우저에만 저장되고 서버로 보내지 않아요.' : '기록은 우리 집 두 사람만 볼 수 있게 저장돼요. 커뮤니티 익명 글은 작성자를 다른 사람에게 보여주지 않아요.'}
        </div>
        <Row icon="logout" title="로그아웃" onClick={logout} chevron={false} />
        <Row icon="door" title="우리 집 나가기" sub={isDemo ? '데모에서는 이 집의 예시 기록이 모두 지워져요' : '함께 쓰던 기록은 남은 사람에게 그대로 있어요'} onClick={() => setLeave(true)} chevron={false} />
        {isDemo && <Row icon="trash" title="데모 기록 모두 지우기" sub="처음 상태로 돌아가요" onClick={() => { resetDemo(); if (hasServer) setDemoMode(false); app.boot(); nav('/start', { replace: true }) }} chevron={false} />}
      </main>
      <Sheet open={leave} onClose={() => setLeave(false)} title="우리 집에서 나갈까요?" footer={
        <>
          <Button variant="danger" onClick={async () => { if (app.house) await backend().leaveHouse(app.house.id); setLeave(false); await app.boot() }}>나가기</Button>
          <Button variant="outline" onClick={() => setLeave(false)}>취소</Button>
        </>
      }><p className="t-b1 ink">나가면 이 집의 일정, 약속, 장부를 더 이상 볼 수 없어요. 다시 들어오려면 초대 코드가 필요해요.</p></Sheet>
    </div>
  )
}

const FAQ = [
  ['룸메이트는 어떻게 초대하나요?', '마이 탭이나 프로필에서 초대 코드를 보내주세요. 룸메이트가 가입한 뒤 "초대 코드로 들어가기"에 6자리를 입력하면 같은 집이 돼요.'],
  ['일정과 약속은 뭐가 달라요?', '일정은 손님·늦은 귀가처럼 그날만 생기는 일을 바로 알리는 거예요. 약속은 둘이 동의해야 시작되는, 계속 지키는 규칙이에요. 약속 중 내 차례인 일은 홈의 "오늘 지킬 약속"에 보여요.'],
  ['약속 제안을 거절할 수 있나요?', '"다른 안 제안"으로 원하는 방식을 다시 보낼 수 있어요. 서로 좋다고 할 때까지 주고받을 수 있어요.'],
  ['약속을 그만하고 싶어요', '약속 상세에서 "그만하자고 제안하기"를 누르면 룸메이트가 좋다고 할 때 약속이 끝나요. 한 사람이 혼자 없애지 않아요.'],
  ['정산은 어떻게 끝내나요?', '장부에서 보낼 돈이 보이면 송금한 뒤 "보냈어요"를 눌러주세요. 정산 기록이 남고 그 달 정산 금액이 0원이 돼요.'],
  ['관리비를 냈다고 체크하면 어떻게 되나요?', '오늘 지킬 약속에서 체크하면 장부에 내 몫이 자동으로 기록돼요. 체크를 풀면 기록도 함께 지워져요.'],
  ['커뮤니티 글은 누가 보나요?', '같은 동네를 설정한 이웃이 먼저 보고, 다른 동네 이웃도 읽을 수 있어요. 익명으로 올리면 이름 대신 "익명"으로 보여요. 룸메이트에게 내 글이 따로 알려지지는 않아요.'],
]

export function Help() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <div className="screen">
      <AppBar back title="고객센터" />
      <main className="scroll pad">
        <h2 className="t-t2" style={{ margin: '8px 0 4px' }}>자주 묻는 질문</h2>
        {FAQ.map(([q, a], i) => (
          <div key={q} style={{ borderTop: i ? '1px solid var(--color-gray-50)' : undefined }}>
            <button className="row" style={{ borderTop: 0 }} onClick={() => setOpen(open === i ? null : i)}>
              <span className="row-text t-b1-m">{q}</span>
              <Icon name="down" size={18} className="muted-2" style={{ transform: open === i ? 'rotate(180deg)' : undefined, transition: 'transform .15s' }} />
            </button>
            {open === i && <p className="t-b2 ink" style={{ paddingBottom: 14 }}>{a}</p>}
          </div>
        ))}
      </main>
    </div>
  )
}
