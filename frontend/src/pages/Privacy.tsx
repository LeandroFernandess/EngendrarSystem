import { useEffect, useState } from "react";

/**
 * Privacy policy page (RF-13). The Markdown file in `docs/` is the single
 * source of the text; the server renders it to HTML (Python `markdown`)
 * and exposes it with the published version stamp at /api/privacy-policy/.
 * Publication is conditioned on the DP-08 legal review (see docs/ header).
 */

interface PolicyResponse {
  version: string;
  html: string;
}

export default function Privacy() {
  const [policy, setPolicy] = useState<PolicyResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/privacy-policy/")
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<PolicyResponse>;
      })
      .then((data) => {
        if (!cancelled) setPolicy(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold">Política de Privacidade</h1>
        <p className="mt-3 text-lg text-fg-soft">
          Não foi possível carregar o texto agora. Tente novamente em instantes.
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Política de Privacidade</h1>
      {policy === null ? (
        <p className="mt-3 text-lg text-fg-soft" role="status">
          Carregando…
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-fg-soft">
            Versão {policy.version} — fonte única em{" "}
            <code>docs/politica-de-privacidade.md</code>.
          </p>
          {/* Server-rendered from the repository Markdown (trusted source). */}
          <div
            className="policy-content mt-6"
            dangerouslySetInnerHTML={{ __html: policy.html }}
          />
        </>
      )}
    </section>
  );
}
