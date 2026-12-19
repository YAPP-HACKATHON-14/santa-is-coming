import { organizationAction } from "@/lib/supabase/organization";

export async function GET(request: Request) {
  return organizationAction(request, "wishlist");
}

export async function PUT(request: Request) {
  return organizationAction(request, "save_wishlist");
}
