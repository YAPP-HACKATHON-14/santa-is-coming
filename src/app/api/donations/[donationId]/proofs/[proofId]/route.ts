import { settlement } from "@/lib/supabase/settlement";

export async function GET(request: Request, context: RouteContext<"/api/donations/[donationId]/proofs/[proofId]">) {
  const { donationId, proofId } = await context.params;
  return settlement(request, "proof", donationId, proofId);
}
