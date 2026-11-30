import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppBar, TabBar } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { GROUP_BUYS, closesAt } from '../../data/groupbuys'
import { GbCard, useNow } from './GroupBuy'
import { backend } from '../../lib/backend'
import type { Post } from '../../lib/types'
import { useUnseen } from '../home/Notifications'
import { useApp } from '../../lib/store'

export default function FindHome() {
  const nav = useNavigate()
  const now = useNow()
  const unseen = useUnseen()
  const { profile } = useApp()
  const dong = profile?.area?.split(' ').slice(-1)[0] || ''
  const [posts, setPosts] = useState<Post[]>([])
  useEffect(() => { backend().listPosts().then(setPosts).catch(() => setPosts([])) }, [])
  const soon = [...GROUP_BUYS].sort((a, b) => closesAt(a, now).getTime() - closesAt(b, now).getTime()).slice(0, 5)
  const hot = [...posts].sort((a, b) => b.like_count + b.comment_count * 2 - (a.like_count + a.comment_count * 2)).slice(0, 3)
  return (
    <div className="screen">
      <AppBar large title={dong ? <span className="hstack" style={{ gap: 6 }}>찾기<button className="area-pill" onClick={() => nav('/my/profile')} aria-label={`우리 동네 ${dong}, 바꾸기`}><Icon name="pin" size={14} />{dong}</button></span> : '찾기'} right={<button className="icon-btn" aria-label="알림" onClick={() => nav('/notifications')}><Icon name="bell" size={24} fill />{unseen > 0 && <span className="dot-badge" />}</button>} />
      <main className="scroll">
        <div className="pad" style={{ paddingBottom: 20 }}>
          <button className="search-box" onClick={() => nav('/find/search')}><Icon name="search" size={20} />공동구매, 우리 동네 이야기 검색</button>
        </div>
        <div className="band" />
        <section style={{ padding: '20px 0' }}>
          <div className="pad">
            <div className="sec-head">
              <div className="sec-head-left"><h2 className="t-t2">마감 임박 공동구매</h2></div>
              <button className="more-btn hit" onClick={() => nav('/find/groupbuy')}>전체<Icon name="right" size={14} /></button>
              <p className="sec-sub t-c1">곧 마감되는 공동구매예요 · 시연용이라 결제는 되지 않아요</p>
            </div>
          </div>
          <div className="carousel">{soon.map((g) => <GbCard key={g.id} g={g} now={now} />)}<div style={{ flex: 'none', width: 10 }} /></div>
        </section>
        <div className="band" />
        <section className="section">
          <div className="sec-head">
            <div className="sec-head-left"><h2 className="t-t2">커뮤니티 인기 소식</h2></div>
            <button className="more-btn" onClick={() => nav('/find/community')}>전체<Icon name="right" size={14} /></button>
          </div>
          {hot.map((p, i) => (
            <button key={p.id} className="rank-row" onClick={() => nav(`/find/community/${p.id}`)}>
              <span className="rank-num">{i + 1}</span>
              <span className="row-text"><span className="t-b1-m">{p.title}</span><span className="t-c1 muted">{p.category} · 댓글 {p.comment_count} · 좋아요 {p.like_count}</span></span>
            </button>
          ))}
          {hot.length === 0 && <p className="t-b2 muted">아직 올라온 글이 없어요</p>}
          <button className="btn btn-outline btn-full btn-sm" style={{ marginTop: 12, height: 44 }} onClick={() => nav('/find/community/write')}><Icon name="pen" size={16} />우리 동네에 글쓰기</button>
        </section>
      </main>
      <TabBar />
    </div>
  )
}
