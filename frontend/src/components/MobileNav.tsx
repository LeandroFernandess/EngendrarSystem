import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { Link, NavLink } from "react-router";
import { NAV_ITEMS } from "../app/navItems";

const ACTIVE_CLASSES = "bg-surface font-semibold text-fg border-l-2 border-fg";
const INACTIVE_CLASSES = "text-fg-soft border-l-2 border-transparent hover:bg-surface hover:text-fg";

function focusableElements(panel: HTMLElement): HTMLElement[] {
  return Array.from(
    panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  );
}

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

  // Focus the first link when the menu opens.
  useEffect(() => {
    if (open && panelRef.current) {
      focusableElements(panelRef.current)[0]?.focus();
    }
  }, [open]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      buttonRef.current?.focus();
      return;
    }
    if (event.key !== "Tab" || !panelRef.current) return;

    const focusables = focusableElements(panelRef.current);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="menu-mobile"
        className="press inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-[var(--radius-sm)] text-sm font-semibold"
      >
        <svg className="burger" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line className="burger-top" x1="4" y1="6" x2="20" y2="6" />
            <line className="burger-mid" x1="4" y1="12" x2="20" y2="12" />
            <line className="burger-bot" x1="4" y1="18" x2="20" y2="18" />
          </g>
        </svg>
        Menu
      </button>

      {open && (
        <div
          id="menu-mobile"
          ref={panelRef}
          onKeyDown={handleKeyDown}
          className="mobile-panel fixed inset-x-0 top-[var(--spacing-header)] bottom-0 z-30 overflow-y-auto border-t border-border bg-bg px-4 py-6"
        >
          <nav aria-label="Navegação principal">
            <ul className="flex flex-col gap-2">
              {NAV_ITEMS.map((item, index) => (
                <li key={item.to} style={{ "--i": index } as CSSProperties}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `block min-h-12 rounded-r-[var(--radius-sm)] px-4 py-3 text-lg transition-colors ${
                        isActive ? ACTIVE_CLASSES : INACTIVE_CLASSES
                      }`
                    }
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
            className="btn-primary mt-6 w-full text-base"
          >
            Solicitar orçamento
          </Link>
        </div>
      )}
    </div>
  );
}
