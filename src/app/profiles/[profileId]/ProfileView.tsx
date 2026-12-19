import Image from "next/image";
import Link from "next/link";
import type { ProfilePod, PublicProfile } from "@/lib/api/account-activity";
import { PodTime } from "@/app/pods/PodListView";

function Activities({ title, pods }: { title: string; pods: ProfilePod[] }) {
  return (
    <section>
      <h2 className="text-lg font-bold">{title}</h2>
      <ul className="mt-2 divide-y divide-wemo-border rounded-2xl bg-wemo-card px-4">
        {pods.map(pod => (
          <li key={pod.id}>
            <Link className="block py-4 font-semibold" href={"/pods/" + pod.id}>
              {pod.title}
              <span className="mt-1 block text-sm font-normal text-wemo-muted"><PodTime value={pod.startsAt} /></span>
            </Link>
          </li>
        ))}
      </ul>
      {!pods.length && <p className="mt-2 text-sm text-wemo-muted">공개된 봉사팟이 없어요.</p>}
    </section>
  );
}

export default function ProfileView({ profile }: { profile: PublicProfile }) {
  return (
    <>
      <header className="space-y-3 rounded-2xl bg-wemo-gradient-soft p-5">
        <div className="flex items-center gap-3">
          <Image src={profile.profileImageUrl || "/wemo_logo.svg"} alt="" width={56} height={56}
            unoptimized className="size-14 shrink-0 rounded-full bg-wemo-card object-cover" />
          <div>
            <p className="text-sm font-bold text-wemo-primary">
              {profile.organizerType === "INDIVIDUAL" ? "동네 이웃"
                : profile.nickname.startsWith("[체험] ") ? "체험 기관" : "승인 기관"}
            </p>
            <h2 className="text-xl font-extrabold">{profile.nickname}</h2>
          </div>
        </div>
        <p className="whitespace-pre-wrap">{profile.bio || "아직 소개가 없어요."}</p>
        {profile.talents.length > 0 && (
          <ul aria-label="나눌 수 있는 재능" className="flex flex-wrap gap-2">
            {profile.talents.map((talent, i) => (
              <li key={i} className="rounded-full bg-wemo-card px-3 py-1 text-sm">{talent}</li>
            ))}
          </ul>
        )}
      </header>
      <Activities title="모집·진행 중인 봉사팟" pods={profile.activePods} />
      <Activities title="완료한 봉사팟" pods={profile.completedPods} />
      <section>
        <h2 className="text-lg font-bold">받은 후기 {profile.receivedReviews.length}개</h2>
        {!profile.receivedReviews.length && <p className="mt-2 text-sm text-wemo-muted">아직 받은 후기가 없어요.</p>}
        <ul className="mt-2 space-y-3">
          {profile.receivedReviews.map(review => (
            <li key={review.id} className="rounded-2xl bg-wemo-card p-4">
              <div className="flex flex-wrap justify-between gap-1 text-sm">
                <Link className="font-bold text-wemo-primary" href={"/profiles/" + review.author.id}>
                  {review.author.nickname}
                </Link>
                <span className="text-wemo-muted"><PodTime value={review.createdAt} /></span>
              </div>
              <p className="mt-2 whitespace-pre-wrap">{review.body}</p>
              <Link className="mt-3 inline-block py-2 text-sm font-bold text-wemo-primary" href={"/pods/" + review.podId}>봉사팟 보기</Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
