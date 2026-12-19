import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "위모 · 우리 동네 봉사팟",
  description: "크리스마스에 동네 이웃과 함께하는 봉사 모임",
  icons: { icon: "/wemo_logo.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
