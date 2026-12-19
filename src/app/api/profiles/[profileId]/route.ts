import { publicProfile } from "@/lib/supabase/account-activity";

export async function GET(request: Request, context: RouteContext<"/api/profiles/[profileId]">) {
  const { profileId } = await context.params;
  return publicProfile(request, profileId);
}
