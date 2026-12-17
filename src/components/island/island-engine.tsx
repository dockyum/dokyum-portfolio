"use client";

import { useEffect, type RefObject } from "react";

import type { IslandData } from "@/island/data";
import { mount, type IslandHandle } from "@/island/engine";

type IslandEngineProps = {
  /** The shell IslandLanding rendered: `main.island` with the canvas and the controls the engine fills. */
  rootRef: RefObject<HTMLElement | null>;
  data: IslandData;
  /** Called when the island cannot run: no WebGL2, or the world could not be built. */
  onFail: () => void;
};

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

/**
 * Runs the island engine on the landing's shell. It renders nothing: it is a component so that IslandLanding can
 * load three.js and the engine as their own chunk with next/dynamic, which also preloads that chunk from the HTML.
 */
export default function IslandEngine({ rootRef, data, onFail }: IslandEngineProps) {
  useEffect(() => {
    const root = rootRef.current;

    if (!root) return;
    if (!supportsWebGL2()) {
      onFail();
      return;
    }

    let cancelled = false;
    let handle: IslandHandle | null = null;

    // One microtask later: Strict Mode runs this effect, its cleanup and the effect again in a row, and a renderer
    // created and disposed in between would leave the second one a lost context on the same canvas.
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        handle = mount(root, data);
        handle.done.catch(() => {
          if (!cancelled) onFail();
        });
      } catch {
        onFail();
      }
    });

    return () => {
      cancelled = true;
      handle?.dispose();
    };
  }, [rootRef, data, onFail]);

  return null;
}
