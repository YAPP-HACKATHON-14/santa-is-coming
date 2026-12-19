import { createPublicDbClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    const { data, error } = await createPublicDbClient()
      .rpc("db_health")
      .abortSignal(AbortSignal.timeout(5000));

    if (!error && data === true) {
      return Response.json({ status: "ok" }, { headers });
    }
  } catch {
    // Keep configuration and connection errors out of the public response.
  }

  return Response.json({ status: "unavailable" }, { status: 503, headers });
}
