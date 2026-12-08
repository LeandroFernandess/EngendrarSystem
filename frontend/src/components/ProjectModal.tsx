import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { ViewerHandle } from "../features/viewer/types";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { animate } from "../lib/motion";
import type { ProjectDetail } from "../lib/projects";

type Tab = "images" | "model";

interface Props {
  detail: ProjectDetail | null;
  onClose: () => void;
  error?: string | null;
}

const COARSE_POINTER =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: coarse)").matches;

/**
 * Accessible project modal (RF-04): dialog semantics, focus trap, Escape,
 * focus return and a fully disposed 3D viewer on every tab switch and close.
 *
 * Since 2026-12-08 it opens on the enlarged interactive 3D model (when the
 * project has one), with the technical details beside it and an image
 * gallery with selectable thumbnails in the "Imagens" tab.
 */
export default function ProjectModal({ detail, onClose, error }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const viewerWrapRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ViewerHandle | null>(null);
  const requestIdRef = useRef(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);

  // Exit faster than the entrance (160ms vs 240ms), then unmount.
  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const duration = 160;
    void Promise.all([
      animate(overlayRef.current, [{ opacity: 1 }, { opacity: 0 }], { duration, fill: "forwards" }),
      animate(
        dialogRef.current,
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "scale(0.97) translateY(4px)" },
        ],
        { duration, fill: "forwards" },
      ),
    ]).then(onClose);
  }, [onClose]);

  const hasModel = !!detail?.model_url;
  const images = detail?.images ?? [];
  const hasImages = images.length > 0;
  const showTabbar = hasModel && hasImages;

  useFocusTrap(true, dialogRef, requestClose);

  // Reset tab and selected image on project change (derived state during
  // render; avoids a cascading-render effect).
  const [lastSlug, setLastSlug] = useState<string | null>(null);
  const [tabOverride, setTabOverride] = useState<Tab | null>(null);
  const [imageIndex, setImageIndex] = useState(0);
  if (detail && detail.slug !== lastSlug) {
    setLastSlug(detail.slug);
    setTabOverride(null);
    setImageIndex(0);
  }
  // The enlarged 3D model is the default view when there is one.
  const tab: Tab = tabOverride ?? (hasModel ? "model" : "images");
  const currentImage = images[Math.min(imageIndex, Math.max(images.length - 1, 0))];

  // Focus the close button when the modal content appears.
  useEffect(() => {
    if (detail) closeRef.current?.focus();
  }, [detail]);

  // Block background scroll while open (RF-04).
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Full viewer disposal on unmount (close) — RF-04.
  useEffect(
    () => () => {
      requestIdRef.current += 1;
      viewerRef.current?.dispose();
      viewerRef.current = null;
    },
    [],
  );

  // Viewer lifecycle for the "Modelo 3D" tab (dynamic import keeps the
  // Three.js chunk out of the initial load).
  useEffect(() => {
    if (!detail || tab !== "model" || !detail.model_url) return;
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
      return initViewer3D(wrap, detail.model_url!, { interactive: true, fitScale: 2.6 });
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
  }, [tab, detail?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const OVERLAY_CLASSES =
    "modal-overlay fixed inset-0 z-50 grid place-items-center p-0 sm:p-4 bg-ink-900/80 overscroll-contain";
  const CARD_CLASSES =
    "modal-card relative w-full max-w-[1200px] max-h-[100dvh] overflow-y-auto bg-surface shadow-[var(--shadow-lg)] sm:max-h-[92vh] sm:rounded-[var(--radius-md)] lg:grid lg:h-[min(88vh,820px)] lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:overflow-hidden";

  if (!detail && !error) {
    return (
      <div ref={overlayRef} className={OVERLAY_CLASSES}>
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Carregando projeto"
          className={`${CARD_CLASSES} p-6`}
        >
          <p className="text-fg-soft" role="status">
            Carregando projeto…
          </p>
        </div>
      </div>
    );
  }

  const tabClasses = (active: boolean) =>
    `press min-h-11 rounded-full px-4 text-sm font-semibold ${
      active ? "bg-ink-900 text-hero-text" : "bg-surface/90 text-fg hover:bg-surface"
    }`;

  return (
    <div ref={overlayRef} className={OVERLAY_CLASSES}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className={CARD_CLASSES}
      >
        {/* Media: enlarged 3D model (default) or the image gallery. */}
        {detail && (hasModel || hasImages) && (
          <div className="studio-backdrop relative flex flex-col lg:h-full lg:min-h-0">
            {showTabbar && (
              <div
                className="absolute left-4 top-4 z-10 flex gap-2 rounded-full bg-surface-soft/80 p-1 backdrop-blur"
                role="tablist"
                aria-label="Mídia do projeto"
              >
                <button
                  type="button"
                  role="tab"
                  id="tab-model"
                  aria-selected={tab === "model"}
                  aria-controls="panel-media"
                  onClick={() => setTabOverride("model")}
                  className={tabClasses(tab === "model")}
                >
                  Modelo 3D
                </button>
                <button
                  type="button"
                  role="tab"
                  id="tab-images"
                  aria-selected={tab === "images"}
                  aria-controls="panel-media"
                  onClick={() => setTabOverride("images")}
                  className={tabClasses(tab === "images")}
                >
                  Imagens
                </button>
              </div>
            )}

            <div
              id="panel-media"
              role={showTabbar ? "tabpanel" : undefined}
              aria-labelledby={showTabbar ? (tab === "model" ? "tab-model" : "tab-images") : undefined}
              className="flex min-h-0 flex-1 flex-col"
            >
              {tab === "model" && hasModel ? (
                <>
                  <div
                    key="model"
                    ref={viewerWrapRef}
                    className="tab-panel-enter relative aspect-[4/3] w-full lg:aspect-auto lg:min-h-0 lg:flex-1"
                    aria-label={`Modelo 3D de ${detail.title}`}
                  />
                  <p className="px-5 pb-4 text-center text-sm text-fg-soft">
                    {COARSE_POINTER
                      ? "Arraste para girar e use dois dedos para aproximar."
                      : "Arraste para girar e use a roda do mouse para aproximar."}
                  </p>
                </>
              ) : (
                currentImage && (
                  <div key="images" className="tab-panel-enter flex min-h-0 flex-1 flex-col gap-3 p-4 pt-20 lg:pt-20">
                    <div className="flex min-h-0 flex-1 items-center justify-center">
                      <img
                        key={currentImage.url}
                        src={currentImage.url}
                        alt={currentImage.alt}
                        width={currentImage.width ?? 800}
                        height={currentImage.height ?? 600}
                        className="tab-panel-enter max-h-[60vh] w-auto max-w-full rounded-[var(--radius-sm)] object-contain lg:max-h-full"
                        decoding="async"
                      />
                    </div>
                    {images.length > 1 && (
                      <ul className="flex shrink-0 gap-2 overflow-x-auto pb-1" aria-label="Miniaturas">
                        {images.map((image, index) => (
                          <li key={image.url} className="shrink-0">
                            <button
                              type="button"
                              onClick={() => setImageIndex(index)}
                              aria-label={`Ver imagem ${index + 1} de ${images.length}`}
                              aria-pressed={index === imageIndex}
                              className={`press block overflow-hidden rounded-[var(--radius-sm)] border-2 ${
                                index === imageIndex ? "border-ink-900" : "border-transparent opacity-70 hover:opacity-100"
                              }`}
                            >
                              <img
                                src={image.url}
                                alt=""
                                width={image.width ?? 320}
                                height={image.height ?? 240}
                                className="h-16 w-24 object-cover"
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
        <div className="relative p-6 sm:p-8 lg:min-h-0 lg:overflow-y-auto">
          <button
            ref={closeRef}
            type="button"
            onClick={requestClose}
            aria-label="Fechar"
            className="press absolute right-3 top-3 inline-flex min-h-12 min-w-12 items-center justify-center rounded-full text-xl font-semibold hover:bg-surface-soft"
          >
            <span aria-hidden="true">✕</span>
          </button>

          <h2 id="project-modal-title" className="pr-14 font-display text-3xl font-bold leading-tight">
            {detail ? detail.title : "Projeto"}
          </h2>

          {error ? (
            <p className="mt-4 text-fg-soft" role="alert">
              {error}
            </p>
          ) : (
            detail && (
              <>
                {detail.summary && <p className="mt-3 text-lg leading-relaxed text-fg-soft">{detail.summary}</p>}
                <div className="mt-6 space-y-6 border-t border-border pt-6">
                  {detail.technical && (
                    <section>
                      <h3 className="font-display text-lg font-bold">Solução técnica</h3>
                      <p className="mt-2 leading-relaxed text-fg-soft">{detail.technical}</p>
                    </section>
                  )}
                  {detail.solves && (
                    <section>
                      <h3 className="font-display text-lg font-bold">O que resolve</h3>
                      <p className="mt-2 leading-relaxed text-fg-soft">{detail.solves}</p>
                    </section>
                  )}
                  <section>
                    <h3 className="font-display text-lg font-bold">Sobre o projeto</h3>
                    <p className="mt-2 leading-relaxed text-fg-soft">{detail.description}</p>
                  </section>
                </div>
                <Link to="/seja-cliente" className="btn-primary mt-8 w-full sm:w-auto">
                  Quero um projeto assim
                </Link>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
