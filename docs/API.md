# 위모 API · 화면과 서버 맞추기

현재 호출 가능한 경로는 아래 두 개다. 팟 목록과 신청은 **검토용 제안**이다. 실제 경로가 생기기 전에는 [가상 응답 JSON](./examples/pods.json)으로 화면을 확인한다.

## 운영 중

| 메서드와 경로 | 입력 | 성공 | 실패 |
| --- | --- | --- | --- |
| [GET /api/health](https://wimo-yapp14.vercel.app/api/health) | 없음 | 200 `{"status":"ok"}` | DB를 호출하지 않음 |
| [GET /api/health/db](https://wimo-yapp14.vercel.app/api/health/db) | 없음 | 200 `{"status":"ok"}` | 503 `{"status":"unavailable"}` |

홈 개발에는 환경 변수가 필요 없다. 첫 경로가 정상이고 두 번째만 503이면 [서버의 Supabase 설정](../README.md#supabase-연결)과 연결을 확인한다.

## 제안 · 팟 목록과 마지막 한 자리

기관과 개인이 각각 모집한 팟을 구분하고, 참여자가 원하는 팟에 신청한다. 아래 예시는 신청이 바로 반영되는 경우를 가정한다. **로그인 방식, 연령대 제한, 승인 절차, 보증금 처리와 신청 확정 시점은 미정**이다. 이 조건에 따라 요청과 상태가 달라질 수 있다.

| 요청 후보 | 입력 제안 | 응답 예시 키 | 화면에서 확인할 점 |
| --- | --- | --- | --- |
| `GET /api/pods` | 쿼리 없음 | `list` · 200 | 기관과 개인 배지를 각각 표시한다. |
| 같은 요청 | 동일 | `empty` · 200 | 결과가 없음을 알린다. |
| 같은 요청 | 동일 | `unavailable` · 503 | 다시 시도할 수 있게 한다. |
| `POST /api/pods/{podId}/applications` | 경로에 팟 ID, 본문 없음. 신청자 식별 방식 미정 | `applied` · 201 | 선택한 카드만 갱신하고 중복 신청을 막는다. |
| 같은 요청 | 동일 | `full` · 409 | 다른 사람이 마지막 자리를 차지했다. 성공 표시를 하지 않고 목록을 다시 조회한다. |
| `GET /api/pods` 재조회 | 쿼리 없음 | `listAfterFull` · 200 | 첫 번째 팟은 0석이고 내 신청 내역은 없다. |

예시의 `status`는 HTTP 상태, `body`는 전송할 JSON이다. 실제 응답에서 `response.status`와 `await response.json()`에 각각 대응한다. 서비스 응답은 성공 시 `{ data }`, 실패 시 `{ error: { code, message } }`를 제안한다. 기존 상태 확인 경로는 표의 형식을 유지한다.

### 프론트에서 시작하기

`src/app/page.tsx` 기준으로 아래처럼 개발용 응답을 만들 수 있다. `list`를 `empty`나 `unavailable`로 바꾸면 빈 목록과 장애를 재현할 수 있다. 두 번째 인자는 지연 시간(ms)이다.

```ts
import samples from "../../docs/examples/pods.json";

async function sample(state: keyof typeof samples, delayMs = 0) {
  if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
  const { status, body } = samples[state];
  return Response.json(body, { status });
}

// 데이터 호출부에서 await sample("list", 500) 또는 await sample("applied", 800)
```

실제 연동 시에는 데이터를 가져오는 부분을 합의한 API 호출로 교체한다. 운영에서 요청이 실패하면 오류 상태를 표시한다. 예시로 자동 대체하지 않는다.

### 예시의 필드와 화면 상태

| 필드 | 해석 |
| --- | --- |
| `id`, `title`, `neighborhood` | 필수 문자열. 카드는 `id`로 구분한다. 지역은 대략적인 범위만 표시한다. |
| `organizerType` | `ORGANIZATION`은 기관, `INDIVIDUAL`은 개인이다. |
| `startsAt` | 시간대가 포함된 ISO 8601 문자열. 한국 시간으로 표시한다. |
| `remainingSeats` | 0 이상의 정수. 남은 자리 수를 나타낸다. |
| `hasApplied` | 현재 참여자의 신청 여부를 나타내는 불리언이다. |

**같은 0석이라도 내 신청 여부에 따라 버튼이 달라진다.** 다음 두 경우를 같은 첫 번째 카드로 확인한다.

1. `list` → `applied` · 내 요청이 성공한다. 반환된 필드를 같은 `id`의 카드에 합친다. 남은 자리는 0석이고 내 버튼은 **신청 완료**다.
2. `list` → `full` → `listAfterFull` · 남이 먼저 신청한다. 409 이후 다시 조회한 결과가 0석이고 내 신청이 없으면 **마감**이다. 응답이 늦을 때 연속 클릭으로 요청이 두 번 나가지 않는지도 본다.

서버에서는 마지막 한 자리에 두 명이 동시에 신청하는 경우와 같은 사용자가 재시도하는 경우를 따로 검증한다. 실제 신청자 식별과 데이터 저장 규칙을 정한 뒤에 구현한다.

## 합의할 때 복사할 항목

| 단계 | 적을 내용 |
| --- | --- |
| 제안 | 어떤 화면에서 어떤 행동을 하는지, 메서드와 경로, 입력 위치, 사용자 식별 방법, 미결 사항 |
| 합의 | 프론트·백엔드가 확인한 필드 타입과 필수 여부, 빈 값·오류 코드, 화면별 예시 파일 |
| 구현 | 실제 Route Handler 경로, 필요한 DB 변경, 가상 응답을 걷어낸 화면 |
| 검증 | 확인한 커밋과 환경, 성공·실패 시나리오의 실제 결과, 남은 문제 |
