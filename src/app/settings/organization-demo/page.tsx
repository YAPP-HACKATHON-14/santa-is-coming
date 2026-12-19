import { ParticipationView } from "@/app/ParticipationView";
import OrganizationDemoClient from "./OrganizationDemoClient";

export const metadata = { title: "기관 담당자 체험 · 위모" };

export default function OrganizationDemoPage() {
  return (
    <ParticipationView title="기관 위시리스트 체험">
      <OrganizationDemoClient />
    </ParticipationView>
  );
}
