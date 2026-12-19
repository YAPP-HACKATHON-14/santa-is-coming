import { podActivity } from "@/lib/supabase/pod-activity";

export async function PATCH(request: Request, context: RouteContext<"/api/pods/[podId]/attendance/[applicationId]">) {
  return podActivity(request, "correct", await context.params);
}
