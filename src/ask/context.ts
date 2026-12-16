import type { CaseChapter, CaseStudy } from "@/content/case-study";
import { careerEntries, educationEntries, independentEntries } from "@/content/career";
import { projects, type Project } from "@/content/projects";

function lines(items: readonly (string | undefined | false)[]): string {
  return items.filter((item): item is string => Boolean(item)).join("\n");
}

function chapterText(chapter: CaseChapter): string {
  return lines([
    `### ${chapter.label} · ${chapter.title}`,
    chapter.lead,
    ...(chapter.body ?? []),
    ...(chapter.quotes ?? []).map((quote) => `인용: ${quote}`),
    ...(chapter.groups ?? []).flatMap((group) => [
      `${group.title}:`,
      ...group.items.map((item) => `- ${item}`),
    ]),
  ]);
}

function storyText(story: CaseStudy): string {
  return lines([
    `한 줄 설명: ${story.tagline}`,
    `해결한 것: ${story.headline}`,
    ...story.facts.map((fact) => `${fact.label}: ${fact.value}`),
    ...story.chapters.map(chapterText),
    story.expansion && chapterText(story.expansion),
    `### 결과 · ${story.outcome.title}`,
    ...(story.outcome.detail ?? []),
    story.outcome.shift &&
      `변화: ${story.outcome.shift.from.label} ${story.outcome.shift.from.value} → ${story.outcome.shift.to.label} ${story.outcome.shift.to.value}`,
    story.outcome.note,
    ...story.takeaways.flatMap((takeaway) => [`배운 점: ${takeaway.title}`, ...takeaway.body]),
  ]);
}

/**
 * The only source the ask endpoint may answer from: the same content the site renders,
 * serialised as plain text so a wording change on the site changes the answers too.
 */
export function buildAskContext(): string {
  const projectBlocks = projects.map((project: Project) =>
    lines([
      `## 프로젝트 ${project.name} (slug: ${project.slug})`,
      `구분: ${project.kind === "career" ? "경력" : "개인 프로젝트"}`,
      `분류: ${project.category}`,
      `소개: ${project.overviewLine}`,
      `역할: ${project.role}`,
      project.period && `기간: ${project.period}`,
      `팀: ${project.team}`,
      `제품: ${project.product}`,
      project.tools && `도구: ${project.tools}`,
      `요약: ${project.summary}`,
      storyText(project.story),
    ]),
  );

  const career = careerEntries.map((entry) =>
    lines([
      `- ${entry.period} ${entry.company} · ${entry.role}: ${entry.summary}`,
      ...entry.highlights.map((highlight) => `  성과: ${highlight}`),
      entry.projectSlugs.length > 0 && `  관련 프로젝트: ${entry.projectSlugs.join(", ")}`,
    ]),
  );
  const independent = independentEntries.map(
    (entry) => `- ${entry.period} ${entry.name} · ${entry.role}: ${entry.summary}`,
  );
  const education = educationEntries.map(
    (entry) => `- ${entry.period} ${entry.institution} · ${entry.program}`,
  );

  return lines([
    "# 경력",
    ...career,
    "# 개인 활동",
    ...independent,
    "# 교육",
    ...education,
    "# 프로젝트",
    ...projectBlocks,
  ]);
}
