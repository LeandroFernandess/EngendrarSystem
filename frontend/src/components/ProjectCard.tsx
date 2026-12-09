import { Link } from "react-router";
import type { ProjectSummary } from "../lib/projects";

/**
 * Project card (RF-03): cover always visible, title, summary and a
 * "Ver detalhes" action. The 3D preview replaces the cover only after the
 * card enters the viewport (handled by ProjectPreviewLoader, which targets
 * `[data-card-model]` elements under the grid).
 *
 * Cards above the fold load their cover eagerly (the first card is the LCP
 * candidate and must not be lazy-loaded — RNF-03).
 */
export default function ProjectCard({
  project,
  priority = false,
}: {
  project: ProjectSummary;
  priority?: boolean;
}) {
  return (
    <article className="project-card">
      <Link
        to={`/projetos/${project.slug}`}
        className="project-card__link"
        aria-label={`Abrir detalhes do projeto ${project.title}`}
      >
        <div className="studio-backdrop project-card__media">
          <img
            src={project.cover.url}
            alt={project.cover.alt}
            width={project.cover.width ?? 800}
            height={project.cover.height ?? 600}
            className="project-card__cover"
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
          />
          {project.model_url && (
            <div
              className="project-card__model"
              data-card-model={project.model_url}
              aria-hidden="true"
            >
              <div className="project-loading" role="status">
                <div className="project-loading__spinner" aria-hidden="true" />
                <div className="project-loading__text">
                  Carregando modelo 3D...
                </div>
              </div>
              <span className="project-card__badge">
                <svg
                  viewBox="0 0 16 16"
                  width="13"
                  height="13"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d="M8 1.5 14 5v6l-6 3.5L2 11V5l6-3.5Zm0 0v13M2 5l6 3.5L14 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                </svg>
                Modelo 3D
              </span>
            </div>
          )}
        </div>
        <div className="project-card__body">
          <h2 className="project-card__title">{project.title}</h2>
          <p className="project-card__summary">{project.summary}</p>
          <span className="project-card__more">
            <span className="text-link">Ver detalhes</span>
          </span>
        </div>
      </Link>
    </article>
  );
}
