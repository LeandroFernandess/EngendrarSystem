import { Link } from "react-router";
import ButtonFace from "../components/ButtonFace";
import HeroImage from "../components/HeroImage";
import ServicesSection from "../components/ServicesSection";

const DIFFERENTIALS = [
  {
    title: "Soluções personalizadas",
    text: "Projetos sob medida para cada necessidade.",
  },
  {
    title: "Segurança e conformidade",
    text: "Projetos seguindo normas técnicas e NR-12.",
  },
  {
    title: "Do projeto à fabricação",
    text: "Acompanhamento completo em todas as etapas.",
  },
  {
    title: "Inovação e eficiência",
    text: "Soluções inteligentes que geram resultados reais.",
  },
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
 * Home page, "Início" in the navigation (RF-02): seven sections in the
 * defined order. The hero has the photo as background and the text entrance is
 * its single orchestrated animation moment; everything is still with
 * `prefers-reduced-motion: reduce` (CSS base). Each section has its own
 * structure — no repeated card grids (PRD 8.1).
 */
export default function Home() {
  return (
    <>
      {/* 1. Hero: photo background, slogan and the two calls to action. */}
      <section
        className="on-dark home-hero"
        aria-label="Apresentação Engendrar"
      >
        <HeroImage />
        <div className="shell home-hero__content">
          <div className="hero-enter home-hero__copy">
            <h1 className="home-hero__title">
              Projetos que conectam ideias à fabricação.
            </h1>
            <p className="brand-rule home-hero__lede">
              Apoio técnico externo em projeto mecânico, do conceito à
              documentação de fabricação — sob demanda pontual ou recorrente,
              sem aumento do quadro interno.
            </p>
            <div className="home-hero__actions">
              <Link to="/seja-cliente" className="btn-primary">
                <ButtonFace>Quero ser cliente</ButtonFace>
              </Link>
              <Link to="/projetos" className="btn-outline">
                <ButtonFace>Ver projetos</ButtonFace>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Services (API with static fallback) */}
      <ServicesSection />

      {/* 3. Target audience */}
      <section id="publico" className="shell section">
        <div className="audience">
          <div className="audience__intro">
            <h2 className="scroll-text section-title">Público atendido</h2>
            <p className="scroll-text lede">
              Apoio técnico externo para quem precisa de capacidade técnica
              dedicada, sem ampliar o quadro interno.
            </p>
          </div>
          <ul className="audience__list">
            {AUDIENCE.map((item) => (
              <li key={item.title}>
                <h3 className="scroll-text audience__name">{item.title}</h3>
                <p className="scroll-text audience__need">{item.need}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. Partnerships */}
      <section id="parcerias" className="partners">
        <div className="shell section partners__grid">
          <div>
            <h2 className="scroll-text section-title">Parcerias</h2>
            <p className="scroll-text lede">
              Buscamos parceiros de fabricação para transformar desenho em peça
              fabricada. Você recebe modelagem, detalhamento e lista de
              materiais prontos para produzir.
            </p>
            <Link to="/seja-cliente" className="btn-outline partners__cta">
              <ButtonFace>Propor uma parceria</ButtonFace>
            </Link>
          </div>
          <ul aria-label="Perfis de parceiros" className="partners__list">
            {PARTNERS.map((partner) => (
              <li key={partner} className="scroll-text partners__item">
                {partner}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Differentials */}
      <section id="diferenciais" className="shell section">
        <h2 className="scroll-text section-title">Diferenciais</h2>
        <ul className="differentials">
          {DIFFERENTIALS.map((item) => (
            <li key={item.title} className="scroll-text brand-rule">
              <h3 className="differentials__title">{item.title}</h3>
              <p className="differentials__text">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 6. Commitment */}
      <section id="compromisso" className="on-dark commitment">
        <div className="shell section commitment__grid">
          <h2 className="scroll-text commitment__label">Compromisso</h2>
          <p className="scroll-text commitment__statement">
            Transformar necessidades técnicas em soluções funcionais,
            organizadas e viáveis para fabricação, integrando projeto, produção
            e manutenção industrial.
          </p>
        </div>
      </section>

      {/* 7. Final call to action */}
      <section className="shell section">
        <div className="on-accent final-cta">
          <h2 className="scroll-text final-cta__title">
            Qual peça, máquina ou estrutura você precisa projetar?
          </h2>
          <div className="final-cta__actions">
            <Link to="/seja-cliente" className="btn-dark">
              <ButtonFace>Quero ser cliente</ButtonFace>
            </Link>
            {/* Contato left the navigation: direct conversation goes through WhatsApp. */}
            <a href="/api/whatsapp/?origem=geral" className="btn-outline">
              <ButtonFace>Falar com a Engendrar</ButtonFace>
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
