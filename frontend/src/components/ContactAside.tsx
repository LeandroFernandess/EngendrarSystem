import WhatsAppIcon from "./WhatsAppIcon";
import ButtonFace from "./ButtonFace";
import { WHATSAPP_LINK } from "../lib/whatsapp";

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
    <aside className="contact-aside">
      <div className="on-dark contact-aside__panel">
        <h2 className="contact-aside__title">Prefere conversar agora?</h2>
        <p className="contact-aside__text">
          Conte sua demanda pelo WhatsApp e siga a conversa por lá.
        </p>
        <a
          href={`/api/whatsapp/?origem=${origin}`}
          {...WHATSAPP_LINK}
          className="btn-whatsapp contact-aside__cta"
        >
          <ButtonFace icon={<WhatsAppIcon size={20} />}>
            Conversar pelo WhatsApp
          </ButtonFace>
        </a>
      </div>
    </aside>
  );
}
