import type { IslandData } from "./data";

export type IslandHandle = {
  /** Stops the frame loop and releases listeners, timers and GPU resources. */
  dispose(): void;
};

/**
 * Builds the world on the canvas inside `root` and wires the UI the island component rendered.
 * Throws when a WebGL2 context cannot be created.
 */
export function mount(root: HTMLElement, data: IslandData): IslandHandle;
