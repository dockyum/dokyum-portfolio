import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildIslandData, islandHeadline } from "@/island/data";

import { IslandLanding } from "./island-landing";

const engine = vi.hoisted(() => {
  const dispose = vi.fn();

  return { dispose, mount: vi.fn(() => ({ dispose })) };
});

vi.mock("@/island/engine", () => ({ mount: engine.mount }));

const visits = vi.hoisted(() => ({ getVisitorCount: vi.fn(() => Promise.resolve(1)) }));

vi.mock("@/components/visitor-count", () => visits);

const data = buildIslandData();

function stubWebGL2(available: boolean) {
  const loseContext = vi.fn();
  const getContext = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockImplementation(((kind: string) =>
      available && kind === "webgl2"
        ? { getExtension: () => ({ loseContext }) }
        : null) as unknown as HTMLCanvasElement["getContext"]);

  return { getContext, loseContext };
}

describe("IslandLanding", () => {
  // The engine is imported in an effect, so a test that does not wait for it can see it start after the test body ends.
  beforeEach(() => {
    engine.mount.mockClear();
    engine.dispose.mockClear();
    visits.getVisitorCount.mockClear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("registers the visit even when the island cannot start", async () => {
    stubWebGL2(false);
    render(<IslandLanding data={data} headline={islandHeadline} />);

    await waitFor(() => expect(visits.getVisitorCount).toHaveBeenCalledTimes(1));
  });

  it("starts the engine on its own shell and disposes it when the page goes away", async () => {
    const { loseContext } = stubWebGL2(true);
    const { container, unmount } = render(<IslandLanding data={data} headline={islandHeadline} />);

    await waitFor(() => expect(engine.mount).toHaveBeenCalledTimes(1));
    expect(engine.mount).toHaveBeenCalledWith(container.querySelector("main.island"), data);
    expect(loseContext).toHaveBeenCalled();
    for (const id of ["gl", "tabs", "labels", "panel", "time", "hour", "prev", "next", "story", "stScroll", "ask", "answer"]) {
      expect(container.querySelector(`#${id}`), id).not.toBeNull();
    }

    unmount();
    expect(engine.dispose).toHaveBeenCalledTimes(1);
  });

  it("keeps the headline and every project page reachable without showing or focusing them", async () => {
    stubWebGL2(true);
    const { container } = render(<IslandLanding data={data} headline={islandHeadline} />);

    await waitFor(() => expect(engine.mount).toHaveBeenCalled());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(islandHeadline.join(" "));
    expect(container.querySelector(".sr")).not.toBeNull();
    expect(container.querySelector(".fb")).toBeNull();

    const index = within(screen.getByRole("navigation", { name: "프로젝트 목록" }));
    for (const project of data.projects) {
      const link = index.getByRole("link", { name: new RegExp(`^${project.name}`) });

      expect(link).toHaveAttribute("href", `/work/${project.slug}`);
      expect(link).toHaveAttribute("tabindex", "-1");
      expect(link).toHaveTextContent(project.period);
      expect(link).toHaveTextContent(project.overview);
    }
  });

  it("links the bar to the Work and Career pages", async () => {
    stubWebGL2(true);
    render(<IslandLanding data={data} headline={islandHeadline} />);

    await waitFor(() => expect(engine.mount).toHaveBeenCalled());
    const links = within(screen.getByRole("navigation", { name: "주요 링크" }));
    expect(links.getByRole("link", { name: "WORK" })).toHaveAttribute("href", "/work");
    expect(links.getByRole("link", { name: "CAREER" })).toHaveAttribute("href", "/career");
  });

  it("shows the project list and the Work link when WebGL2 is not available", async () => {
    stubWebGL2(false);
    const { container } = render(<IslandLanding data={data} headline={islandHeadline} />);

    await waitFor(() => expect(container.querySelector(".fb")).not.toBeNull());
    expect(engine.mount).not.toHaveBeenCalled();
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector("#ask")).toBeNull();

    const index = within(screen.getByRole("navigation", { name: "프로젝트 목록" }));
    expect(index.getAllByRole("link")).toHaveLength(data.projects.length + 1);
    for (const link of index.getAllByRole("link")) expect(link).not.toHaveAttribute("tabindex");
    expect(index.getByRole("link", { name: "WORK" })).toHaveAttribute("href", "/work");
  });

  it("falls back to the list when the engine cannot start", async () => {
    stubWebGL2(true);
    engine.mount.mockImplementationOnce(() => {
      throw new Error("Error creating WebGL context.");
    });
    const { container } = render(<IslandLanding data={data} headline={islandHeadline} />);

    await waitFor(() => expect(container.querySelector(".fb")).not.toBeNull());
    expect(container.querySelector("canvas")).toBeNull();
  });
});
