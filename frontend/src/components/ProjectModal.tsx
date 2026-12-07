import { useEffect, useRef, useState } from "react";
import type { ViewerHandle } from "../features/viewer/types";
import { useFocusTrap } from "../hooks/useFocusTrap";
import type { ProjectDetail } from "../lib/projects";

type Tab = "images" | "model";

interface Props {
  detail: ProjectDetail | null;
  onClose: () => void;
  error?: string | null;
}

/**
 * Accessible project modal (RF-04): dialog semantics, focus trap, Escape,
 * tabs Imagens/Modelo 3D, lazy gallery and a fully disposed 3D viewer on
 * every tab switch and close.
 */
export default function ProjectModal({ detail, onClose, error }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const viewerWrapRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ViewerHandle | null>(null);
  const requestIdRef = useRef(0);

  const hasModel = !!detail?.model_url;
  const hasImages = !!detail && detail.images.length > 0;
  const showTabbar = hasModel && hasImages;

  useFocusTrap(true, dialogRef, onClose);

  // Reset the active tab on project change by adjusting state during render
  // (derived state; avoids a cascading-render effect).
  const [lastSlug, setLastSlug] = useState<string | null>(null);
  const [tabOverride, setTabOverride] = useState<Tab | null>(null);
  const defaultTab: Tab = hasModel && !hasImages ? "model" : "images";
  if (detail && detail.slug !== lastSlug) {
    setLastSlug(detail.slug);
    setTabOverride(null);
  }
  const tab = tabOverride ?? defaultTab;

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
      return initViewer3D(wrap, detail.model_url!, { interactive: true, fitScale: 2.5 });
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
    "fixed inset-0 z-50 grid place-items-center p-4 bg-ink-900/80 overscroll-contain";
  const CARD_CLASSES =
    "relative w-full max-w-[880px] max-h-[92vh] overflow-y-auto rounded-[var(--radius-md)] bg-surface p-6 shadow-[var(--shadow-lg)]";

  if (!detail && !error) {
    return (
      <div className={OVERLAY_CLASSES}>
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Carregando projeto"
          className={CARD_CLASSES}
        >
          <p className="text-fg-soft" role="status">
            Carregando projeto…
          </p>
        </div>
      </div>
    );
  }

  const title = detail ? `Projeto — ${detail.title}` : "Projeto";

  return (
    <div className={OVERLAY_CLASSES}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className={CARD_CLASSES}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-4 top-4 inline-flex min-h-12 min-w-12 items-center justify-center rounded-[var(--radius-sm)] text-2xl font-semibold"
        >
          <span aria-hidden="true">✕</span>
        </button>

        <h2 id="project-modal-title" className="pr-16 text-2xl font-bold">
          {title}
        </h2>

        {error ? (
          <p className="mt-4 text-fg-soft" role="alert">
            {error}
          </p>
        ) : (
          detail && (
            <>
              {showTabbar && (
                <div className="mt-4 flex gap-2" role="tablist" aria-label="Mídia do projeto">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "images"}
                    onClick={() => setTabOverride("images")}
                    className={
                      tab === "images"
                        ? "min-h-12 rounded-[var(--radius-sm)] bg-accent px-4 font-semibold text-on-accent"
                        : "min-h-12 rounded-[var(--radius-sm)] border border-border px-4 font-semibold"
                    }
                  >
                    Imagens
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "model"}
                    onClick={() => setTabOverride("model")}
                    className={
                      tab === "model"
                        ? "min-h-12 rounded-[var(--radius-sm)] bg-accent px-4 font-semibold text-on-accent"
                        : "min-h-12 rounded-[var(--radius-sm)] border border-border px-4 font-semibold"
                    }
                  >
                    Modelo 3D
                  </button>
                </div>
              )}

              <div
                className="mt-4 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface-soft"
                aria-label={`Mídia de ${detail.title}`}
              >
                {tab === "images" && hasImages ? (
                  <div className="flex flex-col gap-3 p-3">
                    <img
                      src={detail.images[0].url}
                      alt={detail.images[0].alt}
                      width={detail.images[0].width ?? 800}
                      height={detail.images[0].height ?? 600}
                      className="h-auto w-full rounded-[var(--radius-sm)] object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                    {detail.images.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {detail.images.map((image) => (
                          <img
                            key={image.url}
                            src={image.url}
                            alt={image.alt}
                            width={image.width ?? 320}
                            height={image.height ?? 240}
                            className="h-20 w-auto shrink-0 rounded-[var(--radius-sm)] object-cover"
                            loading="lazy"
                            decoding="async"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    ref={viewerWrapRef}
                    className="aspect-[4/3] w-full"
                    aria-label={`Modelo 3D de ${detail.title}`}
                  />
                )}
              </div>

              <div className="mt-5 space-y-5">
                {detail.technical && (
                  <section>
                    <h3 className="font-semibold">Solução técnica</h3>
                    <p className="mt-1 text-sm leading-relaxed text-fg-soft">{detail.technical}</p>
                  </section>
                )}
                {detail.solves && (
                  <section>
                    <h3 className="font-semibold">O que resolve</h3>
                    <p className="mt-1 text-sm leading-relaxed text-fg-soft">{detail.solves}</p>
                  </section>
                )}
                <section>
                  <h3 className="font-semibold">Sobre o projeto</h3>
                  <p className="mt-1 text-sm leading-relaxed text-fg-soft">{detail.description}</p>
                </section>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
