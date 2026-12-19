# 위모 · YAPP 14조

혼자 봉사에 나서기 망설여지는 사람이 동네 이웃과 크리스마스 봉사팟에 참여하는 웹앱입니다. 화면과 API를 하나의 Next.js App Router 프로젝트에서 개발합니다.

**[배포 사이트](https://wimo-yapp14.vercel.app)** · S1 온보딩과 내 동네 복원, [S2 봉사팟 목록](https://wimo-yapp14.vercel.app/pods?region=)과 S3 상세 조회를 지원합니다. 기획한 기능과 개발 진행 상황은 아래 문서에서 구분해 확인하세요.

| 필요한 정보 | 읽을 문서 |
| --- | --- |
| 누구를 위한 서비스인지, 무엇을 시연할지 | [PRD · 세 역할의 여정과 완료 조건 17개](./PRD.md) |
| 화면별 동작, 데이터, 상태 전이, AI로 봉사팟 만들기 | [개발 명세 S1~S16](./SPEC.md) · [PM 확인 사항 7개](./SPEC.md#pm-확인-사항) |
| 브랜드 세계관, 화면별 테마, 퍼블리싱과 디자인 검토 기준 | [위모 디자인 콘셉트](./docs/wemo-design-concept.md) |
| 지금 호출할 수 있는 경로와 화면별 연동 제안 | [API 현황](./docs/API.md) · [팟 목록과 신청 가상 응답](./docs/examples/pods.json) |
| Codex 작업 범위, 검증, `main` 동기화와 커밋 방법 | [공통 지침](./AGENTS.md) · [역할별 요청 예시와 기록 방법](./docs/AI.md) |

프론트와 백엔드는 `main`에서 함께 작업합니다. 작업할 때 화면 번호를 공유하세요. 예를 들어 S12에서 AI가 채우는 항목은 제목과 소개이고, 등록은 모집자가 직접 합니다.

## 로컬 실행

Node.js 24와 npm을 사용합니다. nvm을 사용한다면 프로젝트 폴더에서 `nvm use`로 버전을 맞출 수 있습니다.

```sh
git clone https://github.com/YAPP-HACKATHON-14/santa-is-coming.git
cd santa-is-coming
npm ci
npm run dev
```

[홈 화면](http://localhost:3000)과 [API 상태](http://localhost:3000/api/health)는 환경 변수 없이 실행됩니다. API의 정상 응답은 `{"status":"ok"}`입니다.

## S1 프론트 인계

- [홈](http://localhost:3000)의 `src/app/HomeView.tsx`에서 시작해 [온보딩](http://localhost:3000/onboarding)의 [OnboardingView.tsx](./src/app/onboarding/OnboardingView.tsx)로 이동합니다. 카카오 버튼은 체험용 링크입니다.
- [useOnboarding](./src/hooks/useOnboarding.ts)이 `step`과 `form`, `busy`, `error`를 관리합니다. View에서는 `onChange`, `onBack`, `onNext`, `onSubmit(false)`(완료), `onSubmit(true)`(동네만 저장)를 유지하세요.
- 동네를 비워 두고 다음을 눌러 오류를 확인합니다. 프로필 단계에서 재능을 21자로 입력하면 입력을 유지하며 오류가 표시됩니다. 두 번 눌러도 저장 중에는 재제출되지 않습니다. 완료하거나 건너뛴 뒤 홈을 새로고침하면 동네와 닉네임이 복원됩니다.
- 첫 방문을 다시 시험하려면 별도 브라우저 프로필을 사용하세요. 익명 계정은 사이트 데이터 삭제 후 복구할 수 없습니다. 사진 업로드는 후속 작업입니다.

## S2·S3 프론트 인계

- S2는 홈에서 ‘봉사팟 먼저 둘러보기’를 누르거나 [전체 동네](http://localhost:3000/pods?region=)로 들어갑니다. 온보딩을 마치면 홈에서 내 동네부터 보여 줍니다. 검색으로 프로필이 바뀌지는 않습니다.
- [PodListView.tsx](./src/app/pods/PodListView.tsx)는 `regionInput`, `onRegionChange`, `onSearch`, `onAllRegions`, `onFilter`, `onMore`, `onRetry`와 `detailHref`를 유지하세요. 성수동에서 기관팟과 개인팟을 전환하고, 없는 동네를 검색해 빈 상태를 확인하세요. 전체 동네는 6개씩 읽습니다. 로딩과 재시도 시 이전 페이지를 유지합니다.
- S3는 카드에서 `/pods/[podId]`로 이동합니다. [PodDetailView.tsx](./src/app/pods/%5BpodId%5D/PodDetailView.tsx)는 `pod`, `loading`, `notFound`, `error`, `onRetry`, `backHref`를 사용합니다. 목록으로 돌아오면 검색 조건이 유지됩니다. [잘못된 주소](http://localhost:3000/pods/not-found)와 조회 실패 안내를 구분하세요.
- 두 화면 모두 [조회 API](./docs/API.md#b-팟-탐색)에 연결했습니다. 시연용 8건은 연남동·망원동·잠실동·성수동에 개인팟과 기관팟 각 1건입니다. 마감 시간이 지나면 목록에서 빠집니다. 정원과 포인트는 예시이며 지원·예치·실제 결제는 동작하지 않습니다.

## 개발 시작점

| 파일 | 역할 |
| --- | --- |
| `src/app/page.tsx` | 홈 화면 진입점 |
| `src/app/layout.tsx` | 공통 레이아웃, 메타데이터, 전역 CSS 연결 |
| `src/app/globals.css` | Tailwind CSS v4 불러오기 및 공통 스타일 |
| `src/app/api/health/route.ts` | GET 요청을 받는 Route Handler 예시 |
| `public/` | 이미지 등 정적 파일 |

`@/`는 `src/`를 가리킵니다. 공통 컴포넌트는 `src/components/`, 서버 로직은 `src/lib/`에 추가하면 됩니다.

Tailwind는 Turbopack에 연결되어 있습니다. JSX의 `className`에 필요한 스타일을 조합하세요.

```tsx
<button className="rounded-xl bg-red-600 px-4 py-2 text-white hover:bg-red-700">
  봉사 신청하기
</button>
```

공개 저장소입니다. API 키와 DB 비밀번호는 로컬의 `.env.local`에 보관하고, 브라우저에 노출되는 `NEXT_PUBLIC_` 접두사를 붙이지 마세요.

## Supabase 연결

처음 진입해 폼을 보는 데는 DB 설정이 필요 없습니다. 저장·복원까지 확인하려면 익명 로그인을 켠 Supabase 프로젝트와 `profiles` 마이그레이션이 필요합니다. 서버에서 DB를 사용할 때만 Supabase의 Connect 화면에서 프로젝트 URL과 Publishable key를 확인해 프로젝트 루트의 `.env.local`에 각각 `SUPABASE_URL`과 `SUPABASE_PUBLISHABLE_KEY`로 설정하세요.

- [createPublicDbClient](./src/lib/supabase/server.ts)는 DB 상태 확인과 비로그인 팟 조회에 사용합니다. 권한은 로그인하지 않은 `anon`입니다. 사용자별 조회·저장에는 검증된 세션이 필요합니다. 관리자 키나 DB 비밀번호를 넣지 마세요.
- [로컬 DB 상태](http://localhost:3000/api/health/db)는 Postgres의 `db_health()`를 호출합니다. 성공하면 HTTP 200과 `{"status":"ok"}`, 설정 누락 또는 연결 실패 시 HTTP 503과 `{"status":"unavailable"}`을 반환합니다.
- SQL 변경은 [supabase/migrations](./supabase/migrations)에 기록하세요. 새 테이블은 접근 권한과 RLS 정책을 함께 검토하고, 스키마 변경 후 [DB 타입](./src/lib/supabase/database.types.ts)을 다시 생성하세요.

팟 조회는 `profiles`와 비공개 테이블 5개, `read_pods` 함수까지 적용된 DB를 사용합니다. 공용 DB에는 이미 적용했습니다. 별도 테스트 DB에서만 [시연 SQL](./supabase/fixtures/preview_pods.sql)의 두 자리표시자를 서로 다른 테스트 프로필 ID로 바꾸고 실행하세요. 이어서 [권한 검증 SQL](./tests/pod-access.sql)을 통째로 실행하면 임시 신청을 롤백합니다. 실제 ID를 파일에 저장하거나 커밋하지 마세요.

`main`에 푸시하면 [GitHub Actions](./.github/workflows/deploy.yml)가 [운영 사이트](https://wimo-yapp14.vercel.app)에 앱을 배포합니다. DB 마이그레이션은 별도로 적용하세요. 운영 환경 변수는 Vercel 프로젝트의 Production에 설정합니다.

## 변경 사항 확인

```sh
npm run lint
npm run typecheck
npm run build
```

로컬 서버를 켠 상태에서 `ONBOARDING_TEST_ORIGIN=http://localhost:3000 node --test tests/onboarding.test.mjs`를 실행하면 세션과 입력 거절을 확인합니다. 앞에 `ONBOARDING_TEST_WRITE=1`을 추가하면 연결된 Supabase에 실제 익명 테스트 계정 두 개와 테스트 프로필을 만들고 재시도·복원도 확인합니다.

팟 조회는 `PODS_TEST_ORIGIN=http://localhost:3000 node --test tests/pods.test.mjs`로 확인합니다. 비로그인 GET만 사용합니다. 모집 중인 데이터가 부족하면 해당 사례는 건너뜁니다.

프로덕션 빌드를 로컬에서 실행하려면 빌드 후 `npm start`를 사용하세요.
