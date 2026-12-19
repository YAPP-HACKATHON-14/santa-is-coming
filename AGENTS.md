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

1. 작업을 시작할 때 [SPEC.md](./SPEC.md)와 `git status -sb`를 확인한다. 기존 팀원 변경을 보존한다. 사용자에게 설명할 때는 한국어를 쓴다.
2. 화면과 API를 연결할 때 [docs/API.md](./docs/API.md)와 [가상 응답](./docs/examples/pods.json)을 함께 읽는다. 제안과 예시는 검토용이다. 미결 정책이 필요한 경우 가정을 명시하고 해당 결정과 무관한 부분부터 진행한다.
3. 프론트 작업은 화면·스타일과 데이터 호출부에, 서버 작업은 `src/app/api/`, `src/lib/`, `supabase/migrations/`에 집중한다. 필요하면 양쪽 영향을 먼저 짚는다. DB 접근과 환경 변수는 서버에 둔다.
4. 제품 결정은 `SPEC.md`, 요청·응답은 `docs/API.md`에 반영한다. 필드가 바뀌면 예시와 사용하는 코드를 함께 점검한다. 운영에서 실제 요청 실패를 가짜 성공으로 대체하지 않는다.
5. 코드 변경 후에는 관련 시나리오와 `npm run lint`, `npm run typecheck`, `npm run build`를 확인한다. 결과에는 바꾼 파일, 검증 결과, 미검증 범위와 상대 개발자가 알아야 할 변경을 남긴다.
6. 대화 원문과 인증 정보는 공개 저장소에 넣지 않는다. [AI 협업 가이드](./docs/AI.md)에 역할별 요청 예시와 기록 방법이 있다.

### 브라우저 테스트 및 버그 수정

- 기능을 구현하거나 수정할 때마다 Codex가 직접 브라우저를 조작해 실제 사용자 시나리오를 처음부터 끝까지 테스트한다.
- 정상 동작과 함께 오류, 빈 데이터, 중복 클릭 등 관련 예외 상황을 확인한다.
- UI 변경 시 모바일 화면에서도 레이아웃을 확인한다.
- 버그를 발견하면 원인을 분석하고 수정한 뒤 동일한 시나리오를 다시 실행해 해결 여부를 검증한다.
- API 연동이 완료된 기능은 실제 API와 DB를 사용해 검증한다. 테스트 데이터는 실제 사용자 데이터와 구분한다.
- 완료 보고에 테스트 시나리오, 발견한 버그, 수정 내용, 재검증 결과와 미검증 범위를 포함한다.
- 브라우저 테스트가 불가능한 경우 사유를 명시한다.
- 별도의 Playwright 테스트 프로젝트는 구성하지 않는다.

### main에서 함께 작업하기

- 프론트와 백엔드 모두 `main`만 사용한다. 작업을 시작할 때 `git fetch origin main`으로 원격 상태를 확인한다. 작업 트리가 깨끗하고 로컬이 뒤처져 있으면 `git merge --ff-only origin/main`으로 최신화한다.
- 하나의 커밋에는 함께 검토하고 되돌릴 수 있는 변경만 담는다. 관련 테스트와 명세는 같이 커밋하고, 무관한 정리나 포맷 변경은 분리한다.
- 제목은 `유형(범위): 변경 내용` 형식으로 짧고 구체적으로 쓴다. 예를 들어 `feat(web): 팟 목록에 모집 주체 배지 표시`, `fix(api): 마지막 한 자리 중복 신청 방지`, `docs(team): 연동 절차 정리`처럼 작성한다.
- `git add -- <파일>`로 직접 작업한 파일만 선택한다. 같은 파일에 다른 변경이 섞여 있으면 필요한 부분만 스테이징한다. `git diff --cached`로 커밋 범위와 민감 정보 포함 여부를 확인한다.
- 푸시 직전에 다시 원격을 확인한다. 팀원 커밋이 먼저 올라왔으면 작업 트리가 깨끗할 때 미공개 로컬 커밋만 `git rebase origin/main`으로 정리하고 영향받은 부분을 재검증한다. 팀원 작업을 덮어쓰거나 강제 푸시하지 않는다.
- `git push origin main`은 운영 배포를 시작한다. 푸시 후 GitHub Actions 결과를 확인한다. 이미 공유한 커밋은 후속 커밋으로 수정한다.
