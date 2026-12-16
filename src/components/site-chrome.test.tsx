import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SiteChrome } from "./site-chrome";

const pathname = vi.hoisted(() => ({ current: "/" }));

vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

describe("SiteChrome", () => {
  it("leaves the header and footer off the landing island", () => {
    pathname.current = "/";
    render(<SiteChrome>header</SiteChrome>);

    expect(screen.queryByText("header")).toBeNull();
  });

  it.each(["/work", "/work/snode", "/career"])("keeps them on %s", (path) => {
    pathname.current = path;
    render(<SiteChrome>header</SiteChrome>);

    expect(screen.getByText("header")).toBeInTheDocument();
  });
});
