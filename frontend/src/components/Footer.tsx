import { Link } from "react-router";
import BrandLockup from "./BrandLockup";

/**
 * Global footer (RF-01): company registration data, matrix/coverage note
 * (DP-17), privacy policy and portfolio LinkedIn link. White version of the
 * official symbol on the dark band.
 */
export default function Footer() {
  return (
    <footer className="on-dark bg-ink-900 text-hero-text">
      <div className="shell grid gap-10 py-14 md:grid-cols-[auto_1fr] md:items-end md:gap-16">
        <BrandLockup size="lg" />

        <div className="flex flex-col gap-6 text-sm md:items-end md:text-right">
          <nav aria-label="Links do rodapé">
            <ul className="flex items-center gap-6">
              <li>
                <Link
                  to="/politica-de-privacidade"
                  className="text-link inline-flex min-h-11 items-center"
                >
                  Política de Privacidade
                </Link>
              </li>
              <li>
                <a
                  href="https://www.linkedin.com/in/rhenan-ferreira-201b4b148"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn de Rhenan Ferreira"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)] text-hero-text-muted transition-colors hover:text-hero-text"
                >
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
                    <path
                      fill="currentColor"
                      d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z"
                    />
                  </svg>
                </a>
              </li>
            </ul>
          </nav>
          <div className="space-y-1 text-hero-text-muted">
            <p>
              Engendrar Soluções Mecânicas Ltda —{" "}
              <span translate="no">CNPJ 70.166.313/0001-08</span>
            </p>
            <p>Matriz em Cataguases/MG — atendimento em Contagem e região</p>
            <p>© {new Date().getFullYear()} Engendrar. Todos os direitos reservados.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
