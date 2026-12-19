<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## 위모 · Codex 공통 지침

같은 채팅에서도 **사용자 요청을 받을 때마다** 저장소 루트의 `AGENTS.md`를 디스크에서 다시 읽고 최신 지침을 적용한다. 작업 중 `git pull` 등으로 이 파일이 바뀌면 계속 진행하기 전에 다시 읽는다.

1. 작업을 시작할 때 `git status -sb`와 [개발 명세](./SPEC.md)를 확인한다. 담당 화면 번호(S1~S16)로 [PRD의 완료 조건](./PRD.md)을 찾는다. 기존 팀원 변경을 보존한다. 사용자에게 설명할 때는 한국어를 쓴다.
2. 화면과 API를 연결할 때 [docs/API.md](./docs/API.md)와 [가상 응답](./docs/examples/pods.json)을 함께 읽는다. 제안과 예시는 검토용이다. 미결 정책이 필요한 경우 가정을 명시하고 해당 결정과 무관한 부분부터 진행한다.
3. 백엔드가 API와 연결된 최소 화면을 만들고, 프론트엔드가 화면별로 이어받아 디자인을 완성한다. 아래 역할과 파일 분리 원칙에 따라 작업할 화면 번호와 수정할 파일을 먼저 확인한다.
4. 제품 목표와 완료 조건은 `PRD.md`, 화면·권한·상태 전이는 `SPEC.md`, 요청·응답은 `docs/API.md`에 반영한다. 필드가 바뀌면 예시와 사용하는 코드를 함께 점검한다. 운영에서 실제 요청 실패를 가짜 성공으로 대체하지 않는다.
5. 코드 변경 후에는 관련 시나리오와 `npm run lint`, `npm run typecheck`, `npm run build`를 확인한다. 결과에는 바꾼 파일, 검증 결과, 미검증 범위와 상대 개발자가 알아야 할 변경을 남긴다.
6. 대화 원문과 인증 정보는 공개 저장소에 넣지 않는다. [AI 협업 가이드](./docs/AI.md)에 역할별 요청 예시와 기록 방법이 있다.
7. 화면 퍼블리싱, 공통 UI 구현, 디자인 제안·리뷰를 시작하기 전에 [디자인 콘셉트](./docs/wemo-design-concept.md)를 읽는다. 확정된 세계관과 테마 범위를 적용하고, 검토 중인 그래픽·모션은 제안으로 다룬다. 실제 컬러와 그라데이션은 [공통 토큰](./src/app/wemo-colors.css), 화면 동작과 상태는 [개발 명세](./SPEC.md)를 따른다.

### 역할과 파일 분리

두 개발자가 같은 저장소에서 각자 AI와 병렬로 작업한다. 화면 작업을 시작할 때 요청과 최신 인계 기록을 확인하고, 이번에 맡은 역할(기능 연결 또는 디자인), 화면 번호와 수정할 파일을 짧게 공유한다.

| 담당 | 파일 | 책임 |
| --- | --- | --- |
| 백엔드 · 서버 | `src/app/api/`, `src/lib/supabase/`, `supabase/` | API·DB 설계와 마이그레이션, 익명 인증·세션·권한, 비즈니스 규칙, 서버 환경 설정과 배포를 맡는다. DB 접근과 환경 변수는 서버에 둔다. |
| 백엔드 · 화면 연결 | 경로별 `page.tsx`, 필요 시 `*Client.tsx`, `src/hooks/use*.ts`, `src/lib/api/` | 페이지 경로, API 호출 함수·타입, 데이터 연결, 입력 검증, 요청 상태, 중복 제출 방지와 화면 이동을 맡는다. |
| 백엔드 → 프론트엔드 | 페이지 옆 `*View.tsx` | 백엔드가 입력·버튼·결과 표시까지 동작하는 최소 UI를 만든다. 인계 후 프론트엔드는 기존 props 타입과 동작을 유지하면서 JSX를 재구성하거나 공통 컴포넌트로 분리할 수 있다. |
| 프론트엔드 · 공통 UI | `src/components/`, `src/app/globals.css`, `src/app/wemo-colors.css`, `public/`의 디자인 에셋, 공통 레이아웃의 시각 요소 | 디자인 시스템, Tailwind 스타일, 폰트·아이콘·이미지, 반응형 배치, 접근성, 애니메이션과 시각적 상호작용을 맡는다. |

