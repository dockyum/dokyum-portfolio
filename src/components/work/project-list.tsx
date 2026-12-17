import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

import { projectKindLabels, type Project } from "@/content/projects";

const thesisLines = ["운영 병목을 제품으로 바꿔", "비용·매출을 숫자로 증명하는 0→1 PM"] as const;

/** The cards of the first row on a wide screen are on the first screen: their pictures are not deferred. */
const FIRST_ROW = 3;

/** Oldest first, the order the landing island walks through. A period starts with its year and month ("2023.05–…"). */
function byPeriod(a: Project, b: Project): number {
  return (a.period ?? "").localeCompare(b.period ?? "");
}

export function ProjectList({ projects }: { projects: readonly Project[] }) {
  const ordered = [...projects].sort(byPeriod);

  return (
    <section className="work-list" aria-labelledby="work-index-title">
      <header className="work-index-head">
        <p className="page-eyebrow">
          <b aria-hidden="true" />
          PRODUCT MANAGER · PRODUCT OWNER
        </p>
        <h1 id="work-index-title">
          <span>{thesisLines[0]}</span> <span>{thesisLines[1]}</span>
        </h1>
      </header>
      {/* "project-runway" is the name e2e/island.spec.ts looks for after following WORK from the island. */}
      <ol className="project-list project-runway" aria-label="프로젝트 목록">
        {ordered.map((project, index) => (
          <li key={project.slug}>
            <article
              className="project-card"
              data-project={project.slug}
              style={{ "--ac": project.media.accent } as CSSProperties}
            >
              <Link className="project-card-image" href={project.route} tabIndex={-1} aria-hidden="true">
                <Image
                  src={`/${project.media.card}`}
                  alt=""
                  fill
                  loading={index < FIRST_ROW ? "eager" : "lazy"}
                  sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 380px"
                />
              </Link>
              <p className="project-card-category">
                <b aria-hidden="true" />
                {project.category}
                {project.kind === "independent" ? (
                  <span className="project-card-kind">{projectKindLabels[project.kind]}</span>
                ) : null}
              </p>
              <h2>{project.name}</h2>
              <p className="project-card-meta">
                {project.period ? <span>{project.period}</span> : null}
                <span className="project-card-role">{project.role}</span>
              </p>
              <p className="project-card-line">{project.overviewLine}</p>
              <ul className="project-card-tags" aria-label="프로젝트 특징">
                {project.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
              <p className="project-card-actions">
                <Link
                  className="project-card-open"
                  href={project.route}
                  aria-label={`${project.name} 프로젝트 보기`}
                >
                  프로젝트 보기
                </Link>
                <Link
                  className="project-card-island"
                  href={`/?view=${project.slug}`}
                  aria-label={`${project.name} 섬에서 보기`}
                >
                  섬에서 보기
                </Link>
              </p>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}
