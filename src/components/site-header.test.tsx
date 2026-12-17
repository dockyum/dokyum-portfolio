import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SiteHeader } from "./site-header";

const pathname = vi.hoisted(() => ({ current: "/career" }));

vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

function renderAt(path: string) {
  pathname.current = path;
  return render(<SiteHeader />);
}

describe("SiteHeader", () => {
  it("carries the wordmark back to the island, then Work and Career", () => {
    renderAt("/career");

    expect(screen.getByRole("link", { name: "Dokyum Kim 홈" })).toHaveAttribute("href", "/");
    const nav = within(screen.getByRole("navigation", { name: "주요 링크" }));
    expect(nav.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["WORK", "/work"],
      ["CAREER", "/career"],
    ]);
  });

  it("keeps only Work and Career in the header; PDF and contact live in the footer", () => {
    renderAt("/career");

    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.queryByRole("link", { name: "PDF" })).toBeNull();
    expect(screen.queryByRole("link", { name: "CONTACT" })).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("marks the page the visitor is on", () => {
    renderAt("/career");

    expect(screen.getByRole("link", { name: "CAREER" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "WORK" })).not.toHaveAttribute("aria-current");
  });

  it("marks Work on the list and on every project page under it", () => {
    renderAt("/work");
    expect(screen.getByRole("link", { name: "WORK" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "CAREER" })).not.toHaveAttribute("aria-current");
  });

  it("marks Work as the section of a project page", () => {
    renderAt("/work/snode");
    expect(screen.getByRole("link", { name: "WORK" })).toHaveAttribute("aria-current", "true");
  });
});
