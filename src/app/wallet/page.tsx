import { safePodId } from "@/lib/api/participation";
import WalletClient from "./WalletClient";

export const metadata = { title: "포인트 지갑 · 위모" };

export default async function WalletPage({ searchParams }: { searchParams: Promise<{ podId?: string | string[]; intent?: string | string[] }> }) {
  const query = await searchParams;
  const podId = safePodId(query.podId);
  const createIntent = !podId && query.intent === "create";
  return <WalletClient key={createIntent ? "create" : podId} podId={podId} createIntent={createIntent} />;
}
