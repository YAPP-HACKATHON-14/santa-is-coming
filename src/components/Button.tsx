import Link from "next/link";
import type { ComponentProps } from "react";
import styles from "./Button.module.css";

export function Button({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button {...props} type={type} className={`wemo-button ${className ?? ""}`} />;
}

export function ButtonLink({ className, variant, ...props }: ComponentProps<typeof Link> & { variant?: "exploreTile" | "createTile" }) {
  const tileClass = variant === "exploreTile" ? styles.explore : variant === "createTile" ? styles.create : "";
  return <Link {...props} className={`wemo-button ${variant ? styles.tile : ""} ${tileClass} ${className ?? ""}`} />;
}
