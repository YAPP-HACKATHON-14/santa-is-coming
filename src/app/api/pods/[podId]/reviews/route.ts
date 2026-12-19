import { podActivity } from "@/lib/supabase/pod-activity";

export async function POST(request: Request, context: RouteContext<"/api/pods/[podId]/reviews">) {
  return podActivity(request, "review", await context.params);
}
