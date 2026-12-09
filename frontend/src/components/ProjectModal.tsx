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

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const duration = 160;
    void Promise.all([
      animate(overlayRef.current, [{ opacity: 1 }, { opacity: 0 }], {
        duration,
        fill: "forwards",
      }),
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

  const [lastSlug, setLastSlug] = useState<string | null>(null);
  const [tabOverride, setTabOverride] = useState<Tab | null>(null);
  const [imageIndex, setImageIndex] = useState(0);
  if (detail && detail.slug !== lastSlug) {
    setLastSlug(detail.slug);
    setTabOverride(null);
    setImageIndex(0);
  }
  const tab: Tab = tabOverride ?? (hasModel ? "model" : "images");
  const currentImage =
    images[Math.min(imageIndex, Math.max(images.length - 1, 0))];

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
      return initViewer3D(wrap, detail.model_url!, {
        interactive: true,
        fitScale: 2.6,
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
  }, [tab, detail?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!detail && !error) {
    return (
      <div ref={overlayRef} className="project-modal">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Carregando projeto"
          className="project-modal__card project-modal__card--loading"
        >
          <p className="project-modal__loading" role="status">
            Carregando projeto…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div ref={overlayRef} className="project-modal">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className="project-modal__card"
      >
        {/* Media: enlarged 3D model (default) or the image gallery. */}
        {detail && (hasModel || hasImages) && (
          <div className="studio-backdrop project-modal__media">
            {showTabbar && (
              <div
                className="project-modal__tabs"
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
                  className="press project-modal__tab"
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
                  className="press project-modal__tab"
                >
                  Imagens
                </button>
              </div>
            )}

            <div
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
              {tab === "model" && hasModel ? (
                <>
                  <div
                    key="model"
                    ref={viewerWrapRef}
                    className="tab-panel-enter project-modal__viewer"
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
                  <div
                    key="images"
                    className="tab-panel-enter project-modal__gallery"
                  >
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
            onClick={requestClose}
            aria-label="Fechar"
            className="press project-modal__close"
          >
            <span aria-hidden="true">✕</span>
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
                      <p className="project-modal__text">{detail.technical}</p>
                    </section>
                  )}
                  {detail.solves && (
                    <section>
                      <h3 className="project-modal__heading">O que resolve</h3>
                      <p className="project-modal__text">{detail.solves}</p>
                    </section>
                  )}
                  <section>
                    <h3 className="project-modal__heading">Sobre o projeto</h3>
                    <p className="project-modal__text">{detail.description}</p>
                  </section>
                </div>
                <Link
                  to="/seja-cliente"
                  className="btn-primary project-modal__cta"
                >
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
