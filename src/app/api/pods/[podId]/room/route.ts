import { podActivity } from "@/lib/supabase/pod-activity";

export async function GET(request: Request, context: RouteContext<"/api/pods/[podId]/room">) {
  return podActivity(request, "room", await context.params);
}
