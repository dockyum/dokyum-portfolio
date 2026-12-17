import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StoryToc, type StoryTocItem } from "./story-toc";

const items: StoryTocItem[] = [
  { id: "chapter-1", number: "01", label: "문제" },
  { id: "system", number: "02", label: "시스템 구조" },
  { id: "outcome", label: "OUTCOME" },
];

describe("StoryToc", () => {
  it("links every section by its anchor, in order", () => {
    render(<StoryToc items={items} />);

    const links = within(screen.getByRole("navigation", { name: "목차" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["#chapter-1", "#system", "#outcome"]);
    expect(links[0]).toHaveTextContent("01문제");
    expect(links[2]).toHaveTextContent("OUTCOME");
  });

  it("marks the first section until the page is scrolled", () => {
    render(
      <>
        <StoryToc items={items} />
        {items.map((item) => (
          <section id={item.id} key={item.id} />
        ))}
      </>,
    );

    const links = screen.getAllByRole("link");
    expect(links.filter((link) => link.getAttribute("aria-current") === "true")).toHaveLength(1);
  });
});
