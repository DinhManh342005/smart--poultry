import type { ReactNode } from "react";
import { Badge, type BadgeProps } from "./ui/badge";

export type BadgeTone = NonNullable<BadgeProps["variant"]>;

export function StatusBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <Badge variant={tone}>{children}</Badge>;
}
