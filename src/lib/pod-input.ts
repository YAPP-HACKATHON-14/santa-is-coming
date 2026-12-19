import "server-only";

import { failure } from "@/lib/supabase/profile";

// Free text can contain personal details even when no profile fields are sent.
// Reject common contact, address and identifiable name patterns in both directions.
const sensitive = [
  /@|https?:\/\/|(?:카톡|카카오톡|텔레그램)\s*(?:ID|아이디|[:=])/iu,
  /(?:0|\+?82[-. ()]*)(?:1[016789]|2|[3-6]\d|70)[-. ()]*\d{3,4}[-. ()]*\d{4}/,
  /\d{6}[- ]?[1-8]\d{6}|\d{2,4}\s*동\s*\d{1,4}\s*호|\d+번지/,
  /[가-힣\d]+(?:로|길|동|리)\s*\d+(?:-\d+)?(?=$|[\s,.)])/u,
  /(?:이름|성명|수혜자|담당자|주소)\s*[:=]|(?:이름은?|성명은?)\s+[가-힣]{2,4}/,
  /(?:^|[\s,])(?!선생|부모|어머|아버|담당자|모집자|봉사자)[가-힣]{2,4}님(?:[은는이가을를께과의]|\s|$|[.,])/,
  /(?:^|[\s,])(?!이웃|이번|한글|정리)[김이박최정강조윤장임한오서신권황안송전고문홍][가-힣]{2}\s*(?:님|씨|어르신|할머니|할아버지|입니다|댁)/,
];

export function hasSensitiveText(value: string) {
  const text = value.normalize("NFKC").replace(/\p{Cf}/gu, "");
  return sensitive.some((pattern) => pattern.test(text));
}

export async function readPodJson(request: Request, maxBytes: number): Promise<unknown> {
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing body");
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let body = "";
    let bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        void reader.cancel().catch(() => {});
        return failure(422, "INVALID_FIELD", "입력 내용을 줄여 주세요.");
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch {
    return failure(400, "BAD_REQUEST", "입력 형식을 확인해 주세요.");
  }
}
