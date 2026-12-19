# 위모 API 명세서

[제품 요구사항](../PRD.md) · [화면과 상태 전이](../SPEC.md) · [미확정 사항](#미확정-사항) · [가상 응답 실행](#가상-응답-실행)

> **S1~S16 서비스 API 36개 구현** · A 프로필·세션 4개, B 팟 조회 3개, C 팟 생성 2개, D 지원·포인트 7개, E 방·출석 5개, F 후기·정산 5개, G 이력·증빙 3개, H 기관·위시리스트 7개다. 상태 확인 2개는 별도다. 시연 범위와 최종 결정이 필요한 정책(P1~P7)·연동 사항(T1~T6)은 [미확정 사항](#미확정-사항)에서 구분한다.

## 화면별 찾기

| 화면 | 계약 | 주로 확인할 내용 |
| --- | --- | --- |
| S1 · S13 · S16 | [A 온보딩과 프로필](#a-온보딩과-프로필) | 사용자별 저장, 내 정보와 공개 프로필, 다시 체험하기 |
| S2 · S3 | [B 팟 탐색](#b-팟-탐색) | 필터, 상세, 지원 가능 여부 |
| S12 | [C 팟 생성](#c-팟-생성) | AI 초안과 직접 등록, 개인과 기관의 차이 |
| S3 · S4 · S5 · S6 | [D 지원과 포인트](#d-지원과-포인트) | 모의 본인인증, 충전·환불 신청, 예치·취소 |
| S7 · S8 | [E 팟 방과 출석](#e-팟-방과-출석) | 명단·일시·장소 조회, 출석 제출과 정정 |
| S9 · S10 | [F 후기와 정산](#f-후기와-정산) | 반환, 물품 기부 견적과 확정 |
| S11 · S15 | [G 이력과 증빙](#g-이력과-증빙) | 거래 내역, 모의 증빙 열람·다운로드 |
| S13 · S14 | [H 기관과 위시리스트](#h-기관과-위시리스트) | 모의 이메일 확인·승인, 운영자 수동 승인, 물품 선택 |
| S3 · S7 · S8 | [I 시간에 따른 처리](#i-시간에-따른-처리) | 모집 마감, 봉사일 경과, 출석 기한 |

## 운영 중인 상태 확인

운영 주소는 [위모](https://wimo-yapp14.vercel.app), 로컬은 `http://localhost:3000`이다. 두 경로 모두 공개 GET이며 입력이 없다. 아래 응답 원문을 그대로 사용한다.

| 메서드와 경로 | 성공 | 실패 |
| --- | --- | --- |
| [`GET /api/health`](https://wimo-yapp14.vercel.app/api/health) | 200 `{"status":"ok"}` | DB를 호출하지 않는다. |
| [`GET /api/health/db`](https://wimo-yapp14.vercel.app/api/health/db) | 200 `{"status":"ok"}` | 설정 누락·연결 실패 시 503 `{"status":"unavailable"}` |

첫 경로가 정상이고 두 번째만 실패하면 [서버의 Supabase 설정](../README.md#supabase-연결)을 확인한다. [프론트 로컬 목업](../README.md#프론트-로컬-목업)을 켜면 DB 없이도 `/dev`에서 신청·지갑·팟 만들기 등을 미리 볼 수 있다. 실제 조회 실패를 목업으로 대체하지 않는다.

## 공통 계약

- **입력** · 같은 출처의 상대 경로를 사용한다. `{podId}` 같은 경로 변수는 필수 문자열이다. 표의 `query`는 URL 쿼리, `header`는 HTTP 헤더다. 본문이 필요한 요청은 `Content-Type: application/json`을 사용한다. `—`는 추가 입력이 없다는 뜻이다. 미지정 필드나 권한·잔액·단가를 임의로 보낸 요청은 거절한다.
- **출력** · 표의 성공 칸은 HTTP 상태와 `data` 타입이다. 성공은 `{"data": ...}`, 실패는 `{"error":{"code":"...","message":"..."}}`다. 빈 목록은 200과 `data: []`다. 상태 확인과 파일 다운로드는 각각 표에 적은 형식을 쓴다.
- **타입** · 아래 TypeScript 블록을 한 모듈로 읽는다. `?`만 생략 가능하고 `null`은 명시한 곳에서만 허용한다. ID는 해석하지 않는 문자열이다. 시각은 오프셋 포함 ISO 8601, 생년월일은 `YYYY-MM-DD`다. 날짜 판정과 표시는 한국 시간 기준이다. 인원·수량·원·포인트는 정수다.
- **권한** · 공개 조회와 최초 `POST /api/onboarding`을 제외하면 검증된 개별 세션이 필요하다. ‘본인’은 세션 소유자, ‘담당’은 해당 팟의 개인 방장 또는 기관 담당자, ‘기관’은 승인 기관 소속, ‘운영자’는 서버가 확인한 운영 권한이다. 세션과 DB에서 요청자와 역할을 확인한다. 개인화 응답은 공유 캐시에 저장하지 않는다. [보안 기준](../AGENTS.md)을 적용한다.
- **재시도** · `★` 요청에는 동작마다 새 `Idempotency-Key` 헤더를 보낸다. 통신 재시도는 키를 유지하고, 충전 후 다시 신청하는 등 새 행동에는 새 키를 쓴다. 요청자와 권한을 재검증한 뒤 같은 사용자·메서드·경로·키와 같은 입력이면 완료된 결과를 다시 준다. 다른 입력이면 409 `KEY_REUSED`, 처리 중이면 409 `IN_PROGRESS`다. 처리 중에는 같은 키로 재시도한다. 새 키로 다시 보내도 유효 신청과 정산은 중복되지 않아야 한다. [기관 모의 승인](#h-기관과-위시리스트)은 헤더 형식을 검사하고 현재 신청 행을 잠가 중복 승인을 방지한다.
- **목록** · `PageQuery`를 받는 목록은 `cursor` 생략 시 첫 페이지, `limit`은 기본 20, 허용 범위는 1~50이다. 응답은 `data` 배열 옆에 `nextCursor`를 둔다. 끝이면 `null`이다. 목록을 다시 시작하거나 필터를 바꾸면 커서를 버린다.

```typescript
type Id = string
type Instant = string
type Points = number
type PageQuery = { cursor?: string; limit?: number }
type Page<T> = { data: T[]; nextCursor: string | null }
type Failure = { error: { code: string; message: string; field?: string; shortfallPoints?: Points } }
type Organizer = "INDIVIDUAL" | "ORGANIZATION"
type OrgStatus = "NONE" | "EMAIL_VERIFIED" | "APPROVED"
type Person = { id: Id; nickname: string; profileImageUrl: string | null }
```

**공통 오류** · 각 표에는 해당 동작의 주요 추가 오류를 적었다. 화면 분기는 `code`를 사용하고 `message`는 안내용으로만 쓴다.

| HTTP | 코드 | 화면 처리 |
| --- | --- | --- |
| 400 / 422 | `BAD_REQUEST` / `INVALID_FIELD` | JSON 형식 또는 값 오류. `field`가 있으면 해당 입력에 표시한다. |
| 401 / 403 | `UNAUTHENTICATED` / `FORBIDDEN` | 세션 확인 또는 접근 차단. 보호된 쓰기 요청에서 새 사용자를 자동 생성하지 않는다. |
| 404 / 409 | `NOT_FOUND` / `INVALID_STATE` | 대상을 찾을 수 없거나 상태가 바뀌었다. 상세를 다시 조회한다. |
| 429 / 503 | `RATE_LIMITED` / `UNAVAILABLE` | 기존 입력을 유지하고 재시도 방법을 안내한다. 운영 실패를 예시로 대체하지 않는다. |

## A 온보딩과 프로필

**S1 · S13 · S16** 카카오 버튼은 요청 없이 동네 선택으로 이동한다. 프로필을 건너뛰어도 동네는 전송한다. [공개 프로필](../src/lib/api/account-activity.ts)은 내 정보와 구분한다. **TBD T1**은 사진 전달 방식이다.

| 메서드와 경로 | 접근 | 입력 | 성공 | 주요 실패 |
| --- | --- | --- | --- | --- |
| `POST /api/onboarding` | 최초 진입 또는 본인 | `Onboarding` | 200 `Me` | 422 `INVALID_FIELD`, 503 `SESSION_UNAVAILABLE` |
| `GET /api/me` | 본인 | — | 200 `Me` | 404 `PROFILE_INCOMPLETE` |
| `POST /api/me/restart` | 익명 세션 본인 | header `X-Wimo-User: Me.id` · 본문 없음 | 200 `{ restarted: true }` | 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 409 `SESSION_CHANGED`, 422 `INVALID_FIELD`, 503 `SESSION_UNAVAILABLE` |
| `GET /api/profiles/{profileId}` | 공개 | — | 200 `PublicProfile` | 404 `NOT_FOUND` |

```typescript
type Onboarding = {
  region: string
  nickname?: string
  keywords?: string[]
  talents?: string[]
  bio?: string
}
type Me = Person & {
  publicId: Id; isOperator: boolean
  region: string; keywords: string[]; talents: string[]; bio: string
  identityVerified: boolean; pointBalance: Points; orgStatus: OrgStatus
  organization: { id: Id; name: string; neighborhood: string; address: string } | null
}
type ProfilePod = { id: Id; title: string; startsAt: Instant }
type PublicProfile = Person & {
  organizerType: Organizer; bio: string; talents: string[]
  activePods: ProfilePod[]; completedPods: ProfilePod[]; receivedReviews: Review[]
}
```

- 최초 저장은 공백이 아닌 `region`(1~40자)만 필수다. `nickname`(1~20자)을 생략하면 자동 생성한다. `bio`는 200자까지, `talents`와 `keywords`는 각각 10개까지, 항목당 1~20자다. 누락된 목록은 `[]`, 소개는 빈 문자열이다. 사진 입력은 미지원이며 `profileImageUrl`을 포함한 미지정 필드는 422다. `profileImageUrl`은 `null`이다.
- 저장과 조회 모두 본인의 `identityVerified`, `pointBalance`, `orgStatus`, `organization`을 DB에서 읽는다. 첫 저장 시 인증·충전·기관 소속이 없으면 아래 예시처럼 응답한다. 모의 이름과 생년월일은 응답에 포함하지 않는다. DB 조회 실패는 503이다.
- **세션** · 완료 시 기존 쿠키를 검증한다. 세션이 없는 최초 요청에만 Supabase 익명 인증을 진행한다. 만료된 세션을 갱신하지 못했거나 검증에 실패하면 401을 반환한다. 인증은 성공하고 저장만 실패하면 발급한 쿠키를 응답에 유지해 같은 사용자로 재시도한다. 중복 클릭을 막고 재전송 시 생략한 필드나 잔액·권한을 초기화하지 않는다. 재방문 시 `GET /api/me`로 복구한다. 쿠키가 없으면 GET은 401, 세션은 있지만 프로필이 없으면 404다. 세션은 HttpOnly 쿠키에 저장되며 사이트 데이터 삭제 후 복구할 수 없다. S4 모의 본인인증은 별개다.
- **내 정보** · `POST /api/onboarding`과 `GET /api/me`에서 본인 공개 카드를 만들거나 닉네임·소개·재능을 동기화한다. `Me.id`는 세션 계정 ID다. 개인 프로필 링크는 `Me.publicId`(`u_`와 별도 공개 UUID)를 사용한다. `isOperator`는 운영자 메뉴 표시용이며 실제 운영자 권한은 DB에서 확인한다.
- **S13 다시 체험하기** · ‘다시 시작하기’를 확인했을 때만 [세션 종료](../src/app/api/me/restart/route.ts)를 요청한다. 본문·쿼리는 허용하지 않는다. 헤더의 `Me.id`는 다른 탭에서 사용자가 바뀌었는지 확인하는 값이다. 서버에서 검증한 익명 사용자 ID와 다르거나 헤더가 없으면 409로 중단하고 새로고침을 안내한다. 세션이 없으면 401, 다른 출처 또는 비익명 계정이면 403이다.
- **종료 결과** · 현재 세션만 로그아웃하고 `wimo-session` 쿠키와 분할 조각을 지운 뒤 `{"data":{"restarted":true}}`를 반환한다. 첫 화면으로 돌아가며 새 계정은 다음 온보딩을 완료할 때 생성한다. DB의 계정·신청·포인트·공개 팟을 삭제하지 않는다. 새 익명 계정에서 이전 계정을 복구할 수 없다.
- **S16 공개 경로** · `/profiles/{profileId}`에는 팟의 `organizer.id`, 후기를 쓴 사람의 `author.id`, 또는 `Me.publicId`를 사용한다. 기관은 `o_`와 기관 UUID로 식별한다. 닉네임·공개 소개·재능·이미지, 모집 활동과 받은 후기만 돌려준다. 개인 계정 ID, 관심 키워드, 잔액, 생년월일, 기관 이메일과 비공개 신청·출석 상세는 제외한다.
- **활동과 후기** · 직접 모집한 팟 중 취소된 팟은 제외하고 출석 확정 여부에 따라 진행 중과 완료로 나눈다. 참여자 활동은 `show_activity=false`가 기본값이며 앱에 공개 전환 기능은 없다. 공개를 허용한 경우에만 성사된 팟의 진행 기간과 참석이 확인된 활동을 표시한다. 기관팟 후기는 기관에, 개인팟 후기는 개인 모집자에게 귀속된다.

- **시연 데이터** · 제목이 `[QA] ` 또는 `[QA숫자] `로 시작하는 테스트 팟과 해당 팟의 후기는 공개 프로필에서 숨긴다. 본인의 신청·거래 내역과 기부 증빙은 유지한다.

**S1 최소 요청 → 200 응답 예시**

```json
{"region":"성수동"}
```

```json
{
  "data": {
    "id": "14a22026-9000-4000-8000-000000000001",
    "publicId": "u_14a22026-1000-4000-8000-000000000001", "isOperator": false,
    "nickname": "겨울이웃", "region": "성수동",
    "keywords": [], "talents": [], "bio": "", "profileImageUrl": null,
    "identityVerified": false, "pointBalance": 0, "orgStatus": "NONE", "organization": null
  }
}
```

## B 팟 탐색

**S2 · S3 조회 구현** · `GET /api/pods`와 `GET /api/pods/{podId}`를 지원한다. 신청·예치는 [D 지원과 포인트](#d-지원과-포인트)에서 다룬다. `GET /api/me/pods`는 [모집 내역](../src/lib/api/pod-creation.ts)에 연결했다. [호출 함수와 타입](../src/lib/api/pods.ts)을 화면에서 사용한다. **TBD P1·P3·T2**가 영향을 준다.

| 메서드와 경로 | 접근 | 입력 | 성공 | 주요 실패 |
| --- | --- | --- | --- | --- |
| `GET /api/pods` | 공개 | query `PodQuery` | 200 `PodCard[]` + 커서 | 422 `INVALID_FIELD` |
| `GET /api/pods/{podId}` | 공개 | — | 200 `PodDetail` | 404 `NOT_FOUND` |
| `GET /api/me/pods` | 본인 | query `PageQuery & { status?: PodState }` | 200 `ManagedPod[]` + 커서 | 422 `INVALID_FIELD` |

```typescript
type PodState = "RECRUITING" | "CONFIRMED" | "CANCELLED" | "AWAITING_ATTENDANCE" | "ATTENDANCE_CONFIRMED"
type PodQuery = PageQuery & { region?: string; organizerType?: Organizer; status?: PodState }
type AgeLimit =
  | { type: "NONE" }
  | { type: "ADULT_ONLY"; reason: string }
  | { type: "RANGE"; min: number; max: number; reason: string }
type PodCard = ProfilePod & {
  organizerType: Organizer; neighborhood: string; status: PodState
  applicantCount: number; minParticipants: number; remainingSeats: number | null
  recruitDeadline: Instant; hasApplied: boolean
}
type Eligibility = "AVAILABLE" | "LOGIN_REQUIRED" | "NEEDS_VERIFICATION" | "AGE_RESTRICTED"
  | "ALREADY_APPLIED" | "CLOSED" | "FULL" | "ORGANIZER"
type PodDetail = PodCard & {
  description: string; organizer: Person; place: string; ageLimit: AgeLimit
  maxParticipants: number | null; eligibility: Eligibility; eligibilityReason: string | null
  depositPoints: Points; myApplicationId: Id | null; canManageAttendance: boolean
  targetInfo: string | null; safetyNotice: string | null; wishlistEnabled: boolean
}
type ManagedPod = { pod: PodCard; deposit: Deposit | null; canManageAttendance: boolean }
```

- 예를 들어 `GET /api/pods?region=성수동&organizerType=ORGANIZATION`은 성수동 기관팟만 조회한다. 동네명은 공백을 제거한 뒤 정확히 일치해야 한다(최대 40자). 생략하면 프로필 동네를 쓰고, 프로필이 없거나 `region=`이면 전체 동네를 조회한다.
- `status` 기본값은 `RECRUITING`이다. 모집 중 목록은 마감 전 팟만 봉사 시작 시각과 ID 오름차순으로 반환한다. 상세는 UUID로 조회하고 마감된 팟도 확인할 수 있다. 잘못된 ID와 없는 ID 모두 404다.
- 목록은 `limit` 기본 20건, 범위 1~50건이다. 같은 동네·모집 주체·상태에서만 직전 응답의 `nextCursor`를 `cursor`로 전송한다. 조건 불일치, 중복 키, 미지정 필드와 상세 쿼리는 422다.
- 두 경로는 계정을 생성하지 않는다. 기존 쿠키가 있으면 세션을 검증한다. 세션 만료 시 401, 요청 한도 초과 시 429, DB 장애 시 503을 반환한다. 응답은 `private, no-store`다. 상세의 공개 모집자 ID는 개인 `u_`, 기관 `o_`로 시작한다.
- `applicantCount`는 유효 신청 수다. `minParticipants`는 모집 마감일에 쓰는 기준이다. 상한을 두지 않으면 `maxParticipants`와 `remainingSeats`는 `null`이다. 상한이 있을 때만 잔여석과 `FULL`을 쓴다. 최소 인원 도달은 모집 종료를 뜻하지 않는다.
- 비로그인은 `hasApplied=false`, `myApplicationId=null`, `canManageAttendance=false`다. 개인화 값은 요청마다 판정한다. 지원 불가 사유는 개인 나이를 노출하지 않는다. 마감·정원·기존 신청·모집자에 해당하지 않으면 비로그인은 `LOGIN_REQUIRED`, 모의 본인인증 전에는 `NEEDS_VERIFICATION`이다. 인증 후 연령 조건을 통과하면 `AVAILABLE`, 충족하지 못하면 `AGE_RESTRICTED`다. 잔액은 지갑에서 확인한다.
- 유효한 내 신청이 있으면 `hasApplied=true`와 `ALREADY_APPLIED`를 정원·마감 안내보다 우선해 표시한다. 팟 자체의 성사·취소 상태는 따로 보여 준다.
- **S12 구현** · `GET /api/me/pods`는 본인이 등록한 팟을 최신 생성순으로 찾는다. 기관팟은 등록 당시 승인이 지금도 유효해야 한다. `status`를 생략하면 모든 상태를 조회한다. `cursor`는 이전 페이지의 마지막 팟 UUID다. 모집자 예치가 면제된 기관은 `deposit=null`이다. 담당 팟이 없으면 빈 배열이다.

## C 팟 생성

**S12 구현** · 개인·승인 기관이 같은 입력창을 쓴다. AI는 선택 사항이다. [화면 호출 함수](../src/lib/api/pod-creation.ts)와 [등록 검증](../src/lib/supabase/pod-creation.ts)을 참고한다. **P1·P7·T2·T3**의 시연 기준은 아래와 같다.

| 메서드와 경로 | 접근 | 입력 | 성공 | 주요 실패 |
| --- | --- | --- | --- | --- |
| `POST /api/pods/draft` | 본인 | `DraftInput` | 200 `Draft` | 403 `ORG_NOT_APPROVED`, 422 `NEEDS_INPUT`, 422 `DRAFT_REFUSED`, 502 `DRAFT_INVALID`, 503 `AI_UNAVAILABLE`, 504 `AI_TIMEOUT` |
| `POST /api/pods` ★ | 본인 | `CreatePod` | 201 `CreatedPod` | 403 `ORG_NOT_APPROVED`, 409 `DEADLINE_PASSED`, 422 `INVALID_FIELD`, D의 인증·잔액 오류 |

```typescript
type DraftInput = { organizerType?: Organizer; brief: string; minParticipants?: number; targetInfo?: string; safetyNotice?: string }
type Draft = { title: string; description: string }
type CreatePod = Draft & {
  startsAt: Instant; minParticipants: number; maxParticipants?: number; ageLimit?: AgeLimit
} & (
  | { organizerType: "INDIVIDUAL"; neighborhood: string; place: string }
  | { organizerType: "ORGANIZATION"; targetInfo: string; safetyNotice: string; wishlistEnabled: boolean }
)
type CreatedPod = { pod: PodDetail; deposit: Deposit | null; pointBalance: Points }
```

1. **초안** · `brief`에 키워드 또는 문장을 받는다. 활동이 명확하면 조건을 유지하고, 막연하면 한 가지 활동을 구체화한다. 서버가 검증한 모집 주체와 필요한 입력만 OpenAI에 전달한다. 기관 전용 정보는 승인 기관만 사용한다. 수혜자 개인정보·개인 연락처·상세 주소는 보내지 않는다.
2. **검토** · 성공하면 기존 제목·소개만 채운다. 기관의 안전 안내 원문과 날짜·장소·인원은 유지한다. 입력 보완은 질문 하나를 보여 준다. 거절·불완전한 출력·장애·시간 초과에는 작성 중인 내용을 보존하고 직접 입력과 재시도를 허용한다. 초안으로 팟을 게시하거나 보증금을 예치하지 않는다.
3. **등록** · 모집자가 직접 제출한다. 봉사일은 하루, 최소 인원은 1 이상이다. 상한을 사용하면 최소 인원 이상이어야 한다. 연령 제한 생략 시 `NONE`, 제한을 두면 사유 필수, 범위는 `min ≤ max`다. 마감일은 서버가 계산한다.
4. **주체 확인** · 개인은 직접 장소를 입력하고 S4 확인 후 모집자 예치와 등록을 함께 처리한다. 기관은 승인·소속을 확인하고 기관 위치를 사용한다. 대상 유형·가구 수 등은 `targetInfo`에 넣는다. 기관이 모집하면 예치가 면제돼 `deposit=null`이다. 요청의 `organizerType`만으로 기관 권한을 주지 않는다.

**입력 제한과 재시도**

- 초안은 `organizerType` 생략 시 `INDIVIDUAL`이다. `brief`는 1~500자다. `minParticipants`는 선택이며, `targetInfo`와 `safetyNotice`는 승인된 기관만 보낼 수 있다. 이름·연락처·주소 등 일부 패턴을 차단하지만 자유 입력에서 개인정보를 모두 식별할 수는 없다. 개인 정보는 입력하지 않는다.
- [서버 호출](../src/lib/ai/pod-draft.ts)은 `gpt-6-luna`와 [고정 프롬프트 v2](../src/lib/ai/pod-prompt.ts)를 사용한다. 모델의 `DRAFT`는 제목·소개로, `NEEDS_INPUT`은 422와 질문으로 변환한다. 모델 호출 제한 시간은 12초다. 실행 인스턴스별로 사용자당 동시에 1건, 분당 8건, 전체 분당 60건을 초과하면 429다. 다시 쓰기도 매번 현재 입력만 보낸다.
- 등록은 제목 1~80자, 소개 1~2,000자, 인원 1~1,000명, 동네 1~40자, 장소 1~200자, 나이 0~120세, 사유 1~200자다. 기관은 대상 1~500자, 안전 안내 1~1,000자와 위시리스트 연결 여부를 입력한다. 시작 시각은 시간대가 포함된 ISO 8601이다. JSON 본문은 초안 16 KiB, 등록 32 KiB까지 받는다.
- 등록만 `Idempotency-Key`가 필요하다. 키는 영문·숫자와 `._:-` 조합으로 1~128자다. 팟과 개인 모집자 예치·차감·원장을 한 트랜잭션으로 처리한다. 다른 키는 별도 팟 등록이므로 응답을 잃었을 때 같은 키로 재전송한다. 상세와 잔액은 최초 처리 시점의 값이며 최신 상태는 다시 조회한다.

**초안 요청 → 200 응답 예시**

```json
{"brief":"성수동, 플로깅, 4명, 2시간","minParticipants":4}
```

```json
{"data":{"title":"성수동에서 네 명이 함께하는 플로깅","description":"두 시간 동안 성수동을 걸으며 길가의 쓰레기를 주워요. 네 명이 한 조로 움직여요."}}
```

**별도 사례** · 활동을 정하기에 입력이 부족하면 422로 질문 하나를 보낸다.

```json
{"error":{"code":"NEEDS_INPUT","message":"봉사에 쓸 수 있는 시간이나 해 보고 싶은 활동을 하나 알려 주실래요?"}}
```

**등록 요청 예시** · 사용자가 검토한 개인팟과 승인된 기관팟이다. 두 경우 모두 별도 등록 요청을 보낸다.

```json
{
  "organizerType":"INDIVIDUAL","title":"성수동 플로깅","description":"네 명이 두 시간 동안 동네를 청소해요.",
  "startsAt":"2026-12-26T10:00:00+09:00","minParticipants":4,"neighborhood":"성수동","place":"공원 입구"
}
```

```json
{
  "organizerType":"ORGANIZATION","title":"겨울 선물 포장","description":"이웃에게 전달할 선물 꾸러미를 만들어요.",
  "startsAt":"2026-12-26T14:00:00+09:00","minParticipants":3,
  "targetInfo":"동네 어르신 10가구","safetyNotice":"실내 활동, 사진 촬영 금지","wishlistEnabled":true
}
```

## D 지원과 포인트

**S3~S6 구현** · 아래 첫 여섯 경로를 [화면 호출 함수](../src/lib/api/participation.ts)와 [서버 검증](../src/lib/supabase/participation.ts)에 연결했다. 모의 본인인증과 가상 포인트만 사용한다. 카카오 버튼이나 세션 생성으로 본인인증을 완료 처리하지 않는다. [신청 취소](../src/lib/api/account-activity.ts)는 [서버](../src/lib/supabase/account-activity.ts)에서 본인과 마감 여부를 다시 확인한다. **TBD P2**는 최종 취소 정책이다.

| 메서드와 경로 | 접근 | 입력 | 성공 | 주요 실패 |
| --- | --- | --- | --- | --- |
| `POST /api/me/identity` ★ | 본인 | `MockIdentity` | 200 `{ identityVerified: true }` | 409 `ALREADY_VERIFIED`, 422 `INVALID_FIELD` |
| `GET /api/me/wallet` | 본인 | — | 200 `Wallet` | 404 `PROFILE_INCOMPLETE` |
| `POST /api/me/charges` ★ | 본인 | `{ amountWon: number }` | 201 `WalletChange` | 409 `NEEDS_VERIFICATION`, 422 `INVALID_FIELD` |
| `POST /api/me/refund-requests` ★ | 본인 | `{ points: Points }` | 201 `RefundRequest` | 409 `INSUFFICIENT_POINTS`, 422 `INVALID_FIELD` |
| `POST /api/pods/{podId}/applications` ★ | 본인 | — | 201 `Applied` | 403 `AGE_RESTRICTED`·`FORBIDDEN`, 404 `NOT_FOUND`, 409 `ALREADY_APPLIED`·`POD_FULL`·`POD_CLOSED`·`NEEDS_VERIFICATION`·`INSUFFICIENT_POINTS` |
| `GET /api/me/applications` | 본인 | query `PageQuery` | 200 `Application[]` + 커서 | 422 `INVALID_FIELD` |
| `DELETE /api/pods/{podId}/applications/{applicationId}` ★ | 본인 | — | 200 `CancelledApplication` | 404 `NOT_FOUND`, 409 `CANCELLATION_CLOSED`, `INVALID_STATE` · **TBD P2** |

```typescript
type MockIdentity = { name: string; birthDate: string }
type Wallet = {
  pointBalance: Points; heldPoints: Points; pointsPerWon: number
  participantDepositPoints: Points; creatorDepositPoints: Points
}
type WalletChange = { ledgerId: Id; creditedPoints: Points; pointBalance: Points }
type RefundRequest = { requestId: Id; status: "REQUESTED"; points: Points; createdAt: Instant }
type DepositState = "HELD" | "RETURNABLE" | "RETURNED" | "DONATED" | "FORFEITED"
type Deposit = { id: Id; podId: Id; role: "PARTICIPANT" | "CREATOR"; amount: Points; status: DepositState }
type Applied = {
  id: Id; applicationId: Id; depositId: Id; hasApplied: true; applicantCount: number
  remainingSeats: number | null; pointBalance: Points
}
type Application = {
  applicationId: Id; pod: PodCard; deposit: Deposit; createdAt: Instant
  status: "APPLIED" | "CANCELLED"; canCancel: boolean
}
type CancelledApplication = {
  applicationId: Id; status: "CANCELLED"; hasApplied: false; deposit: Deposit; pointBalance: Points
}
```

**요청 검증과 재시도**

- 온보딩 쿠키를 재사용한다. 세션이 없으면 401, 다른 출처의 `Origin`은 403이다. 서버에서 사용자를 식별한다. 응답은 `private, no-store`다.
- 네 가지 POST 요청과 취소 DELETE 요청에 `Idempotency-Key` 헤더가 필요하다. 영문 대소문자, 숫자, 마침표, 밑줄, 콜론, 하이픈을 조합한 1~128자다. 누락·형식 오류는 422 `INVALID_FIELD`다. 응답을 받지 못했거나 `IN_PROGRESS`이면 같은 키와 입력을 유지한다. 재시도로 받은 최초 결과의 잔액과 현재 잔액은 다를 수 있어 지갑을 다시 읽는다.
- 신청은 URL에 팟 UUID만 넣고 본문은 비운다. `{}`도 422다. 나머지 POST는 표에 명시된 필드만 JSON으로 보낸다. 미지정 필드와 중복 쿼리 키는 422다.
- `GET /api/me/applications`에만 `limit`(기본 20, 1~50)과 `cursor`를 사용할 수 있다. 다음 페이지는 직전 응답의 `nextCursor`(마지막 신청 UUID)를 사용한다. 끝이면 `null`이다. 본인의 내역만 돌려준다. `canCancel=true`는 모집 중이며 마감 전인 팟의 유효 신청에 예치금이 잠겨 있을 때만 받는다.
- **시연용 취소** · `/applications`에서 확인 후 본문 없이 DELETE 요청을 보낸다. 팟·신청·소유자 조합이 맞지 않으면 404다. 마감 시각이 지났거나 모집 중이 아니면 409 `CANCELLATION_CLOSED`다. 취소한 신청은 `CANCELLED`로 보존하고 예치금을 전액 반환해 지갑·이력에 한 번만 반영한다. 같은 키로 재시도하면 첫 결과를 돌려주며 새 키로 같은 신청을 다시 취소하면 409 `INVALID_STATE`다. 마감 전 빈자리가 있으면 새 신청 ID와 예치 ID로 다시 참여할 수 있다.

**한 번의 신청을 처리하는 순서**

1. S3에서 `eligibility`와 조건을 확인한다. S4에서 가상 이름(앞뒤 공백 제거 후 1~20자)과 오늘보다 이전인 가상 생년월일로 한 번 인증한다. 이름은 저장하지 않는다. 인증 후 팟을 다시 읽고 한국 시간 요청일 기준 만 나이를 판정한다. 성인 전용은 시연용으로 만 19세 이상을 적용한다(P3 미확정).
2. S5에서 사용 가능한 `pointBalance`와 예치 중인 `heldPoints`를 구분한다. 충전액은 1~1,000,000원의 정수다. 시연 환산율은 1원당 1P다. 환불 요청은 1~2,147,483,647P의 정수로 보내며 잔액 범위에서 기록만 남긴다. 실제 결제·환불은 없다.
3. S6는 지갑의 기본 예치액(임시 20,000P)보다 **팟 상세의 `depositPoints`**를 우선한다. 잔액이 부족하면 409 `INSUFFICIENT_POINTS`와 `shortfallPoints`를 받는다. 충전 후 최신 조건을 확인하고 새 키로 신청한다.
4. 확인 버튼은 신청 API 한 개만 호출한다. 서버가 마감·모집자·중복·인증·연령·정원·잔액을 검사하고 **신청, 예치, 잔액 변경, 원장 기록**을 한 트랜잭션으로 처리한다. 사용자별 팟당 유효 신청은 한 건이다.
5. **201은 신청 접수**다. `Applied.id`는 팟 ID, `applicationId`는 신청 ID, `depositId`는 예치 ID다. [마감 처리](#i-시간에-따른-처리) 뒤에는 내 신청의 `pod.status`와 `deposit.status`로 성사·취소와 반환 여부를 따로 확인한다.

**본문 없는 신청 → 201 또는 409 예시** · `POST /api/pods/pod-01/applications`에 요청 키를 붙인다. 아래는 최대 정원이 있는 가상 사례다. 실제 요청에는 조회한 UUID를 사용한다.

```json
{
  "data": {
    "id":"pod-01","applicationId":"app-01","depositId":"dep-01",
    "hasApplied":true,"applicantCount":4,"remainingSeats":0,"pointBalance":5000
  }
}
```

```json
{"error":{"code":"INSUFFICIENT_POINTS","message":"사용 가능한 포인트가 부족해요.","shortfallPoints":10000}}
```

## E 팟 방과 출석

**S7 · S8 구현** · [클라이언트 함수와 타입](../src/lib/api/pod-activity.ts) · 팟 방은 참여자 명단과 봉사 일시·장소를 조회하는 화면이다. 출석은 봉사 이후 해당 팟 담당자만 제출하고 정정한다. **TBD P6·P7·T5**를 확인한다.

| 메서드와 경로 | 접근 | 입력 | 성공 | 주요 실패 |
| --- | --- | --- | --- | --- |
| `GET /api/pods/{podId}/room` | 참여자·담당 | — | 200 `Room` | 409 `ROOM_CLOSED` |
| `GET /api/pods/{podId}/attendance/me` | 참여자 본인 | — | 200 `MyAttendance` | 404 `NOT_FOUND` |
| `GET /api/pods/{podId}/attendance` | 담당 | — | 200 `AttendanceSheet` | 409 `ATTENDANCE_NOT_OPEN` |
| `PUT /api/pods/{podId}/attendance` ★ | 담당 | `AttendanceSubmit` | 200 `AttendanceSheet` | 409 `STALE_VERSION`, `ATTENDANCE_NOT_OPEN`, 422 `INVALID_ROSTER` |
| `PATCH /api/pods/{podId}/attendance/{applicationId}` ★ | 담당 | `AttendanceCorrection` | 200 `AttendanceSheet` | 409 `STALE_VERSION`, `SETTLEMENT_CONFLICT` |

```typescript
type Room = { podId: Id; startsAt: Instant; place: string; members: Person[] }
type Presence = "ATTENDED" | "ABSENT"
type AttendanceResult = { status: Presence | "PENDING"; auto: boolean; confirmedAt: Instant | null }
type MyAttendance = AttendanceResult & { depositId: Id; review: Review | null }
type AttendanceSheet = {
  version: number; dueAt: Instant; submittedAt: Instant | null
  entries: (AttendanceResult & { applicationId: Id; nickname: string })[]
}
type AttendanceSubmit = { version: number; entries: { applicationId: Id; status: Presence }[] }
type AttendanceCorrection = { version: number; status: Presence }
```

- 방을 조회할 때마다 `CONFIRMED` 상태와 해당 팟의 유효 신청자 또는 담당자 자격을 확인한다. `startsAt`과 `place`는 팟 상세와 같은 값이다. `members`에는 유효 신청자의 공개 프로필만 담고 신청 ID와 출석 결과는 제외한다.
- 참여자는 본인 결과와 정산에 사용할 `depositId`, 작성한 후기를 본다. 미작성 후기는 `review=null`이다. 미확인 시 `PENDING`, `auto=false`, `confirmedAt=null`이다. 담당자 명단에는 유효 신청자의 신청 ID·닉네임과 출석 정보만 담는다. 개인 모집자 본인 처리 방식은 P7에서 결정한다.
- 첫 제출은 `version=1`로 시작하고, 유효 명단의 각 신청을 한 번씩 포함한다. 누락·중복·다른 팟의 신청이 섞이면 전체를 거절한다. 정정은 제출 후 한 건씩 처리한다. 제출·자동 처리·정정 때마다 버전을 올린다. 버전 충돌 시 명단을 다시 읽는다.
- **정정 제한 · TBD P6** · 아직 후기가 없고 보증금이 `RETURNABLE`인 참석자만 불참으로 정정할 수 있다. 이때 `FORFEITED` 전환과 이력 저장을 함께 처리한다. 몰수 복구, 후기 등록 이후 정정, 이미 정산된 건의 변경은 409 `SETTLEMENT_CONFLICT`로 중단한다.

**첫 제출 예시** · 두 명이 참여한 별도 팟의 명단이다.

```json
{"version":1,"entries":[{"applicationId":"10000000-0000-4000-8000-000000000011","status":"ATTENDED"},{"applicationId":"10000000-0000-4000-8000-000000000012","status":"ABSENT"}]}
```

## F 후기와 정산

**S9 · S10 구현** · 내 출석의 `depositId` 또는 신청·모집 내역의 `deposit.id`로 [정산 API](../src/lib/api/settlement.ts)를 호출한다. `GET /api/deposits/{depositId}`로 최신 상태와 가능한 동작을 확인한다. **TBD P4·P5·P6·P7·T3**을 확인한다.

| 메서드와 경로 | 접근 | 입력 | 성공 | 주요 실패 |
| --- | --- | --- | --- | --- |
| `POST /api/pods/{podId}/reviews` ★ | 참석자 | `{ body: string }` | 201 `Review` | 403 `NOT_ATTENDED`, 409 `ALREADY_REVIEWED` |
| `GET /api/deposits/{depositId}` | 본인 | — | 200 `Settlement` | 404 `NOT_FOUND` |
| `POST /api/deposits/{depositId}/return` ★ | 본인 | — | 200 `Settled` | 409 `NOT_RETURNABLE`, `ALREADY_SETTLED` |
| `POST /api/deposits/{depositId}/donation-quotes` | 본인 | `{ items: Selection[] }` | 200 `Quote` | 403 `DONATION_DISABLED`, 422 `INVALID_ITEM` |
| `POST /api/deposits/{depositId}/donations` ★ | 본인 | `{ quoteId: Id }` | 201 `DonationResult` | 403 `DONATION_DISABLED`, 409 `QUOTE_CHANGED`, `ALREADY_SETTLED`, `INSUFFICIENT_POINTS` |

```typescript
type Review = { id: Id; podId: Id; author: Person; targetProfileId: Id; body: string; createdAt: Instant }
type Item = { id: Id; name: string; pricePoints: Points; imageUrl: string | null }
type Settlement = {
  podTitle: string; organizationName: string | null
  deposit: Deposit; pointBalance: Points; canReview: boolean; canReturn: boolean
  canDonate: boolean; wishlist: Item[]; donationId: Id | null
}
type Settled = { deposit: Deposit; pointBalance: Points; ledgerId: Id }
type Selection = { itemId: Id; quantity: number }
type Quote = {
  quoteId: Id; items: (Selection & { unitPoints: Points })[]
  itemTotal: Points; deliveryFee: Points; totalPoints: Points; depositPoints: Points
  differencePoints: number; expiresAt: Instant
}
type DonationResult = Settled & { donationId: Id; status: "PAID" }
```

- **후기** · 앞뒤 공백을 뺀 1~500자를 받는다. 서버가 참석 여부와 후기 대상을 확인하고 신청별 한 건만 저장한다. 작성자는 `GET /api/pods/{podId}/attendance/me`로 다시 볼 수 있다. 후기 등록은 정산을 실행하지 않는다. 후기 본문과 작성자 공개 카드가 대상 프로필의 `receivedReviews`에 최신순으로 표시된다.
- **반환** · `HELD`에서 참석을 확인하면 `RETURNABLE`, 명시적 불참이면 `FORFEITED`다. 반환은 `RETURNABLE → RETURNED`로 전환하고 사용 가능 포인트를 복구한다. 시연에서는 개인·기관팟 참석자가 직접 선택하며 후기 등록은 선택이다. 본문 없이 요청한다. 모집자는 본인의 예치 상태만 조회할 수 있고 직접 반환하거나 기부할 수 없다. 남의 예치금과 기부·증빙은 404로 처리한다.
- **견적** · 참석한 기관팟 참여자의 반환 가능 예치금에만 적용한다. 연결된 기관 위시리스트가 없으면 `canDonate=false`, `wishlist=[]`다. 서로 다른 물품 1~50종, 각 1~99개를 받는다. 시연 수수료는 2,000P, 견적 유효 시간은 15분이다. 서버가 단가·수량·수수료를 검증한다. 견적은 잔액을 변경하지 않는다.
- **확인** · `totalPoints = itemTotal + deliveryFee`이고 `differencePoints = totalPoints - depositPoints`다. 양수는 부족분, 음수는 남는 금액이다. ‘배달비 (수수료)’를 결제 전에 별도로 표시한다. 시연에서는 남는 포인트를 돌려주고, 초과분만 지갑에서 차감한다. 잔액이 부족하면 409 `INSUFFICIENT_POINTS`에 `error.shortfallPoints`를 담는다. 최종 정책은 P5에서 결정한다.
- **기부 확정** · 본인·예치 건에 묶인 견적의 만료, 물품·가격 변경과 잔액을 재검사한다. 견적이 바뀌면 새로 조회하고 사용자 확인을 다시 받는다. `RETURNABLE → DONATED` 전환과 기부·포인트·이력을 함께 반영한다. 반환과 기부가 경합하면 한쪽만 성공한다. 정산 완료 후 불참 정정은 P6에서 별도로 다룬다.

**견적 요청 → 200 예시** · 시연용 단가와 수수료이며 차액이 없는 경우다.

```json
{"items":[{"itemId":"14a22026-5000-4000-8000-000000000001","quantity":2}]}
```

```json
{
  "data": {
    "quoteId":"14a22026-6000-4000-8000-000000000001","items":[{"itemId":"14a22026-5000-4000-8000-000000000001","quantity":2,"unitPoints":9000}],
    "itemTotal":18000,"deliveryFee":2000,"totalPoints":20000,"depositPoints":20000,
    "differencePoints":0,"expiresAt":"2026-12-26T18:15:00+09:00"
  }
}
```

## G 이력과 증빙

**S11 · S15 구현** · 내 신청 → 정산 결과 또는 설정 → [포인트·기부 이력](../src/app/history/HistoryView.tsx)에서 본인 기부 건을 다시 열 수 있다. 실제 금전 거래나 기부금영수증 발급은 없다.

| 메서드와 경로 | 접근 | 입력 | 성공 | 주요 실패 |
| --- | --- | --- | --- | --- |
| `GET /api/me/history` | 본인 | query `HistoryQuery` | 200 `LedgerEntry[]` + 커서 | 422 `INVALID_FIELD` |
| `GET /api/donations/{donationId}` | 기부자 | — | 200 `DonationDetail` | 404 `NOT_FOUND` |
| `GET /api/donations/{donationId}/proofs/{proofId}` | 기부자 | query `{ download?: boolean }` | 200 파일 | 404 `NOT_FOUND`, 409 `PROOF_NOT_READY` |

```typescript
type LedgerKind = "CHARGE" | "DEPOSIT_HOLD" | "DEPOSIT_RETURN" | "DEPOSIT_FORFEIT"
  | "DONATION" | "DONATION_CANCEL" | "REFUND_REQUEST"
type HistoryQuery = PageQuery & { type?: LedgerKind }
type LedgerEntry = {
  id: Id; type: LedgerKind; amount: Points; balanceDelta: number; balanceAfter: Points
  podId: Id | null; depositId: Id | null; donationId: Id | null; createdAt: Instant
}
type Proof = {
  id: Id; type: "RECEIPT" | "DELIVERY_CONFIRMATION" | "CERTIFICATE" | "TAX_RECEIPT"
  status: "PENDING" | "READY"; fileName: string | null
}
type DonationDetail = {
  id: Id; podId: Id; organizationName: string; status: "PAID" | "CANCELLED"
  items: (Selection & { name: string; unitPoints: Points })[]
  itemTotal: Points; deliveryFee: Points; totalPoints: Points; createdAt: Instant; proofs: Proof[]
}
```

- `/history`는 `GET /api/me/history?type=DONATION&limit=20`처럼 거래 종류별로 요청할 수 있다. `type`을 생략하면 전체 이력이다. 다음 페이지에는 마지막 거래 UUID인 `nextCursor`를 `cursor`로 전달한다. 다른 계정이나 현재 필터에 속하지 않는 커서는 422다. 빈 페이지는 `data=[]`, `nextCursor=null`이다. `DONATION_CANCEL`은 P6 결정에 대비한 조회 유형이다. 기부 취소는 지원하지 않는다.
- 이력은 최신순이다. `amount`는 거래 크기, `balanceDelta`는 사용 가능 잔액의 부호 있는 변화량이다. 20,000P 예치 시 각각 `20000`과 `-20000`이다. 이미 예치한 금액의 몰수나 환불 신청 기록은 `balanceDelta=0`이다. 예치 포인트를 기부할 때도 같은 금액을 다시 차감하지 않는다.
- S11에서는 기부 확정 응답의 `donationId`, S15에서는 거래의 `donationId`로 상세를 조회한다. 준비된 영수증·수령 확인·기부증서·기부금영수증만 열 수 있다. 확정 시 4종의 ID를 발급하고 `READY`로 둔다. 저장된 주문으로 서버가 요청마다 모의 SVG 이미지를 그린다. `download=true`면 첨부 파일, `false` 또는 생략하면 미리보기로 응답한다. 응답은 `private, no-store`이며 공개 파일 주소는 없다. 증빙 ID와 기부 건의 소속, 소유권을 매번 확인한다. 취소 후 증빙 처리는 P6에 따른다.

## H 기관과 위시리스트

**공개 미리보기** · `/settings/organization-demo`에서 로그인 없이 물품을 선택하고 참여자에게 보일 목록을 확인하거나 초기화할 수 있다. 기관 API를 호출하거나 계정·DB에 저장하지 않으며 기관 권한도 부여하지 않는다.

**기관 모의 승인** · `/settings`에서 ‘기관 인증하고 팟 만들기’를 누르면 [기관 API](../src/lib/api/organization.ts)가 `/api/me/organization` 아래의 `POST /requests` → `POST /verify` → `POST /demo-approval`을 차례로 호출한다. 메일 발송과 인증번호 표시·입력은 없다. 이전에 `EMAIL_VERIFIED`까지 진행한 사용자는 모의 승인 요청부터 재개한다. 통신 오류로 같은 작업을 재시도할 때는 성공한 단계를 건너뛴다.

| 메서드와 경로 | 접근 | 입력 | 성공 | 주요 실패 |
| --- | --- | --- | --- | --- |
| `POST /api/me/organization/requests` ★ | 본인 | `OrgRequest` | 202 `Challenge` | 409 `ALREADY_VERIFIED`·`ALREADY_APPROVED`, 429 `RATE_LIMITED` |
| `POST /api/me/organization/verify` ★ | 본인 | `{ requestId: Id; code: string }` | 200 `PendingOrg` | 422 `INVALID_CODE`, 409 `CODE_EXPIRED`·`ALREADY_VERIFIED`·`ALREADY_APPROVED` |
| `POST /api/me/organization/demo-approval` ★ | 본인 | — | 200 `Approval` | 401 `UNAUTHENTICATED`, 409 `EMAIL_NOT_VERIFIED`, 422 `INVALID_FIELD` |
| `GET /api/admin/organization-requests` | 운영자 | query `PageQuery` | 200 `PendingOrg[]` + 커서 | 403 `FORBIDDEN` |
| `POST /api/admin/organization-requests/{requestId}/approve` ★ | 운영자 | — | 200 `Approval` | 403 `FORBIDDEN`, 404 `NOT_FOUND`, 409 `EMAIL_NOT_VERIFIED`, `ALREADY_APPROVED` |
| `GET /api/me/organization/wishlist` | 기관 | — | 200 `Wishlist` | 403 `ORG_NOT_APPROVED` |
| `PUT /api/me/organization/wishlist` ★ | 기관 | `{ itemIds: Id[]; version: number }` | 200 `Wishlist` | 403 `ORG_NOT_APPROVED`, 409 `STALE_VERSION`, 422 `INVALID_ITEM` |

```typescript
type OrgRequest = { name: string; email: string; neighborhood: string; address: string }
type Challenge = { requestId: Id; expiresAt: Instant }
type PendingOrg = OrgRequest & { requestId: Id; orgStatus: "EMAIL_VERIFIED" }
type Approval = { organizationId: Id; orgStatus: "APPROVED" }
type Wishlist = { version: number; items: (Item & { selected: boolean })[] }
```

1. **신청** · `/settings`에서 기관명(1~80자), 이메일(최대 254자), 동네(1~40자), 주소(1~200자)를 보낸다. `orgStatus`는 `NONE`이다. 계정당 1분에 3건까지 신청할 수 있다. 새 요청으로 재발급하면 이전 요청은 만료된다. 응답에는 신청 ID와 만료 시각만 담는다.
2. **모의 확인** · 화면에서 1단계 응답의 `requestId`와 6자리 모의 `code` 문자열을 자동으로 보낸다. 10분이 지났거나 5회 틀리면 409 `CODE_EXPIRED`다. 성공 시 `EMAIL_VERIFIED`가 된다. 각 단계에 서로 다른 `Idempotency-Key`를 사용한다.
3. **모의 승인** · 본문과 쿼리 없이 `Idempotency-Key`를 전송한다. 키 누락·형식 오류나 추가 입력은 422다. [DB 함수](../supabase/migrations/20261219064155_approve_personal_demo_organization.sql)는 세션 본인의 이메일 확인을 마친 미종료 신청 행을 잠근다. 해당 신청이 없으면 409다. 새 기관 이름 앞에 `[체험]`과 공백을 붙이고 본인의 신청과 연결한다. 같은 신청에 대한 동시 요청이나 재시도는 이미 연결된 기관 ID를 돌려준다. 기존 타 기관에 가입시키거나 운영자 권한을 주지 않는다.
4. **승인 확인** · 두 승인 방식 모두 `Approval.organizationId`는 `o_`와 UUID로 구성한 공개 ID다. 신청자는 `GET /api/me`에서 `orgStatus=APPROVED`와 `organization`을 확인한다. `Me.organization.id`는 기관 UUID다. [서버](../src/lib/supabase/organization.ts)와 DB는 매 요청마다 현재 소속 또는 운영자 권한을 확인한다.
5. **기관팟 작성과 위시리스트** · 모의 승인 후 `/pods/new?as=organization`에서 기관팟을 기본으로 선택한다. 개인팟으로 전환할 수 있다. AI 초안과 직접 등록은 [팟 생성](#c-팟-생성)을 따른다. 새 체험 기관의 선택 물품은 처음에 비어 있다. 승인된 담당자는 `/wishlist`에서 활성 물품의 가격과 선택 여부를 본다. `PUT`은 최신 `version`과 중복 없는 물품 UUID 최대 50개로 선택 전체를 교체한다. 빈 배열은 모두 해제다. 저장 시 버전이 증가하고, 버전이 맞지 않으면 409 `STALE_VERSION`을 받고 최신 목록을 다시 읽는다. S10 기부자는 해당 기관이 선택한 물품만 보며 변경 전 견적은 다시 확인한다.

**운영자 수동 승인** · 모의 승인과 별도로 기존 승인 경로를 유지한다. 운영 권한이 있는 계정만 `/admin/organization-requests`에서 다른 사용자의 인증 완료·승인 대기 신청을 최신순으로 조회한다. 승인 요청은 본문 없이 보낸다. 자기 신청의 수동 승인은 403이다. 승인 시 새 기관과 소속을 만들며 같은 이름의 기존 기관 권한은 주지 않는다.

**전체 선택 교체 요청 예시**

```json
{"itemIds":["14a22026-5000-4000-8000-000000000001","14a22026-5000-4000-8000-000000000003"],"version":2}
```

## I 시간에 따른 처리

**현재 구현** · `recruitDeadline`에 도달하면 신청과 자진 취소를 막는다. 해당 팟의 예치자 또는 모집자가 이후 `GET /api/me`, `GET /api/me/wallet`, `GET /api/me/history`, `GET /api/me/applications`, `GET /api/me/pods` 또는 S7~S9 API·본인 보증금 조회를 호출하면 DB가 최소 인원을 판정한다. 마감과 첫 조회 사이에는 판정이 지연될 수 있다. 팟 목록·상세 조회만으로는 처리되지 않는다. 사용자가 직접 결과나 처리 시각을 지정할 수 없다.

**시연 기준** · 봉사일 다음 날 한국 시간 0시에 출석 기간을 열고 7일 뒤 같은 시각에 마감한다. 위와 같은 요청에서 기한을 판정하고, 미제출이면 전원 자동 참석을 기록한다. 개인 모집자 본인의 보증금은 유지한다.

| 시점 | 전이와 부수 효과 | 재실행 기준 |
| --- | --- | --- |
| 봉사 5일 전 마감 | `RECRUITING`에서 최소 인원 이상이면 `CONFIRMED`, 미달이면 `CANCELLED`와 개인 모집자 포함 전원 예치금 자동 반환 | 마감 이후 신청을 차단한다. 같은 예치금은 한 번만 반환한다. |
| 봉사일 경과 | `CONFIRMED → AWAITING_ATTENDANCE`, 출석 명단과 기한 공개 | 담당자만 명단을 본다. 취소된 팟은 제외한다. |
| 출석 제출 또는 봉사 후 7일 미제출 | `AWAITING_ATTENDANCE → ATTENDANCE_CONFIRMED`, 미제출 시 전원 `ATTENDED` 및 `auto=true` | 자동 처리와 수동 제출 중 하나만 먼저 반영한다. 명시적 불참을 자동 출석으로 덮어쓰지 않는다. |

## 미확정 사항

아래 항목은 특히 화면 흐름이나 금액·권한에 영향을 주므로 임시값을 코드에 고정하지 않는다. [PM 확인 사항 원문](../SPEC.md#pm-확인-사항)과 번호를 맞췄다.

### PM 결정 대기

| 번호 | 확정 전인 정책 | 영향을 받는 계약과 제안 |
| --- | --- | --- |
| P1 | 최대 정원 도입 여부 | B·C·D의 `maxParticipants`, `remainingSeats`, `POD_FULL`은 상한이 있을 때만 쓴다. 마감일의 최소 인원 판정과 구분한다. |
| P2 | 자진 취소 가능 시점과 결원 | 시연에서는 마감 전 취소 시 전액 반환하고 빈자리 재신청을 허용한다. 마감 이후 취소를 포함한 최종 규칙은 PM 결정 전이다. |
| P3 | 지원 시 연령 확인 순서 | 시연에서는 사유를 먼저 안내하고 S4 직후 판정한다. 성인 기준과 기준일은 확정 전이다. |
| P4 | 개인팟 참여자 반환 시점 | E·F에서 참석 즉시 자동 반환하고 후기는 선택으로 두는 안이다. 후기 후 반환·수동 반환 여부를 정해야 한다. |
| P5 | 기부 차액 처리 | F에서 물품값과 수수료를 합산해 남는 포인트는 반환하고 부족하면 추가 충전하는 안이다. |
| P6 | 정산 이후 출석 정정 | E·F·G에서 기존 반환분을 유지하고 기부 취소 시 실제 사용 포인트를 한 번만 복구하는 안이다. 몰수 후 참석 정정과 후기·증빙 처리는 미정이다. |
| P7 | 개인 모집자 노쇼 | C·E·F에서 모집자 본인의 출석을 누가 확인할지, 7일 자동 처리와 모집자 예치금 환급을 어떻게 분리할지 정해야 한다. |

### 연동 전에 정할 세부 사항

| 번호 | 범위 | 현재 제안 또는 미정인 값 |
| --- | --- | --- |
| T1 | S1 사진 | 사진 저장·업로드 방식과 허용 형식은 미확정이다. |
| T2 | 모집·시간 | 시연은 한국 시간 시작 일시를 필수로 받고 120시간 전에 마감한다. 마감 후 등록을 거절한다. 출석 기한 등 최종 정책은 미정이다. |
| T3 | 포인트 | 시연 기본값은 20,000P와 1원당 1P다. 개인 모집자 동액은 가정이다. 시연 수수료 2,000P와 견적 유효 시간 15분은 임시값이다. 환불 한도도 미정이다. |
| T4 | AI | 모델·프롬프트·오류 규격·현재 호출 제한은 C에 반영했다. 이전 초안을 모델에 함께 보내는 재생성은 미적용이다. |
| T5 | 팟 기한 처리 | 모집 마감과 자동 출석은 예치자 또는 모집자의 관련 요청에서 처리한다. 주기적 처리 도입 여부는 미정이다. |
| T6 | 기관 | 해커톤에서는 이메일 확인과 기관 승인을 모의로 처리한다. 운영자 수동 승인과 공개 미리보기는 별도다. 실제 이메일 발송과 기관 자격 검증 방식은 미정이다. |

### 합의에서 운영까지

프론트와 백엔드가 화면 번호, 필수값과 오류 예시를 확인하면 해당 행에 **합의**로 표시한다. Route Handler와 DB 변경을 적용한 뒤 권한·실패·재시도를 검증하고, 실제 호출이 확인된 경로만 **운영 중**으로 옮긴다. 변경 시 관련 타입·예시·사용 화면을 함께 점검한다.

## 가상 응답 실행

로컬 개발 서버에서 `USE_MOCK_DATA=true`를 설정하면 [화면 선택 메뉴](../src/app/dev/PreviewMenu.tsx)에서 예시 상태를 설정할 수 있다. 이때 화면의 [appFetch](../src/lib/api/app-fetch.ts)는 [브라우저 안에서 요청을 처리](../src/lib/preview/requests.ts)한다. 목업 신청·취소, 충전, 등록, 출석, 후기, 정산, 기부, 기관 모의 승인과 수동 승인, 위시리스트, 이력, 공개 프로필과 AI 초안은 현재 탭에만 반영한다. ‘다시 체험하기’는 직접 등록한 모집 중인 팟을 유지하고 새 사용자로 시작한다. 이 모드에서는 증빙도 브라우저가 예시 주문으로 그린다. 지원하지 않는 요청도 실제 서버로 보내지 않는다.

서버 API를 직접 호출하면 `GET /api/pods`와 `GET /api/pods/{podId}`는 [기존 8건](../src/lib/preview-pods.ts)과 [성수 인근 32건](../src/lib/preview/nearby-pods.json)을 사용한다. 탭에서 만든 팟은 포함되지 않는다. 세션이 필요한 요청과 공개 프로필 직접 조회는 503으로 거부하며 DB 상태 확인은 실제 연결을 검사한다. Vercel과 운영 빌드에서는 목업이 비활성화되고 `/dev`는 404를 반환한다.

목업 모드 검증은 개발 서버를 실행한 뒤 `PODS_TEST_ORIGIN=http://localhost:3000 PODS_TEST_MOCK=1 node --test tests/pods.test.mjs`로 진행한다.

[팟 가상 응답 6개](./examples/pods.json)는 **P1에서 상한을 4명으로 둔 경우**를 가정한 S2~S3·S6 개발용 데이터다. 기준 시각은 `2026-12-19T13:00:00+09:00`으로 고정한다. 최상위 예시의 `status`는 HTTP 상태, `body`는 응답 본문, 카드 안의 `status`는 팟 상태다. 아래 코드는 `src/app/page.tsx` 기준이다.

```ts
import samples from "../../docs/examples/pods.json";

async function sample(state: keyof typeof samples, delayMs = 0) {
  if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
  const { status, body } = samples[state];
  return Response.json(body, { status });
}

// 데이터 호출부에서 await sample("list", 500) 또는 await sample("applied", 800)
```

| 순서 | 기대 결과 |
| --- | --- |
| `list` → `applied` | 첫 카드에 같은 팟 ID의 변경분을 반영한다. 잔여석 0, `hasApplied=true`면 ‘신청 완료’다. 팟은 마감 전까지 모집 상태를 유지한다. |
| `list` → `full` → `listAfterFull` | 다른 사용자가 먼저 신청한 409 이후 목록을 다시 읽는다. 잔여석 0, `hasApplied=false`면 ‘마감’이다. |
| `empty` / `unavailable` | 200 빈 배열은 결과 없음, 503은 재시도 안내다. 로딩 중에는 중복 입력을 막는다. |

실제 연동 전에는 위 데이터로 UI 상태를 재현한다. 연동 후에는 [검증 지침](../AGENTS.md)에 따라 다른 세션의 신청·잔액·증빙 접근 차단, 동일 요청 재시도, 마지막 자리 경합(P1 적용 시), 반환과 기부의 동시 요청을 실제 API와 DB로 검증한다.
