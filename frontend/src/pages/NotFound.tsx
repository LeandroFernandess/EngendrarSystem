import { Link } from "react-router";
import BrandMark from "../components/BrandMark";
import ButtonFace from "../components/ButtonFace";

/**
 * 404 page (RF-01): served with HTTP 404 by Django (spa_not_found) and
 * matched by the catch-all route in client-side navigation.
 */
export default function NotFound() {
  return (
    <section className="shell not-found">
      <div className="not-found__body">
        <BrandMark size={88} className="not-found__mark" />
        <h1 className="not-found__title">Página não encontrada</h1>
        <p className="not-found__text">
          O endereço acessado não existe ou foi movido.
        </p>
        <Link to="/" className="btn-primary not-found__cta">
          <ButtonFace>Voltar para a página inicial</ButtonFace>
        </Link>
      </div>
    </section>
  );
}
