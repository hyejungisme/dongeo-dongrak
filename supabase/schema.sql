-- ─────────────────────────────────────────────────────────────
-- 동거동락 · Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여넣고 Run 하면 돼요.
-- 여러 번 실행해도 안전하도록 if not exists / or replace 를 썼어요.
-- ─────────────────────────────────────────────────────────────


-- 프로필 ------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  area text not null default '',
  created_at timestamptz not null default now()
);

-- 집 · 구성원 --------------------------------------------------
create table if not exists public.houses (
  id uuid primary key default gen_random_uuid(),
  name text not null default '우리 집',
  invite_code text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.house_members (
  house_id uuid not null references public.houses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (house_id, user_id)
);
create index if not exists house_members_user_idx on public.house_members (user_id);

-- 이벤트 알리기 ------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('guest', 'late', 'home', 'etc')),
  date date not null,
  hour int check (hour between 0 and 23),
  duration text,
  guests int,
  title text,
  note text,
  acked_by uuid references auth.users (id) on delete set null,
  acked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists events_house_date_idx on public.events (house_id, date);

-- 약속 (제안 포함) ----------------------------------------------
create table if not exists public.rules (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses (id) on delete cascade,
  type text not null check (type in ('turn', 'always', 'money')),
  title text not null,
  status text not null default 'proposed' check (status in ('active', 'proposed', 'declined', 'cancelled', 'ended')),
  proposed_by uuid not null references auth.users (id) on delete cascade,
  message text,
  config jsonb not null default '{}'::jsonb,
  replaces uuid references public.rules (id) on delete set null,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rules_house_idx on public.rules (house_id);

-- 지출 · 체크 ---------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses (id) on delete cascade,
  payer_id uuid not null references auth.users (id) on delete cascade,
  rule_id uuid references public.rules (id) on delete set null,
  title text not null,
  amount int not null check (amount >= 0),
  date date not null,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists expenses_house_idx on public.expenses (house_id, date);

create table if not exists public.task_checks (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses (id) on delete cascade,
  rule_id uuid not null references public.rules (id) on delete cascade,
  date date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  expense_id uuid references public.expenses (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (rule_id, date, user_id)
);

-- 커뮤니티 ------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  anonymous boolean not null default true,
  author_name text not null default '이웃',
  area text,
  category text not null check (category in ('동거 고민', '자취 꿀팁', '정산·돈', '질문')),
  title text not null check (char_length(title) between 1 and 60),
  body text not null check (char_length(body) between 1 and 2000),
  seed_likes int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  anonymous boolean not null default true,
  author_name text not null default '이웃',
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (post_id, user_id)
);

-- ─────────────────────────────────────────────────────────────
-- 권한: 같은 집 사람만 그 집 기록을 읽고 쓸 수 있어요 (RLS)
-- ─────────────────────────────────────────────────────────────

create or replace function public.is_member(h uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.house_members where house_id = h and user_id = auth.uid());
$$;

create or replace function public.shares_house(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.house_members a join public.house_members b on a.house_id = b.house_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

alter table public.profiles enable row level security;
alter table public.houses enable row level security;
alter table public.house_members enable row level security;
alter table public.events enable row level security;
alter table public.rules enable row level security;
alter table public.expenses enable row level security;
alter table public.task_checks enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_likes enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (id = auth.uid() or public.shares_house(id));
drop policy if exists "profiles write" on public.profiles;
create policy "profiles write" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles update" on public.profiles;
create policy "profiles update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "houses read" on public.houses;
create policy "houses read" on public.houses for select to authenticated using (public.is_member(id));
drop policy if exists "houses rename" on public.houses;
create policy "houses rename" on public.houses for update to authenticated using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists "members read" on public.house_members;
create policy "members read" on public.house_members for select to authenticated using (public.is_member(house_id));
drop policy if exists "members leave" on public.house_members;
create policy "members leave" on public.house_members for delete to authenticated using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['events', 'rules', 'expenses', 'task_checks'] loop
    execute format('drop policy if exists "house rw" on public.%I', t);
    execute format('create policy "house rw" on public.%I for all to authenticated using (public.is_member(house_id)) with check (public.is_member(house_id))', t);
  end loop;
end $$;

-- 커뮤니티: 원본 테이블은 내 글만 보이고, 목록은 아래 뷰(post_feed)로 읽어요.
-- 뷰가 author_id 를 감춰서 익명 글의 작성자가 드러나지 않아요.
drop policy if exists "posts own" on public.posts;
create policy "posts own" on public.posts for select to authenticated using (author_id = auth.uid());
drop policy if exists "posts write" on public.posts;
create policy "posts write" on public.posts for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "posts delete" on public.posts;
create policy "posts delete" on public.posts for delete to authenticated using (author_id = auth.uid());

drop policy if exists "comments own" on public.comments;
create policy "comments own" on public.comments for select to authenticated using (author_id = auth.uid());
drop policy if exists "comments write" on public.comments;
create policy "comments write" on public.comments for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "comments delete" on public.comments;
create policy "comments delete" on public.comments for delete to authenticated using (author_id = auth.uid());

drop policy if exists "likes own" on public.post_likes;
create policy "likes own" on public.post_likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace view public.post_feed as
select
  p.id, p.category, p.title, p.body, p.area, p.created_at,
  case when p.anonymous then '익명' else p.author_name end as author_name,
  coalesce(p.author_id = auth.uid(), false) as is_mine,
  (select count(*) from public.comments c where c.post_id = p.id)::int as comment_count,
  (p.seed_likes + (select count(*) from public.post_likes l where l.post_id = p.id))::int as like_count,
  exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked
from public.posts p;

create or replace view public.comment_feed as
select
  c.id, c.post_id, c.body, c.created_at,
  case when c.anonymous then '익명' else c.author_name end as author_name,
  coalesce(c.author_id = auth.uid(), false) as is_mine
from public.comments c;

revoke all on public.post_feed, public.comment_feed from anon;
grant select on public.post_feed, public.comment_feed to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 집 만들기 · 초대 코드로 들어가기 (서버에서 안전하게 처리)
-- ─────────────────────────────────────────────────────────────

create or replace function public.create_house(p_name text)
returns public.houses language plpgsql security definer set search_path = public as $$
declare
  h public.houses;
  code text;
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.house_members where user_id = auth.uid()) then raise exception 'already_in_house'; end if;
  loop
    code := '';
    for i in 1..6 loop code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    exit when not exists (select 1 from public.houses where invite_code = code);
  end loop;
  insert into public.houses (name, invite_code, created_by) values (coalesce(nullif(p_name, ''), '우리 집'), code, auth.uid()) returning * into h;
  insert into public.house_members (house_id, user_id) values (h.id, auth.uid());
  return h;
end $$;

create or replace function public.join_house(p_code text)
returns public.houses language plpgsql security definer set search_path = public as $$
declare h public.houses;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into h from public.houses where invite_code = upper(trim(p_code));
  if h.id is null then raise exception 'invalid_code'; end if;
  if exists (select 1 from public.house_members where house_id = h.id and user_id = auth.uid()) then return h; end if;
  if exists (select 1 from public.house_members where user_id = auth.uid()) then raise exception 'already_in_house'; end if;
  if (select count(*) from public.house_members where house_id = h.id) >= 2 then raise exception 'house_full'; end if;
  insert into public.house_members (house_id, user_id) values (h.id, auth.uid());
  return h;
end $$;

revoke all on function public.create_house(text), public.join_house(text) from public, anon;
grant execute on function public.create_house(text), public.join_house(text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 실시간: 룸메이트가 바꾼 내용이 바로 반영되게
-- ─────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['events', 'rules', 'expenses', 'task_checks', 'house_members'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 커뮤니티 예시 글 (처음 한 번만 들어가요)
-- ─────────────────────────────────────────────────────────────
do $$
declare pid uuid;
begin
  if not exists (select 1 from public.posts) then
    insert into public.posts (author_id, anonymous, author_name, category, title, body, seed_likes, created_at)
    values (null, true, '익명', '동거 고민', '룸메한테 설거지 얘기, 어떻게 꺼내요?', E'같이 산 지 3개월 됐는데 설거지를 거의 제가 해요. 말 꺼내면 분위기가 어색해질까 봐 계속 미루게 되네요.\n\n규칙을 정하자고 하면 제가 예민해 보일까요? 다들 처음에 어떻게 이야기하셨는지 궁금해요.', 41, now() - interval '2 hours')
    returning id into pid;
    insert into public.comments (post_id, author_id, anonymous, author_name, body, created_at) values
      (pid, null, false, '자취 3년차', '저는 ''우리 같이 정하자''로 시작했어요. 누가 잘못했다는 얘기 말고 앞으로의 규칙으로요.', now() - interval '90 minutes'),
      (pid, null, false, '망원동 자취러', '앱에서 약속으로 제안하니까 훨씬 덜 어색하더라고요!', now() - interval '40 minutes');

    insert into public.posts (author_id, anonymous, author_name, category, title, body, seed_likes, created_at)
    values (null, true, '익명', '정산·돈', '공과금 정산 다들 어떻게 하세요?', '관리비랑 인터넷은 반반인데 전기세는 재택하는 쪽이 더 내야 할지 고민이에요.', 32, now() - interval '5 hours')
    returning id into pid;
    insert into public.comments (post_id, author_id, anonymous, author_name, body, created_at) values
      (pid, null, false, '재택러', '저희는 재택 많은 달엔 제가 만 원 더 내기로 했어요.', now() - interval '4 hours');

    insert into public.posts (author_id, anonymous, author_name, category, title, body, seed_likes, created_at)
    values (null, false, '망원동 자취러', '자취 꿀팁', '원룸 습기 잡는 법 정리했어요', E'제습제 위치, 환기 시간, 빨래 건조까지 한 번에 정리했어요.\n\n1. 제습제는 옷장 아래쪽에\n2. 샤워 후 30분 환기\n3. 빨래는 선풍기랑 같이', 57, now() - interval '26 hours');

    insert into public.posts (author_id, anonymous, author_name, category, title, body, seed_likes, created_at)
    values (null, true, '익명', '질문', '손님 자고 가는 거 몇 번까지 괜찮으세요?', '룸메 애인이 주 2~3회 자고 가는데 이 정도면 얘기해도 될까요?', 18, now() - interval '50 hours');
  end if;
end $$;
