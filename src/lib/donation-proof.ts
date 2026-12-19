import "server-only";

import type { DonationDetail, Proof } from "./api/settlement";
import { privateHeaders } from "./supabase/profile";
import { proofImage } from "./proof-image";

export function renderProof(detail: DonationDetail, proof: Proof, download: boolean): Response {
  const body = proofImage(detail, proof);
  return new Response(body, {
    headers: {
      ...privateHeaders,
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${proof.type.toLowerCase()}.svg"`,
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
