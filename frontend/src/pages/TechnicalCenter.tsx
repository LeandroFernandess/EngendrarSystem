import { Link } from "react-router";
import BrandMark from "../components/BrandMark";
import PageHeader from "../components/PageHeader";

/**
 * Central técnica (RF-07): "Em desenvolvimento" inside the global layout,
 * with an explanatory sentence and a CTA to /seja-cliente (Contato left the
 * navigation on 2026-12-08).
 */
export default function TechnicalCenter() {
  return (
    <>
      <PageHeader title="Central técnica" />
      <section className="shell grid gap-10 py-14 md:grid-cols-[auto_1fr] md:items-center md:gap-14 lg:py-24">
        <BrandMark size={120} className="text-border" />
        <div>
          <p className="scroll-text font-display text-3xl font-bold">Em desenvolvimento</p>
          <p className="scroll-text mt-3 max-w-xl text-lg leading-relaxed text-fg-soft">
            O conteúdo técnico da Engendrar — artigos, normas e materiais de apoio
            à fabricação — será publicado em breve nesta área.
          </p>
          <Link to="/seja-cliente" className="btn-primary mt-8">
            Falar com a Engendrar
          </Link>
        </div>
      </section>
    </>
  );
}
