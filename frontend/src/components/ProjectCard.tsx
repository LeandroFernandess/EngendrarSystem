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
    <article className="group flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface transition-[box-shadow,border-color,transform] duration-200 ease-out hover:-translate-y-0.5 hover:border-fg/30 hover:shadow-[var(--shadow-lg)]">
      <Link
        to={`/projetos/${project.slug}`}
        className="flex h-full flex-col rounded-[var(--radius-md)]"
        aria-label={`Abrir detalhes do projeto ${project.title}`}
      >
        <div className="card-media studio-backdrop relative aspect-[4/3] w-full overflow-hidden">
          <img
            src={project.cover.url}
            alt={project.cover.alt}
            width={project.cover.width ?? 800}
            height={project.cover.height ?? 600}
            className="h-full w-full object-cover transition-[transform,opacity] duration-300 ease-out group-hover:scale-[1.03]"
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
              <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-2.5 py-1 text-xs font-bold text-hero-text">
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">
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
        <div className="flex flex-1 flex-col gap-2 p-6">
          <h2 className="font-display text-[1.375rem] font-bold leading-snug">{project.title}</h2>
          <p className="line-clamp-3 text-[0.9375rem] leading-relaxed text-fg-soft">{project.summary}</p>
          <span className="mt-auto inline-flex min-h-12 items-center gap-2 border-t border-border pt-4 font-semibold text-fg">
            <span className="text-link">Ver detalhes</span>
          </span>
        </div>
      </Link>
    </article>
  );
}
