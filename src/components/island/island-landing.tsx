"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type { IslandData } from "@/island/data";
import { getVisitorCount } from "@/components/visitor-count";

type IslandLandingProps = {
  data: IslandData;
  /** The landing headline, one entry per line. */
  headline: readonly string[];
};

const closeIcon = (
  <svg width="16" height="16" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="M3 3l8 8M11 3l-8 8" />
  </svg>
);

/** three.js r170 renders with WebGL2 only. Asking here keeps a failed context out of the console. */
function supportsWebGL2(): boolean {
  try {
    const context = document.createElement("canvas").getContext("webgl2");

    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();

    return true;
  } catch {
    return false;
  }
}

/** The headline and the project list: for assistive technology and crawlers, and on screen when the island cannot run. */
function ProjectIndex({ data, headline, focusable }: IslandLandingProps & { focusable: boolean }) {
  const tabIndex = focusable ? undefined : -1;
  // While the island runs the list is off screen: do not prefetch six project pages nobody is looking at.
  const prefetch = focusable ? null : false;

  return (
    <>
      <h1 className="fb-title">
        {headline.map((line, index) => (
          <span key={line}>
            {index > 0 ? " " : null}
            {line}
          </span>
        ))}
      </h1>
      <nav aria-label="프로젝트 목록">
        <Link className="fb-work" href="/work" tabIndex={tabIndex} prefetch={prefetch}>
          WORK
        </Link>
        <ul className="fb-list">
          {data.projects.map((project) => (
            <li key={project.slug}>
              <Link href={`/work/${project.slug}`} tabIndex={tabIndex} prefetch={prefetch}>
                <b>{project.name}</b>
                <small>{project.period}</small>
                <span>{project.overview}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

/**
 * The landing page: a 3D island of project sites. This component renders the static shell; the engine
 * (three.js, loaded on demand) fills the tabs, labels, panel and story sheet and owns everything inside them.
 */
export function IslandLanding({ data, headline }: IslandLandingProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);

  // The site footer, which normally registers the visit, stays off "/", so the landing registers it itself.
  useEffect(() => {
    getVisitorCount().catch(() => {});
  }, []);

  useEffect(() => {
    const root = rootRef.current;

    if (!root) return;
    if (!supportsWebGL2()) {
      setFailed(true);
      return;
    }

    let cancelled = false;
    let handle: { dispose(): void } | null = null;

    import("@/island/engine")
      .then(({ mount }) => {
        if (!cancelled) handle = mount(root, data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      handle?.dispose();
    };
  }, [data]);

  return (
    <main ref={rootRef} className="island">
      {failed ? null : (
        <canvas id="gl" tabIndex={-1} aria-label="프로젝트 현장이 시간 순으로 놓인 3D 섬" />
      )}
      <header className="bar">
        <div className="logo">DOKYUM KIM</div>
        {failed ? null : <div className="tabs" id="tabs" role="tablist" />}
        {/* No viewport prefetch: the Work page's scripts would compete with the island's own download. Hover still prefetches. */}
        <nav className="sitelinks" aria-label="주요 링크">
          <Link href="/work" prefetch={false}>
            WORK
          </Link>
          <Link href="/career" prefetch={false}>
            CAREER
          </Link>
        </nav>
      </header>
      <div className={failed ? "fb" : "sr"}>
        <ProjectIndex data={data} headline={headline} focusable={failed} />
      </div>
      {failed ? null : (
        <>
          <div className="labels" id="labels" />
          <aside className="panel" id="panel" aria-live="polite" />
          <div className="time" id="time">
            <button className="tbtn" id="timeToggle" type="button" aria-label="시간 조정 열기/닫기" aria-expanded="true" aria-controls="timeBody">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="8" cy="8" r="6.2" />
                <path d="M8 4.6V8l2.3 1.5" />
              </svg>
              <output id="hourOut" htmlFor="hour">
                --:--
              </output>
            </button>
            <div className="tbody" id="timeBody">
              <input id="hour" type="range" min="0" max="24" step="0.25" defaultValue="12" aria-label="시간" />
              <button className="now" id="now" type="button" aria-pressed="false">
                지금
              </button>
            </div>
          </div>
          <div className="ctl">
            <button id="zin" type="button" aria-label="확대">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M9 3.5v11M3.5 9h11" />
              </svg>
            </button>
            <button id="zout" type="button" aria-label="축소">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M3.5 9h11" />
              </svg>
            </button>
            <button id="zreset" type="button" aria-label="초기화">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.6 9a5.4 5.4 0 1 0 1.7-3.9" />
                <path d="M3.4 3.2v3.2h3.2" />
              </svg>
            </button>
          </div>
          <div className="nav">
            <button id="prev" type="button" aria-label="이전 프로젝트" disabled>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12.5 4.5 7 10l5.5 5.5" />
              </svg>
            </button>
            <button id="next" type="button" aria-label="다음 프로젝트">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7.5 4.5 13 10l-5.5 5.5" />
              </svg>
            </button>
          </div>
          <dialog className="story" id="story" aria-modal="true" aria-labelledby="stTitle">
            <i className="st-grip" aria-hidden="true" />
            <button className="st-x" id="stClose" type="button" aria-label="닫기">
              {closeIcon}
            </button>
            <div className="st-scroll" id="stScroll" tabIndex={-1} />
            {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a labelled group inside the dialog, not a form fieldset */}
            <div className="st-lb" id="stLb" role="group" aria-label="크게 보기" hidden>
              <button className="st-x" id="stLbClose" type="button" aria-label="닫기">
                {closeIcon}
              </button>
              <div className="st-lbi">
                {/* The engine sets src when a picture is opened; next/image cannot stand in for an empty slot. */}
                {/* oxlint-disable-next-line nextjs/no-img-element */}
                <img id="stLbImg" alt="" />
              </div>
              <p id="stLbCap" />
            </div>
          </dialog>
          <form className="ask" id="ask" autoComplete="off">
            <div className="answer" id="answer" hidden aria-live="polite">
              <p className="aq" />
              <p className="at" />
              <div className="as" />
              <button type="button" className="ax" aria-label="답변 닫기">
                ×
              </button>
            </div>
            <textarea rows={1} maxLength={300} aria-label="프로젝트에 대해 물어보세요" placeholder="프로젝트에 대해 물어보세요" />
            <button type="submit" disabled aria-label="질문 보내기">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 14.5v-11M4.5 8 9 3.5 13.5 8" />
              </svg>
            </button>
          </form>
        </>
      )}
      <noscript>
        <div className="fb">
          <ProjectIndex data={data} headline={headline} focusable />
        </div>
      </noscript>
    </main>
  );
}
