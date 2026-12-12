import { useEffect } from "react";
import gsap from "gsap";
import {
  durationOf,
  easeOf,
  HOVER_QUERY,
  MOTION_QUERY,
} from "../lib/gsapMotion";

/** An edge of an element: where the cursor entered or left it. */
export type Edge = "left" | "right" | "top" | "bottom";

const BUTTONS =
  ".btn-primary, .btn-outline, .btn-dark, .btn-whatsapp, .whatsapp-float";
const NAV_LINKS = ".site-nav__link, .site-footer__link";
const DOTS = ".dot-btn";
const TARGETS = `${BUTTONS}, ${NAV_LINKS}, ${DOTS}`;

const ORIGIN: Record<Edge, string> = {
  left: "0% 50%",
  right: "100% 50%",
  top: "50% 0%",
  bottom: "50% 100%",
};

/**
 * Finds the edge of a box nearest to a point, the side the cursor came
 * through. A box with no size (jsdom, hidden elements) answers `left`.
 *
 * @param rect - The element box.
 * @param x - Pointer x, in client coordinates.
 * @param y - Pointer y, in client coordinates.
 * @returns The nearest edge, measured on the half-size of each axis.
 */
export function entryEdge(rect: DOMRect, x: number, y: number): Edge {
  if (rect.width === 0 || rect.height === 0) return "left";
  const nx = (x - (rect.left + rect.width / 2)) / (rect.width / 2);
  const ny = (y - (rect.top + rect.height / 2)) / (rect.height / 2);
  if (Math.abs(nx) >= Math.abs(ny)) return nx < 0 ? "left" : "right";
  return ny < 0 ? "top" : "bottom";
}

/** Keeps only the horizontal side of an edge, for the nav underline. */
function horizontalSide(
  edge: Edge,
  rect: DOMRect,
  x: number,
): "left" | "right" {
  if (edge === "left" || edge === "right") return edge;
  return x < rect.left + rect.width / 2 ? "left" : "right";
}

interface ButtonParts {
  fill: HTMLElement;
  text: HTMLElement;
  clone: HTMLElement;
}

interface Tracked {
  hover: boolean;
  focus: boolean;
  timeline: gsap.core.Animation | null;
  ready: boolean;
}

let tracked = new WeakMap<Element, Tracked>();

/** Returns the bookkeeping of an element, creating it on first use. */
function stateOf(element: Element): Tracked {
  let state = tracked.get(element);
  if (!state) {
    state = { hover: false, focus: false, timeline: null, ready: false };
    tracked.set(element, state);
  }
  return state;
}

/** Finds the hover layers inside a button, or null without ButtonFace. */
function buttonParts(button: Element): ButtonParts | null {
  const fill = button.querySelector<HTMLElement>(".btn-fx__fill");
  const text = button.querySelector<HTMLElement>(".btn-label__text");
  const clone = button.querySelector<HTMLElement>(".btn-label__clone");
  return fill && text && clone ? { fill, text, clone } : null;
}

/** Reports whether a control is disabled and must not animate. */
function isDisabled(element: Element): boolean {
  return element.matches(":disabled, [aria-disabled='true']");
}

/** Reports whether the element shows a keyboard focus ring. */
function hasKeyboardFocus(element: Element): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return element.matches(":focus");
  }
}

/**
 * Plays the button hover: the fill grows from the entry edge and the label
 * rolls up (in), or both go back toward the exit edge (out). A new call stops
 * the previous one and continues from the values on screen, so entering and
 * leaving fast never stacks tweens. When the fill is complete the button gets
 * `data-filled`, which paints its own background and ring in the fill color:
 * the antialiased rounded corner then blends two layers of the same color, and
 * no hairline of the resting color shows (RF-14).
 */
