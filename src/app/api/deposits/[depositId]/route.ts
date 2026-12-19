import { settlement } from "@/lib/supabase/settlement";

export async function GET(request: Request, context: RouteContext<"/api/deposits/[depositId]">) {
  const { depositId } = await context.params;
  return settlement(request, "detail", depositId);
}
