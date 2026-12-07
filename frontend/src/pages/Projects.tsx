import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import ProjectCard from "../components/ProjectCard";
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
  <>
    <p className="mt-3 max-w-xl text-lg text-fg-soft">
      Novos projetos em breve. Enquanto isso, conte sua necessidade.
    </p>
    <Link
      to="/seja-cliente"
      className="mt-6 inline-flex min-h-12 items-center rounded-[var(--radius-sm)] bg-accent px-6 font-semibold text-on-accent transition-colors hover:bg-accent-strong"
    >
      Quero ser cliente
    </Link>
  </>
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
      <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold">Projetos</h1>
        {/* Altura reservada: a troca loading→grade não desloca o rodapé (CLS). */}
        <p className="mt-3 text-lg text-fg-soft" role="status">
          Carregando projetos…
        </p>
        <div className="mt-8 min-h-[480px]" aria-hidden="true" />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Projetos</h1>
      {projects.length === 0 ? (
        EMPTY_STATE
      ) : (
        <div
          ref={gridRef}
          className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3"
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
  );
}
