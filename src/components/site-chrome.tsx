"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The landing island fills the viewport and carries its own top bar, so the site header and footer stay off "/". */
export function SiteChrome({ children }: { children: ReactNode }) {
  return usePathname() === "/" ? null : children;
}
