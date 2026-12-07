import { Link, NavLink } from "react-router";
import { NAV_ITEMS } from "../app/navItems";
import MobileNav from "./MobileNav";

const ACTIVE_CLASSES = "font-semibold text-fg underline decoration-2 underline-offset-4";
const INACTIVE_CLASSES = "text-fg-soft transition-colors hover:text-fg";

function navLinkClasses({ isActive }: { isActive: boolean }): string {
  return isActive ? ACTIVE_CLASSES : INACTIVE_CLASSES;
}

/**
 * Fixed global header (RF-01): brand, exactly five nav items with
 * aria-current, and the "Solicitar orçamento" CTA to /seja-cliente.
 * Collapses to the accessible MobileNav below 1024 px.
 */
export default function Header() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 h-[var(--spacing-header)] border-b border-border bg-bg">
      <div className="mx-auto flex h-full max-w-[var(--container-site)] items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          aria-label="Engendrar Soluções Mecânicas — início"
          className="flex flex-col leading-tight"
        >
          {/* Espaço no primeiro span: o texto visível precisa ser substring
              do aria-label (guideline label-content-name-mismatch). */}
          <span className="text-lg font-bold tracking-tight">Engendrar&nbsp;</span>
          <span className="text-xs font-medium text-fg-soft">Soluções Mecânicas</span>
        </Link>

        <nav aria-label="Navegação principal" className="hidden lg:block">
          <ul className="flex items-center gap-6">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === "/"} className={navLinkClasses}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <Link
          to="/seja-cliente"
          className="hidden min-h-12 items-center gap-2 rounded-[var(--radius-sm)] bg-accent px-5 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-strong lg:inline-flex"
        >
          Solicitar orçamento
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="M5 12h14M13 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </Link>

        <MobileNav />
      </div>
    </header>
  );
}
