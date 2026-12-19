import Link from "next/link";
import { Button, ButtonLink } from "@/components/Button";
import { input, secondary } from "@/app/ParticipationView";
import { PodTime } from "@/app/pods/PodListView";
import type { RequestError } from "@/lib/api/participation";
import type { Review } from "@/lib/api/pod-activity";

export function ReviewUnavailable({ podId }: { podId: string }) {
  return (
    <>
      <p role="status">참석이 확인된 이웃만 후기를 남길 수 있어요.</p>
      <ButtonLink className="w-full" href={"/pods/" + podId + "/attendance"}>내 출석 확인하기</ButtonLink>
    </>
  );
}

export function SavedReview({ title, review, depositId, showWishlist }: {
  title: string; review: Review; depositId: string; showWishlist: boolean;
}) {
  return (
    <>
      <header className="space-y-2 rounded-2xl bg-wemo-gradient-soft p-5" role="status">
        <p className="text-sm font-bold text-wemo-orange-800">후기 등록 완료</p>
        <h2 className="text-xl font-bold">{title}</h2>
      </header>
      <article className="space-y-3 rounded-2xl bg-wemo-card p-5">
        <h3 className="font-bold">내가 남긴 후기</h3>
        <p className="whitespace-pre-wrap">{review.body}</p>
        <div className="text-sm text-wemo-muted"><PodTime value={review.createdAt} /></div>
      </article>
      {showWishlist && <p>기관에서 필요한 물품을 고르거나 보증금을 전액 돌려받을 수 있어요.</p>}
      <ButtonLink href={"/deposits/" + depositId} className="w-full">보증금 정산·내역 확인</ButtonLink>
      <Link href="/applications" className={secondary}>신청 내역으로</Link>
    </>
  );
}

type ReviewFormProps = {
  title: string;
  target: string;
  body: string;
  length: number;
  valid: boolean;
  busy: boolean;
  retrying: boolean;
  error: RequestError | null;
  onChange: (value: string) => void;
  onSave: () => void;
  onRefresh: () => void;
};

export function ReviewForm({ title, target, body, length, valid, busy, retrying, error, onChange, onSave, onRefresh }: ReviewFormProps) {
  const duplicate = error?.code === "ALREADY_REVIEWED";
  return (
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <header className="space-y-1">
        <p className="text-sm font-semibold text-wemo-muted">{title}</p>
        <h2 className="text-xl font-bold">{target} 님과 함께한 활동은 어땠나요?</h2>
      </header>
      <div>
        <label className="font-bold" htmlFor="review-body">후기</label>
        <textarea
          id="review-body" className={input + " py-3"} rows={6}
          value={body} onChange={(event) => onChange(event.target.value)}
          placeholder="기억에 남는 순간이나 다음 이웃에게 전하고 싶은 이야기를 들려주세요."
          aria-describedby="review-hint review-length" aria-invalid={length > 500}
          required disabled={busy || retrying || duplicate}
        />
        <p id="review-length" className={"mt-2 text-right text-sm " + (length > 500 ? "text-wemo-primary" : "text-wemo-muted")}>{length} / 500자</p>
      </div>
      <p id="review-hint" className="text-sm leading-relaxed text-wemo-muted">
        후기는 팟마다 한 번만 남길 수 있어요. 작성자 닉네임과 후기가 모집자 또는 기관의 공개 프로필에 표시돼요. 실명이나 연락처 등 개인정보는 적지 말아 주세요.
      </p>
      {error && <p className="font-semibold text-wemo-primary" role="alert">{error.message}</p>}
      {duplicate ? <Button className="w-full" type="button" onClick={onRefresh}>내 후기 불러오기</Button> : (
        <Button className="w-full" type="submit" disabled={!valid || busy}>
          {busy ? "등록 중…" : retrying ? "같은 내용으로 다시 시도" : "후기 등록하기"}
        </Button>
      )}
      {retrying ? <button type="button" className={secondary} onClick={onRefresh}>등록 결과 확인하기</button>
        : <Link href="/applications" className={secondary}>신청 내역으로</Link>}
    </form>
  );
}
