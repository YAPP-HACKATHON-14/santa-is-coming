import { safePodId } from "@/lib/api/participation";
import VerifyClient from "./VerifyClient";

export const metadata = { title: "모의 본인인증 · 위모" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ podId?: string | string[]; intent?: string | string[] }> }) {
  const query = await searchParams;
  const podId = safePodId(query.podId);
  const createIntent = !podId && query.intent === "create";
  return <VerifyClient key={createIntent ? "create" : podId} podId={podId} createIntent={createIntent} />;
}
