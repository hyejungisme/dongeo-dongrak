import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApp } from '../../lib/store'
import { AppBar, Avatar, Button, Chip, Empty, Field, Sheet, Spinner, TabBar, cx } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { backend } from '../../lib/backend'
import { timeAgo } from '../../lib/date'
import type { Comment, Post, PostCategory } from '../../lib/types'

const CATS: PostCategory[] = ['동거 고민', '자취 꿀팁', '정산·돈', '질문']
const FILTERS = ['전체', '우리 동네', ...CATS, '내 글'] as const
const GUIDE: Record<PostCategory, { tip: string; ph: string }> = {
  '동거 고민': { tip: '어떤 상황인지, 룸메이트와 이미 이야기해 봤는지 적어주면 이웃이 더 잘 도와줄 수 있어요', ph: '예) 같이 산 지 3개월인데 설거지를 거의 제가 해요. 말을 꺼내 봤는데…' },
  '정산·돈': { tip: '항목과 금액, 지금 나누는 방식을 함께 적어주세요', ph: '예) 관리비 13만 원을 반반 내는데, 재택하는 쪽이 전기를 더 써서…' },
  '자취 꿀팁': { tip: '직접 해 보고 효과가 있었던 방법을 나눠주세요', ph: '예) 원룸 습기 잡는 법: 1. 제습제는 옷장 아래쪽에…' },
  '질문': { tip: '궁금한 점을 한 문장으로 먼저 적고, 상황을 덧붙여 주세요', ph: '예) 손님이 자고 가는 건 한 달에 몇 번까지 괜찮으세요?' },
}
const catTone = (c: string) => (c === '동거 고민' ? 'tag-mint' : c === '정산·돈' ? 'tag-orange' : '')

export function Community() {
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const { profile } = useApp()
  const f = (sp.get('f') ?? '전체') as (typeof FILTERS)[number]
  const sort = sp.get('s') === 'new' ? 'new' : 'hot'
  const [posts, setPosts] = useState<Post[] | null>(null)
  useEffect(() => { backend().listPosts().then(setPosts).catch(() => setPosts([])) }, [])
  const myArea = profile?.area ?? ''
  const list = (posts ?? [])
    .filter((p) => f === '전체' || (f === '우리 동네' ? !!myArea && p.area === myArea : f === '내 글' ? p.is_mine : p.category === f))
    .sort((a, b) => (sort === 'hot' ? b.like_count + b.comment_count * 2 - (a.like_count + a.comment_count * 2) : b.created_at.localeCompare(a.created_at)))
  const setParam = (k: string, v: string | null) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }) }
  return (
    <div className="screen screen-gray">
      <AppBar back title="커뮤니티" right={<button className="icon-btn" aria-label="검색" onClick={() => nav('/find/search')}><Icon name="search" size={22} /></button>} />
      <div className="chips-scroll" style={{ padding: '4px 20px 12px', background: 'var(--color-white)' }}>
        {FILTERS.map((c) => <Chip key={c} on={f === c} onClick={() => setParam('f', c === '전체' ? null : c)}>{c === '우리 동네' && myArea ? myArea.split(' ').slice(-1)[0] : c}</Chip>)}
      </div>
      <div className="hstack pad" style={{ justifyContent: 'flex-end', gap: 4, padding: '8px 20px 0' }}>
        {(['hot', 'new'] as const).map((k) => (
          <button key={k} className={cx('more-btn', sort === k && 'ink')} style={{ fontWeight: sort === k ? 700 : 500, padding: '0 6px' }} aria-pressed={sort === k} onClick={() => setParam('s', k === 'hot' ? null : 'new')}>{k === 'hot' ? '인기순' : '최신순'}</button>
        ))}
      </div>
      <main className="scroll scroll-fab pad stack" style={{ paddingTop: 12 }}>
        {posts === null ? <Spinner /> : list.length === 0 ? <div className="group"><Empty icon="comment" title={f === '내 글' ? '아직 쓴 글이 없어요' : f === '우리 동네' ? `${myArea || '우리 동네'} 이웃 글이 아직 없어요` : '아직 글이 없어요'} desc="첫 이야기를 남겨보세요" /></div> : list.map((p) => (
          <button key={p.id} className="post-card" onClick={() => nav(`/find/community/${p.id}`)}>
            <span className={cx('tag', catTone(p.category))}>{p.category}</span>
            <h3>{p.title}</h3>
            <p className="post-preview">{p.body}</p>
            <div className="post-meta"><span>{p.author_name} · {timeAgo(p.created_at)}</span><span>댓글 {p.comment_count} · 좋아요 {p.like_count}</span></div>
          </button>
        ))}
      </main>
      <button className="fab" onClick={() => nav(`/find/community/write${(CATS as string[]).includes(f) ? '?c=' + encodeURIComponent(f) : ''}`)}><Icon name="pen" size={18} />글쓰기</button>
      <TabBar />
    </div>
  )
}

