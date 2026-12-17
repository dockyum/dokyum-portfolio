import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { projects } from "@/content/projects";
import { ProjectList } from "./project-list";

const thesis = "운영 병목을 제품으로 바꿔 비용·매출을 숫자로 증명하는 0→1 PM";

describe("ProjectList", () => {
  it("renders the Korean thesis as the page heading and a link to every project", () => {
    render(<ProjectList projects={projects} />);

    expect(screen.getByRole("heading", { level: 1, name: thesis })).toBeInTheDocument();
    expect(screen.getByText("PRODUCT MANAGER · PRODUCT OWNER")).toBeInTheDocument();
    for (const project of projects) {
      expect(screen.getByRole("link", { name: `${project.name} 프로젝트 보기` })).toHaveAttribute(
        "href",
        project.route,
      );
    }
  });

  it("lists the projects oldest first, the order the island walks through", () => {
    render(<ProjectList projects={projects} />);

    const names = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(names).toEqual(["Butlerlee", "Moum", "Coffeeting", "Matching Admin", "Snode", "Touchpoint"]);
  });

  it("gives each card its picture, name, period, role, overview and hashtags", () => {
    render(<ProjectList projects={projects} />);

    for (const project of projects) {
      const card = screen.getByRole("heading", { level: 2, name: project.name }).closest("article")!;
      expect(card.querySelector("img")).toHaveAttribute("src", `/${project.media.card}`);
      const scope = within(card);
      expect(scope.getByText(project.period!)).toBeInTheDocument();
      expect(scope.getByText(project.role)).toBeInTheDocument();
      expect(scope.getByText(project.overviewLine)).toBeInTheDocument();
      expect(scope.getByText(project.category)).toBeInTheDocument();
      for (const tag of project.tags) {
        expect(scope.getByText(tag)).toBeInTheDocument();
      }
    }
  });

  it("opens each project on the island from its card", () => {
    render(<ProjectList projects={projects} />);

    for (const project of projects) {
      expect(screen.getByRole("link", { name: `${project.name} 섬에서 보기` })).toHaveAttribute(
        "href",
        `/?view=${project.slug}`,
      );
    }
  });

  it("labels the independent project and leaves the career ones unlabelled", () => {
    render(<ProjectList projects={projects} />);

    const labels = screen.getAllByText("INDEPENDENT");
    expect(labels).toHaveLength(1);
    expect(labels[0].closest("article")).toHaveAttribute("data-project", "touchpoint");
  });

  it("is a plain list: nothing drifts, drags or repeats", () => {
    const { container } = render(<ProjectList projects={projects} />);

    expect(container.querySelectorAll(".project-card")).toHaveLength(projects.length);
    expect(container.querySelector(".project-runway-track")).toBeNull();
    expect(container.querySelector('[aria-hidden="true"].project-card')).toBeNull();
  });
});
