import gsap from "gsap";
import { durationOf, easeOf } from "../../lib/gsapMotion";
import {
  EXPLODE_STEP,
  type PartId,
  partState,
  type PartState,
  project,
  SHEET_STEP,
  shankFaces,
  shankFrom,
} from "./assemblyModel";
import { ASSEMBLY_STEPS } from "./assemblySteps";
import {
  createScenePlayer,
  type Player,
  type PlayerEvents,
} from "./scenePlayer";

const STEP_COUNT = ASSEMBLY_STEPS.length;
const PARTS: readonly PartId[] = [
  "plate",
  "bracket",
  "rib",
  "bolts",
  "washers",
  "nuts",
];

/** Everything that moves in the scene, at one moment. */
export interface SceneState {
  parts: Record<PartId, PartState>;
  /** Opacity of the item balloons and the parts list of the exploded view. */
  balloons: number;
  /** How far the drawing has shrunk to make room for the parts list (0 to 1). */
  shrink: number;
  /** Opacity of the drawing sheet (it also rises in as it shows). */
  sheet: number;
  /** Opacity of the 3D drawing (it steps back behind the sheet). */
  world: number;
}

/**
 * The state at the end of step `n`: the parts mounted so far, pulled apart
 * in the exploded view, and the drawing sheet in front at the last step.
 *
 * @param n - The step (0 = nothing shown yet).
 */
export function stateAt(n: number): SceneState {
  const parts = {} as Record<PartId, PartState>;
  for (const part of PARTS) parts[part] = partState(part, n);
  return {
    parts,
    balloons: n === EXPLODE_STEP ? 1 : 0,
    shrink: n === EXPLODE_STEP ? 1 : 0,
    sheet: n >= SHEET_STEP ? 1 : 0,
    world: n >= SHEET_STEP ? 0.18 : 1,
  };
}

/** Shows or hides an element by its opacity, out of the tab and hit test at 0. */
function fade(element: HTMLElement | SVGElement, alpha: number) {
  element.style.opacity = String(alpha);
  element.style.visibility = alpha <= 0.001 ? "hidden" : "visible";
}

/**
 * Paints a state: places every part by its offset (projected, in SVG user
 * units), redraws the bolt shanks that show in front of the bracket and sets
 * the opacity of the balloons, the drawing and the sheet.
 *
 * @param root - The scene element.
 * @param state - The state to show.
 */
export function render(root: Element, state: SceneState) {
  root.querySelectorAll<SVGGElement>("[data-part]").forEach((layer) => {
    const part = state.parts[layer.dataset.part as PartId];
    const [dx, dy] = project([part.x, part.y, part.z]);
    layer.setAttribute(
      "transform",
      `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`,
    );
    fade(layer, part.alpha);
  });
  const from = shankFrom(state.parts.bolts.x, state.parts.bracket.x);
  root.querySelectorAll<SVGPathElement>("[data-shank]").forEach((shank) => {
    const face = shankFaces(Number(shank.dataset.shank), from)[0];
    shank.setAttribute("d", face ? face[1] : "");
  });
  const balloons = root.querySelector<SVGGElement>(".asm-balloons");
  if (balloons) fade(balloons, state.balloons);
  const legend = root.querySelector<HTMLElement>(".asm-legend");
  if (legend) fade(legend, state.balloons);
  const world = root.querySelector<SVGGElement>(".asm-world");
  if (world) {
    world.style.opacity = String(state.world);
    world.style.setProperty("--asm-shrink", state.shrink.toFixed(4));
  }
  const sheet = root.querySelector<HTMLElement>(".asm-sheet");
  if (sheet) {
    fade(sheet, state.sheet);
    sheet.style.transform = `translateY(${((1 - state.sheet) * 24).toFixed(1)}px)`;
  }
}

/** Shows the final state of step `n`, with nothing animated. */
export function applyState(root: Element, n: number) {
  render(root, stateAt(n));
}

/**
 * When each part starts to move in a step (seconds): parts come in one by
 * one; in the exploded view they leave in the order of the reference video
 * (nuts and washers off the back, then the bolts, the rib and the bracket).
 */
const CUES: Record<number, Partial<Record<PartId, number>>> = {
  1: { plate: 0.1 },
  2: { bracket: 0.1 },
  3: { rib: 0.1 },
  4: { bolts: 0.1, washers: 0.4, nuts: 0.6 },
  5: { nuts: 0, washers: 0.15, bolts: 0.45, rib: 0.85, bracket: 1.15 },
};

/**
 * Builds the animation of step `n`, from the end of step `n - 1`: GSAP tweens
 * a plain state object and every frame paints it, so the bolt shanks are
 * redrawn as the bolts slide through the bracket.
 *
 * @param root - The scene element.
 * @param n - The step to play.
 * @returns The timeline of the step.
 */
export function playStep(root: Element, n: number): gsap.core.Timeline {
  const live = stateAt(n - 1);
  const target = stateAt(n);
  render(root, live);
  const timeline = gsap.timeline({
    defaults: {
      ease: easeOf("--ease-out"),
      duration: durationOf("--duration-scene-part-in"),
    },
    onUpdate: () => render(root, live),
  });
  const travel = durationOf("--duration-scene-line");
  const exploding =
    n === EXPLODE_STEP
      ? { duration: travel, ease: easeOf("--ease-in-out") }
      : {};
  for (const part of PARTS) {
    const cue = CUES[n]?.[part];
    if (cue === undefined) continue;
    timeline.to(live.parts[part], { ...target.parts[part], ...exploding }, cue);
  }
  if (target.balloons !== live.balloons) {
    timeline.to(
      live,
      {
        balloons: target.balloons,
        duration: durationOf("--duration-scene-badge"),
      },
      target.balloons > 0 ? 1.15 + travel : 0,
    );
  }
  if (target.shrink !== live.shrink) {
    timeline.to(
      live,
      {
        shrink: target.shrink,
        duration: travel,
        ease: easeOf("--ease-in-out"),
      },
      0,
    );
  }
  if (target.world !== live.world) {
    timeline.to(live, { world: target.world }, 0.1);
  }
  if (target.sheet !== live.sheet) {
    timeline.to(live, { sheet: target.sheet }, 0.25);
  }
  return timeline;
}

/**
 * Drives the assembly scene with the shared scene player. Its six steps keep
 * the cadence of the four-step partnership scene: each step waits
 * `--duration-assembly-step`, or its own animation plus a short hold when
 * that is longer (the exploded view).
 *
 * @param root - The scene element holding the drawing.
 * @param contextSafe - The wrapper of the GSAP context that owns the tweens.
 * @param events - Callbacks that mirror the state into React.
 * @param initialStep - The step shown at first (the last with reduced motion).
 * @returns The controls of the player.
 */
export function createAssemblyPlayer(
  root: HTMLElement,
  contextSafe: gsap.ContextSafeFunc,
  events: PlayerEvents,
  initialStep: number,
): Player {
  return createScenePlayer(root, contextSafe, events, initialStep, {
    count: STEP_COUNT,
    titleOf: (n) => ASSEMBLY_STEPS[n - 1].title,
    applyState,
    playStep,
    stage: ".asm-stage",
    pauseAfter: (timeline) =>
      Math.max(
        durationOf("--duration-assembly-step"),
        (timeline?.duration() ?? 0) + durationOf("--duration-assembly-hold"),
      ),
  });
}