export function PostDetail() {
  const { id } = useParams()
  const app = useApp()
  const nav = useNavigate()
  const [post, setPost] = useState<Post | null | undefined>(undefined)
  const [comments, setComments] = useState<Comment[]>([])
  const [text, setText] = useState('')
  const [anon, setAnon] = useState(true)
  const [del, setDel] = useState(false)
  const load = useCallback(async () => {
    const b = backend()
    const [p, c] = await Promise.all([b.getPost(id!), b.listComments(id!)])
    setPost(p); setComments(c)
  }, [id])
  useEffect(() => { load().catch(() => setPost(null)) }, [load])

  if (post === undefined) return <div className="screen"><AppBar back title="커뮤니티" /><Spinner /></div>
  if (post === null) return <div className="screen"><AppBar back title="커뮤니티" /><Empty title="글을 찾을 수 없어요" desc="지워졌거나 주소가 잘못됐어요" /></div>

  const like = async () => {
    setPost({ ...post, liked: !post.liked, like_count: post.like_count + (post.liked ? -1 : 1) })
    try { await backend().toggleLike(post.id, !post.liked) } catch (e) { app.toast((e as Error).message, { tone: 'error' }); load() }
  }
  const send = async () => {
    const body = text.trim()
    if (!body) return
    setText('')
    try {
      await backend().createComment({ post_id: post.id, body, anonymous: anon, author_name: app.profile?.name ?? '이웃' })
      await load()
    } catch (e) { app.toast((e as Error).message, { tone: 'error' }) }
  }

  return (
    <div className="screen">
      <AppBar back title="커뮤니티" right={post.is_mine ? <button className="icon-btn" aria-label="글 지우기" onClick={() => setDel(true)}><Icon name="trash" size={20} /></button> : undefined} />
      <main className="scroll" style={{ paddingBottom: 'calc(80px + env(safe-area-inset-bottom))' }}>
        <section className="pad stack" style={{ gap: 12, paddingBottom: 16 }}>
          <span className={cx('tag', catTone(post.category))} style={{ alignSelf: 'flex-start' }}>{post.category}</span>
          <h1 className="t-h2">{post.title}</h1>
          <div className="hstack"><Avatar label={post.author_name} size={32} /><span className="row-text"><span className="t-b2-m">{post.author_name}</span><span className="t-c1 muted">{timeAgo(post.created_at)}</span></span></div>
          <hr style={{ border: 0, borderTop: '1px solid var(--color-gray-50)', width: '100%', margin: '4px 0' }} />
          <p className="post-body">{post.body}</p>
          <div className="hstack" style={{ gap: 16, marginTop: 8 }}>
            <button className={cx('hstack t-b2-m', post.liked ? 'orange' : 'ink')} style={{ gap: 4 }} onClick={like}><Icon name="heart" size={18} fill={post.liked} />좋아요 {post.like_count}</button>
            <span className="hstack t-b2-m ink" style={{ gap: 4 }}><Icon name="comment" size={18} />댓글 {post.comment_count}</span>
          </div>
          {post.category !== '자취 꿀팁' && (
            <div className="promise-hint">
              <span className="row-text"><span className="t-b2-m">우리 집에도 정해두면 좋을 이야기인가요?</span><span className="t-c1 muted">직접 말하기 어렵다면 룸메이트에게 약속으로 제안해 보세요</span></span>
              <Button small full={false} onClick={() => app.openSheet({ type: 'propose' })}>약속 제안</Button>
            </div>
          )}
        </section>
        <div className="band" />
        <section className="section">
          <h2 className="t-t2">댓글 {comments.length}</h2>
          {comments.length === 0 && <p className="t-b2 muted" style={{ paddingTop: 12 }}>첫 댓글을 남겨보세요</p>}
          {comments.map((c) => (
            <div key={c.id} className="comment">
              <Avatar label={c.author_name} size={28} mine={c.is_mine} />
              <div className="grow"><div className="hstack" style={{ gap: 6 }}><span className="t-b2-m">{c.author_name}{c.is_mine ? ' (나)' : ''}</span><span className="t-c1 muted-2">{timeAgo(c.created_at)}</span></div><p className="t-b1" style={{ marginTop: 2 }}>{c.body}</p></div>
            </div>
          ))}
        </section>
      </main>
      <form className="comment-bar" onSubmit={(e) => { e.preventDefault(); send() }}>
        <button type="button" className="hstack hit" role="checkbox" aria-checked={anon} onClick={() => setAnon(!anon)} style={{ gap: 4, flex: 'none' }}>
          <span className={cx('check', anon && 'check-on')} style={{ width: 20, height: 20, margin: 0 }}><Icon name="check" size={12} stroke={3} /></span>
          <span className="t-c1-m ink">익명</span>
        </button>
        <input placeholder="따뜻한 댓글을 남겨주세요" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} />
        <button type="submit" className="icon-btn mint" aria-label="보내기" disabled={!text.trim()} style={{ opacity: text.trim() ? 1 : 0.4 }}><Icon name="send" size={22} /></button>
      </form>
      <Sheet open={del} onClose={() => setDel(false)} title="글을 지울까요?" footer={
        <>
          <Button variant="danger" onClick={async () => { await backend().deletePost(post.id); app.toast('글을 지웠어요'); nav('/find/community', { replace: true }) }}>지우기</Button>
          <Button variant="outline" onClick={() => setDel(false)}>취소</Button>
        </>
      }><p className="t-b1 ink">지운 글과 댓글은 되돌릴 수 없어요.</p></Sheet>
    </div>
  )
}

