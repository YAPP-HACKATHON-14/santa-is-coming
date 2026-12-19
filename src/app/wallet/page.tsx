import { safePodId } from "@/lib/api/participation";
import WalletClient from "./WalletClient";

export const metadata = { title: "포인트 지갑 · 위모" };

export default async function WalletPage({ searchParams }: { searchParams: Promise<{ podId?: string | string[] }> }) {
  const podId = safePodId((await searchParams).podId);
  return <WalletClient key={podId} podId={podId} />;
}
