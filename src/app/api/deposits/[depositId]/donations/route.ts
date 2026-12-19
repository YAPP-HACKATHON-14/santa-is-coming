import { settlement } from "@/lib/supabase/settlement";

export async function POST(request: Request, context: RouteContext<"/api/deposits/[depositId]/donations">) {
  const { depositId } = await context.params;
  return settlement(request, "donate", depositId);
}
