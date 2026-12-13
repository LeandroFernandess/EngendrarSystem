/**
 * Script and stylesheet tags of the SPA entry (D-02).
 *
 * Two modes:
 * - **build**: reads `frontend/dist/.vite/manifest.json` and emits the
 *   hashed assets under `/static/`;
 * - **dev** (`VITE_DEV_MODE` outside production): emits the Vite dev server
 *   scripts (HMR), preceded by the React Refresh preamble the plugin cannot
 *   inject into HTML it does not serve, signed with the CSP nonce.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const ENTRY = "index.html";

interface ManifestChunk {
  file: string;
  css?: string[];
  imports?: string[];
}

type Manifest = Record<string, ManifestChunk>;

const staticUrl = (file: string) => `/static/${file}`;

/** Renders the modulepreload, stylesheet and script tags of a Vite manifest entry. */
export function renderManifestAssets(manifest: Manifest): string {
  const entry = manifest[ENTRY];
  if (!entry) return `<!-- vite manifest: no "${ENTRY}" entry -->`;

  const cssFiles = [...(entry.css ?? [])];
  const chunks: ManifestChunk[] = [];
  const visit = (key: string) => {
    const chunk = manifest[key];
    if (!chunk || chunks.some((seen) => seen.file === chunk.file)) return;
    chunks.push(chunk);
    cssFiles.push(...(chunk.css ?? []));
    (chunk.imports ?? []).forEach(visit);
  };
  (entry.imports ?? []).forEach(visit);

  const tags = [
    ...chunks.map((chunk) => `<link rel="modulepreload" href="${staticUrl(chunk.file)}">`),
    ...[...new Set(cssFiles)].map((css) => `<link rel="stylesheet" href="${staticUrl(css)}">`),
    `<script type="module" src="${staticUrl(entry.file)}"></script>`,
  ];
  return tags.join("\n");
}

/** Renders the Vite dev server scripts, preceded by the React Refresh preamble. */
export function renderDevServerAssets(base: string, nonce: string): string {
  const nonceAttr = nonce ? ` nonce="${nonce}"` : "";
  const nonceMeta = nonce ? `<meta property="csp-nonce" nonce="${nonce}">\n` : "";
  return (
    `${nonceMeta}` +
    `<script type="module"${nonceAttr}>\n` +
    `import RefreshRuntime from "${base}/@react-refresh";\n` +
    "RefreshRuntime.injectIntoGlobalHook(window);\n" +
    "window.$RefreshReg$ = () => {};\n" +
    "window.$RefreshSig$ = () => (type) => type;\n" +
    "window.__vite_plugin_react_preamble_installed__ = true;\n" +
    "</script>\n" +
    `<script type="module" src="${base}/@vite/client"></script>\n` +
    `<script type="module" src="${base}/src/main.tsx"></script>`
  );
}

/**
 * Renders the entry tags for the current mode.
 *
 * The build manifest is read on every call so a rebuilt frontend is picked
 * up without restarting; it is a small file.
 */
export function viteAssets(options: {
  devMode: boolean;
  devServerUrl: string;
  distDir: string;
  nonce: string;
}): string {
  if (options.devMode) return renderDevServerAssets(options.devServerUrl, options.nonce);
  const manifestPath = path.join(options.distDir, ".vite", "manifest.json");
  if (!existsSync(manifestPath)) {
    return "<!-- vite build not found: run `npm run build:web` -->";
  }
  return renderManifestAssets(JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest);
}
