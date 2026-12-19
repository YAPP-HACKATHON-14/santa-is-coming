import { settlement } from "@/lib/supabase/settlement";

export async function POST(request: Request, context: RouteContext<"/api/deposits/[depositId]/donation-quotes">) {
  const { depositId } = await context.params;
  return settlement(request, "quote", depositId);
}
