import { participation } from "@/lib/supabase/participation";

export function POST(request: Request) {
  return participation(request, "identity");
}
