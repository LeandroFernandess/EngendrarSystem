import { Link, NavLink } from "react-router";
import { NAV_ITEMS } from "../app/navItems";
import BrandLockup from "./BrandLockup";
import MobileNav from "./MobileNav";

const BASE_CLASSES =
  "relative inline-flex min-h-11 items-center px-1 text-[0.9375rem] after:absolute after:inset-x-1 after:bottom-1.5 after:h-0.5 after:origin-left after:rounded-full after:bg-fg after:transition-transform after:duration-200 after:ease-out";
const ACTIVE_CLASSES = `${BASE_CLASSES} font-semibold text-fg after:scale-x-100`;
const INACTIVE_CLASSES = `${BASE_CLASSES} text-fg-soft transition-colors hover:text-fg after:scale-x-0 hover:after:scale-x-100`;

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
    <header className="fixed inset-x-0 top-0 z-40 h-[var(--spacing-header)] border-b border-border bg-bg/90 backdrop-blur-md">
      <div className="shell flex h-full items-center justify-between gap-6">
        <Link to="/" aria-label="Engendrar Soluções Mecânicas — início" className="text-ink-900">
          <BrandLockup />
        </Link>

        <nav aria-label="Navegação principal" className="hidden lg:block">
          <ul className="flex items-center gap-5 xl:gap-7">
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
          className="btn-primary hidden text-sm lg:inline-flex"
        >
          Solicitar orçamento
        </Link>

        <MobileNav />
      </div>
    </header>
  );
}
