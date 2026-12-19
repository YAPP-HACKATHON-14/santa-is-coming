import { podActivity } from "@/lib/supabase/pod-activity";

export async function GET(request: Request, context: RouteContext<"/api/pods/[podId]/attendance">) {
  return podActivity(request, "sheet", await context.params);
}

export async function PUT(request: Request, context: RouteContext<"/api/pods/[podId]/attendance">) {
  return podActivity(request, "submit", await context.params);
}
