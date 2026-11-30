# 동거동락

둘이 사는 집의 **일정 · 약속 · 돈**을 한곳에서 관리하는 모바일 웹앱이에요.
휴대폰 브라우저에서 바로 열리고, "홈 화면에 추가"하면 앱처럼 쓸 수 있어요.

| 탭 | 할 수 있는 일 |
|---|---|
| 공동생활 | 오늘 우리 집 일정 카드(확인했어요), 이벤트 알리기(손님·늦게·재택·기타), 다가오는 일주일, 약속 제안·응답·다른 안, 오늘 지킬 약속 체크, 우리 약속, 장부·지출 기록 |
| 찾기 | 마감 임박 공동구매(시연용, 결제 없음), 동네 커뮤니티 글·댓글·좋아요·익명 |
| 마이 | 프로필, 초대 코드 보내기, 알림, 설정, 로그아웃·집 나가기 |

## 두 가지 모드

| 모드 | 언제 | 저장 위치 |
|---|---|---|
| **데모 모드** | Supabase 키가 없을 때, 또는 시작 화면의 "가입 없이 둘러보기" | 이 브라우저(localStorage). 룸메이트 '유진'이 확인·수락하는 것처럼 흉내 내요 |
| **실제 모드** | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`가 있을 때 | Supabase(Postgres). 두 사람이 각자 폰으로 가입 → 초대 코드로 같은 집 → 실시간 반영 |

## 배포하기 (처음 한 번, 약 10분)

### 1. Supabase (데이터베이스 · 로그인)
1. <https://supabase.com> 가입 → **New project** (Region: Northeast Asia (Seoul))
2. 왼쪽 **SQL Editor** → `supabase/schema.sql` 내용 전체를 붙여넣고 **Run**
3. **Authentication → Sign In / Providers → Email**에서 *Confirm email*을 끄면 메일 인증 없이 바로 가입돼요 (수업 시연용으로 추천). 켜두면 가입 후 메일의 링크를 눌러야 해요.
4. **Authentication → URL Configuration → Site URL**에 Vercel 주소(예: `https://dongeo-dongrak.vercel.app`)를 넣어요.
5. **Project Settings → API**에서 `Project URL`과 `anon public` 키(또는 *Publishable key*)를 복사해둬요.

### 2. Vercel (호스팅)
1. <https://vercel.com> → GitHub로 로그인 → **Add New → Project** → 이 저장소 **Import**
2. Framework는 Vite로 자동 인식돼요. **Environment Variables**에 아래 두 개를 추가해요.
   - `VITE_SUPABASE_URL` = 복사한 Project URL
   - `VITE_SUPABASE_ANON_KEY` = 복사한 anon(Publishable) 키
3. **Deploy** → 나온 주소를 폰에서 열면 끝. 이후 `main` 브랜치에 푸시할 때마다 자동으로 다시 배포돼요.

> anon 키는 브라우저에 공개되는 용도의 키라 괜찮아요. 데이터는 `schema.sql`의 RLS 규칙으로 "같은 집 사람만" 볼 수 있게 막혀 있어요. **service_role 키는 절대 넣지 마세요.**

## 피그마 수정 → 앱 반영

디자인 원본: Figma `3RXYTrK9WkOaxYnnAYrpPy` (Claude ai 페이지)

| 피그마에서 바꾼 것 | 앱에 반영하는 방법 |
|---|---|
| 색 변수, 텍스트 스타일 | Claude에게 "피그마 토큰 다시 가져와줘" → `design/tokens.json` 갱신 → `npm run tokens`(빌드 때 자동) → 모든 화면에 한 번에 반영 |
| 한 화면의 배치·문구 | Claude에게 "피그마의 `B/우리 집` 프레임 바뀌었어, 반영해줘" → 해당 화면 파일만 수정 → 푸시하면 자동 배포 |
| 새 화면 추가 | 프레임 이름을 알려주면 화면 파일을 새로 만들고 라우트에 연결해요 |

화면 ↔ 코드 위치

| 피그마 프레임 | 코드 |
|---|---|
| 온보딩 · 시작 / 소개 / 가입 · … | `src/screens/onboarding/Onboarding.tsx` |
| B/우리 집 (+ 날짜별) | `src/screens/home/Home.tsx` |
| B/알리기 · 선택 / 손님 / 늦게 / 재택 / 기타, 날짜 선택 | `src/screens/home/Announce.tsx` |
| B/제안 1·2·3 (차례·늘·돈) | `src/screens/home/Propose.tsx` |
| B/응답 시트, 지출 기록 시트, 오늘 전체 보기 | `src/screens/home/SheetHost.tsx` |
| B/우리 약속, 상세·변경 제안 | `src/screens/home/Promises.tsx`, `PromiseDetail.tsx` |
| B/우리 집 장부 | `src/screens/home/Ledger.tsx` |
| 찾기 · 홈 / 공동구매 / 커뮤니티 | `src/screens/find/*` |
| 마이 · … | `src/screens/my/My.tsx` |
| 이벤트 카드, TaskCard, 주간 스트립, 달력 | `src/components/cards.tsx` |
| 버튼, 칩, 세그먼트, 시트, 탭바 | `src/components/ui.tsx` |

## 접근성 색 토큰 (피그마에 아직 없는 값)
출시 전 QA에서 대비가 부족한 색을 보완하려고 `design/tokens.json`에 3개를 추가했어요. 피그마 변수에도 같은 이름으로 추가해 두면 다음 토큰 동기화 때 그대로 유지돼요.

| 토큰 | 값 | 쓰는 곳 | 대비 |
|---|---|---|---|
| `primary-ink` | `#00866B` | 주 버튼 배경, 링크·배지 글자, 내 아바타 | 흰 글자 4.54:1 |
| `text-sub` | `#6B7684` | 보조 글자, 라벨, 시간 | 흰 배경 4.62:1 |
| `orange-ink` | `#C2410C` | 할인율, 마감 타이머, 경고 문구 | 흰 배경 5.18:1 |

## 로컬에서 실행

```bash
npm install
cp .env.example .env.local   # 키를 넣으면 실제 모드, 비우면 데모 모드
npm run dev
```

## 구조

```
design/tokens.json        피그마 변수·텍스트 스타일 (디자인 토큰 원본)
scripts/build-tokens.mjs  tokens.json → src/styles/tokens.css
supabase/schema.sql       테이블 · RLS 권한 · 집 만들기/초대 코드 함수 · 실시간 설정
src/lib/backend/          demo.ts(localStorage) / supabase.ts — 같은 인터페이스
src/lib/logic.ts          차례 계산, 오늘 지킬 약속, 장부 정산 규칙
```

## 아직 안 되는 것
- 휴대폰 푸시 알림 (앱을 열면 종 모양 알림에 모여요)
- 휴대폰 번호 인증, 위치 기반 동네 인증 (이메일 가입 + 동네 선택으로 대신)
- 공동구매 실제 결제·주문
