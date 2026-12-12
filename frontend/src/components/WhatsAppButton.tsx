import ButtonFace from "./ButtonFace";
import { WHATSAPP_LINK } from "../lib/whatsapp";
import WhatsAppIcon from "./WhatsAppIcon";

/**
 * Floating WhatsApp button (RF-01, RF-09), in the app's green. It lives in a
 * sticky dock at the end of the page content (see Layout), so it follows the
 * viewport and stops just above the footer instead of covering it — no scroll
 * listener — and the dock reserves its height, so at the end of a page the
 * button rests below the last block. The hover is the same as the other
 * buttons' (RF-14). Points to the server-side redirect: the number is never
 * in the HTML. Opens in a new tab, like every WhatsApp link.
 */
export default function WhatsAppButton() {
  return (
    <a
      href="/api/whatsapp/?origem=geral"
      {...WHATSAPP_LINK}
      className="whatsapp-float"
      aria-label="Conversar pelo WhatsApp"
    >
      <ButtonFace icon={<WhatsAppIcon size={28} />} />
    </a>
  );
}
