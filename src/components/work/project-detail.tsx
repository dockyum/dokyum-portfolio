import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import type { CaseChapter, CaseMedia, CaseOutcome, CaseTakeaway } from "@/content/case-study";
import { projects, type Project } from "@/content/projects";

import { HarnessDiagram } from "./harness-diagram";
import { HarnessViewer } from "./harness-viewer";
import { ProjectNavigation } from "./project-navigation";
import { SlideDeck } from "./slide-deck";
import { StoryToc, type StoryTocItem } from "./story-toc";

const MIN_HERO_RATIO = 1.5;
/** A picture wider than this sits under the slide's text; a narrower one sits beside it. */
const WIDE_SLIDE_MEDIA = 1.9;
const OUTCOME_LABEL = "OUTCOME";
const TAKEAWAYS_LABEL = "Takeaways";
const KEY_FACT = "성과";
/** A key fact longer than this is set smaller so its card keeps the others' height. */
const LONG_KEY_FACT = 36;

const pad = (value: number) => String(value).padStart(2, "0");

function defaultSpan(count: number): number {
  if (count === 1) return 12;
  if (count === 3) return 4;
  return 6;
}

function MediaGrid({ media }: { media: readonly CaseMedia[] }) {
  return (
    <div className="work-media" data-count={media.length}>
      {media.map((item) => {
        const span = item.span ?? defaultSpan(media.length);
        const width = Math.round((span / 12) * 62);
        return (
          <figure key={item.src} style={{ "--span": span } as CSSProperties}>
            <Image
              src={`/${item.src}`}
              alt={item.alt}
              width={item.width}
              height={item.height}
              sizes={`(max-width: 700px) 92vw, ${width}vw`}
            />
            {item.caption ? <figcaption>{item.caption}</figcaption> : null}
          </figure>
        );
      })}
    </div>
  );
}

function Shift({ shift }: { shift: NonNullable<CaseOutcome["shift"]> }) {
  return (
    <div className="work-shift">
      <dl>
        <dt>{shift.from.label}</dt>
        <dd>{shift.from.value}</dd>
      </dl>
      <i aria-hidden="true" />
      <dl className="work-shift-to">
        <dt>{shift.to.label}</dt>
        <dd>{shift.to.value}</dd>
      </dl>
    </div>
  );
}

