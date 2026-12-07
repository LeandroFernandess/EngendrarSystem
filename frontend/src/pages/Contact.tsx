import { Link } from "react-router";

/**
 * Contact page (RF-08, RF-09). Sprint 1 ships the route; the e-mail form
 * and the WhatsApp redirect button arrive in Sprint 5.
 */
export default function Contact() {
  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Contato</h1>
      <p className="mt-3 max-w-xl text-lg text-fg-soft">
        Formulário de e-mail e botão de WhatsApp chegam na Sprint 5.
      </p>
      <Link
        to="/seja-cliente"
        className="mt-6 inline-flex min-h-12 items-center rounded-[var(--radius-sm)] border-2 border-fg px-6 font-semibold"
      >
        Quero ser cliente
      </Link>
    </section>
  );
}
