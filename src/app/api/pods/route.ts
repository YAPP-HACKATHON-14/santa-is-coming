import { participation } from "@/lib/supabase/participation";
import { readPods } from "@/lib/supabase/pods";

export function GET(request: Request) {
  return readPods(request);
}

export function POST(request: Request) {
  return participation(request, "create");
}