function playButton(button: Element, direction: "in" | "out", edge: Edge) {
  const parts = buttonParts(button);
  if (!parts) return;
  const { fill, text, clone } = parts;
  const state = stateOf(button);
  state.timeline?.kill();
  if (!state.ready) {
    gsap.set(fill, { scaleX: 0, scaleY: 1, transformOrigin: ORIGIN.left });
    gsap.set(text, { y: 0, yPercent: 0 });
    gsap.set(clone, { y: 0, yPercent: 100 });
    state.ready = true;
  }
  const scaleX = Number(gsap.getProperty(fill, "scaleX"));
  const scaleY = Number(gsap.getProperty(fill, "scaleY"));
  const horizontal = edge === "left" || edge === "right";
  const defaults = {
    ease: easeOf("--ease-out"),
    duration: durationOf(
      direction === "in" ? "--duration-hover-in" : "--duration-hover-out",
    ),
  };
  const timeline = gsap.timeline({ defaults });
  button.removeAttribute("data-filled");

  if (direction === "in") {
    if (scaleX < 0.01 || scaleY < 0.01) {
      gsap.set(fill, {
        scaleX: horizontal ? 0 : 1,
        scaleY: horizontal ? 1 : 0,
        transformOrigin: ORIGIN[edge],
      });
    }
    timeline
      .to(fill, { scaleX: 1, scaleY: 1 }, 0)
      .to(text, { yPercent: -100 }, 0)
      .to(clone, { yPercent: 0 }, 0)
      .call(() => button.setAttribute("data-filled", ""));
  } else {
    const expanded = scaleX > 0.99 && scaleY > 0.99;
    if (expanded) gsap.set(fill, { transformOrigin: ORIGIN[edge] });
    const alongX = expanded ? horizontal : scaleX < 0.99;
    timeline
      .to(fill, alongX ? { scaleX: 0 } : { scaleY: 0 }, 0)
      .to(text, { yPercent: 0 }, 0)
      .to(clone, { yPercent: 100 }, 0);
  }
  state.timeline = timeline;
}

/**
 * Plays the hover of a round control: the fill circle grows from its center
 * (from `scale(0.6)`, never from nothing) and the glyph takes the hover
 * color; with `data-spin` the glyph also turns a quarter, unless the hover
 * came from the keyboard. The current step of a stepper has no hover, but
 * it still plays the leave: a step clicked while hovered becomes current with
 * the fill on, and would show it again when another step becomes current.
 */
function playDot(
  button: Element,
  direction: "in" | "out",
  source: "pointer" | "focus",
) {
  const fill = button.querySelector<HTMLElement>(".dot-fill");
  const glyph = button.querySelector<HTMLElement>(".dot-glyph");
  const on = button.querySelector<HTMLElement>(".dot-glyph__on");
  if (!fill || !glyph || !on) return;
  const current = button.getAttribute("aria-current") === "step";
  if (current && direction === "in") return;
  const state = stateOf(button);
  state.timeline?.kill();
  if (!state.ready) {
    gsap.set(fill, { scale: 0.6, autoAlpha: 0 });
    gsap.set(on, { autoAlpha: 0 });
    gsap.set(glyph, { rotation: 0 });
    state.ready = true;
  }
  const spins = glyph.dataset.spin === "true" && source === "pointer";
  const inbound = direction === "in";
  const timeline = gsap.timeline({
    defaults: {
      ease: easeOf("--ease-out"),
      duration: durationOf(
        inbound ? "--duration-hover-in" : "--duration-hover-out",
      ),
    },
  });
  timeline
    .to(fill, { scale: inbound ? 1 : 0.6, autoAlpha: inbound ? 1 : 0 }, 0)
    .to(on, { autoAlpha: inbound ? 1 : 0 }, 0);
  if (spins || !inbound) {
    timeline.to(glyph, { rotation: inbound ? 90 : 0 }, 0);
  }
  state.timeline = timeline;
}

/**
 * Draws (in) or erases (out) the underline of a header or footer link from
 * the side of the cursor.
 */
