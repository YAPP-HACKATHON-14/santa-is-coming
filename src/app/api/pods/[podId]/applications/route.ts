import { participation } from "@/lib/supabase/participation";

export async function POST(request: Request, context: RouteContext<"/api/pods/[podId]/applications">) {
  const { podId } = await context.params;
  return participation(request, "apply", podId);
}
