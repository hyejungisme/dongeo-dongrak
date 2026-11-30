import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Empty } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { eventTitle, isSettle, nameOf } from '../../lib/logic'
import { diffDays, relativeLabel, timeAgo, won } from '../../lib/date'

interface Item { id: string; at: string; icon: string; tone: string; title: string; sub: string; onClick?: () => void }

const SEEN_KEY = 'dgdr-seen-at'
const readSeen = () => { try { return localStorage.getItem(SEEN_KEY) ?? '' } catch { return '' } }

function useActivity(): Item[] {
  const { uid: me, members, data, openSheet, today } = useApp()
  const nav = useNavigate()
  return useMemo(() => {
    const out: Item[] = []
    const toDay = (d: string) => () => { const n = diffDays(d, today); nav(n > 0 && n < 7 ? `/?d=${d}` : '/') }
    for (const e of data.events) {
      if (e.author_id !== me) out.push({ id: `e${e.id}`, at: e.created_at, icon: 'calendar', tone: 'tone-sky', title: `${nameOf(members, e.author_id)}님이 일정을 알렸어요`, sub: `${relativeLabel(e.date, today)} · ${eventTitle(e, me!, members)}`, onClick: toDay(e.date) })
      else if (e.acked_by && e.acked_at) out.push({ id: `a${e.id}`, at: e.acked_at, icon: 'check', tone: 'tone-mint', title: `${nameOf(members, e.acked_by)}님이 확인했어요`, sub: eventTitle(e, me!, members), onClick: toDay(e.date) })
    }
    for (const r of data.rules) {
      if (r.proposed_by !== me && r.status === 'proposed') out.push({ id: `p${r.id}`, at: r.created_at, icon: 'sparkle', tone: 'tone-mint', title: `${nameOf(members, r.proposed_by)}님이 약속을 제안했어요`, sub: r.title, onClick: () => openSheet({ type: 'respond', rule: r }) })
      if (r.proposed_by === me && r.responded_at && (r.status === 'active' || r.status === 'ended')) out.push({ id: `r${r.id}`, at: r.responded_at, icon: 'check', tone: 'tone-mint', title: r.config.end ? '약속을 그만하기로 했어요' : '제안한 약속이 정해졌어요', sub: r.title, onClick: () => nav(r.config.end ? '/promises' : `/promises/${r.id}`) })
      if (r.proposed_by === me && r.status === 'declined' && r.responded_at) out.push({ id: `d${r.id}`, at: r.responded_at, icon: 'swap', tone: 'tone-peach', title: '다른 안을 받았어요', sub: r.title, onClick: () => nav('/promises') })
    }
    for (const x of data.expenses) {
      if (x.created_by !== me) out.push({ id: `x${x.id}`, at: x.created_at, icon: isSettle(x) ? 'swap' : 'wallet', tone: 'tone-butter', title: `${nameOf(members, x.created_by)}님이 ${isSettle(x) ? '정산을' : '지출을'} 기록했어요`, sub: isSettle(x) ? won(x.amount) : `${x.title} · ${won(x.amount)}`, onClick: () => nav('/ledger') })
    }
    return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60)
  }, [data, me, members, openSheet, today, nav])
}

export function useUnseen(): number {
  const items = useActivity()
  const seen = readSeen()
  return items.filter((i) => i.at > seen).length
}

export default function Notifications() {
  const items = useActivity()
  const [seen] = useState(readSeen)
  useEffect(() => { try { localStorage.setItem(SEEN_KEY, new Date().toISOString()) } catch { /* 무시 */ } }, [])
  return (
    <div className="screen">
      <AppBar back title="알림" />
      <main className="scroll pad">
        {items.length === 0 ? <Empty icon="bell" title="아직 새 소식이 없어요" desc="룸메이트가 일정을 알리거나 약속을 제안하면 여기에 모여요" /> : items.map((i) => (
          <button key={i.id} className="row" onClick={i.onClick} style={{ background: i.at > seen ? 'linear-gradient(90deg, var(--color-primary-soft), transparent)' : undefined, margin: '0 -20px', padding: '14px 20px', width: 'calc(100% + 40px)' }}>
            <span className={`icon-tile ${i.tone}`}><Icon name={i.icon} size={20} /></span>
            <span className="row-text"><span className="t-b1-m">{i.title}</span><span className="t-b2 muted">{i.sub}</span></span>
            <span className="t-c1 muted">{timeAgo(i.at)}</span>
          </button>
        ))}
      </main>
    </div>
  )
}
