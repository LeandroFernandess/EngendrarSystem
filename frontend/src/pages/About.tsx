import { Link } from "react-router";
import AssemblyHero from "../components/hero/AssemblyHero";
import ServicesSection from "../components/ServicesSection";

const DIFFERENTIALS = [
  { title: "Soluções personalizadas", text: "Projetos sob medida para cada necessidade." },
  { title: "Segurança e conformidade", text: "Projetos seguindo normas técnicas e NR-12." },
  { title: "Do projeto à fabricação", text: "Acompanhamento completo em todas as etapas." },
  { title: "Inovação e eficiência", text: "Soluções inteligentes que geram resultados reais." },
] as const;

/** PRD 1.3: who is served and what each one needs. */
const AUDIENCE = [
  {
    title: "Indústrias e equipes de manutenção industrial",
    need: "Gestores e engenheiros que precisam de capacidade técnica externa para tirar melhorias e dispositivos do papel.",
  },
  {
    title: "Fabricantes de equipamentos",
    need: "Projeto, modelagem ou documentação de fabricação para novos equipamentos e revisões.",
  },
  {
    title: "Equipes de engenharia",
    need: "Modelagem e detalhamento sob demanda, em picos de trabalho pontuais ou recorrentes.",
  },
] as const;

const PARTNERS = [
  "Caldeirarias",
  "Metalúrgicas",
  "Empresas de usinagem",
  "Fabricantes de equipamentos",
] as const;

/**
 * Home page (RF-02): seven sections in the defined order. The hero is the
 * single orchestrated animation moment; everything is still with
 * `prefers-reduced-motion: reduce` (CSS base). Each section has its own
 * structure — no repeated card grids (PRD 8.1).
 */
export default function About() {
  return (
    <>
      {/* 1. Hero: slogan + isometric assembly built step by step. */}
      <section className="overflow-hidden bg-bg" aria-label="Apresentação Engendrar">
        <div className="shell grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:py-20">
          <div className="hero-enter">
            <h1 className="max-w-[14ch] font-display text-[2.5rem] font-bold leading-[1.04] tracking-[-0.01em] sm:text-[3.25rem] lg:text-[3.75rem]">
              Projetos que conectam ideias à fabricação.
            </h1>
            <p className="brand-rule mt-7 max-w-xl text-base leading-relaxed text-fg-soft sm:text-lg">
              Apoio técnico externo em projeto mecânico, do conceito à
              documentação de fabricação — sob demanda pontual ou recorrente,
              sem aumento do quadro interno.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/seja-cliente" className="btn-primary">
                Quero ser cliente
              </Link>
              <Link to="/projetos" className="btn-outline">
                Ver projetos
              </Link>
            </div>
          </div>
          <AssemblyHero />
        </div>
      </section>

      {/* 2. Services (API with static fallback) */}
      <ServicesSection />

      {/* 3. Target audience */}
      <section id="publico" className="shell section">
        <div className="grid gap-12 lg:grid-cols-[5fr_7fr] lg:gap-20">
          <div className="lg:sticky lg:top-[calc(var(--spacing-header)+3rem)] lg:self-start">
            <h2 className="scroll-text section-title">Público atendido</h2>
            <p className="scroll-text lede">
              Apoio técnico externo para quem precisa de capacidade técnica
              dedicada, sem ampliar o quadro interno.
            </p>
          </div>
          <ul className="space-y-12">
            {AUDIENCE.map((item) => (
              <li key={item.title}>
                <h3 className="scroll-text font-display text-2xl font-bold leading-tight lg:text-[1.75rem]">
                  {item.title}
                </h3>
                <p className="scroll-text mt-3 max-w-lg text-[1.0625rem] leading-relaxed text-fg-soft">
                  {item.need}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. Partnerships */}
      <section id="parcerias" className="border-y border-border bg-surface-soft">
        <div className="shell section grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-20">
          <div>
            <h2 className="scroll-text section-title">Parcerias</h2>
            <p className="scroll-text lede">
              Buscamos parceiros de fabricação para transformar desenho em peça
              fabricada. Você recebe modelagem, detalhamento e lista de
              materiais prontos para produzir.
            </p>
            <Link to="/seja-cliente" className="btn-outline mt-8">
              Propor uma parceria
            </Link>
          </div>
          <ul aria-label="Perfis de parceiros" className="border-t border-fg/80">
            {PARTNERS.map((partner) => (
              <li
                key={partner}
                className="scroll-text border-b border-border py-4 font-display text-[1.75rem] font-bold leading-tight sm:text-4xl"
              >
                {partner}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Differentials */}
      <section id="diferenciais" className="shell section">
        <h2 className="scroll-text section-title">Diferenciais</h2>
        <ul className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {DIFFERENTIALS.map((item) => (
            <li key={item.title} className="scroll-text brand-rule">
              <h3 className="font-display text-xl font-bold leading-snug">{item.title}</h3>
              <p className="mt-3 leading-relaxed text-fg-soft">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 6. Commitment */}
      <section id="compromisso" className="on-dark bg-ink-800 text-hero-text">
        <div className="shell section grid gap-8 lg:grid-cols-[1fr_3fr] lg:gap-16">
          <h2 className="scroll-text font-display text-2xl font-bold text-hero-text-muted">Compromisso</h2>
          <p className="scroll-text max-w-4xl font-display text-[1.75rem] font-bold leading-[1.2] sm:text-4xl lg:text-[2.75rem]">
            Transformar necessidades técnicas em soluções funcionais,
            organizadas e viáveis para fabricação, integrando projeto,
            produção e manutenção industrial.
          </p>
        </div>
      </section>

      {/* 7. Final call to action */}
      <section className="shell section">
        <div className="rounded-[var(--radius-md)] bg-accent px-6 py-12 text-on-accent sm:px-12 lg:flex lg:items-end lg:justify-between lg:gap-12 lg:py-16">
          <h2 className="scroll-text max-w-[18ch] font-display text-3xl font-bold leading-tight lg:text-[2.75rem]">
            Qual peça, máquina ou estrutura você precisa projetar?
          </h2>
          <div className="mt-8 flex flex-wrap gap-3 lg:mt-0 lg:shrink-0">
            <Link to="/seja-cliente" className="btn-dark">
              Quero ser cliente
            </Link>
            {/* Contato left the navigation: direct conversation goes through WhatsApp. */}
            <a href="/api/whatsapp/?origem=geral" className="btn-outline">
              Falar com a Engendrar
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
