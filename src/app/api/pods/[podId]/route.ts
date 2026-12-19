import { readPods } from "@/lib/supabase/pods";

export async function GET(request: Request, context: RouteContext<"/api/pods/[podId]">) {
  const { podId } = await context.params;
  return readPods(request, podId);
}
