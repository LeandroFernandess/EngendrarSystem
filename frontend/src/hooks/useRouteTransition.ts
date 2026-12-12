import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  durationOf,
  easeOf,
  MOTION_QUERY,
  reducedMotion,
} from "../lib/gsapMotion";

/** How far the leaving page rises while it fades, in px. */
const LEAVE_RISE_PX = 12;

/** How far below its place the arriving page starts, in px. */
const ARRIVE_OFFSET_PX = 24;

/** Gap between the first sections of the arriving page. */
const SECTION_STAGGER_S = 0.06;

/** Sections of the arriving page that enter one after the other. */
const STAGGERED_SECTIONS = 3;

/**
 * Returns the sections of the page in `<main>` (each page renders its
 * sections straight into it), or `<main>` itself when it has none.
 *
 * @param main - The `<main>` element.
 * @returns The elements to animate.
 */
function pageSections(main: HTMLElement): HTMLElement[] {
  const sections = Array.from(main.children) as HTMLElement[];
  return sections.length > 0 ? sections : [main];
}

/**
 * Returns the first path segment: /projetos and /projetos/:slug are one page,
 * so opening the project modal is not a route transition.
 *
 * @param pathname - The location path.
 * @returns The first segment ("" for the home page).
 */
export function routeGroup(pathname: string): string {
  return pathname.split("/")[1] ?? "";
}

interface Options {
  pathname: string;
  hash: string;
  /** True while a legacy portfolio anchor still has to be redirected. */
  redirecting: boolean;
  /** The outlet of the current location. */
  outlet: ReactNode;
  /** `<main>`: it fades, moves and reports the phase in `data-route-phase`. */
  mainRef: RefObject<HTMLElement | null>;
}

/**
 * Animated transition between the public routes (RF-14, RF-01).
 *
 * When the first path segment changes, the old page rises a little and fades
 * out; with the page hidden the new one is rendered, the scroll goes to the
 * top and the focus to `<main>`, and the new page rises into place while it
 * fades in, its first sections one after the other. A navigation during the
 * transition is not queued: the leave goes on from where it is and the page
 * shown is the latest destination. The first load, a legacy anchor redirect,
 * the project modal and reduced motion (`gsap.matchMedia`, followed live)
 * skip the animation. `data-route-phase` on `<main>` tells `idle`, `leaving`
 * or `arriving`; at rest no inline transform is left on the page, so fixed
 * elements inside it (the project modal) keep the viewport as reference.
 *
 * @returns The content to render inside `<main>`.
 */
export function useRouteTransition({
  pathname,
  hash,
  redirecting,
  outlet,
  mainRef,
}: Options): ReactNode {
  const group = routeGroup(pathname);
  const [settled, setSettled] = useState(group);
  const [shown, setShown] = useState({ pathname, outlet });
  const [epoch, setEpoch] = useState(0);
  const [booting, setBooting] = useState(redirecting);
  const [motionOn, setMotionOn] = useState(() => !reducedMotion());

  const pending = group !== settled;
  const animated = motionOn && !booting;
  if (pending && !animated) setSettled(group);
  if (booting && !redirecting) setBooting(false);
  if (!pending && shown.pathname !== pathname) setShown({ pathname, outlet });
  const leaving = pending && animated;

  const latest = useRef({ group, hash, settled, pending });
  const skipArrive = useRef(false);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const firstRender = useRef(true);
  const scrolledGroup = useRef(group);

  useLayoutEffect(() => {
    latest.current = { group, hash, settled, pending };
  });

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_QUERY, () => {
      setMotionOn(true);
      return () => setMotionOn(false);
    });
    return () => mm.revert();
  }, []);

  /** Fades the old page out, then swaps to the latest route. */
  useGSAP(
    () => {
      const main = mainRef.current;
      if (!leaving || !main) return;
      timeline.current?.kill();
      const sections = pageSections(main);
      main.dataset.routePhase = "leaving";
      timeline.current = gsap
        .timeline({
          onComplete: () => {
            skipArrive.current =
              latest.current.group === latest.current.settled;
            setSettled(latest.current.group);
            setEpoch((value) => value + 1);
          },
        })
        .to(sections, {
          autoAlpha: 0,
          y: -LEAVE_RISE_PX,
          duration: durationOf("--duration-route-out"),
          ease: easeOf("--ease-out"),
        });
    },
    { dependencies: [leaving], scope: mainRef },
  );

  /** With the new page in place: go to the top, focus <main>, fade it in. */
  useGSAP(
    () => {
      const main = mainRef.current;
      if (epoch === 0 || !main) return;
      if (!skipArrive.current) {
        scrolledGroup.current = latest.current.settled;
        if (!latest.current.hash && window.scrollY > 0) {
          window.scrollTo({ top: 0, behavior: "instant" });
        }
        main.focus();
      }
      timeline.current?.kill();
      const sections = pageSections(main);
      main.dataset.routePhase = "arriving";
      timeline.current = gsap
        .timeline({
          onComplete: () => {
            gsap.set(sections, { clearProps: "transform,opacity,visibility" });
            main.dataset.routePhase = "idle";
          },
        })
        .fromTo(
          sections,
          { autoAlpha: 0, y: ARRIVE_OFFSET_PX },
          {
            autoAlpha: 1,
            y: 0,
            duration: durationOf("--duration-route-in"),
            ease: easeOf("--ease-out"),
            stagger: (index) =>
              Math.min(index, STAGGERED_SECTIONS - 1) * SECTION_STAGGER_S,
          },
        );
    },
    { dependencies: [epoch], scope: mainRef },
  );

  /**
   * Route changes with no animation: scroll and focus at once, but only when
   * the page changes. Inside one page (the project modal opening and closing)
   * the page itself owns the focus, so it can return it to the card that
   * opened the modal (RF-04).
   */
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const current = latest.current;
    if (current.pending) return;
    if (scrolledGroup.current === current.group) return;
    scrolledGroup.current = current.group;
    if (!current.hash && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    mainRef.current?.focus();
  }, [pathname, mainRef]);

  return pending ? shown.outlet : outlet;
}
