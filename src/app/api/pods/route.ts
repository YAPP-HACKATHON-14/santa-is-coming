import { readPods } from "@/lib/supabase/pods";

export function GET(request: Request) {
  return readPods(request);
}
