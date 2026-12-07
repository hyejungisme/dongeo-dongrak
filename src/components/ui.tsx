import { useEffect, useRef, type ReactNode } from 'react'
import { TogetherIcon } from './Brand'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { useApp } from '../lib/store'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

/* 아바타: 나 = 민트, 룸메이트 = 피치 */
export function Avatar({ label, mine, size = 26 }: { label: string; mine?: boolean; size?: number }) {
  return (
    <span className={cx('avatar', mine ? 'avatar-me' : 'avatar-mate')} style={{ width: size, height: size, fontSize: Math.round(size * 0.46) }}>
      {label === '익명' ? <Icon name="user" size={Math.round(size * 0.6)} /> : label.slice(0, 1)}
    </span>
  )
}

export function AppBar({ title, back, right, large }: { title?: ReactNode; back?: boolean | (() => void); right?: ReactNode; large?: boolean }) {
  const nav = useNavigate()
  return (
    <header className={cx('appbar', large && 'appbar-large')}>
      {back && (
        <button className="icon-btn" aria-label="뒤로" onClick={() => (typeof back === 'function' ? back() : nav(-1))}>
          <Icon name="left" size={24} />
        </button>
      )}
      <h1 className={large ? 't-h2' : 't-t1'}>{title}</h1>
      <div className="appbar-right">{right}</div>
    </header>
  )
}

export function TabBar() {
  const { pathname } = useLocation()
  const section = pathname.startsWith('/find') ? '/find' : pathname.startsWith('/my') ? '/my' : '/'
  const tabs = [
    { to: '/', label: '공동생활', icon: 'home' },
    { to: '/find', label: '커뮤니티', icon: 'comment' },
    { to: '/my', label: '마이', icon: 'user' },
  ]
  return (
    <nav className="tabbar">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} className={cx('tab', section === t.to && 'tab-on')} aria-current={section === t.to ? 'page' : undefined}>
          {t.to === '/' ? <TogetherIcon size={24} fill={section === t.to} /> : <Icon name={t.icon} size={24} fill={section === t.to} stroke={section === t.to ? 2.4 : 2} />}<span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export function Button({ children, onClick, variant = 'primary', disabled, small, full = true, type = 'button' }: {
  children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'dark' | 'danger'; disabled?: boolean; small?: boolean; full?: boolean; type?: 'button' | 'submit'
}) {
  return (
    <button type={type} className={cx('btn', `btn-${variant}`, small && 'btn-sm', full && 'btn-full')} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}

export function Chip({ on, children, onClick }: { on?: boolean; children: ReactNode; onClick?: () => void }) {
  return <button type="button" className={cx('chip', on && 'chip-on')} onClick={onClick}>{children}</button>
}

export function Segmented<T extends string | number>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="tab" aria-selected={o.value === value} className={cx('seg-item', o.value === value && 'seg-on')} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="field">
      <div className="field-label t-c1-m">{label}</div>
      {children}
      {hint && <div className="field-hint t-c1">{hint}</div>}
    </div>
  )
}

/* ── 시트 ↔ 브라우저 '뒤로' 연동 ──
   시트를 열면 기록을 하나 쌓고, 휴대폰 '뒤로'를 누르면 맨 위 시트만 닫혀요. */
const openSheets: { close: () => void }[] = []
let skipPop = 0
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (skipPop > 0) { skipPop--; return }
    openSheets.pop()?.close()
  })
}

export function Sheet({ open, onClose, title, children, footer, footHint, progress, onBack, tall }: {
  open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; footHint?: ReactNode; progress?: [number, number]; onBack?: () => void; tall?: boolean
}) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    const token = Math.random().toString(36).slice(2)
    let popped = false
    const entry = { close: () => { popped = true; closeRef.current() } }
    openSheets.push(entry)
    window.history.pushState({ ...(window.history.state ?? {}), __sheet: token }, '')
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      const i = openSheets.indexOf(entry)
      if (i >= 0) openSheets.splice(i, 1)
      if (!popped && window.history.state?.__sheet === token) { skipPop++; window.history.back() }
    }
  }, [open])
  if (!open) return null
  return (
    <div className="sheet-root" role="dialog" aria-modal="true">
      <div className="sheet-dim" onClick={onClose} />
      <div className={cx('sheet', tall && 'sheet-tall')}>
        <div className="sheet-grip" />
        {progress && (
          <div className="sheet-progress" aria-label={`${progress[1]}단계 중 ${progress[0]}단계`}>
            {Array.from({ length: progress[1] }, (_, i) => <span key={i} className={cx(i < progress[0] && 'on')} />)}
          </div>
        )}
        {title !== undefined && (
          <div className="sheet-head">
            {onBack && <button className="icon-btn" aria-label="이전" onClick={onBack}><Icon name="left" size={22} /></button>}
            <h2 className="t-h2">{title}</h2>
            <button className="icon-btn icon-btn-soft" aria-label="닫기" onClick={onClose}><Icon name="x" size={18} /></button>
          </div>
        )}
        <div className="sheet-body">{children}</div>
        {footer && (
          <div className="sheet-foot-wrap">
            {footHint && <p className="foot-hint t-c1-m">{footHint}</p>}
            <div className="sheet-foot">{footer}</div>
          </div>
        )}
      </div>
    </div>
  )
}

export function Toast() {
  const { toastMsg } = useApp()
  if (!toastMsg) return null
  const err = toastMsg.tone === 'error'
  return (
    <div className={cx('toast', err && 'toast-error')} role={err ? 'alert' : 'status'}>
      <Icon name={err ? 'alert' : toastMsg.tone === 'info' ? 'info' : 'check'} size={16} stroke={2.6} />
      <span>{toastMsg.text}</span>
      {toastMsg.action && <button className="toast-action" onClick={toastMsg.action.run}>{toastMsg.action.label}</button>}
    </div>
  )
}

/** 버튼이 비활성일 때 이유를 한 줄로 보여줘요 */
export function FootHint({ children }: { children: ReactNode }) {
  return <p className="foot-hint t-c1-m">{children}</p>
}

export function SectionHead({ title, badge, right, sub }: { title: ReactNode; badge?: ReactNode; right?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="sec-head">
      <div className="sec-head-left">
        <h2 className="t-t1">{title}</h2>
        {badge !== undefined && <span className="sec-badge t-b2-m">{badge}</span>}
      </div>
      {right}
      {sub && <p className="sec-sub t-c1">{sub}</p>}
    </div>
  )
}

export function Empty({ icon = 'sparkle', title, desc, action }: { icon?: string; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={26} /></div>
      <p className="t-b1-m">{title}</p>
      {desc && <p className="t-b2 muted">{desc}</p>}
      {action}
    </div>
  )
}

export function Row({ icon, iconTone = 'gray', title, sub, right, onClick, chevron = true }: {
  icon?: string; iconTone?: 'gray' | 'mint' | 'sky' | 'lavender' | 'peach' | 'butter'; title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; chevron?: boolean
}) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp className="row" onClick={onClick} type={onClick ? 'button' : undefined}>
      {icon && <span className={cx('icon-tile', `tone-${iconTone}`)}><Icon name={icon} size={20} /></span>}
      <span className="row-text">
        <span className="t-b1-m row-title">{title}</span>
        {sub && <span className="t-b2 muted row-sub">{sub}</span>}
      </span>
      {right}
      {onClick && chevron && <Icon name="right" size={18} className="muted-2" />}
    </Comp>
  )
}

export function Spinner() {
  return <div className="spinner" aria-label="불러오는 중" />
}
