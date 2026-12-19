# 위모 · YAPP 14조

혼자 봉사에 나서기 망설여지는 사람이 동네 이웃과 크리스마스 봉사팟에 참여하는 웹앱입니다. 화면과 API를 하나의 Next.js App Router 프로젝트에서 개발합니다.

**[배포 사이트](https://wimo-yapp14.vercel.app)** · [전체 동네 봉사팟](https://wimo-yapp14.vercel.app/pods?region=)에서 원하는 팟을 고르고 모의 본인인증, 포인트 충전, 보증금 예치와 신청을 체험할 수 있습니다. 이름과 생년월일은 가상 정보로 입력하세요. 실제 결제는 없습니다.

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

### 프론트 로컬 목업

Supabase나 OpenAI 키 없이 실제 화면을 예시 데이터로 디자인할 수 있습니다. `package.json` 옆 `.env.local`에 아래 한 줄을 추가하고 `npm run dev`를 다시 실행하세요. 기존 환경 변수는 유지합니다.

```dotenv
USE_MOCK_DATA=true
```

[화면 미리보기](http://localhost:3000/dev)에서 원하는 상태를 누르세요. 포트가 다르면 터미널에 표시된 로컬 주소 뒤에 `/dev`를 붙이세요. 상단 **화면 선택**으로 언제든 돌아올 수 있습니다.

| 확인할 화면 | 시작 예시 |
| --- | --- |
| 시작과 탐색 | 첫 방문 · 통계 카드, 참여 방법 · 8단계, 동네 설정 · 모의 위치, 성수동 봉사팟, 비로그인 둘러보기, 전체 봉사팟 40건, 검색 결과 없음, 정원 마감 |
| 신청과 지갑 | 잔액 부족 → 15,000P 충전 → 신청 계속하기 → 신청 후 내역 확인, ‘신청 완료’에서 토스트만 재현 |
| 팟 만들기 | 인증 전 개인팟, 등록 잔액 부족 → 작성 중 충전 → 작성 화면 자동 복귀, 개인팟·기관팟 작성, AI 초안 완성 → 등록 → 내가 만든 팟 확인 |
| 내 팟 확인하기 | 내 동네 홈 → 내 팟 확인하기 → 내 신청 내역과 내가 만든 팟 각 3건, 두 탭의 빈 상태는 별도 예시 |
| 활동과 후기 | 팟 방, 출석 관리, 내 출석, 후기 작성·완료 |
| 정산과 기부 | 봉사 완료 · 산타 선물 체험, 개인팟 반환, 기관팟 물품 기부 · 일반 정산, 증빙 4종 미리보기·다운로드 |
| 설정과 기관 관리 | 위시리스트 미리보기, 기관 모의 인증, 기존 신청 이어서 승인, 승인된 기관, 기관 승인 관리, 위시리스트 관리, 기관 권한 없음, 다시 체험하기 |
| 이력과 프로필 | 마감 전 신청 취소, 기부 이력·증빙, 빈 이력, 받은 후기와 기관 공개 프로필 |

선택한 화면에서 이어서 작업하면 현재 탭의 `sessionStorage`에만 반영됩니다. 다른 상태를 선택하거나 **목업 초기화**를 누르면 이 탭의 예시와 작성 중인 목업 초안이 초기화됩니다. 가상 정보만 입력하세요. 실제 계정·DB·결제에 영향을 주지 않으며 AI 초안은 고정 예시입니다.

목업은 `localhost`, `127.0.0.1`, `[::1]`의 개발 서버에서만 동작합니다. 실제 연동으로 돌아가려면 해당 줄을 지우거나 `false`로 바꾸고 서버를 재시작하세요. 목업을 끄거나 Vercel 또는 운영 빌드에서 접속하면 `/dev`는 404를 반환합니다.

## S1 프론트 인계

- **내 위치로 설정하기**는 모의 기능입니다. 위치 권한을 요청하지 않고 항상 성수동을 선택합니다. 추천 동네는 성수동·송정동·화양동·자양동이며 다른 동네도 직접 입력할 수 있습니다.

- [홈](http://localhost:3000)은 첫 방문에 [크리스마스 소개](./src/app/WelcomeView.tsx)를 표시합니다. [통계 카드](./src/app/VolunteerStats.tsx) 아래에서 출처를 펼쳐 볼 수 있습니다. 상단 ‘참여 방법’을 누르면 [봉사 참여 8단계](./src/app/VolunteerJourney.tsx)로 이동합니다. 페이지 하단의 ‘카카오로 시작하기’는 별도 인증 없이 [온보딩](http://localhost:3000/onboarding)으로 이동합니다. 오른쪽 위 ‘선물 체험하기’는 로그인 없이 예시 기관팟에서 시작합니다.
- 기존 사용자는 동네 홈으로 바로 진입합니다. 상단 WEMO 글자를 누르면 세션을 유지한 채 [서비스 소개](http://localhost:3000/about)를 다시 볼 수 있습니다. 목업의 ‘참여 방법 · 8단계’는 이 소개 화면의 `#how` 영역을 엽니다.
- [useOnboarding](./src/hooks/useOnboarding.ts)이 `step`과 `form`, `busy`, `error`를 관리합니다. View에서는 `onChange`, `onBack`, `onNext`, `onSubmit(false)`(완료), `onSubmit(true)`(동네만 저장)를 유지하세요.
- 동네를 비워 두고 다음을 눌러 오류를 확인합니다. 프로필 단계에서 재능을 21자로 입력하면 입력을 유지하며 오류가 표시됩니다. 두 번 눌러도 저장 중에는 재제출되지 않습니다. 완료하거나 건너뛴 뒤 홈을 새로고침하면 동네와 닉네임이 복원됩니다. 상세에서 시작한 경우 `/onboarding?podId=…`로 이동한 뒤 저장하면 해당 팟 상세로 돌아갑니다.
- 첫 방문을 다시 시험하려면 별도 브라우저 프로필을 사용하세요. 익명 계정은 사이트 데이터 삭제 후 복구할 수 없습니다. 사진 업로드는 후속 작업입니다.

## S2·S3 프론트 인계

- S2 [전체 동네](http://localhost:3000/pods?region=)는 직접 접속할 때 비로그인 상태에서도 볼 수 있습니다. 온보딩을 마치면 홈에서 내 동네부터 보여 줍니다. 검색으로 프로필이 바뀌지는 않습니다.
- 로그인한 홈 상단에서 잔액을 누르면 지갑, 톱니바퀴를 누르면 설정으로 이동합니다. **내 팟 확인하기**는 [내 신청 내역](http://localhost:3000/applications) 탭을 열고, [내가 만든 팟](http://localhost:3000/my-pods) 탭으로 전환할 수 있습니다. 비로그인 상태라면 동네를 설정한 뒤 선택했던 탭으로 돌아옵니다.
- [내 팟 상단과 탭](./src/components/PodHistoryView.tsx)과 [내역 카드](./src/components/PodHistoryCard.tsx)는 두 화면이 공유합니다. 카드에서 상세를 열고 상단 화살표를 눌러 원래 탭으로 복귀하는지, 신청 취소 후 홈 잔액이 바뀌는지 확인하세요.
- [PodListView.tsx](./src/app/pods/PodListView.tsx)는 `regionInput`, `onRegionChange`, `onSearch`, `onAllRegions`, `onFilter`, `onMore`, `onRetry`와 `detailHref`를 유지하세요. 성수동에서 기관팟과 개인팟을 전환하고, 없는 동네를 검색해 빈 상태를 확인하세요. 전체 동네는 6개씩 읽습니다. 로딩과 재시도 시 이전 페이지를 유지합니다.
- S3는 카드에서 `/pods/[podId]`로 이동합니다. [PodDetailView.tsx](./src/app/pods/%5BpodId%5D/PodDetailView.tsx)는 `pod`, `loading`, `notFound`, `error`, `onRetry`, `backHref`, `backLabel`을 사용합니다. 신청 버튼은 `applicationLink`가 있을 때만 표시하고, 모집 중 신청 직후 `showApplied`로 토스트를 띄웁니다. `onDismissApplied`로 닫으며 `balance`는 상단 지갑에 표시합니다. 목록으로 돌아오면 검색 조건이 유지됩니다. [잘못된 주소](http://localhost:3000/pods/not-found)와 조회 실패 안내를 구분하세요.
- 두 화면 모두 [조회 API](./docs/API.md#b-팟-탐색)에 연결했습니다. 기존 시연용 8건에 [성수 인근 예시 32건](./src/lib/preview/nearby-pods.json)을 추가했습니다. 추천 동네마다 개인팟 4건과 기관팟 4건이 추가됐고, 운영에서는 마감이 지나면 목록에서 빠집니다. 실제 모임은 열리지 않습니다. 운영 신청·예치는 DB에 저장되므로 개인 계정의 기록과 구분해 테스트하세요.

## S4~S6 프론트 인계

[지원과 포인트 API](./docs/API.md#d-지원과-포인트)는 [호출 함수](./src/lib/api/participation.ts)와 [참여 훅](./src/hooks/useParticipation.ts)을 통해 연결합니다. 디자인 작업은 아래 View와 [공통 표시 영역](./src/app/ParticipationView.tsx)에서 진행하세요. `busy` 중에는 연속 제출을 막고 `retrying`이면 기존 입력과 요청 키로 재시도합니다. 로딩·오류·재시도·동네 설정 안내와 보증금 안내를 유지하세요.

| 화면과 경로 | 디자인 파일 | 유지할 동작 |
| --- | --- | --- |
| S4 `/verify?podId=…` | [VerifyView](./src/app/verify/VerifyView.tsx) | `name`·`birthDate`, `onNameChange`·`onDateChange`·`onSubmit`을 연결합니다. 이미 인증했으면 팟 신청 확인으로, `intent=create`이면 작성 또는 충전 화면으로, 그 외에는 지갑으로 갑니다. |
| S5 `/wallet?podId=…` | [WalletView](./src/app/wallet/WalletView.tsx) | `balance`·`held`·`shortfall`을 구분합니다. `onModeChange`·`onAmountChange`·`onSubmit`, `verifyHref`·`applyHref`·`blockedReason`에 따른 이동과 차단을 유지하세요. |
| S6 `/pods/[podId]/apply` | [ApplyView](./src/app/pods/%5BpodId%5D/apply/ApplyView.tsx) | `pod.depositPoints`와 `balance`를 비교한 결과를 표시합니다. `nextHref`가 있으면 `nextLabel` 링크를, 없으면 `onApply` 버튼을 사용하세요. |
| [내 신청 내역](http://localhost:3000/applications) | [ApplicationsView](./src/app/applications/ApplicationsView.tsx) | `items`에서 팟 상태와 예치 상태를 함께 보여 줍니다. 빈 목록, 상세 링크, `hasMore`·`onMore`를 유지하세요. `canCancel`일 때만 `onSelect`로 취소를 확인하고 `onConfirm`으로 확정합니다. |

**화면 확인 순서**

1. 온보딩을 마치고 내 신청 내역의 빈 상태를 확인하세요. 연령 제한이 없는 모집 중 팟에서 신청을 시작하고 S4에 제공된 가상 정보로 인증합니다.
2. S6에서 부족분을 확인하고 S5로 이동합니다. 0원은 제출되지 않아야 합니다. 부족분을 모의 충전하면 ‘신청 계속하기’가 표시됩니다. 환불 요청은 기록만 남고 잔액을 바꾸지 않습니다.
3. S6에서 보증금을 맡기고 신청합니다. 두 번 눌러도 신청은 한 건입니다. 상세의 ‘신청 완료 · 성사 대기’ 토스트가 4초 뒤 사라지고 새로고침해도 다시 뜨지 않는지 확인하세요. 상단 지갑의 잔액과 내 신청 내역의 ‘예치 중’도 확인하세요.
4. 마감 후 해당 팟의 예치자나 모집자가 지갑·내 정보·내 신청·내가 만든 팟 중 하나를 조회하면 DB가 성사를 판정합니다. 미달이면 내 신청에 모집 취소와 반환 완료가 표시됩니다. 성사된 팟은 ‘팟 방 들어가기’로 이어집니다.

## S7~S9 프론트 인계

팟 상세와 [내 신청 내역](http://localhost:3000/applications)·[내가 만든 팟](http://localhost:3000/my-pods)에서 상태에 따라 이동합니다. 디자인은 아래 View 세 파일에서 이어갈 수 있습니다. [API 호출 함수](./src/lib/api/pod-activity.ts)와 [중복 제출 방지 훅](./src/hooks/usePodActivityWrite.ts)은 그대로 사용하세요.

| 경로 | 디자인 파일 | 유지할 동작 |
| --- | --- | --- |
| `/pods/{podId}/room` | [RoomView](./src/app/pods/%5BpodId%5D/room/RoomView.tsx) | 성사된 팟의 참여자·담당자에게 `room`의 일시·장소·명단을 표시합니다. 채팅은 없습니다. 봉사 다음 날부터 닫힌 방의 출석 링크를 유지합니다. |
| `/pods/{podId}/attendance` | [AttendanceView](./src/app/pods/%5BpodId%5D/attendance/AttendanceView.tsx) | 담당자는 `sheet`에서 전원을 선택하고 확인 후 제출합니다. `onChoose`, `onSave`, `onBack`, `onRefresh`와 불참 시 보증금 경고를 유지하세요. 참여자는 `mine`으로 본인 결과만 확인하고 참석한 경우에만 후기로 이동합니다. |
| `/pods/{podId}/review` | [ReviewView](./src/app/pods/%5BpodId%5D/review/ReviewView.tsx) | `body` 1~500자와 `onChange`, `onSave`, `onRefresh`를 연결합니다. 한 번 등록한 후기는 다시 열어도 읽기 전용입니다. 후기를 저장한 뒤 보증금 정산과 내역 확인으로 이동할 수 있습니다. |

- 테스트용 팟에서 마감 후 성사 → 봉사 다음 날 0시(한국 시간) → 출석 대기 → 담당자 제출 → 참여자 후기 순서로 확인합니다. 7일간 미제출이면 다음 관련 요청에서 자동 참석으로 처리합니다. 시간과 역할은 DB에서 확인합니다.
- 출석표 누락·중복과 오래된 버전은 거절합니다. `busy`나 `retrying`이면 입력을 잠그고, 통신 실패 시 같은 내용과 키로 재시도합니다. 출석 정정과 반환 제한은 [개발 명세](./SPEC.md)를 참고하세요.
- 별도 테스트 DB에서 [SQL 검증](./tests/pod-activity.sql)을 실행하면 출석·후기 시나리오를 확인하고 롤백합니다. `ACTIVITY_TEST_ORIGIN=http://localhost:3000 node --test tests/pod-activity.test.mjs`는 비로그인 접근을 검사합니다. `ACTIVITY_TEST_POD_ID`에 테스트 팟 UUID도 지정하면 새 익명 테스트 계정 하나로 비참여자 접근 차단을 검사합니다.

## S10~S11 프론트 인계

**봉사 완료 체험하기**는 봉사 시작 전에도 팟 상세·내 팟·팟 방에서 볼 수 있습니다. [산타 선물 체험](https://wimo-yapp14.vercel.app/santa)에서는 별도 가입 없이 예시 기관팟으로 시작합니다. [체험 화면](./src/app/santa/SantaClient.tsx)은 팟에서 온 경우 공개 상세만 읽고, 출석·잔액·신청·정산 기록을 바꾸지 않습니다. 새로고침하면 체험이 초기화됩니다.

- 위시리스트가 있는 기관팟은 체험 잔액 3,000,000P로 시작합니다. 충전이나 견적 만료 없이 **물품 선택 → 기부 총액 확인하기 → 물품 기부 확정하기 → 모의 증빙 확인** 순서로 진행하세요.
- 예시 물품 네 가지를 하나씩 고르면 물품 30,000P와 배달비 2,000P를 합쳐 32,000P입니다. 보증금 20,000P 외에 체험 잔액에서 사용하는 12,000P가 강조되는지 확인하세요.
- 개인팟이나 위시리스트가 꺼진 기관팟에서는 전액 반환을 체험하거나 ‘예시 기관팟에서 선물 고르기’를 누르세요. 아래의 실제 사용자별 정산 흐름은 그대로 유지합니다.

참석 확인 후 [내 신청 내역](http://localhost:3000/applications)의 **보증금 정산하기** 또는 내 출석·후기에서 시작합니다. 후기 작성은 선택입니다. 신청 내역에서 이미 정산한 결과를 다시 볼 수 있고, [내가 만든 팟](http://localhost:3000/my-pods)에서는 개인 모집자 보증금 상태를 확인합니다. [API 계약](./docs/API.md#f-후기와-정산)과 [호출 함수](./src/lib/api/settlement.ts)를 참고하세요.

| 경로 | 디자인 파일 | 유지할 동작 |
| --- | --- | --- |
| `/deposits/{depositId}` | [SettlementView](./src/app/deposits/%5BdepositId%5D/SettlementView.tsx) | `detail`에 따라 전액 반환 또는 기관 물품 선택을 보여 줍니다. `onReturn`과 `onQuote`는 확인 단계로만 이동하고, `onConfirm`이 정산합니다. 재시도 중에는 입력을 잠그고 견적이 바뀌면 `onRefresh`로 다시 읽습니다. |
| `/wallet?depositId=…` | [WalletView](./src/app/wallet/WalletView.tsx) | 부족분을 모의 충전한 후 `settlementHref`로 돌아갑니다. 같은 탭이면 수량만 복원하고 견적을 다시 확인합니다. |
| `/donations/{donationId}` | [DonationView](./src/app/donations/%5BdonationId%5D/DonationView.tsx) | 기부한 물품·수수료·총액과 `proofs`에 연결된 증빙 네 종류를 표시합니다. 로그인 쿠키가 전달되도록 같은 출처의 이미지 주소를 사용하고 이미지 최적화 프록시를 거치지 않습니다. |

1. 개인팟에서 전액 반환을 확인하고 새로고침 후 반환 버튼이 사라지는지 확인하세요. 기관팟은 위시리스트가 연결된 경우에만 물품 기부가 가능합니다.
2. 시연 물품인 겨울 양말 세트 2개와 배달비(수수료)를 합하면 20,000P입니다. 한 개면 9,000P가 돌아오고 세 개면 9,000P가 추가로 필요합니다. 포인트는 모두 체험용입니다.
3. 기부 후 내 신청 내역에서 **기부 내역·증빙 확인 → 기부 증빙 보기**로 다시 열 수 있습니다. 실제 결제, 배송, 세금 신고용 영수증은 제공하지 않습니다.

## S12 프론트 인계

하단 만들기 버튼은 작성 중에도 보입니다. 필수값과 참여 조건을 모두 채워야 활성화됩니다. 개인팟은 모의 본인인증과 잔액 확인까지 마쳐야 하며, 입력을 끝내기 전에도 인증과 충전을 진행하고 돌아올 수 있습니다. AI 요청란과 최대 인원은 선택입니다.

팟 목록에서 **봉사팟 만들기**를 누르면 [작성 화면](http://localhost:3000/pods/new)으로 이동합니다. 서버에서만 `OPENAI_API_KEY`를 읽습니다. 키가 없으면 직접 작성과 등록은 그대로 사용할 수 있습니다. 실제 사용자 개인정보나 연락처를 입력하지 마세요.

| 경로 | 디자인 파일 | 유지할 동작 |
| --- | --- | --- |
| `/pods/new` | [PodCreateView](./src/app/pods/new/PodCreateView.tsx) | [작성 훅](./src/hooks/usePodCreate.ts)의 `form`, `onChange`, `onGenerate`, `onSubmit`을 연결합니다. AI는 제목과 소개만 채웁니다. 보완 질문, 생성 실패 때의 수동 입력, 이전 글 복원, 기관 승인 여부, 마감 안내와 예치액을 유지하세요. |
| `/verify?intent=create` · `/wallet?intent=create` | [VerifyView](./src/app/verify/VerifyView.tsx) · [WalletView](./src/app/wallet/WalletView.tsx) | 같은 탭에서 충전에 성공하면 즉시 작성 화면으로 돌아갑니다. 작성 내용과 갱신된 잔액을 확인하세요. 일부만 충전해도 복귀하며 등록은 직접 누릅니다. |
| `/my-pods` | [ManagedPodsView](./src/app/my-pods/ManagedPodsView.tsx) | [내가 만든 팟](http://localhost:3000/my-pods)에서 개인 모집자 예치 또는 기관 면제, 상태, 상세 링크와 `onMore`를 유지합니다. 참여자로 신청한 내역은 `/applications`에서 봅니다. |

1. **초안** · “크리스마스에 4명”으로 질문을 확인하고 “성수동 공원 플로깅, 4명, 2시간”으로 제목과 소개를 생성합니다. AI 글을 고치거나 직접 작성합니다.
2. **등록** · 봉사 일시를 5일보다 뒤로 선택합니다. 인증과 충전 후에도 제목·장소가 유지되는지 확인합니다. 등록은 별도 버튼으로만 실행합니다. `busy`나 `retrying`일 때 수정과 생성은 잠급니다. 응답을 받지 못하면 동일 요청으로 재시도합니다.
3. **결과** · 등록 직후 상세와 내가 만든 팟을 확인합니다. 테스트 DB에서 [등록·예치 SQL 테스트](./tests/pod-creation.sql)는 시연 데이터가 필요하며 종료 시 롤백합니다. [HTTP 테스트](./tests/pod-creation.test.mjs)는 `POD_CREATION_TEST_ORIGIN`을 지정하고 실행합니다. `POD_CREATION_TEST_SESSION=1`은 별도 익명 테스트 계정을 생성하며 `POD_CREATION_TEST_LIVE_AI=1`도 설정하면 모델을 한 번 호출합니다.

## S13~S16 프론트 인계

**기관팟 만들기** · 온보딩 후 [설정](https://wimo-yapp14.vercel.app/settings)에서 **기관 인증하고 팟 만들기**를 한 번 누르세요. 모의 이메일 확인과 승인 후 기관팟 작성 화면이 열립니다. 메일 발송이나 인증번호 입력은 없습니다. 기관명과 장소는 팟에 공개되므로 예시 정보만 사용하세요. 사용자마다 `[체험]`으로 시작하는 새 기관을 만들며 기존 기관에 소속되거나 운영자 권한을 받지 않습니다.

**공개 미리보기** · [위시리스트 미리보기](https://wimo-yapp14.vercel.app/settings/organization-demo)에서 로그인 없이 물품을 골라 참여자에게 보일 목록을 확인할 수 있습니다. 이 화면은 선택을 저장하거나 권한을 부여하지 않습니다.

**다시 체험하기** · 설정 하단의 **다시 체험하기**에서 **취소**하면 현재 계정을 유지합니다. **다시 시작하기**를 누르면 이 브라우저의 익명 세션을 끝내고 첫 화면으로 돌아갑니다. 기존 신청과 포인트 기록은 서버에 남고 공개 팟도 유지됩니다. 종료한 익명 계정은 복구할 수 없습니다. 다음 온보딩을 마치면 새 계정이 만들어집니다.

[기관 API](./src/lib/api/organization.ts)와 [이력·공개 프로필·취소 API](./src/lib/api/account-activity.ts)는 로컬 목업에서도 같은 화면으로 연결됩니다.

| 경로 | 디자인 파일 | 유지할 동작 |
| --- | --- | --- |
| S13 `/settings` | [SettingsView](./src/app/settings/SettingsView.tsx) | 신청 → 모의 이메일 확인 → 모의 승인을 순서대로 처리합니다. `EMAIL_VERIFIED`인 경우 **모의 승인하고 기관팟 만들기**로 이어갑니다. 이미 승인된 계정은 **기관팟 만들기**로 바로 이동합니다. 성공하면 `/pods/new?as=organization`으로 이동합니다. |
| S13 설정 하단 | [RestartView](./src/app/settings/RestartView.tsx) | 취소·확인을 구분하고 [다시 시작 요청](./src/lib/api/restart.ts)에 현재 `Me.id`를 전달합니다. 계정이 바뀌었으면 새로고침을 안내합니다. |
| 운영자 `/admin/organization-requests` | [OrganizationRequestsView](./src/app/admin/organization-requests/OrganizationRequestsView.tsx) | 대기 중인 다른 신청만 확인합니다. `onSelect` 후 `onApprove`로 승인하고 목록을 갱신합니다. |
| S14 `/wishlist` | [WishlistView](./src/app/wishlist/WishlistView.tsx) | 승인된 기관만 `onToggle`과 `onSave`로 물품 전체를 교체합니다. 모두 해제하면 기부가 중지됩니다. 버전 충돌 시 최신 목록을 다시 읽습니다. |
| S15 `/history` | [HistoryView](./src/app/history/HistoryView.tsx) | `onType`으로 필터를 바꾸고 `onMore`로 다음 이력을 봅니다. 거래 금액과 실제 잔액 변화를 나눠 표시하고 기부 건은 S11로 연결합니다. |
| S16 `/profiles/{profileId}` | [ProfileView](./src/app/profiles/%5BprofileId%5D/ProfileView.tsx) | 내 설정 또는 팟 상세의 모집자 이름에서 진입합니다. 개인·기관의 공개 활동과 받은 후기를 보여 줍니다. 본인 계정 ID와 공개 ID는 다릅니다. |

**로컬 시연 순서**

1. `/dev` → **기관 모의 인증** 또는 **기존 신청 이어서 승인**에서 기관팟 작성까지 진행하세요. 기관팟이 기본으로 선택되고 개인팟으로 전환할 수 있습니다. AI 초안을 수정해 직접 등록하세요. 새 기관의 위시리스트에는 아직 선택한 물품이 없습니다.
2. **위시리스트 미리보기**에서는 물품 선택과 초기화를, **기관 승인 관리**에서는 운영자의 수동 승인을 확인하세요. **위시리스트 관리**에서는 품목 변경 후 내 설정 → 내 신청 내역 → 보증금 정산하기에서 반영된 물품을 확인하세요. 메뉴에서 다른 상태를 선택하면 새 예시로 바뀝니다.
3. **마감 전 신청 취소**에서 취소를 확정한 뒤 지갑의 반환 이력을 확인하세요. 시연에서는 전액 반환하고 마감 전에 자리가 남으면 다시 신청할 수 있습니다. 최종 정책은 PM 결정 전입니다.
4. **포인트 이력 · 기부 증빙**에서 물품 기부만 골라 증빙을 열고 **개인 프로필 · 받은 후기**에서 완료 팟과 후기 작성자 링크를 확인하세요.
5. **다시 체험하기**에서 취소와 재시작을 차례로 확인하세요. 재시작 후 새 사용자로 온보딩할 수 있고 직접 등록한 모집 중인 팟은 남습니다. **목업 초기화**를 누르면 예시 전체를 초기화합니다.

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

처음 진입해 폼을 보는 데는 DB 설정이 필요 없습니다. 저장·복원까지 확인하려면 익명 로그인을 켠 Supabase 프로젝트와 아래 마이그레이션 전체가 필요합니다. 서버에서 DB를 사용할 때만 Supabase의 Connect 화면에서 프로젝트 URL과 Publishable key를 확인해 프로젝트 루트의 `.env.local`에 각각 `SUPABASE_URL`과 `SUPABASE_PUBLISHABLE_KEY`로 설정하세요.

- [createPublicDbClient](./src/lib/supabase/server.ts)는 DB 상태 확인과 비로그인 팟·공개 프로필 조회에 사용합니다. 권한은 로그인하지 않은 `anon`입니다. 사용자별 조회·저장에는 검증된 세션이 필요합니다. 관리자 키나 DB 비밀번호를 넣지 마세요.
- [로컬 DB 상태](http://localhost:3000/api/health/db)는 Postgres의 `db_health()`를 호출합니다. 성공하면 HTTP 200과 `{"status":"ok"}`, 설정 누락 또는 연결 실패 시 HTTP 503과 `{"status":"unavailable"}`을 반환합니다.
- SQL 변경은 [supabase/migrations](./supabase/migrations)에 기록하세요. 새 테이블은 접근 권한과 RLS 정책을 함께 검토하고, 스키마 변경 후 [DB 타입](./src/lib/supabase/database.types.ts)을 다시 생성하세요.

S1~S6에서는 `profiles`와 비공개 테이블 8개(누적 9개), `read_pods`와 `participation` 함수를 사용합니다. `GET /api/me`와 온보딩 저장도 `participation`이 필요합니다. 별도 테스트 DB에서만 [시연 SQL](./supabase/fixtures/preview_pods.sql)의 두 자리표시자를 서로 다른 테스트 프로필 ID로 바꾸고 실행하세요. 이어서 [권한 검증 SQL](./tests/pod-access.sql)을 통째로 실행하면 임시 신청을 롤백합니다. 실제 ID를 파일에 저장하거나 커밋하지 마세요.

S12는 기존 9개 테이블과 [팟 생성 마이그레이션](./supabase/migrations/20261219053914_create_and_manage_pods.sql)의 `can_draft_as_org`, `create_pod`, `managed_pods` 함수를 사용합니다. [요청·응답](./docs/API.md#c-팟-생성)을 참고하세요.

S7~S9는 [출석·후기 마이그레이션](./supabase/migrations/20261219055126_pod_room_attendance_reviews.sql)의 `pod_activity` 함수와 `private.attendance_events`를 사용합니다. 테이블은 누적 10개입니다. 후기는 기존 신청에 저장합니다.

S10~S11은 [정산 마이그레이션](./supabase/migrations/20261219060230_deposit_settlement_and_donation_proofs.sql)의 `settlement` 함수와 `private.items`, `private.donation_orders`를 사용합니다. 테이블은 누적 12개입니다. 기본 물품은 4개이며 기존 시연 데이터에만 물품 목록이 미리 연결됩니다. 별도 테스트 DB의 시연 데이터에서 [정산 검증 SQL](./tests/settlement.sql)을 실행하면 검증 후 롤백합니다.

S13~S16은 기존 12개 테이블에 [공개 ID](./supabase/migrations/20261219061708_public_profile_identity.sql), [기관 승인과 위시리스트](./supabase/migrations/20261219061714_organization_approval_wishlist.sql), [이력·프로필·취소](./supabase/migrations/20261219061718_account_history_profile_cancellation.sql), [원장 정책 통합](./supabase/migrations/20261219061829_consolidate_participant_ledger_policy.sql), [체험 기관 모의 승인](./supabase/migrations/20261219064155_approve_personal_demo_organization.sql)을 순서대로 적용합니다. [기관 SQL 테스트](./tests/organizations.sql), [모의 승인 SQL 테스트](./tests/demo-approval.sql)와 [이력·프로필 SQL 테스트](./tests/account-activity.sql)는 시연 계정을 사용한 뒤 롤백합니다.

`main`에 푸시하면 [GitHub Actions](./.github/workflows/deploy.yml)가 [운영 사이트](https://wimo-yapp14.vercel.app)에 앱을 배포합니다. DB 마이그레이션은 별도로 적용하세요. 운영 환경 변수는 Vercel 프로젝트의 Production에 설정합니다.

## 변경 사항 확인

```sh
npm run lint
npm run typecheck
npm run build
```

로컬 서버를 켠 상태에서 `ONBOARDING_TEST_ORIGIN=http://localhost:3000 node --test tests/onboarding.test.mjs`를 실행하면 세션과 입력 거절을 확인합니다. 앞에 `ONBOARDING_TEST_WRITE=1`을 추가하면 연결된 Supabase에 실제 익명 테스트 계정 두 개와 테스트 프로필을 만들고 재시도·복원도 확인합니다.

팟 조회는 `PODS_TEST_ORIGIN=http://localhost:3000 node --test tests/pods.test.mjs`로 확인합니다. 비로그인 GET만 사용합니다. 모집 중인 데이터가 부족하면 해당 사례는 건너뜁니다.

[신청 통합 테스트](./tests/participation.test.mjs)는 `PARTICIPATION_TEST_ORIGIN=http://localhost:3000 node --test tests/participation.test.mjs`로 실행합니다. 기본 검사는 미인증 거부와 잘못된 조회 조건만 확인합니다. 두 세션의 동시 신청과 중복 차감 방지까지 확인하려면 별도 테스트 DB에 연령 제한이 없고 최대 1명·잔여 1명·보증금 20,000P인 새 팟을 준비하세요. `PARTICIPATION_TEST_WRITE=1`과 `PARTICIPATION_TEST_POD_ID`에 해당 팟 UUID를 함께 설정하면 익명 계정 두 개와 충전·환불 요청·신청·예치 기록이 DB에 남습니다.

`SETTLEMENT_TEST_ORIGIN=http://localhost:3000 node --test tests/settlement.test.mjs`는 비로그인 접근 차단을 확인합니다. 테스트용 기부 건의 `SETTLEMENT_TEST_DEPOSIT_ID`, `SETTLEMENT_TEST_DONATION_ID`, `SETTLEMENT_TEST_PROOF_ID`를 함께 지정하면 새 익명 계정 하나를 만들어 타인의 반환·기부·증빙 접근 차단도 검사합니다.

프로덕션 빌드를 로컬에서 실행하려면 빌드 후 `npm start`를 사용하세요.

`ORG_TEST_ORIGIN=http://localhost:3000 ACCOUNT_TEST_ORIGIN=http://localhost:3000 node --test tests/organization.test.mjs tests/account-activity.test.mjs`로 비로그인 차단과 공개 프로필을 확인합니다. 별도 테스트 환경에서 `ORG_TEST_WRITE=1`, `ACCOUNT_TEST_WRITE=1`도 설정하면 테스트 프로필과 기관 신청·모의 승인 기록이 남습니다.

`RESTART_TEST_ORIGIN=http://localhost:3000 node --test tests/restart.test.mjs`로 비로그인·다른 출처 요청 차단을 확인합니다. 테스트 환경에서 `RESTART_TEST_WRITE=1`을 추가하면 익명 프로필 한 건을 만들어 계정 불일치 거절, 세션 쿠키 제거와 공개 프로필 보존까지 확인합니다.
