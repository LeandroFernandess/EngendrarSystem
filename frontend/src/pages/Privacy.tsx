/**
 * Privacy policy page (RF-13). Sprint 1 ships the route; the full policy
 * rendered from docs/politica-de-privacidade.md arrives in Sprint 6
 * (publication depends on DP-08 legal review).
 */
export default function Privacy() {
  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Política de Privacidade</h1>
      <p className="mt-3 max-w-xl text-lg text-fg-soft">
        O texto completo da política de privacidade é publicado na Sprint 6.
      </p>
    </section>
  );
}
