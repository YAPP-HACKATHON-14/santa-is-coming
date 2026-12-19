import { organizationAction } from "@/lib/supabase/organization";

export async function POST(
  request: Request,
  context: RouteContext<"/api/admin/organization-requests/[requestId]/approve">,
) {
  const { requestId } = await context.params;
  return organizationAction(request, "approve", requestId);
}
