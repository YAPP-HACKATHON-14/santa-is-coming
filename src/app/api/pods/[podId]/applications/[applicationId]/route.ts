import { accountActivity } from "@/lib/supabase/account-activity";

export async function DELETE(
  request: Request,
  context: RouteContext<"/api/pods/[podId]/applications/[applicationId]">,
) {
  return accountActivity(request, await context.params);
}
