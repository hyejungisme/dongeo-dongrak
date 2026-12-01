import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Button, Field, cx } from '../../components/ui'
import { useApp } from '../../lib/store'
import { backend, hasServer, setDemoMode } from '../../lib/backend'
import { startQuickDemo } from '../../lib/backend/demo'

function HouseArt() {
  return (
    <svg width="220" height="198" viewBox="0 0 220 198" aria-hidden="true">
      <circle cx="110" cy="92" r="86" fill="var(--color-primary-soft)" />
      <ellipse cx="110" cy="176" rx="86" ry="10" fill="var(--color-primary-soft)" />
      <rect x="150" y="38" width="16" height="36" rx="4" fill="#9FE8D6" />
      <path d="M46 92 110 44l64 48v76H46z" fill="#fff" />
      <path d="M30 98 110 36l80 62" stroke="var(--color-primary)" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <rect x="64" y="112" width="30" height="24" rx="6" fill="#FFD27A" />
      <rect x="126" y="112" width="30" height="24" rx="6" fill="#FFD27A" />
      <rect x="96" y="128" width="28" height="44" rx="8" fill="var(--color-primary-strong)" />
      <circle cx="117" cy="150" r="2.5" fill="#fff" />
    </svg>
  )
}

function Progress({ step }: { step: number }) {
  return <div className="ob-progress" aria-label={`3단계 중 ${step}단계`}>{[1, 2, 3].map((i) => <span key={i} className={cx(i < step && 'on', i === step && 'cur')} />)}</div>
}

export function Start() {
  const nav = useNavigate()
  const { boot, toast } = useApp()
  const [busy, setBusy] = useState(false)
  const quick = async () => {
    setBusy(true)
    try { setDemoMode(true); await startQuickDemo(); await boot() } catch (e) { toast((e as Error).message, { tone: 'error' }) } finally { setBusy(false) }
  }
  return (
    <div className="ob">
      <div className="ob-body" style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 16 }}>
        <HouseArt />
        <p className="t-h2 mint" style={{ marginTop: 12 }}>동거동락</p>
        <h1 className="t-h1">둘이 사는 집의 일정, 약속, 돈을<br />한곳에서 함께 관리해요</h1>
        <p className="t-b2 muted">오늘 우리 집에 생길 일을 미리 알고<br />말하기 어려운 건 약속으로 제안해요</p>
      </div>
      <div className="ob-foot">
        <Button onClick={() => nav('/intro/1')}>시작하기</Button>
        <Button variant="outline" onClick={quick} disabled={busy}>가입 없이 둘러보기</Button>
        <Button variant="ghost" onClick={() => nav('/auth?mode=login')}>이미 계정이 있어요</Button>
      </div>
    </div>
  )
}

const INTROS = [
  { icon: 'users', title: '나와 룸메이트 사이에 생길 일을\n미리 주고받아요', desc: '손님 초대, 늦은 귀가, 재택처럼 서로에게 영향을 주는 일만 알려주고 확인해요' },
  { icon: 'sparkle', title: '말하기 어려운 건\n약속으로 제안해요', desc: '직접 꺼내기 어려운 이야기도 앱이 대신 정중하게 전해줘요' },
]

