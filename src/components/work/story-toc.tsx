"use client";

import { useEffect, useRef, useState } from "react";

export type StoryTocItem = {
  id: string;
  /** "01", "02", … for the numbered chapters. */
  number?: string;
  label: string;
};

/** How far under the top of the viewport a section's heading has to be before the section counts as the one being read. */
const READING_LINE = 180;

/** Table of contents for the story: plain anchors, with the section being read marked as the user scrolls. */
export function StoryToc({ items }: { items: readonly StoryTocItem[] }) {
  const listRef = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => section !== null);
    if (sections.length !== items.length) return;

    let frame = 0;
    const mark = () => {
      frame = 0;
      let index = 0;
      sections.forEach((section, position) => {
        if (section.getBoundingClientRect().top <= READING_LINE) index = position;
      });
      const page = document.documentElement;
      if (window.scrollY + window.innerHeight >= page.scrollHeight - 2) index = sections.length - 1;
      setActive(index);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(mark);
    };
    mark();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [items]);

  // On a narrow screen the list is one scrolling row: keep the marked chapter inside it.
  useEffect(() => {
    const list = listRef.current;
    const link = list?.children[active]?.firstElementChild as HTMLElement | null | undefined;
    if (!list || !link || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: link.offsetLeft - 16 });
  }, [active]);

  return (
    <nav className="work-toc" aria-label="목차">
      <p>스토리</p>
      <ol ref={listRef}>
        {items.map((item, index) => (
          <li key={item.id}>
            <a href={`#${item.id}`} aria-current={index === active ? "true" : undefined}>
              {item.number ? <span>{item.number}</span> : null}
              {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
