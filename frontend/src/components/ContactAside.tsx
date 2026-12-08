import WhatsAppIcon from "./WhatsAppIcon";

/**
 * Side panel for the contact and lead pages: the inline WhatsApp button
 * required by RF-08/RF-10 (server-side redirect — the number is never in the
 * HTML). On mobile it comes before the form, so the WhatsApp path is not
 * buried under a long form (journey J2). Response time and region are not
 * repeated here: the lede and the footer already state them.
 */
export default function ContactAside({
  origin,
}: {
  origin: "contato" | "seja-cliente";
}) {
  return (
    <aside className="order-first lg:order-none lg:sticky lg:top-[calc(var(--spacing-header)+2rem)] lg:self-start">
      <div className="on-dark rounded-[var(--radius-md)] bg-ink-900 p-6 text-hero-text lg:p-7">
        <h2 className="font-display text-2xl font-bold leading-tight">
          Prefere conversar agora?
        </h2>
        <p className="mt-3 text-hero-text-muted">
          Conte sua demanda pelo WhatsApp e siga a conversa por lá.
        </p>
        <a
          href={`/api/whatsapp/?origem=${origin}`}
          className="btn-whatsapp mt-6 w-full"
        >
          <WhatsAppIcon size={20} />
          Conversar pelo WhatsApp
        </a>
      </div>
    </aside>
  );
}
