import ProfileClient from "./ProfileClient";

export const metadata = { title: "공개 프로필 · 위모" };

export default async function ProfilePage({ params }: PageProps<"/profiles/[profileId]">) {
  const { profileId } = await params;
  return <ProfileClient key={profileId} profileId={profileId} />;
}
