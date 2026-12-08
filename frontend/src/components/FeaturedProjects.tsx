import { useEffect, useState } from "react";
import { Link } from "react-router";
import { fetchProjects, type ProjectSummary } from "../lib/projects";

const LIMIT = 3;

/**
 * Proof strip inside the services section (PRD 1.4: value "demonstrated by
 * real projects"). Covers only — lazy, below the fold, never a 3D preview,
 * so the home keeps zero .glb/three/draco requests (RF-03). Renders nothing
 * when the API fails or there are no published projects.
 */
export default function FeaturedProjects() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);

  useEffect(() => {
    let active = true;
    fetchProjects()
      .then((items) => {
        if (!active || !Array.isArray(items)) return;
        setProjects(items.filter((item) => item?.slug && item?.cover?.url).slice(0, LIMIT));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (projects.length === 0) return null;

  return (
    <div className="mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h3 className="scroll-text font-display text-2xl font-bold sm:text-[1.75rem]">Projetos desenvolvidos</h3>
        <Link to="/projetos" className="text-link inline-flex min-h-11 items-center font-semibold">
          Ver todos os projetos
        </Link>
      </div>
      <ul className="mt-8 grid gap-6 md:grid-cols-3">
        {projects.map((project) => (
          <li key={project.slug}>
            <Link to={`/projetos/${project.slug}`} className="group block rounded-[var(--radius-md)]">
              <div className="aspect-[4/3] overflow-hidden rounded-[var(--radius-md)] bg-surface-soft">
                {/* Decorative: the title next to it already names the link. */}
                <img
                  src={project.cover.url}
                  alt=""
                  width={project.cover.width ?? 800}
                  height={project.cover.height ?? 600}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <p className="mt-4 font-display text-lg font-bold leading-snug">
                <span className="text-link">{project.title}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