function playUnderline(link: Element, direction: "in" | "out", side: Edge) {
  const line = link.querySelector<HTMLElement>(
    ".site-nav__underline, .site-footer__underline",
  );
  if (!line) return;
  const state = stateOf(link);
  state.timeline?.kill();
  if (!state.ready) {
    gsap.set(line, { scaleX: 0, transformOrigin: ORIGIN.left });
    state.ready = true;
  }
  const scaleX = Number(gsap.getProperty(line, "scaleX"));
  if (direction === "in" && scaleX < 0.01) {
    gsap.set(line, { transformOrigin: ORIGIN[side] });
  }
  if (direction === "out" && scaleX > 0.99) {
    gsap.set(line, { transformOrigin: ORIGIN[side] });
  }
  state.timeline = gsap.to(line, {
    scaleX: direction === "in" ? 1 : 0,
    ease: easeOf("--ease-out"),
    duration: durationOf(
      direction === "in" ? "--duration-hover-in" : "--duration-hover-out",
    ),
  });
}

/**
 * Hover and focus motion of the buttons, of the round controls and of the
 * header and footer links (RF-14, D-16).
 *
 * One delegated listener pair on the document serves every `.btn-*` control
 * and nav link, so no call site wires anything. It exists only for devices
 * with a precise hover and no reduced-motion request (`gsap.matchMedia`),
 * and it follows a change of either preference without a reload. While it is
 * active it marks `<html data-fx>`, which turns the plain CSS color swap off.
 */
export function useHoverMotion(): void {
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mm = gsap.matchMedia();
    mm.add(`${HOVER_QUERY} and ${MOTION_QUERY}`, (_context, contextSafe) => {
      if (!contextSafe) return;
      const root = document.documentElement;
      root.dataset.fx = "on";

      /** Plays the enter or leave of one tracked element. */
      const apply = (
        element: Element,
        direction: "in" | "out",
        edge: Edge,
        x: number,
        source: "pointer" | "focus" = "pointer",
      ) => {
        if (element.matches(BUTTONS)) {
          if (direction === "out" || !isDisabled(element)) {
            playButton(element, direction, edge);
          }
        } else if (element.matches(DOTS)) {
          if (!isDisabled(element)) playDot(element, direction, source);
        } else if (element.matches(NAV_LINKS)) {
          const rect = element.getBoundingClientRect();
          const side = horizontalSide(edge, rect, x);
          if (direction === "out" || !element.hasAttribute("aria-current")) {
            playUnderline(element, direction, side);
          }
        }
      };

      const safe = (handler: (event: Event) => void) =>
        contextSafe(handler) as (event: Event) => void;

      const pointer = (direction: "in" | "out") =>
        safe((event: Event) => {
          const element = event.target;
          if (!(element instanceof Element)) return;
          if (!element.matches(TARGETS)) return;
          const pointerEvent = event as PointerEvent;
          if (pointerEvent.pointerType === "touch") return;
          const state = stateOf(element);
          state.hover = direction === "in";
          if (direction === "out" && state.focus) return;
          const edge = entryEdge(
            element.getBoundingClientRect(),
            pointerEvent.clientX,
            pointerEvent.clientY,
          );
          apply(element, direction, edge, pointerEvent.clientX);
        });

      const focus = (direction: "in" | "out") =>
        safe((event: Event) => {
          const element = event.target;
          if (!(element instanceof Element)) return;
          if (!element.matches(TARGETS)) return;
          const state = stateOf(element);
          if (direction === "in") {
            if (!hasKeyboardFocus(element)) return;
            state.focus = true;
            apply(element, "in", "left", 0, "focus");
          } else {
            state.focus = false;
            if (!state.hover) apply(element, "out", "right", Infinity, "focus");
          }
        });

      const onEnter = pointer("in");
      const onLeave = pointer("out");
      const onFocusIn = focus("in");
      const onFocusOut = focus("out");
      document.addEventListener("pointerenter", onEnter, true);
      document.addEventListener("pointerleave", onLeave, true);
      document.addEventListener("focusin", onFocusIn);
      document.addEventListener("focusout", onFocusOut);

      return () => {
        document.removeEventListener("pointerenter", onEnter, true);
        document.removeEventListener("pointerleave", onLeave, true);
        document.removeEventListener("focusin", onFocusIn);
        document.removeEventListener("focusout", onFocusOut);
        delete root.dataset.fx;
        tracked = new WeakMap<Element, Tracked>();
      };
    });
    return () => mm.revert();
  }, []);
}
