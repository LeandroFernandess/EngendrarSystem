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
  /** True for the first card: eager cover with high priority. */
  priority?: boolean;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface shadow-[var(--shadow-sm)] transition-shadow hover:shadow-[var(--shadow-lg)]">
      <Link
        to={`/projetos/${project.slug}`}
        className="flex h-full flex-col"
        aria-label={`Abrir detalhes do projeto ${project.title}`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-soft">
          <img
            src={project.cover.url}
            alt={project.cover.alt}
            width={project.cover.width ?? 800}
            height={project.cover.height ?? 600}
            className="h-full w-full object-cover"
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
          />
          {project.model_url && (
            <div
              className="absolute inset-0"
              data-card-model={project.model_url}
              aria-hidden="true"
            >
              <div
                className="project-loading"
                role="status"
              >
                <div className="project-loading__spinner" aria-hidden="true" />
                <div className="project-loading__text">Carregando modelo 3D...</div>
              </div>
              <span className="absolute right-3 top-3 rounded-[var(--radius-sm)] bg-ink-900 px-2 py-1 text-xs font-semibold text-hero-text">
                3D
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-5">
          <h2 className="text-lg font-bold">{project.title}</h2>
          <p className="line-clamp-3 text-sm text-fg-soft">{project.summary}</p>
          <span className="mt-auto inline-flex min-h-12 items-center font-semibold text-fg">
            Ver detalhes
            <span aria-hidden="true"> →</span>
          </span>
        </div>
      </Link>
    </article>
  );
}
