import { Link } from "react-router";

/**
 * Projects listing (RF-03). Sprint 1 ships the route and empty state;
 * published cards with 3D previews arrive in Sprints 3-4.
 */
export default function Projects() {
  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Projetos</h1>
      <p className="mt-3 max-w-xl text-lg text-fg-soft">
        Novos projetos em breve. Enquanto isso, conte sua necessidade.
      </p>
      <Link
        to="/seja-cliente"
        className="mt-6 inline-flex min-h-12 items-center rounded-[var(--radius-sm)] bg-accent px-6 font-semibold text-on-accent transition-colors hover:bg-accent-strong"
      >
        Quero ser cliente
      </Link>
    </section>
  );
}
