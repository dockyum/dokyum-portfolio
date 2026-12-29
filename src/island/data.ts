import { careerEntries } from "@/content/career";
import type { CaseChapter, CaseFact, CaseMedia, CaseOutcome, CaseTakeaway } from "@/content/case-study";
import { labProjects } from "@/content/lab";
import { getProjectBySlug, projects, type Project, type ProjectKind } from "@/content/projects";

import screens from "./screens.json";

/** The landing headline, one entry per line. The island's billboard carries the same two lines. */
export const islandHeadline = ["운영 병목을 제품으로 바꿔", "비용·매출을 숫자로 증명하는 0→1 PM"] as const;

/** A picture small enough for the landing's first load, made by scripts/build-island-screens.mjs. */
export type IslandScreen = {
  src: string;
  width: number;
  height: number;
};

export type IslandProject = {
  slug: string;
  name: string;
  category: string;
  overview: string;
  role: string;
  period: string;
  accent: string;
  /** Panel thumbnail and the screen on the project's site in the world: the card, scaled down. */
  screen: IslandScreen;
  kind: ProjectKind;
  facts: readonly CaseFact[];
};

export type IslandLab = {
  slug: string;
  name: string;
  year: string;
  tagline: string;
  stack: readonly string[];
  /** Panel thumbnail and the screen on the lab site in the world: the lab shot, scaled down. */
  screen: IslandScreen;
  link: string;
};

/** An earlier job without a project page: a small site near the harbour, told in the career page's own words. */
export type IslandPast = {
  slug: string;
  /** What was built there. The label in the world and the panel heading. */
  name: string;
  company: string;
  period: string;
  /** The title alone, without the second hat the career page lists after a comma. */
  role: string;
  summary: string;
  highlights: readonly string[];
};

/** A chapter without its interactive diagram: the sheet links to the project page for that. */
export type IslandChapter = Omit<CaseChapter, "diagram">;

export type IslandStory = {
  name: string;
  period: string;
  role: string;
  tagline: string;
  headline: string;
  facts: readonly CaseFact[];
  hero: CaseMedia;
  chapters: readonly IslandChapter[];
  outcome: CaseOutcome;
  takeaways: readonly CaseTakeaway[];
  expansion?: IslandChapter;
  /** True when a chapter has a diagram that only the project page can show. */
  hasDiagram: boolean;
};

export type IslandData = {
  projects: readonly IslandProject[];
  lab: readonly IslandLab[];
  /** Oldest first. */
  past: readonly IslandPast[];
  story: Record<string, IslandStory>;
};

const asset = (path: string) => `/${path}`;

const media = (item: CaseMedia): CaseMedia => ({ ...item, src: asset(item.src) });

/** The scaled-down copy of `source`. Throws when the copy is missing or was made from another file. */
function screen(name: string, source: string): IslandScreen {
  const entry = (screens as Record<string, { source: string; width: number; height: number }>)[name];

  if (!entry || entry.source !== source) {
    throw new Error(
      `No island screen for ${source}: add it to scripts/build-island-screens.mjs and run the script.`,
    );
  }

  return { src: asset(`island/screens/${name}.webp`), width: entry.width, height: entry.height };
}

const pastSites = [
  { slug: "sigonggan", name: "시공간", company: "올스케이프" },
  { slug: "acloset", name: "Acloset", company: "룩코" },
  { slug: "aim", name: "AIM", company: "씨그로" },
] as const;

function past({ slug, name, company }: (typeof pastSites)[number]): IslandPast {
  const entry = careerEntries.find((item) => item.company === company);

  if (!entry) throw new Error(`No career entry for ${company}.`);

  return {
    slug,
    name,
    company,
    period: entry.period,
    role: entry.role.split(",")[0].trim(),
    summary: entry.summary,
    highlights: entry.highlights,
  };
}

function chapter({ diagram: _diagram, ...rest }: CaseChapter): IslandChapter {
  return rest.media ? { ...rest, media: rest.media.map(media) } : rest;
}

function story(project: Project): IslandStory {
  const { story: source } = project;

  return {
    name: project.name,
    period: project.period ?? "",
    role: project.role,
    tagline: source.tagline,
    headline: source.headline,
    facts: source.facts,
    hero: media(source.hero),
    chapters: source.chapters.map(chapter),
    outcome: source.outcome.media
      ? { ...source.outcome, media: source.outcome.media.map(media) }
      : source.outcome,
    takeaways: source.takeaways,
    ...(source.expansion ? { expansion: chapter(source.expansion) } : {}),
    hasDiagram: source.chapters.some((item) => item.diagram !== undefined),
  };
}

/** Everything the island engine reads, built from the site's own content so the two never drift. */
export function buildIslandData(): IslandData {
  return {
    projects: projects.map((project) => ({
      slug: project.slug,
      name: project.name,
      category: project.category,
      overview: project.overviewLine,
      role: project.role,
      period: project.period ?? "",
      accent: project.media.accent,
      screen: screen(project.slug, project.media.card),
      kind: project.kind,
      facts: project.story.facts,
    })),
    lab: labProjects.map((entry) => {
      const project = "projectSlug" in entry ? getProjectBySlug(entry.projectSlug) : undefined;

      return {
        slug: entry.slug,
        name: project?.name ?? entry.name,
        year: project?.period ?? entry.year,
        tagline: project?.overviewLine ?? entry.tagline,
        stack: entry.stack,
        screen: screen(`lab-${entry.slug}`, entry.image),
        link: entry.link,
      };
    }),
    past: pastSites.map(past),
    story: Object.fromEntries(projects.map((project) => [project.slug, story(project)])),
  };
}
