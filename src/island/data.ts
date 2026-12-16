import type { CaseChapter, CaseFact, CaseMedia, CaseOutcome, CaseTakeaway } from "@/content/case-study";
import { labProjects } from "@/content/lab";
import { getProjectBySlug, projects, type Project, type ProjectKind } from "@/content/projects";

/** The landing headline, one entry per line. The island's billboard carries the same two lines. */
export const islandHeadline = ["운영 병목을 제품으로 바꿔", "비용·매출을 숫자로 증명하는 0→1 PM"] as const;

export type IslandProject = {
  slug: string;
  name: string;
  category: string;
  overview: string;
  role: string;
  period: string;
  accent: string;
  /** Panel thumbnail and the screen on the project's site in the world. */
  card: string;
  kind: ProjectKind;
  facts: readonly CaseFact[];
};

export type IslandLab = {
  slug: string;
  name: string;
  year: string;
  tagline: string;
  stack: readonly string[];
  img: string;
  link: string;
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
  story: Record<string, IslandStory>;
};

const asset = (path: string) => `/${path}`;

const media = (item: CaseMedia): CaseMedia => ({ ...item, src: asset(item.src) });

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
      card: asset(project.media.card),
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
        img: asset(entry.image),
        link: entry.link,
      };
    }),
    story: Object.fromEntries(projects.map((project) => [project.slug, story(project)])),
  };
}
