import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SlideDeck } from "./slide-deck";

const SLIDE_WIDTH = 900;
const SLIDE_STEP = 920;

const slides = ["하나", "둘", "셋"].map((text) => <p key={text}>{text}</p>);

// jsdom has no layout and no scrolling: give the slides positions and make a scroll land at once.
function fakeLayout() {
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(SLIDE_WIDTH);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(SLIDE_WIDTH);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
    const siblings = this.parentElement ? [...this.parentElement.children] : [];
    return Math.max(0, siblings.indexOf(this)) * SLIDE_STEP;
  });
  HTMLElement.prototype.scrollTo = function (this: HTMLElement, options?: ScrollToOptions | number) {
    this.scrollLeft = typeof options === "object" ? (options.left ?? 0) : 0;
    this.dispatchEvent(new Event("scrollend"));
  } as typeof HTMLElement.prototype.scrollTo;
}

function currentDot() {
  const dots = within(screen.getByRole("navigation", { name: "장 고르기" })).getAllByRole("button");
  return dots.findIndex((dot) => dot.getAttribute("aria-current") === "true");
}

describe("SlideDeck", () => {
  beforeEach(fakeLayout);
  afterEach(() => vi.restoreAllMocks());

  it("names the carousel, its slides and one dot per slide", () => {
    render(<SlideDeck label="장표" slides={slides} />);

    expect(screen.getByRole("heading", { level: 2, name: "장표" })).toBeInTheDocument();
    const track = screen.getByRole("group", { name: "장표" });
    expect(track).toHaveAttribute("tabindex", "0");
    expect(within(track).getAllByRole("group").map((slide) => slide.getAttribute("aria-label"))).toEqual([
      "1 / 3",
      "2 / 3",
      "3 / 3",
    ]);
    expect(currentDot()).toBe(0);
  });

  it("turns the slides with the arrows and stops at both ends", () => {
    render(<SlideDeck label="장표" slides={slides} />);
    const previous = screen.getByRole("button", { name: "이전 장" });
    const next = screen.getByRole("button", { name: "다음 장" });

    expect(previous).toBeDisabled();
    fireEvent.click(next);
    expect(currentDot()).toBe(1);
    expect(previous).toBeEnabled();
    fireEvent.click(next);
    expect(currentDot()).toBe(2);
    expect(next).toBeDisabled();
    fireEvent.click(previous);
    expect(currentDot()).toBe(1);
  });

  it("turns the slides with the arrow keys from the track", () => {
    render(<SlideDeck label="장표" slides={slides} />);
    const track = screen.getByRole("group", { name: "장표" });

    fireEvent.keyDown(track, { key: "ArrowRight" });
    expect(currentDot()).toBe(1);
    fireEvent.keyDown(track, { key: "ArrowLeft" });
    expect(currentDot()).toBe(0);
    fireEvent.keyDown(track, { key: "ArrowRight", metaKey: true });
    expect(currentDot()).toBe(0);
  });

  it("jumps to a slide from its dot and announces where it landed", () => {
    render(<SlideDeck label="장표" slides={slides} />);
    const dots = within(screen.getByRole("navigation", { name: "장 고르기" })).getAllByRole("button");

    fireEvent.click(dots[2]);
    expect(currentDot()).toBe(2);
    expect(screen.getByRole("status")).toHaveTextContent("3 / 3");
  });

  it("hands the focus to the other arrow when the one in use is about to be disabled", () => {
    render(<SlideDeck label="장표" slides={slides} />);
    const previous = screen.getByRole("button", { name: "이전 장" });
    const next = screen.getByRole("button", { name: "다음 장" });

    next.focus();
    fireEvent.click(next);
    act(() => {
      fireEvent.click(next);
    });
    expect(next).toBeDisabled();
    expect(previous).toHaveFocus();
  });
});
