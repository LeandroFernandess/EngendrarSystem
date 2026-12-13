/**
 * Public content of the privacy policy (`GET /api/privacy-policy/`).
 *
 * `docs/politica-de-privacidade.md` is the single source of the text. Only the
 * public part is served: the text ends at the `FIM DO CONTEÚDO PÚBLICO`
 * marker, and a draft banner before the first horizontal rule is removed
 * when it exists. The internal appendix after the marker never leaves the
 * server.
 */
import { readFile } from "node:fs/promises";
import { Marked } from "marked";

export const PUBLIC_CONTENT_END = "<!-- FIM DO CONTEÚDO PÚBLICO";
const SEPARATOR = "\n---\n";
const CACHE_MS = 300_000;

/** Encodes every character as a decimal entity, as Python-Markdown did with e-mails. */
const entities = (value: string) => [...value].map((ch) => `&#${ch.codePointAt(0)};`).join("");

const markdown = new Marked({ gfm: true, breaks: false });
markdown.use({
  renderer: {
    link({ href, text }) {
      if (!href.startsWith("mailto:") || href.slice("mailto:".length) !== text) return false;
      return `<a href="${entities(href)}">${entities(text)}</a>`;
    },
  },
});

/** Cuts the public part of the policy source. */
export function publicPolicyContent(source: string): string {
  let content = source.replaceAll("\r\n", "\n");
  if (content.includes(PUBLIC_CONTENT_END)) {
    content = content.split(PUBLIC_CONTENT_END)[0] ?? "";
    const index = content.indexOf(SEPARATOR);
    if (index >= 0) content = content.slice(index + SEPARATOR.length);
  } else {
    const index = content.indexOf(SEPARATOR);
    if (index >= 0) content = content.slice(index + SEPARATOR.length);
  }
  return content;
}

/** Renders the public part of the policy to HTML (tables and fenced code included). */
export function renderPolicy(source: string): string {
  return markdown.parse(publicPolicyContent(source), { async: false });
}

/** Reads and renders the policy, keeping the result for five minutes. */
export class PolicySource {
  private cached: { html: string; expiresAt: number } | null = null;

  constructor(
    private readonly file: string,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /**
   * Returns the rendered HTML.
   *
   * @throws Error - When the file cannot be read; the API answers 500.
   */
  async html(): Promise<string> {
    if (this.cached && this.cached.expiresAt > this.now()) return this.cached.html;
    const html = renderPolicy(await readFile(this.file, "utf8"));
    this.cached = { html, expiresAt: this.now() + CACHE_MS };
    return html;
  }
}
