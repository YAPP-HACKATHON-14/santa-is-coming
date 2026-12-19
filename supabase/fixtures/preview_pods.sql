-- S2 시연 전용. S1에서 준비한 서로 다른 두 테스트 프로필의 UUID를 대입한다.
-- 승인 이력의 approved_by만 개인 모집자를 참조하며 운영자 권한은 부여하지 않는다.
do $s2$
declare
  host_id constant uuid := '__HOST_UUID__'::uuid;
  staff_id constant uuid := '__STAFF_UUID__'::uuid;
  today_kst constant date := (now() at time zone 'Asia/Seoul')::date;
  row_data record;
  org_id uuid;
  approval_id uuid;
  approved_time timestamptz;
  personal_start timestamptz;
  org_start timestamptz;
begin
  if host_id = staff_id then
    raise exception '시연용 모집자와 기관 담당자는 서로 다른 계정이어야 합니다.';
  end if;

  insert into private.accounts (user_id, public_id, display_name, created_at)
  values
    (host_id, '14a22026-1000-4000-8000-000000000001', '동네산타', now() - interval '25 minutes'),
    (staff_id, '14a22026-1000-4000-8000-000000000002', '온기지기', now() - interval '25 minutes')
  -- S13 now initializes a card during onboarding. Only provision the two
  -- dedicated, unused test profiles supplied above. Never reset an active account.
  on conflict (user_id) do update
    set public_id = excluded.public_id, display_name = excluded.display_name
    where not exists (select 1 from private.pods where created_by=excluded.user_id)
      and not exists (select 1 from private.applications where user_id=excluded.user_id)
      and not exists (select 1 from private.organization_access where user_id=excluded.user_id);
  if (select count(*) from private.accounts
      where (user_id,public_id) in (
        (host_id,'14a22026-1000-4000-8000-000000000001'::uuid),
        (staff_id,'14a22026-1000-4000-8000-000000000002'::uuid)
      )) <> 2 then
    raise exception '시연용으로만 쓰는 새 테스트 계정 두 개가 필요합니다.';
  end if;

  -- 담당자 한 명의 이전 소속 세 곳과 현재 소속 한 곳을 순서대로 기록한다.
  -- 네 기관 모두 등록 당시 소속을 참조한다. 현재 담당 권한은 성수동 한 곳에만 있다.
  for row_data in
    select * from (values
      (1, '연남동', '연남 별빛나눔터', '연남동 별빛나눔터 1층 작업실',
       '크리스마스 아침, 경의선숲길을 걸으며 쓰레기를 주워요',
       '홍대입구역 3번 출구에서 만나 숲길을 따라 걸어요. 두 명씩 짝을 지어 벤치 주변의 컵과 포장지를 줍고, 마지막에 함께 분리배출해요. 집게와 봉투는 제가 준비할게요.',
       '홍대입구역 3번 출구 앞',
       '어르신께 보낼 새해 달력에 큰 글씨 스티커를 붙여요',
       '탁상달력에 요일과 공휴일을 큼직한 글씨로 표시해요. 한 사람이 스티커를 붙이면 짝이 날짜를 확인하고, 새해 안부 카드와 함께 포장해요.',
       '큰 글씨 달력이 필요한 어르신 20가구',
       '포장만 진행해요. 배송 명단은 담당자가 관리하며 이름과 주소를 촬영하지 않아요.'),
      (2, '망원동', '망원 다정한부엌', '망원동 다정한부엌 1층 꾸러미실',
       '망원시장 장바구니 나눔대에 천 가방을 채워요',
       '집에 남는 깨끗한 천 가방을 모아 손잡이와 바닥을 살펴봐요. 쓸 수 있는 가방은 접어서 시장 상인들과 약속한 나눔대에 채워요. 빈손으로 와서 분류만 도와도 좋아요.',
       '망원역 2번 출구 앞',
       '겨울방학 아침 식사 꾸러미를 함께 포장해요',
       '가구별로 즉석밥과 김, 멸균우유를 한 상자에 담아요. 소비기한과 수량을 두 번 확인하고 담당자에게 전달하면 끝이에요.',
       '겨울방학 돌봄을 이용하는 아동 15가구',
       '손을 씻고 위생 장갑을 착용해요. 밀봉이 손상된 식품은 담당자에게 따로 전달해 주세요.'),
      (3, '잠실동', '잠실 도란책마루', '잠실동 도란책마루 2층 독서실',
       '석촌호수 산책길에 유모차가 지나기 어려운 곳을 표시해요',
       '서호 입구부터 둘씩 걸으며 높은 턱과 끊긴 경사로를 찾아요. 위치와 우회로를 지도에 표시하고, 사람 얼굴이 나오지 않게 길만 찍어 동네 산책 지도를 만들어요.',
       '석촌호수 서호 서울놀이마당 입구',
       '기증받은 그림책을 손질해 겨울방학 대여 가방을 만들어요',
       '그림책을 읽기 난이도에 따라 나누고 찢어진 쪽은 보수 테이프로 붙여요. 책 세 권과 독서 기록장을 가방에 담아 가족별로 빌려줄 수 있게 준비해요.',
       '그림책 대여를 신청한 아동 12가구',
       '곰팡이가 보이거나 철심이 튀어나온 책은 직접 손질하지 말고 담당자에게 알려 주세요.'),
      (4, '성수동', '성수 한땀쉼터', '성수동 한땀쉼터 1층 나눔공방',
       '크리스마스 장식에 쓴 천 리본을 모아 재사용해요',
       '서울숲역에서 만나 수거를 약속한 가게 세 곳을 함께 돌아요. 리본에 붙은 테이프를 떼고 길이별로 말아서 동네 공방의 포장재 나눔함에 넣어요.',
       '서울숲역 4번 출구 앞',
       '겨울 외투의 단추를 다시 달고 주머니를 꿰매요',
       '기증받은 외투에서 떨어진 단추와 터진 주머니를 찾아 손바느질로 고쳐요. 바느질이 처음이라면 치수별 분류와 포장을 맡아 주세요.',
       '방한복 지원을 신청한 이웃 18가구',
       '바늘은 지급받은 개수대로 반납해요. 포장 전에 담당자와 함께 옷 안에 바늘이 남지 않았는지 확인해요.')
    ) as data(seq, neighborhood, org_name, address, personal_title, personal_description,
              meeting_place, org_title, org_description, target_info, safety_notice)
    order by seq
  loop
    org_id := ('14a22026-2000-4000-8000-00000000000' || row_data.seq)::uuid;
    approval_id := ('14a22026-3000-4000-8000-00000000000' || row_data.seq)::uuid;
    approved_time := now() - (5 - row_data.seq) * interval '5 minutes';

    insert into private.organizations (id, name, neighborhood, address, approved_at, created_at)
    values (org_id, row_data.org_name, row_data.neighborhood, row_data.address, approved_time, approved_time)
    on conflict (id) do nothing;

    insert into private.organization_access (
      id, user_id, name, email, neighborhood, address, expires_at, verified_at,
      approved_at, approved_by, organization_id, closed_at, created_at
    ) values (
      approval_id, staff_id, row_data.org_name, 'wimo-' || row_data.seq || '@example.invalid',
      row_data.neighborhood, row_data.address, approved_time + interval '8 minutes',
      approved_time - interval '1 minute', approved_time, host_id, org_id,
      case when row_data.seq < 4 then approved_time + interval '2 minutes' end,
      approved_time - interval '2 minutes'
    ) on conflict (id) do nothing;

    personal_start := (today_kst + (5 + row_data.seq) + time '10:00') at time zone 'Asia/Seoul';
    org_start := (today_kst + (8 + row_data.seq) + time '14:00') at time zone 'Asia/Seoul';

    insert into private.pods (
      id, created_by, organization_id, access_id, title, description, neighborhood, place,
      starts_at, recruit_deadline, attendance_opens_at, attendance_due_at,
      participant_points, creator_points, min_participants, max_participants,
      target_info, safety_notice, created_at
    )
    select
      ('14a22026-4000-4000-8000-00000000000' || pod.num)::uuid,
      pod.author_id, pod.org, pod.approval, pod.title, pod.description, row_data.neighborhood, pod.place,
      pod.start_time, pod.start_time - interval '120 hours', schedule.opens_at,
      schedule.opens_at + interval '168 hours', 20000, pod.creator_points, pod.minimum, pod.maximum,
      pod.target_info, pod.safety_notice, approved_time + interval '1 minute'
    from (values
      (row_data.seq, host_id, null::uuid, null::uuid, row_data.personal_title,
       row_data.personal_description, row_data.meeting_place, personal_start, 20000,
       2, case when row_data.seq in (1, 3) then 6 end, null::text, null::text),
      (row_data.seq + 4, staff_id, org_id, approval_id, row_data.org_title,
       row_data.org_description, row_data.address, org_start, 0,
       3, case when row_data.seq in (2, 4) then 8 end, row_data.target_info, row_data.safety_notice)
    ) as pod(num, author_id, org, approval, title, description, place, start_time,
             creator_points, minimum, maximum, target_info, safety_notice)
    cross join lateral (
      select (((pod.start_time at time zone 'Asia/Seoul')::date + 1)::timestamp
              at time zone 'Asia/Seoul') as opens_at
    ) as schedule
    on conflict (id) do nothing;
  end loop;
end;
$s2$;

-- Support both the original S2-only test DB and a full S10 installation.
do $wishlist$
begin
  if to_regprocedure('private.seed_demo_wishlist()') is not null then
    perform private.seed_demo_wishlist();
  end if;
end;
$wishlist$;
