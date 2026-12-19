import { profileResponse } from "@/lib/supabase/profile";

export function GET() {
  return profileResponse();
}
