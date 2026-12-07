import { Link } from "react-router";

/**
 * "Seja um cliente" (RF-10). Sprint 1 ships the route; the lead form with
 * LGPD consent, Admin management and e-mail notification arrive in
 * Sprints 5-6.
 */
export default function BecomeClient() {
  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Seja um cliente</h1>
      <p className="mt-3 max-w-xl text-lg text-fg-soft">
        O formulário de solicitação chega na Sprint 6. Enquanto isso, fale
        com a gente pelo canal de contato.
      </p>
      <Link
        to="/contato"
        className="mt-6 inline-flex min-h-12 items-center rounded-[var(--radius-sm)] bg-accent px-6 font-semibold text-on-accent transition-colors hover:bg-accent-strong"
      >
        Ir para o contato
      </Link>
    </section>
  );
}
