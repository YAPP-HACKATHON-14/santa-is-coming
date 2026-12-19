import { WelcomeView } from "../WelcomeView";

export const metadata = { title: "우리 동네 산타 봉사팟 · 위모 소개" };

export default function AboutPage() {
  return <WelcomeView firstVisit={false} />;
}
