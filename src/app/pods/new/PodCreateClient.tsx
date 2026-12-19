"use client";

import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { loadCreator, usePodCreate, type Creator } from "@/hooks/usePodCreate";
import PodCreateView from "./PodCreateView";

function Editor({ creator }: { creator: Creator }) {
  const props = usePodCreate(creator);
  return <PodCreateView {...props} />;
}

export default function PodCreateClient() {
  const { result, onRetry } = useParticipationData(loadCreator);
  return (
    <ParticipationView title="봉사팟 만들기">
      {result && "data" in result
        ? <Editor key={result.data.me.id} creator={result.data} />
        : <RequestState createIntent error={result?.error} onRetry={onRetry} />}
    </ParticipationView>
  );
}
