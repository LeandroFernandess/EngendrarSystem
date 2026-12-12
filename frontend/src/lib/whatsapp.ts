/** Id of the hidden note, rendered once by the layout, that WhatsApp links point to. */
export const NEW_TAB_NOTE_ID = "whatsapp-new-tab";

/**
 * Attributes of every WhatsApp link (RF-09): the conversation opens in a new
 * tab, so WhatsApp Web on desktop does not replace the site (and a form draft
 * in progress stays on screen). `noopener` keeps the new tab from reaching
 * this one; the description tells screen reader users about the new tab
 * without changing the link's name.
 */
export const WHATSAPP_LINK = {
  target: "_blank",
  rel: "noopener",
  "aria-describedby": NEW_TAB_NOTE_ID,
} as const;
