import gsap from "gsap";
import { durationOf, easeOf } from "../../lib/gsapMotion";
import { GEAR_WORKED, GEARS, gearPoints } from "./partnershipGeometry";
import { PARTNERSHIP_STEPS } from "./partnershipSteps";
import {
  createScenePlayer,
  type Player,
  type PlayerEvents,
} from "./scenePlayer";

export type { PlayMode, Player, PlayerEvents } from "./scenePlayer";

const STEP_COUNT = PARTNERSHIP_STEPS.length;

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
 * Drives the partnership scene (RF-15) with the shared scene player: the four
 * steps, the autoplay and its pauses.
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
  return createScenePlayer(root, contextSafe, events, initialStep, {
    count: STEP_COUNT,
    titleOf: (n) => PARTNERSHIP_STEPS[n - 1].title,
    applyState,
    playStep,
    stage: ".ps-stage",
  });
}
