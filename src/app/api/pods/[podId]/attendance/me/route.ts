import { podActivity } from "@/lib/supabase/pod-activity";

export async function GET(request: Request, context: RouteContext<"/api/pods/[podId]/attendance/me">) {
  return podActivity(request, "mine", await context.params);
}
