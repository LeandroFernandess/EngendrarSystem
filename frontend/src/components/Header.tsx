import { Link, NavLink } from "react-router";
import { NAV_ITEMS } from "../app/navItems";
import BrandLockup from "./BrandLockup";
import MobileNav from "./MobileNav";
import ButtonFace from "./ButtonFace";

/**
 * Fixed global header (RF-01): brand, exactly three nav items with
 * aria-current, and the "Solicitar orçamento" CTA to /seja-cliente.
 * Collapses to the accessible MobileNav below 1024 px.
 */
export default function Header() {
  return (
    <header className="site-header">
      <div className="shell site-header__bar">
        <Link
          to="/"
          aria-label="Engendrar Soluções Mecânicas — início"
          className="site-header__brand"
        >
          <BrandLockup />
        </Link>

        <nav aria-label="Navegação principal" className="site-nav">
          <ul className="site-nav__list">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  className="site-nav__link"
                >
                  {item.label}
                  <span className="site-nav__underline" aria-hidden="true" />
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <Link to="/seja-cliente" className="btn-primary site-header__cta">
          <ButtonFace>Solicitar orçamento</ButtonFace>
        </Link>

        <MobileNav />
      </div>
    </header>
  );
}
