import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Link } from "react-router";
import type { ViewerHandle } from "../features/viewer/types";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { durationOf, easeOf, reducedMotion } from "../lib/gsapMotion";
import type { ProjectDetail } from "../lib/projects";
import ButtonFace from "./ButtonFace";
import DotFace from "./DotFace";

type Tab = "images" | "model";

interface Props {
  detail: ProjectDetail | null;
  /** Asks to close: the route leaves the project, and `closing` turns on. */
  onClose: () => void;
  error?: string | null;
  /** The route left the project: play the exit, then call `onExited`. */
  closing?: boolean;
  /** False when the page opened directly on the project (no entrance). */
  animateIn?: boolean;
  /** The exit finished: the page may unmount the modal. */
  onExited?: () => void;
}

const COARSE_POINTER =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: coarse)").matches;

/** Distance the media panel slides when the tab changes, in pixels. */
const TAB_SLIDE_PX = 16;

/**
 * Accessible project modal (RF-04): dialog semantics, focus trap, Escape,
 * focus return and a fully disposed 3D viewer on every tab switch and close.
 *
 * Since 2026-12-08 it opens on the enlarged interactive 3D model (when the
 * project has one), with the technical details beside it and an image
 * gallery with selectable thumbnails in the "Imagens" tab.
 *
 * The motion is GSAP (D-19): the card rises in, the exit plays when the route
 * leaves the project (any way of closing), an indicator slides under the
 * active tab while the panel leaves and enters from the side of the chosen
 * tab, and the close button grows a circle and turns a quarter. The 3D viewer
 * is created only after the panel has finished entering, so it never competes
 * with the animation. With reduced motion everything is a quick fade. If the
 * browser takes the WebGL context away, the modal shows the images (or the
 * cover) with a notice instead of an empty canvas.
 */
