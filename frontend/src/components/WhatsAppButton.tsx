import WhatsAppIcon from "./WhatsAppIcon";

/**
 * Floating WhatsApp button (RF-01, RF-09), in the app's green. It lives in a
 * zero-height sticky dock at the end of the page content (see Layout), so it
 * follows the viewport and stops just above the footer instead of covering
 * it — no scroll listener. Points to the server-side redirect: the number is
 * never in the HTML.
 */
export default function WhatsAppButton() {
  return (
    <a
      href="/api/whatsapp/?origem=geral"
      className="whatsapp-float"
      aria-label="Conversar pelo WhatsApp"
    >
      <WhatsAppIcon size={28} />
    </a>
  );
}
