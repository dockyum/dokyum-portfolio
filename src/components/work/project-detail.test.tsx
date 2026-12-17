import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { getProjectBySlug } from "@/content/projects";
import { ProjectDetail } from "./project-detail";

describe("ProjectDetail", () => {
  it("opens with the product name, tagline, and the problem the project solved", () => {
    const project = getProjectBySlug("snode")!;
    render(<ProjectDetail project={project} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Snode");
    expect(screen.getByText(project.story.tagline)).toBeInTheDocument();
    expect(screen.getByText(project.story.headline)).toBeInTheDocument();
    expect(screen.getByText(project.summary)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "섬에서 보기" })).toHaveAttribute("href", "/?view=snode");
    for (const fact of project.story.facts) {
      expect(screen.getByText(fact.value)).toBeInTheDocument();
    }
  });

  it("renders every PDF chapter header, the outcome, and the takeaways", () => {
    const project = getProjectBySlug("coffeeting")!;
    render(<ProjectDetail project={project} />);

    for (const chapter of project.story.chapters) {
      expect(screen.getByRole("heading", { level: 2, name: chapter.title })).toBeInTheDocument();
    }
    expect(
      screen.getByRole("heading", { level: 2, name: project.story.outcome.title }),
    ).toBeInTheDocument();
    for (const takeaway of project.story.takeaways) {
      expect(screen.getByRole("heading", { level: 3, name: takeaway.title })).toBeInTheDocument();
    }
  });

  it("shows the PDF-sourced images with alternative text and captions", () => {
    const project = getProjectBySlug("moum")!;
    render(<ProjectDetail project={project} />);

    const media = [
      ...project.story.chapters.flatMap((chapter) => chapter.media ?? []),
      ...(project.story.outcome.media ?? []),
    ];
    expect(media.length).toBeGreaterThan(3);
    for (const item of media) {
      // Once in the story; the first picture of a chapter is on its slide as well.
      for (const image of screen.getAllByAltText(item.alt)) {
        expect(image).toHaveAttribute("src", `/${item.src}`);
      }
      expect(document.querySelector(`.work-story img[src="/${item.src}"]`)).not.toBeNull();
      if (item.caption) {
        expect(screen.getByText(item.caption)).toBeInTheDocument();
      }
    }
  });

  it("does not invent metrics for Touchpoint", () => {
    const project = getProjectBySlug("touchpoint")!;
    const { container } = render(<ProjectDetail project={project} />);

    expect(container.querySelector(".work-shift")).toBeNull();
    expect(container.querySelector(".work-takeaways")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: /검증 전/ })).toBeInTheDocument();
  });

  it("renders the harness viewer inside the Touchpoint system chapter", () => {
    const project = getProjectBySlug("touchpoint")!;
    render(<ProjectDetail project={project} />);

    const trigger = screen.getByRole("button", { name: "시스템 구조 다이어그램 크게 보기" });
    expect(trigger.closest("section")).toHaveAttribute("id", "system");
    expect(trigger.closest("section")).toHaveClass("work-chapter");
    expect(within(trigger).getByRole("img", { name: /시스템 구조/ })).toBeInTheDocument();
    expect(screen.getByText(project.story.chapters.find((c) => c.id === "system")!.body![0])).toBeInTheDocument();
  });

  it("puts the story on slides and lists its sections in the table of contents", () => {
    const project = getProjectBySlug("coffeeting")!;
    render(<ProjectDetail project={project} />);

    const slideCount = project.story.chapters.length + 2;
    const track = screen.getByRole("group", { name: "장표" });
    expect(within(track).getAllByRole("group")).toHaveLength(slideCount);

    const links = within(screen.getByRole("navigation", { name: "목차" })).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      ...project.story.chapters.map(
        (chapter, index) => `${String(index + 1).padStart(2, "0")}${chapter.label}`,
      ),
      "OUTCOME",
      "Takeaways",
    ]);
    for (const link of links) {
      expect(document.querySelector(link.getAttribute("href")!)).not.toBeNull();
    }
  });

  it("keeps the headings in order: one h1, sections as h2, their parts as h3", () => {
    const project = getProjectBySlug("matching-admin")!;
    render(<ProjectDetail project={project} />);

    const levels = screen.getAllByRole("heading").map((heading) => Number(heading.tagName.slice(1)));
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    expect(levels[0]).toBe(1);
    levels.forEach((level, index) => {
      if (index > 0) expect(level - levels[index - 1]).toBeLessThanOrEqual(1);
    });
  });

  it("renders no diagram viewer for cases without one", () => {
    const project = getProjectBySlug("snode")!;
    render(<ProjectDetail project={project} />);
    expect(screen.queryByRole("button", { name: /크게 보기/ })).toBeNull();
    expect(document.querySelector("section#system")).toBeNull();
  });
});
