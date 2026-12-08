import { useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";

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
      <>
        <PageHeader title="Política de Privacidade" />
        <section className="shell py-14">
          <p className="max-w-[68ch] text-lg text-fg-soft">
            Não foi possível carregar o texto agora. Tente novamente em instantes.
          </p>
        </section>
      </>
    );
  }

  return (
    <>
    <PageHeader title="Política de Privacidade">
      {policy && <span className="text-sm">Versão {policy.version}</span>}
    </PageHeader>
    <section className="shell py-14">
      {policy === null ? (
        <p className="text-lg text-fg-soft" role="status">
          Carregando…
        </p>
      ) : (
        /* Server-rendered from the repository Markdown (trusted source). */
        <div
          className="policy-content max-w-[72ch]"
          dangerouslySetInnerHTML={{ __html: policy.html }}
        />
      )}
    </section>
    </>
  );
}
