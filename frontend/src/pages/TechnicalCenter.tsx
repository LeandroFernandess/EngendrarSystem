import { Link } from "react-router";

/**
 * Central técnica (RF-07): "Em desenvolvimento" inside the global layout,
 * with an explanatory sentence and a CTA to /contato.
 */
export default function TechnicalCenter() {
  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Central técnica</h1>
      <p className="mt-3 text-2xl font-semibold">Em desenvolvimento</p>
      <p className="mt-3 max-w-xl text-lg text-fg-soft">
        O conteúdo técnico da Engendrar — artigos, normas e materiais de apoio
        à fabricação — será publicado em breve nesta área.
      </p>
      <Link
        to="/contato"
        className="mt-6 inline-flex min-h-12 items-center rounded-[var(--radius-sm)] bg-accent px-6 font-semibold text-on-accent transition-colors hover:bg-accent-strong"
      >
        Falar com a Engendrar
      </Link>
    </section>
  );
}
