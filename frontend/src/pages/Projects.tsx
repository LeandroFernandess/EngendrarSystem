import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams } from "react-router";
import AssemblyScene from "../components/scenes/AssemblyScene";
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
import ButtonFace from "../components/ButtonFace";

/** Creates a 3D viewer through the lazy viewer module (dynamic import). */
async function createViewer(
  container: HTMLElement,
  modelUrl: string,
  options?: { interactive?: boolean; fitScale?: number },
) {
  const { initViewer3D } = await import("../features/viewer");
  return initViewer3D(container, modelUrl, options);
}

/** The four steps of the mechanical development flow, from 3D to fabrication. */
const SCOPE = [
  {
    title: "Modelagem 3D",
    text: "Desenvolvimento de peças e conjuntos mecânicos, considerando os requisitos funcionais, construtivos e de montagem.",
  },
  {
    title: "Detalhamento técnico",
    text: "Elaboração de desenhos técnicos com cotas, tolerâncias e especificações necessárias à fabricação dos componentes.",
  },
  {
    title: "Documentação para fabricação",
    text: "Organização do pacote de fabricação, incluindo desenhos técnicos, listas de materiais e arquivos digitais conforme a necessidade do processo produtivo.",
  },
  {
    title: "Acompanhamento e revisão",
    text: "Suporte técnico durante a fabricação e montagem, com adequações de projeto e atualização da documentação quando necessário.",
  },
] as const;

/**
 * Scope band between the header and the grid: what a project covers, from
 * the request to the shop floor. It also keeps the cards (and their 3D
 * previews) out of the first screen, so they show on scroll. The title and
 * the lede do not use the scroll-driven entrance: they can sit on the fold
 * of the first screen, where a half-faded text would fail contrast.
 */
const SCOPE_SECTION = (
  <section className="project-scope" aria-labelledby="escopo-titulo">
    <div className="shell section">
      <h2 id="escopo-titulo" className="section-title">
        Do modelo 3D à fabricação
      </h2>
      <p className="lede">
        Projetos desenvolvidos seguindo o fluxo de desenvolvimento mecânico,
        desde a modelagem 3D até a documentação para fabricação, com suporte à
        montagem e aos ajustes de revisão.
      </p>
      <ol className="project-scope__list">
        {SCOPE.map((item, index) => (
          <li key={item.title} className="scroll-text brand-rule">
            <p className="project-scope__index" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </p>
            <h3 className="project-scope__title">{item.title}</h3>
            <p className="project-scope__text">{item.text}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

const EMPTY_STATE = (
  <div className="projects-empty">
    <p className="projects-empty__text">
      Novos projetos em breve. Enquanto isso, conte sua necessidade.
    </p>
    <Link to="/seja-cliente" className="btn-primary projects-empty__cta">
      <ButtonFace>Quero ser cliente</ButtonFace>
    </Link>
  </div>
);

/**
 * Projects listing (RF-03) with lazy 3D previews (concurrency 2, rootMargin
 * 160 px, pause outside the viewport and with a hidden tab) and the detail
 * modal driven by the /projetos/:slug URL (RF-04). The modal stays mounted
 * while it plays its exit, after the route has left the project (Esc, the
 * cross, the backdrop or "back"); a page opened straight on a project shows
 * it at once, without the first-paint transition.
 */
export default function Projects() {
  const { slug } = useParams();
  const [panelSlot, setPanelSlot] = useState<HTMLElement | null>(null);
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
  const [shownSlug, setShownSlug] = useState<string | undefined>(slug);
  if (slug && slug !== shownSlug) setShownSlug(slug);
  const closing = !slug && shownSlug !== undefined;
  const [directOpen, setDirectOpen] = useState(slug !== undefined);

  useEffect(() => {
    const loader = new ProjectPreviewLoader(createViewer as ViewerFactory);
    previewsRef.current = loader;
    const releaseTimer = window.setTimeout(() => loader.release(), 2500);
    return () => {
      window.clearTimeout(releaseTimer);
      loader.dispose();
      previewsRef.current = null;
    };
  }, []);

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

  useEffect(() => {
    if (projects && projects.length > 0 && gridRef.current) {
      previewsRef.current?.observe(gridRef.current);
    }
  }, [projects]);

  useEffect(() => {
    const onVisibility = () => {
      previewsRef.current?.setPaused(document.hidden || slug !== undefined);
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [slug]);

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

  /**
   * Closes the modal and puts the focus back on the card that opened it. A
   * modal opened from another page ("Início") has no such card: the focus goes
   * to the first card, which also brings the grid into view (RF-04).
   */
  const closeModal = useCallback(() => {
    const target =
      openerRef.current ??
      gridRef.current?.querySelector<HTMLElement>("a.project-card__link");
    target?.focus();
    navigate("/projetos", { replace: true });
  }, [navigate]);

  const intro = (
    <PageHeader
      title="Projetos"
      scene={<AssemblyScene panelSlot={panelSlot} />}
      extra={
        <>
          <div ref={setPanelSlot} className="ps-panel-slot" />
          <a
            href="#projetos-lista"
            className="text-link ps-form-link"
            onClick={(event) => {
              event.preventDefault();
              document
                .getElementById("projetos-lista")
                ?.scrollIntoView({ block: "start" });
            }}
          >
            Ver os projetos
          </a>
        </>
      }
    >
      Projetos reais desenvolvidos pela Engendrar. Abra um projeto para ver a
      solução técnica, as imagens e o modelo 3D.
    </PageHeader>
  );

  if (projects === null) {
    return (
      <>
        {intro}
        {SCOPE_SECTION}
        <section id="projetos-lista" className="shell projects">
          <p className="visually-hidden" role="status">
            Carregando projetos…
          </p>
          <div
            className="projects__grid projects__grid--loading"
            aria-hidden="true"
          >
            {[0, 1, 2].map((key) => (
              <div key={key} className="project-skeleton">
                <div className="project-skeleton__media" />
                <div className="project-skeleton__body">
                  <div className="project-skeleton__line project-skeleton__line--title" />
                  <div className="project-skeleton__line project-skeleton__line--text" />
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
      {intro}
      {SCOPE_SECTION}
      <section id="projetos-lista" className="shell projects">
        {projects.length === 0 ? (
          EMPTY_STATE
        ) : (
          <div
            ref={gridRef}
            className="projects__grid"
            onClickCapture={(event) => {
              openerRef.current = (event.target as HTMLElement).closest(
                "a, button",
              );
            }}
          >
            {projects.map((project, index) => (
              <ProjectCard
                key={project.slug}
                project={project}
                priority={index === 0}
              />
            ))}
          </div>
        )}
        {shownSlug &&
          createPortal(
            <ProjectModal
              detail={
                detailState?.slug === shownSlug
                  ? (detailState.detail ?? null)
                  : null
              }
              error={
                detailState?.slug === shownSlug
                  ? (detailState.error ?? null)
                  : null
              }
              closing={closing}
              animateIn={!directOpen}
              onClose={closeModal}
              onExited={() => {
                setDirectOpen(false);
                setShownSlug(undefined);
              }}
            />,
            document.body,
          )}
      </section>
    </>
  );
}