export function Intro() {
  const nav = useNavigate()
  const n = Number(useParams().n ?? 1)
  const it = INTROS[n - 1] ?? INTROS[0]
  const { boot, toast } = useApp()
  const toSignup = async () => {
    if (hasServer) { nav('/auth?mode=signup'); return }
    // 서버 연결 전(데모): 이메일 없이 이 기기용 계정을 만들고 바로 이름 입력으로
    try { setDemoMode(true); await backend().signUp(`local-${Date.now()}@demo`, 'demo-local'); await boot() } catch (e) { toast((e as Error).message, { tone: 'error' }) }
  }
  const next = () => (n < INTROS.length ? nav(`/intro/${n + 1}`) : toSignup())
  return (
    <div className="ob">
      <div className="ob-top">
        <button className="icon-btn" aria-label="뒤로" onClick={() => nav(-1)}><Icon name="left" size={24} /></button>
        <button className="t-b2-m muted" style={{ padding: 12 }} onClick={toSignup}>건너뛰기</button>
      </div>
      <div className="ob-body" style={{ gap: 16 }}>
        <div className="ob-art"><div className="ob-disc"><Icon name={it.icon} size={56} stroke={1.8} /></div></div>
        <h1 className="t-h1" style={{ whiteSpace: 'pre-line', marginTop: 8 }}>{it.title}</h1>
        <p className="t-b1 muted">{it.desc}</p>
        <div className="ob-dots">{INTROS.map((_, i) => <i key={i} className={cx(i === n - 1 && 'on')} />)}</div>
      </div>
      <div className="ob-foot">
        <Button onClick={next}>{n < INTROS.length ? '다음' : '가입하고 시작하기'}</Button>
      </div>
    </div>
  )
}

