import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Empty, TabBar } from '../../components/ui'
import { GROUP_BUYS } from '../../data/groupbuys'
import { GbCard, useNow } from './GroupBuy'
import { backend } from '../../lib/backend'
import type { Post } from '../../lib/types'

const SUGGEST = ['화장지', '세제', '설거지', '정산', '습기', '손님']

export default function FindSearch() {
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') ?? '')
  const [posts, setPosts] = useState<Post[]>([])
  const now = useNow()
  useEffect(() => { backend().listPosts().then(setPosts).catch(() => setPosts([])) }, [])
  const term = (sp.get('q') ?? '').trim()
  const gb = term ? GROUP_BUYS.filter((g) => g.title.includes(term) || g.category.includes(term)) : []
  const ps = term ? posts.filter((p) => p.title.includes(term) || p.body.includes(term) || p.category.includes(term)) : []
  return (
    <div className="screen">
      <header className="appbar" style={{ paddingLeft: 8 }}>
        <button className="icon-btn" aria-label="뒤로" onClick={() => nav(-1)}><Icon name="left" size={24} /></button>
        <form className="grow" onSubmit={(e) => { e.preventDefault(); setSp(q.trim() ? { q: q.trim() } : {}, { replace: true }) }}>
          <label className="search-box" style={{ height: 44 }}>
            <Icon name="search" size={18} />
            <input autoFocus placeholder="공동구매, 우리 동네 이야기 검색" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
          </label>
        </form>
      </header>
      <main className="scroll pad">
        {!term ? (
          <div style={{ paddingTop: 12 }}>
            <p className="t-c1-m muted" style={{ marginBottom: 10 }}>추천 검색어</p>
            <div className="wrap">{SUGGEST.map((s) => <button key={s} className="chip" onClick={() => { setQ(s); setSp({ q: s }, { replace: true }) }}>{s}</button>)}</div>
          </div>
        ) : gb.length + ps.length === 0 ? (
          <Empty icon="search" title={`'${term}' 검색 결과가 없어요`} desc="다른 단어로 찾아보세요" />
        ) : (
          <div className="stack-24" style={{ paddingTop: 12 }}>
            {gb.length > 0 && <div><h2 className="t-t2" style={{ marginBottom: 12 }}>공동구매 {gb.length}</h2><div className="gb-list">{gb.map((g) => <GbCard key={g.id} g={g} now={now} />)}</div></div>}
            {ps.length > 0 && <div><h2 className="t-t2" style={{ marginBottom: 4 }}>커뮤니티 {ps.length}</h2>{ps.map((p) => (
              <button key={p.id} className="row" onClick={() => nav(`/find/community/${p.id}`)}>
                <span className="row-text"><span className="t-b1-m">{p.title}</span><span className="t-c1 muted">{p.category} · 댓글 {p.comment_count} · 좋아요 {p.like_count}</span></span>
              </button>
            ))}</div>}
          </div>
        )}
      </main>
      <TabBar />
    </div>
  )
}
