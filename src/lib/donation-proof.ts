import "server-only";

import type { DonationDetail, Proof } from "./api/settlement";
import { privateHeaders } from "./supabase/profile";

const documents = {
  RECEIPT: ["구매 영수증", "물품 구입에 사용한 체험용 포인트 내역이에요."],
  DELIVERY_CONFIRMATION: ["물품 수령 확인서", "선택한 물품을 기관이 받는 과정을 체험했어요."],
  CERTIFICATE: ["기부증서", "이웃을 위해 물품을 나눠 주셔서 고맙습니다."],
  TAX_RECEIPT: ["기부금영수증", "세액공제나 연말정산에 사용할 수 없는 예시예요."],
};

function xml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function points(amount: number) {
  return amount.toLocaleString("ko-KR") + "P";
}

// Only emit escaped text from the saved order. No scripts, links, external fonts or images.
export function renderProof(detail: DonationDetail, proof: Proof, download: boolean): Response {
  const [label, description] = documents[proof.type];
  const date = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul",
  }).format(new Date(detail.createdAt));
  const rows = detail.items.map((item) => [
    item.name + " × " + item.quantity, points(item.unitPoints * item.quantity),
  ]);
  rows.push(["물품 합계", points(detail.itemTotal)], ["배달비 (수수료)", points(detail.deliveryFee)]);
  const totalY = 316 + rows.length * 50;
  const height = totalY + 182;
  const line = (value: string, y: number, size: number, maxWidth: number, right = false) => {
    const fit = Array.from(value).length * size > maxWidth
      ? ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"` : "";
    return `<text x="${right ? 594 : 46}" y="${y}" font-size="${size}" text-anchor="${right ? "end" : "start"}"${fit}>${xml(value)}</text>`;
  };
  const body = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="${height}" viewBox="0 0 640 ${height}" role="img">
    <title>WEMO 모의 ${label}</title>
    <rect width="640" height="${height}" fill="#fffaf3" rx="30"/>
    <g font-family="Apple SD Gothic Neo, Malgun Gothic, sans-serif" fill="#152c42">
      <g fill="#994128" font-weight="bold">${line("WEMO  /  모의 증빙", 60, 22, 330)}</g>
      ${line(date, 60, 19, 255, true)}
      <g font-weight="bold">${line(label, 126, 40, 546)}</g>
      ${line(description, 170, 23, 546)}
      ${line("수령 기관", 234, 23, 140)}
      <g font-weight="bold">${line(detail.organizationName, 234, 24, 390, true)}</g>
      <path d="M46 262H594 M46 ${totalY - 46}H594" stroke="#d9c8ba" stroke-width="2"/>
      ${rows.map(([name, amount], index) =>
        line(name, 308 + 50 * index, 24, 324) + line(amount, 308 + 50 * index, 24, 208, true)).join("")}
      <g font-weight="bold">${line("기부 총액", totalY, 27, 190)}${line(points(detail.totalPoints), totalY, 30, 338, true)}</g>
      ${line("증빙 번호  " + proof.id, totalY + 58, 17, 548)}
      <g fill="#923229" font-weight="bold">
        ${line("해커톤 시연용 · 실제 구매나 배송은 없어요.", totalY + 110, 23, 548)}
        ${line("법적 효력이 없으며 세금 신고에 사용할 수 없어요.", totalY + 144, 22, 548)}
      </g>
    </g>
  </svg>`;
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
