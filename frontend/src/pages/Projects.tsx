import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import ProjectCard from "../components/ProjectCard";
import PageHeader from "../components/PageHeader";
import ProjectModal from "../components/ProjectModal";
import { ProjectPreviewLoader } from "../features/projects/preview-loader";
import type { ViewerFactory } from "../features/viewer/types";
import {
  fetchProjectDetail,
  fetchProjects,
  type ProjectDetail,
  type ProjectSummary,
} from "../lib/projects";

/** Creates a 3D viewer through the lazy viewer module (dynamic import). */
async function createViewer(
  container: HTMLElement,
  modelUrl: string,
  options?: { interactive?: boolean; fitScale?: number },
) {
  const { initViewer3D } = await import("../features/viewer");
  return initViewer3D(container, modelUrl, options);
}

const EMPTY_STATE = (
  <div className="rounded-[var(--radius-md)] border border-dashed border-border bg-surface px-6 py-14 text-center">
    <p className="mx-auto max-w-xl text-lg text-fg-soft">
      Novos projetos em breve. Enquanto isso, conte sua necessidade.
    </p>
    <Link to="/seja-cliente" className="btn-primary mt-6">
      Quero ser cliente
    </Link>
  </div>
);

const INTRO = (
  <PageHeader title="Projetos">
    Projetos reais desenvolvidos pela Engendrar. Abra um projeto para ver a
    solução técnica, as imagens e o modelo 3D.
  </PageHeader>
);

/**
 * Projects listing (RF-03) with lazy 3D previews (concurrency 2, rootMargin
 * 160 px, pause outside the viewport and with a hidden tab) and the detail
 * modal driven by the /projetos/:slug URL (RF-04).
 */
export default function Projects() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const gridRef = useRef<HTMLDivElement>(null);
  const previewsRef = useRef<ProjectPreviewLoader | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [detailState, setDetailState] = useState<{
    slug: string;
    detail?: ProjectDetail;
    error?: string;
  } | null>(null);

  // Preview loader instance; the viewer factory only runs when a card
  // enters the viewport. GLB downloads are held until idle so the large
  // models do not compete with the LCP image for bandwidth (RNF-03).
  useEffect(() => {
    const loader = new ProjectPreviewLoader(createViewer as ViewerFactory);
    previewsRef.current = loader;
    // Fixed 2,5 s hold (ADR-0002): `requestIdleCallback` fired almost
    // immediately (the main thread is idle right after render), letting the
    // GLBs compete with the LCP cover — the canvas became the LCP element.
    // A deterministic timeout keeps the GLBs out of the LCP race.
    const releaseTimer = window.setTimeout(() => loader.release(), 2500);
    return () => {
      window.clearTimeout(releaseTimer);
      loader.dispose();
      previewsRef.current = null;
    };
  }, []);

  // Load the published projects from the API.
  useEffect(() => {
    let active = true;
    fetchProjects()
      .then((items) => {
        if (active) setProjects(items);
      })
      .catch(() => {
        if (active) setProjects([]);
      });
    return () => {
      active = false;
    };
  }, []);

  // Observe cards once they are rendered.
  useEffect(() => {
    if (projects && projects.length > 0 && gridRef.current) {
      previewsRef.current?.observe(gridRef.current);
    }
  }, [projects]);

  // Pause card previews when the tab is hidden or the modal is open (RF-03).
  useEffect(() => {
    const onVisibility = () => {
      previewsRef.current?.setPaused(document.hidden || slug !== undefined);
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [slug]);

  // Deep link / card click: /projetos/:slug opens the modal (RF-04). The
  // result is stored with its slug so a stale response never leaks into the
  // next modal.
  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetchProjectDetail(slug)
      .then((data) => {
        if (active) setDetailState({ slug, detail: data });
      })
      .catch(() => {
        if (active)
          setDetailState({
            slug,
            error: "Não foi possível carregar os detalhes do projeto.",
          });
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const closeModal = useCallback(() => {
    openerRef.current?.focus();
    navigate("/projetos", { replace: true });
  }, [navigate]);

  if (projects === null) {
    return (
      <>
        {INTRO}
        <section className="shell py-14">
          <p className="sr-only" role="status">
            Carregando projetos…
          </p>
          {/* Reserved height: the loading→grid swap does not shift the footer (CLS). */}
          <div className="grid min-h-[480px] gap-6 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="animate-pulse rounded-[var(--radius-md)] border border-border bg-surface"
              >
                <div className="aspect-[4/3] bg-surface-soft" />
                <div className="space-y-3 p-6">
                  <div className="h-5 w-2/3 rounded bg-surface-soft" />
                  <div className="h-4 w-full rounded bg-surface-soft" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </>
    );
  }

  return (
    <>
    {INTRO}
    <section className="shell py-14">
      {projects.length === 0 ? (
        EMPTY_STATE
      ) : (
        <div
          ref={gridRef}
          className="grid gap-6 md:grid-cols-2 xl:grid-cols-3"
          onClickCapture={(event) => {
            openerRef.current = event.target as HTMLElement;
          }}
        >
          {projects.map((project, index) => (
            <ProjectCard key={project.slug} project={project} priority={index === 0} />
          ))}
        </div>
      )}
      {slug && (
        <ProjectModal
          detail={detailState?.slug === slug ? (detailState.detail ?? null) : null}
          error={detailState?.slug === slug ? (detailState.error ?? null) : null}
          onClose={closeModal}
        />
      )}
    </section>
    </>
  );
}
