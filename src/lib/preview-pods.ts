import type { Organizer, PodCard, PodDetail } from "@/lib/api/pods";
import nearbyPods from "./preview/nearby-pods.json";

// Same neighborhoods as preview_pods.sql, with independent IDs and no user records.
const activities = [
  {
    neighborhood: "연남동",
    title: "크리스마스 아침, 경의선숲길을 걸으며 쓰레기를 주워요",
    place: "홍대입구역 3번 출구 앞",
    description: "홍대입구역 3번 출구에서 만나 숲길을 따라 걸어요. 두 명씩 짝을 지어 벤치 주변의 컵과 포장지를 줍고, 마지막에 함께 분리배출해요. 집게와 봉투는 제가 준비할게요.",
    maxParticipants: 6,
    applicantCount: 0,
  },
  {
    neighborhood: "망원동",
    title: "망원시장 장바구니 나눔대에 천 가방을 채워요",
    place: "망원역 2번 출구 앞",
    description: "집에 남는 깨끗한 천 가방을 모아 손잡이와 바닥을 살펴봐요. 쓸 수 있는 가방은 접어서 시장 상인들과 약속한 나눔대에 채워요. 빈손으로 와서 분류만 도와도 좋아요.",
    maxParticipants: null,
    applicantCount: 1,
  },
  {
    neighborhood: "잠실동",
    title: "석촌호수 산책길에 유모차가 지나기 어려운 곳을 표시해요",
    place: "석촌호수 서호 서울놀이마당 입구",
    description: "서호 입구부터 둘씩 걸으며 높은 턱과 끊긴 경사로를 찾아요. 위치와 우회로를 지도에 표시하고, 사람 얼굴이 나오지 않게 길만 찍어 동네 산책 지도를 만들어요.",
    maxParticipants: 6,
    applicantCount: 6,
  },
  {
    neighborhood: "성수동",
    title: "크리스마스 장식에 쓴 천 리본을 모아 재사용해요",
    place: "서울숲역 4번 출구 앞",
    description: "서울숲역에서 만나 수거를 약속한 가게 세 곳을 함께 돌아요. 리본에 붙은 테이프를 떼고 길이별로 말아서 동네 공방의 포장재 나눔함에 넣어요.",
    maxParticipants: null,
    applicantCount: 4,
  },
  {
    neighborhood: "연남동",
    title: "어르신께 보낼 새해 달력에 큰 글씨 스티커를 붙여요",
    place: "연남동 별빛나눔터 1층 작업실",
    description: "탁상달력에 요일과 공휴일을 큼직한 글씨로 표시해요. 한 사람이 스티커를 붙이면 짝이 날짜를 확인하고, 새해 안부 카드와 함께 포장해요.",
    organization: "연남 별빛나눔터",
    targetInfo: "큰 글씨 달력이 필요한 어르신 20가구",
    safetyNotice: "포장만 진행해요. 배송 명단은 담당자가 관리하며 이름과 주소를 촬영하지 않아요.",
    maxParticipants: null,
    applicantCount: 0,
  },
  {
    neighborhood: "망원동",
    title: "겨울방학 아침 식사 꾸러미를 함께 포장해요",
    place: "망원동 다정한부엌 1층 꾸러미실",
    description: "가구별로 즉석밥과 김, 멸균우유를 한 상자에 담아요. 소비기한과 수량을 두 번 확인하고 담당자에게 전달하면 끝이에요.",
    organization: "망원 다정한부엌",
    targetInfo: "겨울방학 돌봄을 이용하는 아동 15가구",
    safetyNotice: "손을 씻고 위생 장갑을 착용해요. 밀봉이 손상된 식품은 담당자에게 따로 전달해 주세요.",
    maxParticipants: 8,
    applicantCount: 3,
  },
  {
    neighborhood: "잠실동",
    title: "기증받은 그림책을 손질해 겨울방학 대여 가방을 만들어요",
    place: "잠실동 도란책마루 2층 독서실",
    description: "그림책을 읽기 난이도에 따라 나누고 찢어진 쪽은 보수 테이프로 붙여요. 책 세 권과 독서 기록장을 가방에 담아 가족별로 빌려줄 수 있게 준비해요.",
    organization: "잠실 도란책마루",
    targetInfo: "그림책 대여를 신청한 아동 12가구",
    safetyNotice: "곰팡이가 보이거나 철심이 튀어나온 책은 직접 손질하지 말고 담당자에게 알려 주세요.",
    maxParticipants: null,
    applicantCount: 5,
  },
  {
    neighborhood: "성수동",
    title: "겨울 외투의 단추를 다시 달고 주머니를 꿰매요",
    place: "성수동 한땀쉼터 1층 나눔공방",
    description: "기증받은 외투에서 떨어진 단추와 터진 주머니를 찾아 손바느질로 고쳐요. 바느질이 처음이라면 치수별 분류와 포장을 맡아 주세요.",
    organization: "성수 한땀쉼터",
    targetInfo: "방한복 지원을 신청한 이웃 18가구",
    safetyNotice: "바늘은 지급받은 개수대로 반납해요. 포장 전에 담당자와 함께 옷 안에 바늘이 남지 않았는지 확인해요.",
    maxParticipants: 8,
    applicantCount: 2,
  },
];

