import type { Metadata } from "next";
import { isLocalPodPreview } from "@/lib/local-preview";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "위모 · 우리 동네 봉사팟",
  description: "크리스마스에 동네 이웃과 함께하는 봉사 모임",
  icons: { icon: "/wemo_logo.svg" },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const preview = await isLocalPodPreview();
  return (
    <html lang="ko">
      <body data-local-preview={preview ? "true" : undefined}>
        {preview && (
          <nav aria-label="로컬 미리보기" className="bg-wemo-gold-100 text-wemo-gold-950">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 text-xs sm:text-sm">
              <span>로컬 미리보기 · 이 탭에만 저장</span>
              <a className="py-3 font-bold underline underline-offset-4" href="/dev">화면 선택</a>
            </div>
          </nav>
        )}
        {children}
      </body>
    </html>
  );
}
