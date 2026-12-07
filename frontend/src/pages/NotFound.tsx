import { Link } from "react-router";

/**
 * 404 page (RF-01): served with HTTP 404 by Django (spa_not_found) and
 * matched by the catch-all route in client-side navigation.
 */
export default function NotFound() {
  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Página não encontrada</h1>
      <p className="mt-3 max-w-xl text-lg text-fg-soft">
        O endereço acessado não existe ou foi movido.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-12 items-center rounded-[var(--radius-sm)] bg-accent px-6 font-semibold text-on-accent transition-colors hover:bg-accent-strong"
      >
        Voltar para a página inicial
      </Link>
    </section>
  );
}
