import { Link } from "react-router";
import BrandMark from "../components/BrandMark";
import PageHeader from "../components/PageHeader";
import ButtonFace from "../components/ButtonFace";

/**
 * Central técnica (RF-07): "Em desenvolvimento" inside the global layout,
 * with an explanatory sentence and a CTA to /seja-cliente (Contato left the
 * navigation on 2026-12-08).
 */
export default function TechnicalCenter() {
  return (
    <>
      <PageHeader title="Central técnica" />
      <section className="shell technical-center">
        <BrandMark size={120} className="technical-center__mark" />
        <div>
          <p className="scroll-text technical-center__status">
            Em desenvolvimento
          </p>
          <p className="scroll-text technical-center__text">
            O conteúdo técnico da Engendrar — artigos, normas e materiais de
            apoio à fabricação — será publicado em breve nesta área.
          </p>
          <Link
            to="/seja-cliente"
            className="btn-primary technical-center__cta"
          >
            <ButtonFace>Falar com a Engendrar</ButtonFace>
          </Link>
        </div>
      </section>
    </>
  );
}
