import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { careerEntries } from "@/content/career";
import { labProjects } from "@/content/lab";
import { projects } from "@/content/projects";

import { buildIslandData, islandHeadline } from "./data";
import screens from "./screens.json";

const data = buildIslandData();
const engine = readFileSync(join(process.cwd(), "src/island/engine.js"), "utf8");
const publicFile = (path: string) => join(process.cwd(), "public", path);

describe("island data", () => {
  it("gives every site in the world a project, a lab entry or an earlier job", () => {
    const sites = /const SITES = \{([\s\S]*?)\n\};/.exec(engine)?.[1] ?? "";
    const siteSlugs = [...sites.matchAll(/^\s*'([a-z-]+)':/gm)].map((match) => match[1]);
    const known = new Set([...data.projects, ...data.lab, ...data.past].map(({ slug }) => slug));

    expect(siteSlugs).toHaveLength(12);
    expect(siteSlugs.filter((slug) => !known.has(slug))).toEqual([]);
  });

  it("takes the panel copy from the project content", () => {
    for (const project of projects) {
      const entry = data.projects.find(({ slug }) => slug === project.slug)!;

      expect(entry).toMatchObject({
        name: project.name,
        category: project.category,
        overview: project.overviewLine,
        role: project.role,
        period: project.period,
        accent: project.media.accent,
        kind: project.kind,
      });
      expect(entry.facts).toEqual(project.story.facts);
    }
  });

  it("tells the small career sites in the career page's words, oldest first, with the title alone", () => {
    const entryOf = (company: string) => careerEntries.find((entry) => entry.company === company)!;

    expect(data.past.map(({ slug, name, company, role }) => ({ slug, name, company, role }))).toEqual([
      { slug: "sigonggan", name: "시공간", company: "올스케이프", role: "Founder/CEO" },
      { slug: "acloset", name: "Acloset", company: "룩코", role: "Frontend Developer" },
      { slug: "aim", name: "AIM", company: "씨그로", role: "AI PM / Consultant" },
    ]);
    for (const site of data.past) {
      const entry = entryOf(site.company);

      expect(site).toMatchObject({ period: entry.period, summary: entry.summary });
      expect(site.highlights).toEqual(entry.highlights);
    }
  });

  it("lets the Touchpoint project speak for its lab entry", () => {
    const touchpoint = projects.find(({ slug }) => slug === "touchpoint")!;

    expect(data.lab.map(({ slug }) => slug)).toEqual([
      "touchpoint",
      "hidden-local",
      "drone-gesture-dss",
      "regression-dss",
    ]);
    expect(data.lab[0]).toMatchObject({
      name: touchpoint.name,
      year: touchpoint.period,
      tagline: touchpoint.overviewLine,
      link: "https://touchpoint.bio",
    });
  });

  it("carries each story without its diagram and flags the one that has it", () => {
    expect(Object.keys(data.story)).toEqual(projects.map(({ slug }) => slug));
    expect(JSON.stringify(data.story)).not.toContain('"diagram"');
    expect(Object.entries(data.story).filter(([, story]) => story.hasDiagram).map(([slug]) => slug))
      .toEqual(["touchpoint"]);
    expect(data.story.touchpoint.chapters.find(({ id }) => id === "system")).toBeDefined();

    for (const project of projects) {
      const story = data.story[project.slug];

      expect(story.chapters.map(({ title }) => title)).toEqual(
        project.story.chapters.map(({ title }) => title),
      );
      expect(story.outcome.title).toBe(project.story.outcome.title);
      expect(story.takeaways).toEqual(project.story.takeaways);
    }
  });

  it("gives every panel and site screen a scaled-down copy of its card or lab shot", () => {
    const manifest: Record<string, { source: string; width: number; height: number }> = screens;
    const expected = [
      ...projects.map((project) => [project.slug, project.media.card] as const),
      ...labProjects.map((entry) => [`lab-${entry.slug}`, entry.image] as const),
    ];

    expect(Object.keys(manifest).toSorted()).toEqual(expected.map(([name]) => name).toSorted());
    for (const [name, source] of expected) {
      const { width, height } = manifest[name];

      expect(manifest[name].source, name).toBe(source);
      expect(Math.max(width, height), name).toBeLessThanOrEqual(768);
      expect(existsSync(publicFile(`island/screens/${name}.webp`)), name).toBe(true);
    }
    expect([...data.projects, ...data.lab].map(({ screen }) => screen.src)).toEqual(
      expected.map(([name]) => `/island/screens/${name}.webp`),
    );
    for (const { screen } of [...data.projects, ...data.lab]) {
      expect(screen.width * screen.height).toBeGreaterThan(0);
    }
  });

  it("points every image at a file under public", () => {
    const sources = [
      ...data.projects.map(({ screen }) => screen.src),
      ...data.lab.map(({ screen }) => screen.src),
      ...Object.values(data.story).flatMap((story) => [
        story.hero.src,
        ...story.chapters.flatMap(({ media = [] }) => media.map(({ src }) => src)),
        ...(story.outcome.media ?? []).map(({ src }) => src),
        ...(story.expansion?.media ?? []).map(({ src }) => src),
      ]),
    ];

    expect(sources.length).toBeGreaterThan(30);
    expect(sources.filter((src) => !src.startsWith("/") || !existsSync(publicFile(src)))).toEqual([]);
  });

  it("ships the textures the engine loads, with their credits", () => {
    const textures = [...engine.matchAll(/tile\('([a-z_]+\.jpg)'/g)].map((match) => match[1]);

    expect(textures).toHaveLength(9);
    expect(textures.filter((file) => !existsSync(publicFile(`island/tex/${file}`)))).toEqual([]);
    expect(existsSync(publicFile("island/tex/CREDITS.txt"))).toBe(true);
  });

  it("writes the same headline on the billboard as in the page heading", () => {
    expect(engine).toContain(`l1: '${islandHeadline[0]}', l2: '${islandHeadline[1]}'`);
  });

  it("keeps the engine off outside hosts and off the page title", () => {
    expect(engine).not.toMatch(/https?:\/\//);
    expect(engine).not.toContain("document.title");
  });
});
