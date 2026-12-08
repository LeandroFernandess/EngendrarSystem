import { Link } from "react-router";
import BrandMark from "../components/BrandMark";

/**
 * 404 page (RF-01): served with HTTP 404 by Django (spa_not_found) and
 * matched by the catch-all route in client-side navigation.
 */
export default function NotFound() {
  return (
    <section className="shell grid min-h-[60vh] place-items-center py-20 text-center">
      <div className="flex flex-col items-center">
        <BrandMark size={88} className="text-border" />
        <h1 className="mt-8 font-display text-4xl font-bold">Página não encontrada</h1>
        <p className="mt-3 max-w-md text-lg text-fg-soft">
          O endereço acessado não existe ou foi movido.
        </p>
        <Link to="/" className="btn-primary mt-8">
          Voltar para a página inicial
        </Link>
      </div>
    </section>
  );
}
