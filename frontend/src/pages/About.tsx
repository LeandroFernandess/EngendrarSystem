import { Link } from "react-router";
import ServicesSection from "../components/ServicesSection";

const DIFFERENTIALS = [
  { title: "Soluções personalizadas", text: "Projetos sob medida para cada necessidade." },
  { title: "Segurança e conformidade", text: "Projetos seguindo normas técnicas e NR-12." },
  { title: "Do projeto à fabricação", text: "Acompanhamento completo em todas as etapas." },
  { title: "Inovação e eficiência", text: "Soluções inteligentes que geram resultados reais." },
] as const;

const AUDIENCE = [
  "Indústrias e equipes de manutenção industrial",
  "Fabricantes de equipamentos",
  "Equipes de engenharia",
] as const;

const PRIMARY_CTA_CLASSES =
  "inline-flex min-h-12 items-center rounded-[var(--radius-sm)] bg-accent px-6 font-semibold text-on-accent transition-colors hover:bg-accent-strong";
const SECONDARY_CTA_CLASSES =
  "inline-flex min-h-12 items-center rounded-[var(--radius-sm)] border-2 border-fg px-6 font-semibold transition-colors hover:bg-fg hover:text-bg";
const SECTION_HEADING_CLASSES = "mt-2 max-w-3xl text-3xl font-bold";

/**
 * Home page (RF-02): seven sections in the defined order. The hero is the
 * single orchestrated animation moment; everything is still without
 * `prefers-reduced-motion: reduce` (CSS base).
 */
export default function About() {
  return (
    <>
      {/* 1. Hero */}
      <section className="bg-ink-900 text-hero-text" aria-label="Apresentação Engendrar">
        <div className="mx-auto grid max-w-[var(--container-site)] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div className="hero-enter">
            <p className="text-sm font-semibold uppercase tracking-wide text-hero-text-muted">
              Engendrar Soluções Mecânicas
            </p>
            <h1 className="mt-3 text-4xl font-bold leading-tight lg:text-5xl">
              Projetos que conectam ideias à fabricação.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-hero-text-muted">
              Apoio técnico externo em projeto mecânico, do conceito à
              documentação de fabricação — sob demanda pontual ou recorrente,
              sem aumento do quadro interno.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/seja-cliente" className={PRIMARY_CTA_CLASSES}>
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
          <picture>
            <source
              media="(max-width: 640px)"
              srcSet="/static/hero-mobile.webp"
              width={960}
              height={640}
            />
            <img
              src="/static/hero-desktop.webp"
              width={1536}
              height={1024}
              alt="Projeto mecânico 3D da Engendrar com peças e montagem para fabricação"
              fetchPriority="high"
              className="h-auto w-full rounded-[var(--radius-md)]"
            />
          </picture>
        </div>
      </section>

      {/* 2. Serviços (API com fallback estático) */}
      <ServicesSection />

      {/* 3. Público atendido */}
      <section id="publico" className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
        <h2 className={SECTION_HEADING_CLASSES}>Público atendido</h2>
        <p className="mt-3 max-w-2xl text-fg-soft">
          Apoio técnico externo para quem precisa de capacidade técnica
          dedicada, sem ampliar o quadro interno.
        </p>
        <ul className="mt-6 grid gap-3 md:grid-cols-3">
          {AUDIENCE.map((item) => (
            <li
              key={item}
              className="rounded-[var(--radius-md)] border border-border bg-surface p-5"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>

      {/* 4. Parcerias */}
      <section id="parcerias" className="border-y border-border bg-surface-soft">
        <div className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
          <h2 className={SECTION_HEADING_CLASSES}>Parcerias</h2>
          <p className="mt-3 max-w-2xl text-fg-soft">
            Buscamos parcerias com caldeirarias, metalúrgicas, empresas de
            usinagem e fabricantes de equipamentos para transformar desenho
            em peça fabricada.
          </p>
        </div>
      </section>

      {/* 5. Diferenciais */}
      <section id="diferenciais" className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
        <h2 className={SECTION_HEADING_CLASSES}>Diferenciais</h2>
        <ul className="mt-8 grid gap-6 sm:grid-cols-2">
          {DIFFERENTIALS.map((item) => (
            <li key={item.title} className="rounded-[var(--radius-md)] border border-border bg-surface p-6">
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm text-fg-soft">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 6. Compromisso */}
      <section id="compromisso" className="bg-ink-800 text-hero-text">
        <div className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
          <h2 className={SECTION_HEADING_CLASSES}>Compromisso</h2>
          <p className="mt-3 max-w-3xl text-lg text-hero-text-muted">
            Transformar necessidades técnicas em soluções funcionais,
            organizadas e viáveis para fabricação, integrando projeto,
            produção e manutenção industrial.
          </p>
        </div>
      </section>

      {/* 7. Chamada final */}
      <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/seja-cliente" className={PRIMARY_CTA_CLASSES}>
            Quero ser cliente
          </Link>
          <Link to="/contato" className={SECONDARY_CTA_CLASSES}>
            Falar com a Engendrar
          </Link>
        </div>
      </section>
    </>
  );
}
