import { safePodId } from "@/lib/api/participation";
import VerifyClient from "./VerifyClient";

export const metadata = { title: "모의 본인인증 · 위모" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ podId?: string | string[] }> }) {
  const podId = safePodId((await searchParams).podId);
  return <VerifyClient key={podId} podId={podId} />;
}