export function PostWrite() {
  const app = useApp()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const initial = sp.get('c') as PostCategory | null
  const [cat, setCat] = useState<PostCategory>(initial && CATS.includes(initial) ? initial : '동거 고민')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [anon, setAnon] = useState(true)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      const id = await backend().createPost({ category: cat, title: title.trim(), body: body.trim(), anonymous: anon, author_name: app.profile?.name ?? '이웃', area: app.profile?.area ?? null })
      app.toast('글을 올렸어요')
      nav(`/find/community/${id}`, { replace: true })
    } catch (e) { app.toast((e as Error).message, { tone: 'error' }) } finally { setBusy(false) }
  }
  return (
    <div className="screen">
      <AppBar back title="글쓰기" right={<Button small full={false} onClick={submit} disabled={!title.trim() || !body.trim() || busy}>등록</Button>} />
      <main className="scroll pad stack-24" style={{ paddingTop: 8 }}>
        <Field label="주제"><div className="wrap">{CATS.map((c) => <Chip key={c} on={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}</div>
          <p className="t-c1 muted" style={{ marginTop: 8 }}>{GUIDE[cat].tip}</p></Field>
        <Field label="제목"><input className="input" maxLength={60} placeholder="제목을 입력해주세요" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="내용"><textarea className="textarea" style={{ minHeight: 220 }} maxLength={2000} placeholder={GUIDE[cat].ph} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <button className="hstack" onClick={() => setAnon(!anon)} style={{ textAlign: 'left' }}>
          <span className={cx('check', anon && 'check-on')}><Icon name="check" size={14} stroke={3} /></span>
          <span className="t-b1 ink">익명으로 올리기</span>
        </button>
      </main>
    </div>
  )
}
