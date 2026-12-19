import { participation } from "@/lib/supabase/participation";

export function GET(request: Request) {
  return participation(request, "applications");
}
