import { notFound } from "next/navigation";
import { safePodId } from "@/lib/api/participation";
import AttendanceClient from "./AttendanceClient";

export const metadata = { title: "출석 확인 · 위모" };

export default async function AttendancePage({ params }: { params: Promise<{ podId: string }> }) {
  const podId = safePodId((await params).podId);
  if (!podId) notFound();
  return <AttendanceClient key={podId} podId={podId} />;
}
