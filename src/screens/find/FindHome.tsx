import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppBar, TabBar } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { backend } from '../../lib/backend'
import { timeAgo } from '../../lib/date'
import type { Post, PostCategory } from '../../lib/types'
import { useUnseen } from '../home/Notifications'
import { useApp } from '../../lib/store'

/* 커뮤니티 홈 — 주제별 게시판 · 인기 글 · 우리 동네 새 글 */
export const BOARDS: { cat: PostCategory; desc: string; icon: string; tone: string }[] = [
  { cat: '동거 고민', desc: '룸메이트와의 갈등 · 말 꺼내는 법', icon: 'users', tone: 'tone-mint' },
  { cat: '정산·돈', desc: '공과금 · 생활비 나누는 법', icon: 'wallet', tone: 'tone-butter' },
  { cat: '자취 꿀팁', desc: '청소 · 살림 · 생활 노하우', icon: 'sparkle', tone: 'tone-sky' },
  { cat: '질문', desc: '이럴 땐 어떻게 해요?', icon: 'help', tone: 'tone-lavender' },
]

const score = (p: Post) => p.like_count + p.comment_count * 2

export default function FindHome() {
  const nav = useNavigate()
  const unseen = useUnseen()
  const { profile } = useApp()
  const area = profile?.area ?? ''
  const dong = area.split(' ').slice(-1)[0] || ''
  const [posts, setPosts] = useState<Post[]>([])
  useEffect(() => { backend().listPosts().then(setPosts).catch(() => setPosts([])) }, [])
  const hot = [...posts].sort((a, b) => score(b) - score(a)).slice(0, 3)
  const near = posts.filter((p) => !!area && p.area === area)
  const fresh = [...(near.length ? near : posts)].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3)
  const count = (c: PostCategory) => posts.filter((p) => p.category === c).length

  return (
    <div className="screen">
      <AppBar large title={dong ? <span className="hstack" style={{ gap: 6 }}>커뮤니티<button className="area-pill" onClick={() => nav('/my/profile')} aria-label={`우리 동네 ${dong}, 바꾸기`}><Icon name="pin" size={14} />{dong}</button></span> : '커뮤니티'} right={<button className="icon-btn" aria-label="알림" onClick={() => nav('/notifications')}><Icon name="bell" size={24} fill />{unseen > 0 && <span className="dot-badge" />}</button>} />
      <main className="scroll">
        <div className="pad" style={{ paddingBottom: 20 }}>
          <p className="t-b1 ink" style={{ marginBottom: 12 }}>룸메이트에게 직접 말하기 어려운 고민,<br />먼저 겪어 본 이웃에게 물어보세요</p>
          <button className="search-box" onClick={() => nav('/find/search')}><Icon name="search" size={20} />동거 고민, 자취 꿀팁 검색</button>
        </div>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="sec-head">
            <div className="sec-head-left"><h2 className="t-t1">주제별 이야기</h2></div>
            <button className="more-btn hit" onClick={() => nav('/find/community')}>전체 글<Icon name="right" size={14} /></button>
          </div>
          <div className="board-grid">
            {BOARDS.map((b) => (
              <button key={b.cat} className="board-card" onClick={() => nav(`/find/community?f=${encodeURIComponent(b.cat)}`)}>
                <span className={`icon-tile ${b.tone}`}><Icon name={b.icon} size={20} /></span>
                <span className="t-t2">{b.cat}</span>
                <span className="t-c1 muted">{b.desc}</span>
                <span className="t-c1-m mint">글 {count(b.cat)}개</span>
              </button>
            ))}
          </div>
        </section>
        <div className="band" />

        <section className="section">
          <div className="sec-head"><div className="sec-head-left"><h2 className="t-t1">지금 많이 보는 글</h2></div>
            <button className="more-btn hit" onClick={() => nav('/find/community')}>전체<Icon name="right" size={14} /></button></div>
          {hot.map((p, i) => (
            <button key={p.id} className="rank-row" onClick={() => nav(`/find/community/${p.id}`)}>
              <span className="rank-num">{i + 1}</span>
              <span className="row-text"><span className="t-b1-m">{p.title}</span><span className="t-c1 muted">{p.category} · 댓글 {p.comment_count} · 좋아요 {p.like_count}</span></span>
            </button>
          ))}
          {hot.length === 0 && <p className="t-b2 muted">아직 올라온 글이 없어요</p>}
        </section>
        <div className="band" />

        <section className="section">
          <div className="sec-head"><div className="sec-head-left"><h2 className="t-t1">{near.length && dong ? `${dong} 새 글` : '새로 올라온 글'}</h2></div>
            <button className="more-btn hit" onClick={() => nav(`/find/community?s=new${near.length ? '&f=' + encodeURIComponent('우리 동네') : ''}`)}>전체<Icon name="right" size={14} /></button></div>
          {fresh.map((p) => (
            <button key={p.id} className="rank-row" onClick={() => nav(`/find/community/${p.id}`)}>
              <span className="row-text"><span className="t-b1-m">{p.title}</span><span className="t-c1 muted">{p.category} · {p.author_name} · {timeAgo(p.created_at)}</span></span>
            </button>
          ))}
          <div className="section-action">
            <button className="btn btn-outline btn-full" onClick={() => nav('/find/community/write')}><Icon name="pen" size={16} />고민 나누기</button>
          </div>
        </section>
      </main>
      <TabBar />
    </div>
  )
}
