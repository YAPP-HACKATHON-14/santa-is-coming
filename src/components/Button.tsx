import Link from "next/link";
import type { ComponentProps } from "react";
import styles from "./Button.module.css";

export function Button({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button {...props} type={type} className={`wemo-button ${className ?? ""}`} />;
}

export function ButtonLink({ className, variant, ...props }: ComponentProps<typeof Link> & { variant?: "tile" }) {
  return <Link {...props} className={`wemo-button ${variant === "tile" ? styles.tile : ""} ${className ?? ""}`} />;
}
