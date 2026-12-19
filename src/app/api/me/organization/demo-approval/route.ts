import { organizationAction } from "@/lib/supabase/organization";

export async function POST(request: Request) {
  return organizationAction(request, "demo_approval");
}
