import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./PodCardLink.module.css";

export function PodCardLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className={styles.card}>{children}</Link>;
}