export default function ProjectModal({
  detail,
  onClose,
  error,
  closing = false,
  animateIn = true,
  onExited,
}: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const viewerWrapRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ViewerHandle | null>(null);
  const requestIdRef = useRef(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const exitRef = useRef<gsap.core.Timeline | null>(null);
  const tabTween = useRef<gsap.core.Tween | null>(null);
  const wasClosing = useRef(false);

  const [modelLost, setModelLost] = useState(false);
  const hasModel = !!detail?.model_url && !modelLost;
  const images = detail?.images ?? [];
  const hasImages = images.length > 0;
  const showTabbar = hasModel && hasImages;

  useFocusTrap(true, dialogRef, onClose);

  const [lastSlug, setLastSlug] = useState<string | null>(null);
  const [picked, setPicked] = useState<Tab | null>(null);
  const [shownPick, setShownPick] = useState<Tab | null>(null);
  const [ready, setReady] = useState(!animateIn);
  const [imageIndex, setImageIndex] = useState(0);
  if (detail && detail.slug !== lastSlug) {
    setLastSlug(detail.slug);
    setPicked(null);
    setShownPick(null);
    setImageIndex(0);
    setModelLost(false);
  }
  const defaultTab: Tab = hasModel ? "model" : "images";
  const target: Tab = picked ?? defaultTab;
  const tab: Tab = shownPick ?? defaultTab;
  const currentImage =
    images[Math.min(imageIndex, Math.max(images.length - 1, 0))] ??
    (modelLost ? detail?.cover : undefined);

  /** Entrance of the overlay and the card (not on a direct open). */
  useGSAP(
    () => {
      if (!animateIn) return;
      const overlay = overlayRef.current;
      const card = dialogRef.current;
      if (!overlay || !card) return;
      const reduce = reducedMotion();
      const duration = reduce ? 0.12 : durationOf("--duration-modal-in");
      const ease = easeOf("--ease-out");
      gsap
        .timeline({
          defaults: { duration, ease },
          onComplete: () => setReady(true),
        })
        .fromTo(overlay, { opacity: 0 }, { opacity: 1 }, 0)
        .fromTo(
          card,
          reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, clearProps: "transform" },
          0,
        );
    },
    { scope: overlayRef },
  );

  /** Exit when the route leaves the project; takes the card back if it returns. */
  useGSAP(
    () => {
      const overlay = overlayRef.current;
      const card = dialogRef.current;
      if (!overlay || !card) return;
      if (closing) {
        wasClosing.current = true;
        viewerRef.current?.pause();
        const reduce = reducedMotion();
        const duration = reduce ? 0.12 : durationOf("--duration-modal-out");
        const ease = easeOf("--ease-out");
        gsap.killTweensOf([overlay, card]);
        exitRef.current = gsap
          .timeline({
            defaults: { duration, ease },
            onComplete: () => onExited?.(),
          })
          .to(overlay, { opacity: 0 }, 0)
          .to(
            card,
            reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 },
            0,
          );
      } else if (wasClosing.current) {
        wasClosing.current = false;
        exitRef.current?.kill();
        viewerRef.current?.resume();
        const duration = reducedMotion()
          ? 0.12
          : durationOf("--duration-modal-in");
        gsap.to(overlay, { opacity: 1, duration });
        gsap.to(card, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration,
          clearProps: "transform",
        });
      }
    },
    { scope: overlayRef, dependencies: [closing] },
  );

  /** Places the indicator under the chosen tab; it slides when the tab changes. */
  useGSAP(
    () => {
      const tabs = tabsRef.current;
      const indicator = indicatorRef.current;
      if (!tabs || !indicator) return;
      const selected = tabs.querySelector<HTMLElement>(
        '[aria-selected="true"]',
      );
      if (!selected) return;
      const moved = indicator.dataset.placed === "true";
      indicator.dataset.placed = "true";
      gsap.set(indicator, { width: selected.offsetWidth });
      gsap.to(indicator, {
        x: selected.offsetLeft,
        duration: moved && !reducedMotion() ? durationOf("--duration-tab") : 0,
        ease: easeOf("--ease-out"),
        overwrite: true,
      });
    },
    { scope: tabsRef, dependencies: [target, showTabbar] },
  );

  /** Chooses a tab: the panel leaves toward the old side, then the new one enters. */
  const selectTab = (next: Tab) => {
    const panel = panelRef.current;
    setPicked(next);
    tabTween.current?.kill();
    if (!panel) {
      setShownPick(next);
      return;
    }
    const half = durationOf("--duration-tab") / 2;
    const slide = reducedMotion() ? 0 : TAB_SLIDE_PX;
    if (next === tab) {
      tabTween.current = gsap.to(panel, { opacity: 1, x: 0, duration: half });
      return;
    }
    const sign = next === "images" ? 1 : -1;
    tabTween.current = gsap.to(panel, {
      opacity: 0,
      x: -sign * slide,
      duration: half,
      ease: easeOf("--ease-out"),
      onComplete: () => {
        setReady(false);
        setShownPick(next);
      },
    });
  };

  /** The new panel enters from the side of the chosen tab. */
  useGSAP(
    () => {
      const panel = panelRef.current;
      if (!panel || shownPick === null) return;
      const sign = shownPick === "images" ? 1 : -1;
      const slide = reducedMotion() ? 0 : TAB_SLIDE_PX;
      tabTween.current = gsap.fromTo(
        panel,
        { opacity: 0, x: sign * slide },
        {
          opacity: 1,
          x: 0,
          duration: durationOf("--duration-tab") / 2,
          ease: easeOf("--ease-out"),
          clearProps: "transform",
          onComplete: () => setReady(true),
        },
      );
    },
    { scope: panelRef, dependencies: [shownPick] },
  );

  useEffect(() => {
    if (detail) closeRef.current?.focus();
  }, [detail]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      viewerRef.current?.dispose();
      viewerRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!ready || !detail || tab !== "model" || !detail.model_url || modelLost)
      return;
    const wrap = viewerWrapRef.current;
    if (!wrap) return;

    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    viewerRef.current?.dispose();
    viewerRef.current = null;
    wrap.innerHTML = "";
    wrap.insertAdjacentHTML(
      "beforeend",
      '<div class="project-loading" role="status"><div class="project-loading__spinner" aria-hidden="true"></div><div class="project-loading__text">Carregando modelo 3D...</div></div>',
    );

    let cancelled = false;
    const createViewer = async () => {
      const { initViewer3D } = await import("../features/viewer");
      return initViewer3D(wrap, detail.model_url!, {
        interactive: true,
        fitScale: 2.6,
        onContextLost: () => {
          if (!cancelled && requestId === requestIdRef.current) {
            setModelLost(true);
          }
        },
      });
    };

    createViewer()
      .then((viewer) => {
        if (cancelled || requestId !== requestIdRef.current) {
          viewer.dispose();
          return;
        }
        viewerRef.current = viewer;
      })
      .catch(() => {
        if (!cancelled) {
          wrap.innerHTML = "";
          const fallback = document.createElement("div");
          fallback.className = "project-no-image";
          fallback.textContent = "Modelo 3D indisponível";
          wrap.appendChild(fallback);
        }
      });

    return () => {
      cancelled = true;
      viewerRef.current?.dispose();
      viewerRef.current = null;
      wrap.innerHTML = "";
    };
  }, [tab, detail?.slug, ready, modelLost]); // eslint-disable-line react-hooks/exhaustive-deps

  const loading = !detail && !error;

  return (
    <div
      ref={overlayRef}
      className="project-modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={loading ? "Carregando projeto" : undefined}
        aria-labelledby={loading ? undefined : "project-modal-title"}
        className={
          loading
            ? "project-modal__card project-modal__card--loading"
            : "project-modal__card"
        }
      >
        {loading ? (
          <p className="project-modal__loading" role="status">
            Carregando projeto…
          </p>
        ) : (
          <>
            {/* Media: enlarged 3D model (default) or the image gallery. */}
            {detail && (hasModel || hasImages || modelLost) && (
              <div className="studio-backdrop project-modal__media">
                {showTabbar && (
                  <div
                    ref={tabsRef}
                    className="project-modal__tabs"
                    role="tablist"
                    aria-label="Mídia do projeto"
                  >
                    <span
                      ref={indicatorRef}
                      className="project-modal__tab-indicator"
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      role="tab"
                      id="tab-model"
                      aria-selected={target === "model"}
                      aria-controls="panel-media"
                      onClick={() => selectTab("model")}
                      className="press project-modal__tab"
                    >
                      Modelo 3D
                    </button>
                    <button
                      type="button"
                      role="tab"
                      id="tab-images"
                      aria-selected={target === "images"}
                      aria-controls="panel-media"
                      onClick={() => selectTab("images")}
                      className="press project-modal__tab"
                    >
                      Imagens
                    </button>
                  </div>
                )}

                <div
                  ref={panelRef}
                  id="panel-media"
                  role={showTabbar ? "tabpanel" : undefined}
                  aria-labelledby={
                    showTabbar
                      ? tab === "model"
                        ? "tab-model"
                        : "tab-images"
                      : undefined
                  }
                  className="project-modal__panel"
                >
                  {modelLost && (
                    <p className="project-modal__notice" role="status">
                      Não foi possível exibir o modelo 3D neste aparelho.
                    </p>
                  )}
                  {tab === "model" && hasModel ? (
                    <>
                      <div
                        key="model"
                        ref={viewerWrapRef}
                        className="project-modal__viewer"
                        role="group"
                        aria-label={`Modelo 3D de ${detail.title}`}
                      />
                      <p className="project-modal__hint">
                        {COARSE_POINTER
                          ? "Arraste para girar e use dois dedos para aproximar."
                          : "Arraste para girar e use a roda do mouse para aproximar."}
                      </p>
                    </>
                  ) : (
                    currentImage && (
                      <div key="images" className="project-modal__gallery">
                        <div className="project-modal__figure">
                          <img
                            key={currentImage.url}
                            src={currentImage.url}
                            alt={currentImage.alt}
                            width={currentImage.width ?? 800}
                            height={currentImage.height ?? 600}
                            className="tab-panel-enter project-modal__image"
                            decoding="async"
                          />
                        </div>
                        {images.length > 1 && (
                          <ul
                            className="project-modal__thumbs"
                            aria-label="Miniaturas"
                          >
                            {images.map((image, index) => (
                              <li
                                key={image.url}
                                className="project-modal__thumb-item"
                              >
                                <button
                                  type="button"
                                  onClick={() => setImageIndex(index)}
                                  aria-label={`Ver imagem ${index + 1} de ${images.length}`}
                                  aria-pressed={index === imageIndex}
                                  className="press project-modal__thumb"
                                >
                                  <img
                                    src={image.url}
                                    alt=""
                                    width={image.width ?? 320}
                                    height={image.height ?? 240}
                                    className="project-modal__thumb-image"
                                    loading="lazy"
                                    decoding="async"
                                  />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {/* Details. */}
            <div className="project-modal__details">
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="press dot-btn project-modal__close"
              >
                <DotFace spin>✕</DotFace>
              </button>

              <h2 id="project-modal-title" className="project-modal__title">
                {detail ? detail.title : "Projeto"}
              </h2>

              {error ? (
                <p className="project-modal__error" role="alert">
                  {error}
                </p>
              ) : (
                detail && (
                  <>
                    {detail.summary && (
                      <p className="project-modal__summary">{detail.summary}</p>
                    )}
                    <div className="project-modal__sections">
                      {detail.technical && (
                        <section>
                          <h3 className="project-modal__heading">
                            Solução técnica
                          </h3>
                          <p className="project-modal__text">
                            {detail.technical}
                          </p>
                        </section>
                      )}
                      {detail.solves && (
                        <section>
                          <h3 className="project-modal__heading">
                            O que resolve
                          </h3>
                          <p className="project-modal__text">{detail.solves}</p>
                        </section>
                      )}
                      <section>
                        <h3 className="project-modal__heading">
                          Sobre o projeto
                        </h3>
                        <p className="project-modal__text">
                          {detail.description}
                        </p>
                      </section>
                    </div>
                    <Link
                      to="/seja-cliente"
                      className="btn-primary project-modal__cta"
                    >
                      <ButtonFace>Quero um projeto assim</ButtonFace>
                    </Link>
                  </>
                )
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
