import { accountActivity } from "@/lib/supabase/account-activity";

export async function GET(request: Request) {
  return accountActivity(request);
}
