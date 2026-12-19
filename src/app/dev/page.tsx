import { notFound } from "next/navigation";
import { isLocalPodPreview } from "@/lib/local-preview";

export const metadata = {
  title: "위모 · 화면 미리보기",
  robots: { index: false, follow: false },
};

export default async function DevPage() {
  if (!(await isLocalPodPreview())) notFound();
  const { default: PreviewMenu } = await import("./PreviewMenu");
  return <PreviewMenu />;
}
