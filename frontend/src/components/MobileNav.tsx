import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router";
import { NAV_ITEMS } from "../app/navItems";
import { useFocusTrap } from "../hooks/useFocusTrap";
import ButtonFace from "./ButtonFace";

/**
 * Collapsible navigation for screens < 1024 px (RF-01, RNF-04):
 * button with aria-expanded, focus moves to the first link when opened,
 * focus is trapped while open, Esc closes and returns focus to the button,
 * and the menu closes on route change.
 */
export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  useFocusTrap(open, panelRef, close);

  useEffect(() => {
    if (!open || !panelRef.current) return;
    panelRef.current
      .querySelector<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      ?.focus();
  }, [open]);

  return (
    <div className="mobile-nav">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="menu-mobile"
        className="press mobile-nav__toggle"
      >
        <svg
          className="burger"
          viewBox="0 0 24 24"
          width="24"
          height="24"
          aria-hidden="true"
          focusable="false"
        >
          <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line className="burger-top" x1="4" y1="6" x2="20" y2="6" />
            <line className="burger-mid" x1="4" y1="12" x2="20" y2="12" />
            <line className="burger-bot" x1="4" y1="18" x2="20" y2="18" />
          </g>
        </svg>
        Menu
      </button>

      {open && (
        <div id="menu-mobile" ref={panelRef} className="mobile-nav__panel">
          <nav aria-label="Navegação principal">
            <ul className="mobile-nav__list">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={() => setOpen(false)}
                    className="mobile-nav__link"
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <Link
            to="/seja-cliente"
            onClick={() => setOpen(false)}
            className="btn-primary mobile-nav__cta"
          >
            <ButtonFace>Solicitar orçamento</ButtonFace>
          </Link>
        </div>
      )}
    </div>
  );
}