- **데이터와 표시를 분리한다.** 화면 연결부가 값·로딩·오류·빈 상태·버튼 활성 여부와 이벤트 함수를 타입이 있는 props로 전달한다. View는 상태별 화면을 그리고 이벤트를 연결한다. 모달 열기·아코디언 펼치기처럼 표시에만 필요한 상태는 View에서 관리한다.
- **실제 연동을 유지한다.** View와 공통 UI에서 API·Supabase를 직접 호출하거나 인증·업무 규칙을 따로 구현하지 않는다. 실제 연결된 데이터를 목 데이터로 교체하지 않는다.
- **[S1 온보딩 예시](./README.md#s1-프론트-인계)** · `OnboardingClient.tsx`가 `useOnboarding()`의 결과를 `OnboardingView.tsx`에 전달한다. 완료 버튼은 `onSubmit(false)`로 프로필을 저장하고, 건너뛰기 버튼은 `onSubmit(true)`로 동네만 저장하도록 유지한다.
- **S12 예시** · `src/app/pods/new/page.tsx`가 `PodCreateClient.tsx`를 렌더링한다. 클라이언트 컴포넌트는 `usePodCreate()` 훅을 통해 `src/lib/api/pods.ts`의 API 함수를 사용하고, `PodCreateView.tsx`에 입력값과 `onGenerate`, `onSubmit`을 전달한다. AI 초안 생성과 직접 등록은 별도 동작으로 유지한다. 경로와 파일명은 예시이며 기존 화면 구조를 우선한다.

#### 화면별 인계

1. **기능 연결** · 백엔드는 한 화면씩 실제 동작을 확인하고 관련 변경을 커밋해 `main`에 공유한다. 화면 번호·URL, View 파일, props와 이벤트, 상태별 재현 방법, 커밋과 검증 결과를 남긴다. 가상 응답으로만 확인한 부분과 미연동 항목을 구분한다.
2. **인계 확인** · View 파일이 있어도 해당 화면의 인계가 끝났는지 확인한다. 인계 전이거나 백엔드가 다시 연결 중인 화면은 중복 구현하지 않는다. 그동안 프론트엔드는 작업이 겹치지 않는 공통 UI와 독립 컴포넌트를 먼저 만든다.
3. **디자인 적용** · 프론트엔드는 최신 `main`에서 인계받은 View의 입력값·콜백·제출 중 비활성화·오류 표시·화면 이동을 유지한다. 공통 파일을 함께 수정해야 하면 담당을 먼저 정한다. 상대방이 작업한 파일 전체를 다시 생성하지 않는다.
4. **기능 변경 요청** · 새 데이터나 이벤트가 필요하면 프론트엔드 담당 AI는 화면 번호·View 파일·필요한 props와 타입·기대 동작을 정리해 사용자에게 전달한다. 백엔드와 합의하기 전에 호출 함수·훅·페이지나 기존 props 타입과 동작을 임의로 바꾸지 않는다.
5. **재검증** · 디자인 적용 후 기존 사용자 흐름과 모바일 레이아웃·상호작용을 브라우저에서 다시 확인한다. 표시 문제는 프론트엔드가, 기능·API 문제는 백엔드가 수정하고 재검증한다.

### 보안 P0 · 해당 기능을 구현할 때 적용할 기준

인증·신청·출석·포인트를 다루기 전에 아래 기준을 확인한다. 이 지침은 기능의 채택이나 구현 완료를 뜻하지 않는다.

1. **사용자별 데이터 분리** · 공개 팟 정보와 비공개 신청·포인트 내역을 분리한다. Supabase Data API에 노출되는 테이블에는 [RLS와 최소 권한](https://supabase.com/docs/guides/api/securing-your-api)을 함께 적용한다. Supabase Auth를 쓰면 `auth.uid()`로 본인의 비공개 행만 허용하고 쓰기 시에도 소유자를 검증한다. 클라이언트가 잔액·보증금 상태·역할을 직접 바꾸지 못하게 한다.
2. **요청별 권한 확인** · 보호된 요청마다 Next.js 서버가 [검증한 세션](https://supabase.com/docs/guides/auth/server-side/creating-a-client)에서 사용자 ID를 얻고 대상 팟과 역할을 DB에서 확인한다. 프론트가 보낸 ID·역할·금액을 권한이나 정산 근거로 신뢰하지 않는다. 상태 확인용 `createPublicDbClient()`는 사용자별 접근에 쓰지 않는다. 신청·취소는 본인만 허용한다. 출석 기능을 도입하면 해당 팟의 권한 있는 방장 또는 기관 담당자에게만 출석 처리를 허용한다. 담당자에게는 별도 경로로 출석에 필요한 최소 정보만 제공한다.
3. **중복 신청·이중 정산 방지** · 팟당 사용자별 유효 신청은 DB 제약으로 한 건만 허용한다. 정원과 잔액은 각각 행 잠금 또는 조건부 갱신으로 동시 요청을 처리한다. 가상 보증금을 도입하면 정원·잔액 확인, 신청 저장, 포인트 잠금과 내역 기록을 [한 트랜잭션](https://www.postgresql.org/docs/current/tutorial-transactions.html)에서 처리한다. 잠긴 보증금은 반환 또는 기부 중 한 상태로 한 번만 전환한다. 매 처리에서 상태·잔액·내역을 함께 반영하며 실패하면 전부 롤백한다.

#### 기획을 구현할 때 구분할 사항

- S1의 카카오 버튼은 인증 요청 없이 온보딩으로 이동한다. 사용자별 저장에는 서버가 검증할 수 있는 세션이 필요하다. 온보딩 완료 시 세션이 없으면 Supabase 익명 인증을 사용한다. 이후에는 서버에서 쿠키 세션을 검증하고 재사용한다. S4의 모의 본인인증은 지원·충전·개인 모집 단계에서 별도로 처리한다.
- [PM 확인 사항 7개](./SPEC.md#pm-확인-사항)와 임시값은 팀이 결정하기 전까지 정책으로 고정하지 않는다. 보증금은 PM의 모의 포인트 흐름을 참고하고 `20,000P`는 임시값으로 취급한다. 실제 결제를 구현하지 않는다.
- S12는 개인과 기관 모두 기존 화면에서 AI 초안을 편집한다. 서버에서만 OpenAI를 호출하고, 생성 동작이 팟 등록·보증금 예치로 이어지지 않게 한다. 모집자가 직접 등록해야 한다.

#### 기능별 검증 · 구현 결과와 미검증 항목을 구분해 보고

- 서로 다른 두 세션으로 상대방의 신청·포인트 조회와 변경이 차단되는지 확인한다. 보호 API에서 미인증은 `401`, 권한 부족은 `403`인지 확인한다. 다른 팟의 출석 처리도 거부해야 한다.
- 최대 정원을 두기로 하면 두 사용자가 마지막 한 자리에 동시에 신청할 때 한 명만 성공해야 한다. 정원 정책과 관계없이 중복 클릭과 재시도에도 신청·차감은 한 번만 반영돼야 한다.
- 보증금 도입 시 반환 재시도와 반환·기부 동시 요청에서 잔액과 내역이 한 번만 바뀌는지 확인한다. 중간 실패 후 신청·잔액·내역이 모두 이전 상태인지 확인한다.

### 기능과 로컬 목업 동기화

- 기능을 추가하거나 수정할 때마다 **같은 작업에서 [로컬 목업](./README.md#프론트-로컬-목업)과 `/dev` 화면 선택 메뉴도 함께 갱신**한다. 화면이나 동작을 삭제하면 관련 예시와 메뉴도 정리한다.
- [화면 선택 메뉴](./src/app/dev/PreviewMenu.tsx)에서 새 화면과 주요 상태를 바로 열 수 있게 한다. 기존 화면을 그대로 사용하고, 기능에 따라 빈 내역·권한 부족·잔액 부족·완료 등 재현에 필요한 상태를 제공한다.
- [예시 상태](./src/lib/preview/state.ts)와 [목업 응답](./src/lib/preview/requests.ts)을 실제 API 형식과 화면 이동에 맞춘다. 신청 후 지갑과 내역처럼 연결된 화면도 함께 바뀌어야 한다. 브라우저의 API 요청은 [appFetch](./src/lib/api/app-fetch.ts)를 거치고 View에 가짜 데이터를 넣지 않는다.
- 목업은 `USE_MOCK_DATA=true`인 로컬 개발 서버에서만 켠다. 가상 데이터는 현재 탭에만 저장하고 실제 계정·DB·결제·AI를 호출하지 않는다. 새 상태를 고르거나 초기화하면 이전 목업 데이터가 남지 않아야 한다. 일반 모드와 배포 환경에서는 `/dev`가 404를 반환해야 한다.
- 인계 전에 브라우저에서 `/dev`로 해당 상태를 열고 주요 동작과 초기화를 확인한다. 실제 연동 검증과 목업 검증 결과를 구분해 메뉴 이름과 재현 방법을 함께 남긴다.

### 브라우저 테스트 및 버그 수정

- 기능을 구현하거나 수정할 때마다 Codex가 직접 브라우저를 조작해 실제 사용자 시나리오를 처음부터 끝까지 테스트한다.
- 정상 동작과 함께 오류, 빈 데이터, 중복 클릭 등 관련 예외 상황을 확인한다.
- UI 변경 시 모바일 화면에서도 레이아웃을 확인한다.
- 담당 범위의 버그는 원인을 분석하고 수정한 뒤 동일한 시나리오로 재검증한다. 상대방 담당이면 화면 번호·URL, 재현 단계, 기대 결과와 실제 결과를 정리해 사용자가 전달할 수 있게 한다.
- API 연동이 완료된 기능은 실제 API와 DB를 사용해 검증한다. 테스트 데이터는 실제 사용자 데이터와 구분한다.
- 완료 보고에 테스트 시나리오, 발견한 버그, 수정 내용, 재검증 결과와 미검증 범위를 포함한다.
- 브라우저 테스트가 불가능한 경우 사유를 명시한다.
- 별도의 Playwright 테스트 프로젝트는 구성하지 않는다.

### main에서 함께 작업하기

- 프론트와 백엔드 모두 `main`만 사용한다. 작업을 시작할 때 `git fetch origin main`으로 원격 상태를 확인한다. 작업 트리가 깨끗하고 로컬이 뒤처져 있으면 `git merge --ff-only origin/main`으로 최신화한다.
- 하나의 커밋에는 함께 검토하고 되돌릴 수 있는 변경만 담는다. 한 화면에서도 DB 마이그레이션, API, 화면 연결처럼 독립적으로 검토할 수 있는 변경은 의존 순서대로 나눈다. 관련 테스트와 명세는 해당 변경과 같이 커밋하고, 무관한 정리나 포맷 변경은 분리한다.
- 제목은 `유형(범위): 변경 내용` 형식으로 짧고 구체적으로 쓴다. 예를 들어 `feat(web): 팟 목록에 모집 주체 배지 표시`, `fix(api): 마지막 한 자리 중복 신청 방지`, `docs(team): 연동 절차 정리`처럼 작성한다.
- `git add -- <파일>`로 직접 작업한 파일만 선택한다. 같은 파일에 다른 변경이 섞여 있으면 필요한 부분만 스테이징한다. `git diff --cached`로 커밋 범위와 민감 정보 포함 여부를 확인한다.
- 푸시 직전에 다시 원격을 확인한다. 팀원 커밋이 먼저 올라왔으면 작업 트리가 깨끗할 때 미공개 로컬 커밋만 `git rebase origin/main`으로 정리하고 영향받은 부분을 재검증한다. 팀원 작업을 덮어쓰거나 강제 푸시하지 않는다.
- `git push origin main`은 운영 배포를 시작한다. 푸시 후 GitHub Actions 결과를 확인한다. 이미 공유한 커밋은 후속 커밋으로 수정한다.