export function Auth() {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const { boot, toast } = useApp()
  const [mode, setMode] = useState<'signup' | 'login'>(sp.get('mode') === 'login' ? 'login' : 'signup')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [touched, setTouched] = useState(false)
  const [showPw, setShowPw] = useState(false)

  const submit = async () => {
    setBusy(true)
    try {
      setDemoMode(!hasServer)
      const b = backend()
      if (mode === 'signup') {
        const r = await b.signUp(email.trim(), pw)
        if (r.needsConfirm) { setSent(true); return }
      } else {
        await b.signIn(email.trim(), pw)
      }
      await boot()
    } catch (e) {
      toast((e as Error).message, { tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const emailOk = /\S+@\S+\.\S+/.test(email)
  const emailBad = touched && !!email && !emailOk
  const valid = emailOk && pw.length >= 6

  if (sent) {
    return (
      <div className="ob">
        <div className="ob-body" style={{ justifyContent: 'center', textAlign: 'center', alignItems: 'center' }}>
          <div className="empty-icon"><Icon name="send" size={26} /></div>
          <h1 className="t-h2">메일함을 확인해주세요</h1>
          <p className="t-b1 muted">{email}로 인증 링크를 보냈어요.<br />링크를 누른 뒤 여기서 로그인하면 이어서 시작해요.</p>
        </div>
        <div className="ob-foot"><Button onClick={() => { setSent(false); setMode('login') }}>로그인하기</Button></div>
      </div>
    )
  }

  return (
    <div className="ob">
      <div className="ob-top">
        <button className="icon-btn" aria-label="뒤로" onClick={() => nav('/start')}><Icon name="left" size={24} /></button>
      </div>
      <form className="ob-body" onSubmit={(e) => { e.preventDefault(); if (valid) submit() }}>
        <h1 className="t-h1">{mode === 'signup' ? '이메일로 가입해요' : '다시 만나서 반가워요'}</h1>
        <p className="t-b1 muted" style={{ marginBottom: 16 }}>{mode === 'signup' ? '함께 사는 사람과 같은 집에 들어가려면 계정이 필요해요' : '가입한 이메일과 비밀번호를 입력해주세요'}</p>
        <Field label="이메일">
          <input className="input" type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={emailBad} />
          {emailBad && <span className="field-hint t-c1-m orange-ink">이메일 형식을 확인해주세요 (예: name@example.com)</span>}
        </Field>
        <Field label="비밀번호" hint={mode === 'signup' ? (pw && pw.length < 6 ? <span className="orange-ink">{6 - pw.length}자 더 입력해주세요 (6자 이상)</span> : '6자 이상') : undefined}>
          <div className="pw-wrap">
            <input className="input" type={showPw ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="비밀번호" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="button" className="pw-toggle hit" onClick={() => setShowPw(!showPw)} aria-label={showPw ? '비밀번호 숨기기' : '비밀번호 보기'}>{showPw ? '숨기기' : '보기'}</button>
          </div>
        </Field>
        {!hasServer && (
          <div className="demo-note"><Icon name="info" size={16} />지금은 서버 연결 전이라 이 기기에만 저장되는 데모 계정으로 만들어져요.</div>
        )}
        <button type="submit" hidden />
      </form>
      <div className="ob-foot">
        <Button onClick={submit} disabled={!valid || busy}>{busy ? '잠시만요…' : mode === 'signup' ? '가입하기' : '로그인'}</Button>
        <Button variant="ghost" onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}>
          {mode === 'signup' ? '이미 계정이 있어요' : '처음이에요, 가입할게요'}
        </Button>
      </div>
    </div>
  )
}

export function SetupName() {
  const nav = useNavigate()
  const { profile } = useApp()
  const [name, setName] = useState(profile?.name ?? sessionStorage.getItem('dgdr-name') ?? '')
  const { phase } = useApp()
  const next = () => { sessionStorage.setItem('dgdr-name', name.trim()); nav('/setup/area') }
  return (
    <div className="ob">
      <div className="ob-top">{phase === 'house' ? <button className="icon-btn" aria-label="뒤로" onClick={() => nav('/setup/house')}><Icon name="left" size={24} /></button> : <span style={{ width: 40 }} />}<Progress step={1} /><span style={{ width: 40 }} /></div>
      <div className="ob-body">
        <h1 className="t-h1">이름을 알려주세요</h1>
        <p className="t-b1 muted" style={{ marginBottom: 20 }}>함께 사는 사람에게 보이는 이름이에요</p>
        <Field label="이름">
          <input className="input-line" autoFocus maxLength={10} placeholder="예: 지민" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && next()} />
          <span className="field-hint t-c1" style={{ textAlign: 'right' }}>{name.length}/10자</span>
        </Field>
      </div>
      <div className="ob-foot"><Button onClick={next} disabled={!name.trim()}>다음</Button></div>
    </div>
  )
}

const AREAS = [
  '서울 마포구 망원동', '서울 마포구 합정동', '서울 마포구 연남동', '서울 마포구 서교동', '서울 마포구 상수동', '서울 마포구 성산동',
  '서울 서대문구 신촌동', '서울 서대문구 연희동', '서울 관악구 신림동', '서울 관악구 봉천동', '서울 동작구 흑석동', '서울 동작구 상도동',
  '서울 성북구 안암동', '서울 동대문구 회기동', '서울 동대문구 이문동', '서울 광진구 화양동', '서울 광진구 자양동', '서울 성동구 성수동',
  '서울 용산구 이태원동', '서울 종로구 혜화동', '서울 강남구 역삼동', '서울 송파구 잠실동', '경기 수원시 영통구', '경기 용인시 수지구',
  '인천 연수구 송도동', '부산 금정구 장전동', '대전 유성구 궁동', '대구 북구 산격동', '광주 북구 용봉동',
]

export function SetupArea() {
  const nav = useNavigate()
  const { saveProfile, boot, toast, profile } = useApp()
  const [q, setQ] = useState(profile?.area ?? '')
  const [picked, setPicked] = useState(profile?.area ?? '')
  const [busy, setBusy] = useState(false)
  const list = q.trim() ? AREAS.filter((a) => a.includes(q.trim())) : AREAS.slice(0, 6)
  const done = async () => {
    setBusy(true)
    try {
      await saveProfile({ name: sessionStorage.getItem('dgdr-name') || profile?.name || '나', area: picked || q.trim() })
      sessionStorage.removeItem('dgdr-name')
      await boot()
      nav('/setup/house', { replace: true })
    } catch (e) { toast((e as Error).message, { tone: 'error' }) } finally { setBusy(false) }
  }
  return (
    <div className="ob">
      <div className="ob-top"><button className="icon-btn" aria-label="뒤로" onClick={() => nav('/setup/name')}><Icon name="left" size={24} /></button><Progress step={2} /><span style={{ width: 40 }} /></div>
      <div className="ob-body">
        <h1 className="t-h1">어느 동네에 살고 있나요?</h1>
        <p className="t-b1 muted" style={{ marginBottom: 12 }}>우리 동네 이웃의 동거 · 자취 이야기를 먼저 보여줘요</p>
        <label className="search-box">
          <Icon name="search" size={20} />
          <input placeholder="동 이름으로 찾기 (예: 망원)" value={q} onChange={(e) => { setQ(e.target.value); setPicked('') }} />
        </label>
        <div>
          {list.map((a) => (
            <button key={a} className="row" onClick={() => { setPicked(a); setQ(a) }}>
              <span className="row-text t-b1">{a}</span>
              {picked === a && <Icon name="check" size={20} className="mint" stroke={2.6} />}
            </button>
          ))}
          {q.trim() && list.length === 0 && (
            <button className="row" onClick={() => setPicked(q.trim())}>
              <span className="row-text"><span className="t-b1">'{q.trim()}'(으)로 정하기</span><span className="t-c1 muted">목록에 없으면 직접 입력한 동네로 저장해요</span></span>
              {picked === q.trim() && <Icon name="check" size={20} className="mint" stroke={2.6} />}
            </button>
          )}
        </div>
      </div>
      <div className="ob-foot"><Button onClick={done} disabled={!(picked || q.trim()) || busy}>다음</Button></div>
    </div>
  )
}

export function SetupHouse() {
  const { boot, toast, profile } = useApp()
  const nav = useNavigate()
  const [mode, setMode] = useState<'choose' | 'join'>('choose')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try { await fn(); await boot() } catch (e) { toast((e as Error).message, { tone: 'error' }) } finally { setBusy(false) }
  }
  return (
    <div className="ob">
      <div className="ob-top">
        <button className="icon-btn" aria-label="뒤로" onClick={() => (mode === 'join' ? setMode('choose') : nav('/setup/area'))}><Icon name="left" size={24} /></button>
        <Progress step={3} /><span style={{ width: 40 }} />
      </div>
      {mode === 'choose' ? (
        <>
          <div className="ob-body">
            <h1 className="t-h1">{profile?.name}님, 함께 사는 사람과<br />우리 집을 연결해요</h1>
            <p className="t-b1 muted" style={{ marginBottom: 16 }}>한 명이 집을 만들고, 다른 한 명은 초대 코드로 들어와요</p>
            <button className="option" onClick={() => run(() => backend().createHouse('우리 집'))} disabled={busy}>
              <span className="icon-tile tone-mint"><Icon name="home" size={22} /></span>
              <span className="row-text"><span className="t-t2">우리 집 만들기</span><span className="t-b2 muted">초대 코드를 받아 룸메이트에게 보내요</span></span>
              <Icon name="right" size={18} className="muted-2" />
            </button>
            <button className="option" onClick={() => setMode('join')}>
              <span className="icon-tile tone-peach"><Icon name="door" size={22} /></span>
              <span className="row-text"><span className="t-t2">초대 코드로 들어가기</span><span className="t-b2 muted">룸메이트가 먼저 집을 만들었어요</span></span>
              <Icon name="right" size={18} className="muted-2" />
            </button>
            {backend().mode === 'demo' && (
              <div className="demo-note"><Icon name="info" size={16} />데모에서는 룸메이트 '유진'이 함께 사는 집이 예시 데이터와 함께 만들어져요.</div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="ob-body">
            <h1 className="t-h1">초대 코드를 입력해주세요</h1>
            <p className="t-b1 muted" style={{ marginBottom: 20 }}>룸메이트의 마이 탭에서 6자리 코드를 확인할 수 있어요</p>
            <input className="input code-input" autoFocus maxLength={6} placeholder="ABC123" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          </div>
          <div className="ob-foot"><Button onClick={() => run(() => backend().joinHouse(code))} disabled={code.length !== 6 || busy}>들어가기</Button></div>
        </>
      )}
    </div>
  )
}
