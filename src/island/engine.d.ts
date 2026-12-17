import type { IslandData } from "./data";

export type IslandHandle = {
  /** Stops the build or the frame loop and releases listeners, timers and GPU resources. */
  dispose(): void;
  /**
   * Settles once the first frame is drawn, or the island was disposed before that. Rejects when the world
   * cannot be built, for example when a WebGL2 context cannot be created.
   */
  done: Promise<void>;
};

/**
 * Builds the world on the canvas inside `root` in stages and wires the UI the island component rendered.
 * The loading bar in `root` (#load) follows the stages; `root` gets data-ready="1" and data-first-frame-ms with
 * the first frame, and data-assets="done" once every texture and the sign's font are in the picture.
 */
export function mount(root: HTMLElement, data: IslandData): IslandHandle;
