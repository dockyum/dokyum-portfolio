"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

const ARROW_PREVIOUS = "M12.5 4.5 7 10l5.5 5.5";
const ARROW_NEXT = "M7.5 4.5 13 10l-5.5 5.5";

function Arrow({ d }: { d: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * The slide deck of the island's story sheet, on a page: a native scroll-snap track. The arrows, the dots and the
 * arrow keys only start a scroll; the slide in view is read back from the track's scroll position.
 */
export function SlideDeck({ label, slides }: { label: string; slides: readonly ReactNode[] }) {
  const count = slides.length;
  const labelId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  /** The slide a button, dot or key asked for while its scroll is still on the way. */
  const targetRef = useRef<number | null>(null);
  const currentRef = useRef(0);
  const settledRef = useRef(0);
  const idleRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [current, setCurrent] = useState(0);
  const [status, setStatus] = useState("");

  const slideAt = (index: number) => trackRef.current?.children[index] as HTMLElement | undefined;

  const leftOf = useCallback((index: number) => {
    const track = trackRef.current;
    const slide = slideAt(index);
    return track && slide ? slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2 : 0;
  }, []);

  const nearest = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 0;
    const centre = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    let bestDistance = Infinity;
    for (let index = 0; index < track.children.length; index += 1) {
      const slide = track.children[index] as HTMLElement;
      const distance = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - centre);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return best;
  }, []);

  const paint = useCallback(
    (index: number) => {
      if (index === currentRef.current) return;
      currentRef.current = index;
      // An arrow that is about to be disabled hands its focus to the other one.
      const focused = document.activeElement;
      if (index === 0 && focused === previousRef.current) nextRef.current?.focus();
      if (index === count - 1 && focused === nextRef.current) previousRef.current?.focus();
      setCurrent(index);
    },
    [count],
  );

  const settle = useCallback(() => {
    targetRef.current = null;
    paint(nearest());
    if (settledRef.current !== currentRef.current) {
      settledRef.current = currentRef.current;
      setStatus(`${currentRef.current + 1} / ${count}`);
    }
  }, [count, nearest, paint]);

  const go = useCallback(
    (requested: number) => {
      const track = trackRef.current;
      if (!track) return;
      const index = Math.max(0, Math.min(count - 1, requested));
      const left = leftOf(index);
      paint(index);
      clearTimeout(idleRef.current);
      if (Math.abs(left - track.scrollLeft) < 1) {
        settle();
        return;
      }
      targetRef.current = index;
      track.scrollTo({ left, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      // Only for a scroll that never reports its end.
      idleRef.current = setTimeout(settle, 2500);
    },
    [count, leftOf, paint, settle],
  );

  const step = (delta: number) => go((targetRef.current ?? currentRef.current) + delta);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const hasScrollEnd = "onscrollend" in window;
    const onScroll = () => {
      if (targetRef.current === null && !frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (targetRef.current === null) paint(nearest());
        });
      }
      if (!hasScrollEnd) {
        clearTimeout(idleRef.current);
        idleRef.current = setTimeout(settle, 140);
      }
    };
    const onScrollEnd = () => {
      clearTimeout(idleRef.current);
      settle();
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    track.addEventListener("scrollend", onScrollEnd);

    // A slide whose text does not fit 16:9 grows; the track follows the slide in view and keeps it centred.
    const fit = () => {
      const slide = slideAt(currentRef.current);
      if (slide) track.style.height = `${slide.offsetHeight}px`;
      if (targetRef.current === null) track.scrollLeft = leftOf(currentRef.current);
    };
    const resizeObserver =
      typeof ResizeObserver === "function" ? new ResizeObserver(fit) : undefined;
    for (const slide of track.children) resizeObserver?.observe(slide);

    // Slides off to the side stay outside the lazy-loading range until they scroll in. Fetch their pictures once the
    // deck itself is on screen, so a step never lands on an empty frame.
    const viewObserver =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            viewObserver?.disconnect();
            for (const image of track.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) {
              image.loading = "eager";
            }
          })
        : undefined;
    viewObserver?.observe(track);

    return () => {
      track.removeEventListener("scroll", onScroll);
      track.removeEventListener("scrollend", onScrollEnd);
      cancelAnimationFrame(frame);
      clearTimeout(idleRef.current);
      resizeObserver?.disconnect();
      viewObserver?.disconnect();
    };
  }, [leftOf, nearest, paint, settle]);

  useEffect(() => {
    const track = trackRef.current;
    const slide = slideAt(current);
    if (track && slide) track.style.height = `${slide.offsetHeight}px`;
  }, [current]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  }

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrow keys turn the slides from the track, the arrows and the dots alike
    <section
      className="work-deck"
      aria-roledescription="carousel"
      aria-labelledby={labelId}
      onKeyDown={onKeyDown}
    >
      <h2 className="work-deck-label" id={labelId}>
        {label}
      </h2>
      <p className="work-deck-count" aria-hidden="true">
        <b>{current + 1}</b> / {count}
      </p>
      <button
        ref={previousRef}
        className="work-deck-arrow work-deck-previous"
        type="button"
        aria-label="이전 장"
        disabled={current === 0}
        onClick={() => step(-1)}
      >
        <Arrow d={ARROW_PREVIOUS} />
      </button>
      <button
        ref={nextRef}
        className="work-deck-arrow work-deck-next"
        type="button"
        aria-label="다음 장"
        disabled={current === count - 1}
        onClick={() => step(1)}
      >
        <Arrow d={ARROW_NEXT} />
      </button>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex, jsx-a11y/prefer-tag-over-role -- a scrolling region has to take focus for keyboard scrolling; no HTML element stands for a carousel's track */}
      <div className="work-deck-track" ref={trackRef} tabIndex={0} role="group" aria-label={label}>
        {slides.map((slide, index) => (
          <div
            className={index === current ? "work-deck-slide is-current" : "work-deck-slide"}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a slide is a group with aria-roledescription="slide" (WAI-ARIA carousel pattern)
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} / ${count}`}
            // oxlint-disable-next-line react/no-array-index-key -- the slides are a fixed list; their position is their identity
            key={index}
          >
            {slide}
          </div>
        ))}
      </div>
      <output className="sr-only" aria-live="polite">
        {status}
      </output>
      <nav className="work-deck-dots" aria-label="장 고르기">
        {slides.map((_, index) => (
          <button
            type="button"
            aria-label={`${index + 1} / ${count}`}
            aria-current={index === current ? "true" : undefined}
            onClick={() => go(index)}
            // oxlint-disable-next-line react/no-array-index-key -- one dot per slide, in slide order
            key={index}
          />
        ))}
      </nav>
    </section>
  );
}
