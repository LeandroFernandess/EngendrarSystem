import gsap from "gsap";
import { durationOf, easeOf, reducedMotion } from "../../lib/gsapMotion";
import { mostlyVisible, VISIBLE_THRESHOLDS } from "../../lib/inView";
import { GEAR_WORKED, GEARS, gearPoints } from "./partnershipGeometry";
import { PARTNERSHIP_STEPS } from "./partnershipSteps";

const STEP_COUNT = PARTNERSHIP_STEPS.length;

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

/**
 * Turns the gears to `theta` (the angle of the main gear; the others follow
 * their ratio) by rewriting the points of every face.
 */
export function setGear(root: Element, theta: number) {
  root.querySelectorAll<SVGPolygonElement>(".ps-gear").forEach((face) => {
    const gear = GEARS[Number(face.dataset.gear)];
    face.setAttribute(
      "points",
      gearPoints(gear, theta * gear.ratio, Number(face.dataset.gearOffset)),
    );
  });
}

/** Angle of the main gear at the end of step `n`: still until the team works (step 3). */
function gearAngle(n: number): number {
  return n >= 3 ? GEAR_WORKED : 0;
}

/** Reports whether an element is on screen in step `n`. */
function shownIn(element: SVGElement, n: number): boolean {
  const from = Number(element.dataset.from);
  const until = element.dataset.until;
  return from <= n && (until === undefined || n < Number(until));
}

/** Shows the final state of step `n`: nothing animated, no package in sight. */
export function applyState(root: Element, n: number) {
  root.querySelectorAll<SVGElement>("[data-from]").forEach((element) => {
    gsap.set(element, {
      autoAlpha: shownIn(element, n) ? 1 : 0,
      y: 0,
      scale: 1,
    });
  });
  root.querySelectorAll<SVGElement>("[data-draw]").forEach((element) => {
    gsap.set(element, {
      strokeDashoffset: Number(element.dataset.draw) <= n ? 0 : 1,
    });
  });
  gsap.set(root.querySelectorAll(".ps-pkg"), { autoAlpha: 0 });
  setGear(root, gearAngle(n));
}

/**
 * Builds the animation of step `n`: pieces enter (stations drop in; seals,
 * bubbles, arrowheads and step numbers pop from a small scale, never from
 * nothing), the connector of the step draws itself, its package rides it and,
 * in step 3, the gears beside the notebook turn once the demand arrives. It
 * starts from the end of step `n - 1`, so a jump to any step never stacks
 * animations.
 */
export function playStep(root: Element, n: number): gsap.core.Timeline {
  applyState(root, n - 1);
  const ease = easeOf("--ease-out");
  const partIn = durationOf("--duration-scene-part-in");
  const partOut = durationOf("--duration-scene-part-out");
  const lineDraw = durationOf("--duration-scene-line");
  const badgeIn = durationOf("--duration-scene-badge");
  const packTravel = durationOf("--duration-scene-pack");
  const hold = durationOf("--duration-scene-hold");
  const timeline = gsap.timeline({ defaults: { ease, duration: partIn } });
  root.querySelectorAll<SVGElement>(`[data-from="${n}"]`).forEach((piece) => {
    const pop = piece.matches(".ps-badge, .ps-bubble, .ps-pop");
    timeline.fromTo(
      piece,
      pop
        ? { autoAlpha: 0, scale: 0.6 }
        : { autoAlpha: 0, y: -26, scale: 0.92 },
      { autoAlpha: 1, y: 0, scale: 1 },
      Number(piece.dataset.delay ?? 0.1),
    );
  });
  root.querySelectorAll<SVGElement>(`[data-until="${n}"]`).forEach((piece) => {
    timeline.to(
      piece,
      { autoAlpha: 0, scale: 0.7, duration: partOut },
      Number(piece.dataset.leaveDelay ?? 0),
    );
  });
  root.querySelectorAll(`[data-draw="${n}"]`).forEach((line) => {
    timeline.to(line, { strokeDashoffset: 0, duration: lineDraw }, 0.1);
  });
  root.querySelectorAll<SVGElement>(`[data-travel="${n}"]`).forEach((pack) => {
    const [x0, y0, x1, y1] = (pack.dataset.path ?? "0,0,0,0")
      .split(",")
      .map(Number);
    const start = 0.3;
    timeline
      .fromTo(
        pack,
        { x: x0, y: y0, autoAlpha: 0, scale: 0.6 },
        { autoAlpha: 1, scale: 1, duration: badgeIn },
        start,
      )
      .to(pack, { x: x1, y: y1, duration: packTravel, ease: "none" }, start)
      .to(
        pack,
        { autoAlpha: 0, scale: 0.4, duration: badgeIn },
        start + packTravel,
      );
  });
  if (n === 3) {
    const proxy = { theta: 0 };
    timeline.to(
      proxy,
      {
        theta: GEAR_WORKED,
        duration: hold,
        ease: easeOf("--ease-in-out"),
        onUpdate: () => setGear(root, proxy.theta),
      },
      1.2,
    );
  }
  return timeline;
}

/**
 * Drives the partnership scene (RF-15): the four steps, the autoplay and its
 * pauses. The autoplay starts once, when half of the scene is on screen,
 * waits while the cursor or focus is inside, and ends at the last step; any
 * control used by the visitor cancels it. With reduced motion the scene
 * shows the final state and steps switch without animation. All state lives
 * in this closure; React only receives the events.
 *
 * @param root - The scene element holding the drawing.
 * @param contextSafe - The wrapper of the GSAP context that owns the tweens.
 * @param events - Callbacks that mirror the state into React.
 * @param initialStep - The step shown at first (the last with reduced motion).
 * @returns The controls of the player.
 */
export function createPlayer(
  root: HTMLElement,
  contextSafe: gsap.ContextSafeFunc,
  events: PlayerEvents,
  initialStep: number,
): Player {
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
    wait = gsap.delayedCall(durationOf("--duration-scene-step"), () =>
      go(step + 1, false),
    );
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
        `Etapa ${next} de ${STEP_COUNT}: ${PARTNERSHIP_STEPS[next - 1].title}`,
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
    observer.observe(root.querySelector(".ps-stage") ?? root);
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
