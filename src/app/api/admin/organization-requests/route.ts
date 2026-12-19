import { organizationAction } from "@/lib/supabase/organization";

export async function GET(request: Request) {
  return organizationAction(request, "pending");
}
