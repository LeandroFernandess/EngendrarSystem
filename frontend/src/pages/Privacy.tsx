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

/**
 * Privacy policy page (RF-13): loads the server-rendered policy and its
 * version.
 */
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
        <section className="shell privacy">
          <p className="privacy__message">
            Não foi possível carregar o texto agora. Tente novamente em
            instantes.
          </p>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Política de Privacidade">
        {policy && (
          <span className="privacy__version">Versão {policy.version}</span>
        )}
      </PageHeader>
      <section className="shell privacy">
        {policy === null ? (
          <p className="privacy__loading" role="status">
            Carregando…
          </p>
        ) : (
          /* Server-rendered from the repository Markdown (trusted source). */
          <div
            className="policy-content"
            dangerouslySetInnerHTML={{ __html: policy.html }}
          />
        )}
      </section>
    </>
  );
}
