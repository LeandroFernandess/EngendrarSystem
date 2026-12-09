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
        setProjects(
          items
            .filter((item) => item?.slug && item?.cover?.url)
            .slice(0, LIMIT),
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (projects.length === 0) return null;

  return (
    <div className="featured-projects">
      <div className="featured-projects__head">
        <h3 className="scroll-text featured-projects__title">
          Projetos desenvolvidos
        </h3>
        <Link to="/projetos" className="text-link featured-projects__all">
          Ver todos os projetos
        </Link>
      </div>
      <ul className="featured-projects__list">
        {projects.map((project) => (
          <li key={project.slug}>
            <Link to={`/projetos/${project.slug}`} className="featured-project">
              <div className="featured-project__media">
                <img
                  src={project.cover.url}
                  alt=""
                  width={project.cover.width ?? 800}
                  height={project.cover.height ?? 600}
                  loading="lazy"
                  decoding="async"
                  className="featured-project__cover"
                />
              </div>
              <p className="featured-project__title">
                <span className="text-link">{project.title}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
