"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/work", label: "WORK" },
  { href: "/career", label: "CAREER" },
] as const;

/** "page" on the link's own page, "true" on a page under it (a project page under WORK). */
function currentState(pathname: string, href: string): "page" | "true" | undefined {
  if (pathname === href) return "page";
  return pathname.startsWith(`${href}/`) ? "true" : undefined;
}

/** The same bar the landing island carries: wordmark on the left (back to the island), WORK and CAREER on the right. */
export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <Link className="site-wordmark" href="/" aria-label="Dokyum Kim 홈">
        DOKYUM KIM
      </Link>
      <nav className="site-links" aria-label="주요 링크">
        {links.map((link) => (
          <Link key={link.href} href={link.href} aria-current={currentState(pathname, link.href)}>
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
