import { Link } from "react-router";

/**
 * Home page (RF-02). Sprint 1 ships the hero baseline; the seven full
 * sections, services from the API and hero imagery land in Sprint 2.
 */
export default function About() {
  return (
    <section className="bg-ink-900 text-hero-text">
      <div className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6 lg:py-24">
        <p className="text-sm font-semibold uppercase tracking-wide text-hero-text-muted">
          Engendrar Soluções Mecânicas
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight lg:text-5xl">
          Projetos que conectam ideias à fabricação.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-hero-text-muted">
          Apoio técnico externo em projeto mecânico, do conceito à documentação
          de fabricação — sob demanda pontual ou recorrente, sem aumento do
          quadro interno.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            to="/seja-cliente"
            className="inline-flex min-h-12 items-center rounded-[var(--radius-sm)] bg-accent px-6 font-semibold text-on-accent transition-colors hover:bg-accent-strong"
          >
            Quero ser cliente
          </Link>
          <Link
            to="/projetos"
            className="inline-flex min-h-12 items-center rounded-[var(--radius-sm)] border-2 border-hero-text px-6 font-semibold text-hero-text transition-colors hover:bg-hero-text hover:text-ink-900"
          >
            Ver projetos
          </Link>
        </div>
      </div>
    </section>
  );
}
