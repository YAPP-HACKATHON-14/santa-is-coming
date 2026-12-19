import Link from "next/link";
import type { ComponentProps } from "react";

export function Button({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button {...props} type={type} className={`wemo-button ${className ?? ""}`} />;
}

export function ButtonLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className={`wemo-button ${className ?? ""}`} />;
}
