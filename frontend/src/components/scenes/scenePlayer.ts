import gsap from "gsap";
import { durationOf, reducedMotion } from "../../lib/gsapMotion";
import { mostlyVisible, VISIBLE_THRESHOLDS } from "../../lib/inView";

/** How the autoplay stands: moving, held by the visitor, or off. */
export type PlayMode = "running" | "paused" | "stopped";

/** What the player tells the React component. */
export interface PlayerEvents {
  onStep: (step: number) => void;
  onMode: (mode: PlayMode) => void;
  onAnnounce: (message: string) => void;
}

/** What the controls ask of the player. */
export interface Player {
  go: (target: number, byUser: boolean) => void;
  restart: () => void;
  toggle: () => void;
  hold: (source: "pointer" | "focus", on: boolean) => void;
  destroy: () => void;
}

/** What a scene gives the player: its steps and how to show each one. */
export interface SceneScript {
  /** Number of steps. */
  count: number;
  /** Title of step `n` (1-based), for the announcement of a jump. */
  titleOf: (n: number) => string;
  /** Shows the final state of step `n`, with nothing animated. */
  applyState: (root: Element, n: number) => void;
  /** Builds the animation of step `n`, from the end of step `n - 1`. */
  playStep: (root: Element, n: number) => gsap.core.Timeline;
  /** Selector of the stage watched for the start of the autoplay. */
  stage: string;
  /**
   * Seconds from the start of a step to the next one in the autoplay, given
   * the timeline of the step; by default `--duration-scene-step`.
   */
  pauseAfter?: (timeline: gsap.core.Timeline | null) => number;
}

/**
 * Drives a 2.5D scene told in steps (RF-03, RF-15): the steps, the autoplay
 * and its pauses. The autoplay starts once, when half of the scene is on screen,
 * waits while the cursor or focus is inside, and ends at the last step; any
 * control used by the visitor cancels it. With reduced motion the scene
 * shows the final state and steps switch without animation. All state lives
 * in this closure; React only receives the events.
 *
 * @param root - The scene element holding the drawing.
 * @param contextSafe - The wrapper of the GSAP context that owns the tweens.
 * @param events - Callbacks that mirror the state into React.
 * @param initialStep - The step shown at first (the last with reduced motion).
 * @param script - The steps of the scene and how to show and play each one.
 * @returns The controls of the player.
 */
export function createScenePlayer(
  root: HTMLElement,
  contextSafe: gsap.ContextSafeFunc,
  events: PlayerEvents,
  initialStep: number,
  script: SceneScript,
): Player {
  const { count: STEP_COUNT, applyState, playStep } = script;
  let step = initialStep;
  let mode: PlayMode = "stopped";
  let pointerInside = false;
  let focusInside = false;
  let overridden = false;
  let timeline: gsap.core.Timeline | null = null;
  let wait: gsap.core.Tween | null = null;
  let observer: IntersectionObserver | null = null;

  const setMode = (next: PlayMode) => {
    mode = next;
    events.onMode(next);
  };

  const schedule = () => {
    wait?.kill();
    wait = null;
    if (mode !== "running" || step >= STEP_COUNT) return;
    const pause = script.pauseAfter
      ? script.pauseAfter(timeline)
      : durationOf("--duration-scene-step");
    wait = gsap.delayedCall(pause, () => go(step + 1, false));
    if ((pointerInside || focusInside) && !overridden) wait.pause();
  };

  const go = contextSafe((target: number, byUser: boolean) => {
    const next = Math.min(Math.max(target, 1), STEP_COUNT);
    timeline?.kill();
    step = next;
    events.onStep(next);
    if (byUser) {
      wait?.kill();
      wait = null;
      setMode("stopped");
      events.onAnnounce(
        `Etapa ${next} de ${STEP_COUNT}: ${script.titleOf(next)}`,
      );
    }
    if (reducedMotion()) {
      applyState(root, next);
      return;
    }
    timeline = playStep(root, next);
    if (byUser) return;
    if (next >= STEP_COUNT) setMode("stopped");
    else schedule();
  }) as Player["go"];

  applyState(root, initialStep);
  if (!reducedMotion() && typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      (entries) => {
        if (!mostlyVisible(entries)) return;
        observer?.disconnect();
        if (mode === "stopped" && step === 0) {
          setMode("running");
          go(1, false);
        }
      },
      { threshold: VISIBLE_THRESHOLDS },
    );
    observer.observe(root.querySelector(script.stage) ?? root);
  }

  return {
    go,
    restart: () => {
      overridden = true;
      setMode("running");
      go(1, false);
    },
    toggle: contextSafe(() => {
      if (mode === "running") {
        setMode("paused");
        wait?.pause();
      } else if (step < STEP_COUNT) {
        overridden = true;
        setMode("running");
        schedule();
      }
    }) as Player["toggle"],
    hold: contextSafe((source: "pointer" | "focus", on: boolean) => {
      const before = pointerInside || focusInside;
      if (source === "pointer") pointerInside = on;
      else focusInside = on;
      const now = pointerInside || focusInside;
      if (now === before) return;
      if (now) {
        if (!overridden) wait?.pause();
        return;
      }
      overridden = false;
      if (mode === "running") wait?.resume();
    }) as Player["hold"],
    destroy: () => {
      observer?.disconnect();
      timeline?.kill();
      wait?.kill();
    },
  };
}
