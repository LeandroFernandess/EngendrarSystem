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

/** Gap between the two bands, so the second one trails the first. */
const BAND_STAGGER_S = 0.08;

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
  mainRef: RefObject<HTMLElement | null>;
  /** Container of the two bands (accent first, ink second). */
  bandsRef: RefObject<HTMLElement | null>;
}

/**
 * Animated transition between the public routes (RF-14, RF-01).
 *
 * When the first path segment changes, the old page stays on screen while two
 * bands (accent, then ink) cover it; with the page hidden the new one is
 * rendered, the scroll goes to the top and the focus to `<main>`, and the
 * bands leave through the opposite side. A navigation during the transition
 * is not queued: the bands finish covering and the page shown is the latest
 * destination. The first load, a legacy anchor redirect, the project modal
 * and reduced motion (`gsap.matchMedia`, followed live) skip the animation.
 * `data-phase` on the bands tells `idle`, `covering` or `revealing`.
 *
 * @returns The content to render inside `<main>`.
 */
export function useRouteTransition({
  pathname,
  hash,
  redirecting,
  outlet,
  mainRef,
  bandsRef,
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
  const covering = pending && animated;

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

  /** Covers the page with the two bands, then swaps to the latest route. */
  useGSAP(
    () => {
      if (!covering) return;
      const [accent, ink] = Array.from(
        bandsRef.current?.children ?? [],
      ) as HTMLElement[];
      if (!accent || !ink || !bandsRef.current) return;
      timeline.current?.kill();
      // From rest the bands start collapsed on the left; interrupting a reveal
      // or a cover keeps them where they are and goes on from there.
      if (bandsRef.current.dataset.phase === "idle") {
        gsap.set([accent, ink], { scaleX: 0, transformOrigin: "0% 50%" });
      }
      bandsRef.current.dataset.phase = "covering";
      const duration = durationOf("--duration-route-out") - BAND_STAGGER_S;
      const ease = easeOf("--ease-in-out");
      timeline.current = gsap
        .timeline({
          onComplete: () => {
            skipArrive.current =
              latest.current.group === latest.current.settled;
            setSettled(latest.current.group);
            setEpoch((value) => value + 1);
          },
        })
        .to(accent, { scaleX: 1, duration, ease }, 0)
        .to(ink, { scaleX: 1, duration, ease }, BAND_STAGGER_S);
    },
    { dependencies: [covering], scope: bandsRef },
  );

  /** With the new page in place: go to the top, focus <main>, uncover. */
  useGSAP(
    () => {
      if (epoch === 0) return;
      if (!skipArrive.current) {
        scrolledGroup.current = latest.current.settled;
        if (!latest.current.hash && window.scrollY > 0) {
          window.scrollTo({ top: 0, behavior: "instant" });
        }
        mainRef.current?.focus();
      }
      const [accent, ink] = Array.from(
        bandsRef.current?.children ?? [],
      ) as HTMLElement[];
      if (!accent || !ink || !bandsRef.current) return;
      timeline.current?.kill();
      gsap.set([accent, ink], { transformOrigin: "100% 50%" });
      bandsRef.current.dataset.phase = "revealing";
      const duration = durationOf("--duration-route-in") - BAND_STAGGER_S;
      const ease = easeOf("--ease-out");
      timeline.current = gsap
        .timeline({
          onComplete: () => {
            if (bandsRef.current) bandsRef.current.dataset.phase = "idle";
          },
        })
        .to(ink, { scaleX: 0, duration, ease }, 0)
        .to(accent, { scaleX: 0, duration, ease }, BAND_STAGGER_S);
    },
    { dependencies: [epoch], scope: bandsRef },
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