function Chapter({ chapter, id, index }: { chapter: CaseChapter; id: string; index?: number }) {
  return (
    <section className="work-chapter" id={id}>
      <div className="work-chapter-text">
        <p className="work-label">
          {index === undefined ? null : <span>{pad(index + 1)}</span>}
          {chapter.label}
        </p>
        <h2>{chapter.title}</h2>
        {chapter.lead ? <p className="work-chapter-lead">{chapter.lead}</p> : null}
        {chapter.body?.map((paragraph) => (
          <p className="work-chapter-body" key={paragraph}>
            {paragraph}
          </p>
        ))}
      </div>
      {chapter.quotes ? (
        <ul className="work-quotes">
          {chapter.quotes.map((quote) => (
            <li key={quote}>“{quote}”</li>
          ))}
        </ul>
      ) : null}
      {chapter.groups ? (
        <div className="work-groups">
          {chapter.groups.map((group) => (
            <div className="work-group" key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
      {chapter.media ? <MediaGrid media={chapter.media} /> : null}
      {chapter.diagram ? (
        <div className="work-chapter-diagram">
          <HarnessViewer
            title={`${chapter.label} 다이어그램`}
            inline={<HarnessDiagram diagram={chapter.diagram} variant="inline" />}
            full={<HarnessDiagram diagram={chapter.diagram} variant="full" />}
            steps={chapter.diagram.steps}
            viewBox={chapter.diagram.viewBox}
          />
        </div>
      ) : null}
    </section>
  );
}

/** A slide's picture: lazy, and sized by the slide so it never leaves its frame. */
function SlideFigure({ media }: { media: CaseMedia }) {
  return (
    <div className="work-slide-figure">
      <Image
        src={`/${media.src}`}
        alt={media.alt}
        width={media.width}
        height={media.height}
        sizes="(max-width: 700px) 86vw, 46vw"
        style={{ "--ar": (media.width / media.height).toFixed(4) } as CSSProperties}
      />
    </div>
  );
}

function ChapterSlide({ chapter, index }: { chapter: CaseChapter; index?: number }) {
  const media = chapter.media?.[0];
  const groups = chapter.groups ?? [];
  const layout = !media
    ? "is-plain"
    : media.width / media.height < WIDE_SLIDE_MEDIA
      ? "is-side"
      : "is-stack";
  const solo = !media && !chapter.lead && groups.length === 0 ? " is-solo" : "";

  return (
    <div className={`work-slide work-slide-chapter ${layout}${solo}`}>
      <div className="work-slide-text">
        <p className="work-slide-eyebrow">
          {index === undefined ? null : <span>{pad(index + 1)}</span>}
          {chapter.label}
        </p>
        <p className="work-slide-title">{chapter.title}</p>
        {chapter.lead ? <p className="work-slide-lead">{chapter.lead}</p> : null}
      </div>
      {media ? (
        <SlideFigure media={media} />
      ) : groups.length > 0 ? (
        <ul className="work-slide-groups">
          {groups.map((group, position) => (
            <li key={group.title}>
              <span>{position + 1}</span>
              {group.title}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function OutcomeSlide({ outcome }: { outcome: CaseOutcome }) {
  const media = outcome.media?.[0];
  const solo = !outcome.shift && !media ? " is-solo" : "";

  return (
    <div className={`work-slide work-slide-outcome${solo}`}>
      <p className="work-slide-eyebrow">{OUTCOME_LABEL}</p>
      <p className="work-slide-title">{outcome.title}</p>
      {outcome.shift ? <Shift shift={outcome.shift} /> : null}
      {media ? <SlideFigure media={media} /> : null}
    </div>
  );
}

function TakeawaysSlide({ takeaways }: { takeaways: readonly CaseTakeaway[] }) {
  return (
    <div className="work-slide work-slide-takeaways">
      <p className="work-slide-eyebrow">{TAKEAWAYS_LABEL}</p>
      <ol>
        {takeaways.map((takeaway, position) => (
          <li key={takeaway.title}>
            <span>{pad(position + 1)}</span>
            {takeaway.title}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ProjectDetail({ project }: { project: Project }) {
  const { story } = project;
  const projectIndex = projects.findIndex(({ slug }) => slug === project.slug) + 1;
  const heroRatio = Math.max(story.hero.width / story.hero.height, MIN_HERO_RATIO);
  const pageStyle = {
    "--ac": project.media.accent,
    "--project-accent": project.media.accent,
    "--hero-ratio": heroRatio.toFixed(3),
    "--hero-position": story.hero.position ?? "50% 50%",
  } as CSSProperties;

  const chapterIds = story.chapters.map((chapter, index) => chapter.id ?? `chapter-${index + 1}`);
  const expansionId = story.expansion ? (story.expansion.id ?? "expansion") : undefined;
  const hasTakeaways = story.takeaways.length > 0;

  const toc: StoryTocItem[] = [
    ...story.chapters.map((chapter, index) => ({
      id: chapterIds[index],
      number: pad(index + 1),
      label: chapter.label,
    })),
    { id: "outcome", label: OUTCOME_LABEL },
    ...(hasTakeaways ? [{ id: "takeaways", label: TAKEAWAYS_LABEL }] : []),
    ...(story.expansion && expansionId ? [{ id: expansionId, label: story.expansion.label }] : []),
  ];

  const slides: ReactNode[] = [
    ...story.chapters.map((chapter, index) => (
      <ChapterSlide chapter={chapter} index={index} key={chapter.title} />
    )),
    <OutcomeSlide outcome={story.outcome} key="outcome" />,
    ...(hasTakeaways ? [<TakeawaysSlide takeaways={story.takeaways} key="takeaways" />] : []),
    ...(story.expansion ? [<ChapterSlide chapter={story.expansion} key="expansion" />] : []),
  ];

  return (
    <main className="work-page" style={pageStyle}>
      <div className="page-wrap">
        <header className="work-hero">
          <div className="work-hero-name">
            <p className="page-eyebrow">
              <b aria-hidden="true" />
              <span className="work-kicker">{project.category}</span>
              <span className="work-index">
                {pad(projectIndex)} / {pad(projects.length)}
              </span>
            </p>
            <h1>{project.name}</h1>
            <Link className="work-island-link" href={`/?view=${project.slug}`}>
              섬에서 보기
            </Link>
          </div>
          <div className="work-hero-copy">
            <p className="work-headline">{story.headline}</p>
            <p className="work-tagline">{story.tagline}</p>
          </div>
          <dl className="work-meta">
            <div>
              <dt>ROLE</dt>
              <dd>{project.role}</dd>
            </div>
            {project.period ? (
              <div>
                <dt>PERIOD</dt>
                <dd>{project.period}</dd>
              </div>
            ) : null}
            <div>
              <dt>TEAM</dt>
              <dd>{project.team}</dd>
            </div>
            <div>
              <dt>PRODUCT</dt>
              <dd>{project.product}</dd>
            </div>
            {project.tools ? (
              <div>
                <dt>TOOLS</dt>
                <dd>{project.tools}</dd>
              </div>
            ) : null}
          </dl>
        </header>

        <section className="work-overview" aria-label="프로젝트 소개">
          <figure className="work-hero-media">
            <Image
              src={`/${story.hero.src}`}
              alt={story.hero.alt}
              fill
              preload
              sizes="(max-width: 900px) 92vw, 48vw"
            />
          </figure>
          <div className="work-overview-copy">
            <p className="work-summary">{project.summary}</p>
            <dl className="work-brief" aria-label="핵심 사실">
              {story.facts.map((fact) => (
                <div
                  className={
                    fact.label !== KEY_FACT
                      ? undefined
                      : fact.value.length > LONG_KEY_FACT
                        ? "is-key is-long"
                        : "is-key"
                  }
                  key={fact.label}
                >
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <SlideDeck label="장표" slides={slides} />

        <div className="work-body">
          <StoryToc items={toc} />
          <article className="work-story">
            {story.chapters.map((chapter, index) => (
              <Chapter chapter={chapter} id={chapterIds[index]} index={index} key={chapter.title} />
            ))}

            <section className="work-chapter work-outcome" id="outcome" aria-labelledby="work-outcome-heading">
              <div className="work-chapter-text">
                <p className="work-label">{OUTCOME_LABEL}</p>
                <h2 id="work-outcome-heading">{story.outcome.title}</h2>
                {story.outcome.detail?.map((line) => (
                  <p className="work-chapter-body" key={line}>
                    {line}
                  </p>
                ))}
              </div>
              {story.outcome.shift ? <Shift shift={story.outcome.shift} /> : null}
              {story.outcome.note ? <p className="work-outcome-note">{story.outcome.note}</p> : null}
              {story.outcome.media ? <MediaGrid media={story.outcome.media} /> : null}
            </section>

            {hasTakeaways ? (
              <section
                className="work-chapter work-takeaways"
                id="takeaways"
                aria-labelledby="work-takeaways-heading"
              >
                <h2 className="work-label" id="work-takeaways-heading">
                  {TAKEAWAYS_LABEL}
                </h2>
                <ol>
                  {story.takeaways.map((takeaway) => (
                    <li key={takeaway.title}>
                      <h3>{takeaway.title}</h3>
                      {takeaway.body.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {story.expansion && expansionId ? (
              <Chapter chapter={story.expansion} id={expansionId} />
            ) : null}
          </article>
        </div>

        <ProjectNavigation slug={project.slug} />
      </div>
    </main>
  );
}
