# 위모 · YAPP 14조

혼자 봉사에 나서기 망설여지는 사람이 동네 이웃과 크리스마스 봉사팟에 참여하는 웹앱입니다. 화면과 API를 하나의 Next.js App Router 프로젝트에서 개발합니다.

**함께 개발하기** · 프론트와 백엔드 모두 Codex를 사용하고 `main`에서만 작업합니다. [공통 지침과 커밋 규칙](./AGENTS.md)을 먼저 읽고, [제품 명세](./SPEC.md)에서 결정된 범위를 확인하세요.

[API 현황](./docs/API.md)과 [가상 응답](./docs/examples/pods.json)으로 화면을 먼저 개발할 수 있습니다. [AI 협업 가이드](./docs/AI.md)에 역할별 요청 예시와 대화 기록 보관 방법이 있습니다.

## 로컬 실행

Node.js 24와 npm을 사용합니다. nvm을 사용한다면 프로젝트 폴더에서 `nvm use`로 버전을 맞출 수 있습니다.

```sh
git clone https://github.com/YAPP-HACKATHON-14/santa-is-coming.git
cd santa-is-coming
npm ci
npm run dev
```

[홈 화면](http://localhost:3000)과 [API 상태](http://localhost:3000/api/health)는 환경 변수 없이 실행됩니다. API의 정상 응답은 `{"status":"ok"}`입니다.

## 개발 시작점

| 파일 | 역할 |
| --- | --- |
| `src/app/page.tsx` | 홈 화면. 임시 산타 화면을 교체하고 여기서 시작하세요. |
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

화면 작업에는 DB 설정이 필요 없습니다. 서버에서 DB를 사용할 때만 프로젝트 루트의 `.env.local`에 [.env.example](./.env.example)의 두 변수를 설정하세요. Supabase의 Connect 화면에서 프로젝트 URL과 Publishable key(`sb_publishable_`)를 확인할 수 있습니다.

- 서버에서는 [createPublicDbClient](./src/lib/supabase/server.ts)를 호출합니다. 현재 권한은 로그인하지 않은 `anon`입니다. 관리자 키나 DB 비밀번호를 넣지 마세요.
- [로컬 DB 상태](http://localhost:3000/api/health/db)는 Postgres의 `db_health()`를 호출합니다. 성공하면 HTTP 200과 `{"status":"ok"}`, 설정 누락 또는 연결 실패 시 HTTP 503과 `{"status":"unavailable"}`을 반환합니다.
- SQL 변경은 [supabase/migrations](./supabase/migrations)에 기록하세요. 새 테이블은 접근 권한과 RLS 정책을 함께 검토하고, 스키마 변경 후 [DB 타입](./src/lib/supabase/database.types.ts)을 다시 생성하세요.

`main`에 푸시하면 [GitHub Actions](./.github/workflows/deploy.yml)가 [운영 사이트](https://wimo-yapp14.vercel.app)에 앱을 배포합니다. DB 마이그레이션은 별도로 적용하세요. 운영 환경 변수는 Vercel 프로젝트의 Production에 설정합니다.

## 변경 사항 확인

```sh
npm run lint
npm run typecheck
npm run build
```

프로덕션 빌드를 로컬에서 실행하려면 빌드 후 `npm start`를 사용하세요.
