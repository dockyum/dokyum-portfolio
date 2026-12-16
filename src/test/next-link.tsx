import type { AnchorHTMLAttributes } from "react";

type MockLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | { pathname?: string };
  /** Router-only; an anchor has no such attribute. */
  prefetch?: boolean | "auto" | null;
};

export default function MockLink({ href, prefetch: _prefetch, ...props }: MockLinkProps) {
  const resolvedHref = typeof href === "string" ? href : (href.pathname ?? "");

  return <a href={resolvedHref} {...props} />;
}
