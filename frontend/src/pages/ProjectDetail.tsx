import { Link, useParams } from "react-router";

/**
 * Technical detail of a project (RF-04). Sprint 1 ships the route; the
 * modal with gallery, technical data and the interactive 3D viewer arrives
 * in Sprint 4.
 */
export default function ProjectDetail() {
  const { slug } = useParams();

  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Detalhe do projeto</h1>
      <p className="mt-3 text-lg text-fg-soft">
        Conteúdo do projeto <span translate="no">{slug}</span> chega na Sprint 4.
      </p>
      <Link
        to="/projetos"
        className="mt-6 inline-flex min-h-12 items-center rounded-[var(--radius-sm)] border-2 border-fg px-6 font-semibold"
      >
        Voltar para os projetos
      </Link>
    </section>
  );
}