type Query = {
  id?: string;
  region?: string;
  organizerType?: Organizer;
  status: PodCard["status"];
  after: [string, string, string] | null;
};

export function previewDetails(): PodDetail[] {
  const day = 86_400_000;
  const todayKst = Math.floor((Date.now() + 9 * 3_600_000) / day) * day;

  // Keep the first eight fixture IDs stable for the existing /dev scenarios.
  const examples = [
    ...activities.map((item, index) => ({
      ...item, days: 6 + index, hour: item.organization ? 14 : 10,
      minParticipants: item.organization ? 3 : 2,
    })),
    ...nearbyPods.map(item => ({ ...item, applicantCount: 0 })),
  ];
  const orgIds = new Map<string, string>();
  return examples.map((activity, index) => {
    const org = activity.organization;
    if (org && !orgIds.has(org)) orgIds.set(org, `o_preview_${index}`);
    const start = todayKst + activity.days * day + (activity.hour - 9) * 3_600_000;
    const { neighborhood, title, applicantCount, maxParticipants } = activity;
    const remainingSeats = maxParticipants === null ? null : maxParticipants - applicantCount;
    const card: PodCard = {
      id: `feed0000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      title, neighborhood, applicantCount, remainingSeats,
      organizerType: org ? "ORGANIZATION" : "INDIVIDUAL",
      minParticipants: activity.minParticipants,
      startsAt: new Date(start).toISOString(),
      recruitDeadline: new Date(start - 5 * day).toISOString(),
      status: "RECRUITING",
      hasApplied: false,
    };
    return {
      ...card,
      organizer: {
        id: org ? orgIds.get(org)! : "u_preview",
        nickname: org ?? "동네산타",
        profileImageUrl: null,
      },
      description: activity.description,
      place: activity.place,
      maxParticipants,
      ageLimit: { type: "NONE" },
      eligibility: remainingSeats === 0 ? "FULL" : "LOGIN_REQUIRED",
      eligibilityReason: remainingSeats === 0 ? "모집 정원이 찼어요." : null,
      depositPoints: 20000,
      myApplicationId: null,
      canManageAttendance: false,
      targetInfo: activity.targetInfo ?? null,
      safetyNotice: activity.safetyNotice ?? null,
      wishlistEnabled: !!org,
    };
  });
}

export function asCard(pod: PodDetail): PodCard {
  const { id, title, startsAt, organizerType, neighborhood, status, applicantCount,
    minParticipants, remainingSeats, recruitDeadline, hasApplied } = pod;
  return { id, title, startsAt, organizerType, neighborhood, status, applicantCount,
    minParticipants, remainingSeats, recruitDeadline, hasApplied };
}

export function byStart(a: PodDetail, b: PodDetail) {
  return Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.id.localeCompare(b.id);
}

export function previewPods({ id, region, organizerType, status, after }: Query, pods = previewDetails()): PodCard[] {
  if (id) return pods.filter((pod) => pod.id === id);
  const cutoff = after && Date.parse(after[0]);
  return pods.filter((pod) => {
    if (status !== pod.status || (region && pod.neighborhood !== region)) return false;
    if (organizerType && pod.organizerType !== organizerType) return false;
    const start = Date.parse(pod.startsAt);
    return !after || cutoff === null || start > cutoff || (start === cutoff && pod.id > after[1]);
  }).sort(byStart).map(asCard);
}
