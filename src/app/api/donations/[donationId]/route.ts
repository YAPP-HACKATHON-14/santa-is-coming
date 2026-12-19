import { settlement } from "@/lib/supabase/settlement";

export async function GET(request: Request, context: RouteContext<"/api/donations/[donationId]">) {
  const { donationId } = await context.params;
  return settlement(request, "donation", donationId);
}
