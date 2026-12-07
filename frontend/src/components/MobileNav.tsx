import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Link, NavLink } from "react-router";
import { NAV_ITEMS } from "../app/navItems";

const ACTIVE_CLASSES = "font-semibold text-fg underline decoration-2 underline-offset-4";
const INACTIVE_CLASSES = "text-fg-soft";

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
        className="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-[var(--radius-sm)] text-sm font-semibold"
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          {open ? (
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" />
          ) : (
            <path d="M3 6h18M3 12h18M3 18h18" fill="none" stroke="currentColor" strokeWidth="2" />
          )}
        </svg>
        Menu
      </button>

      {open && (
        <div
          id="menu-mobile"
          ref={panelRef}
          onKeyDown={handleKeyDown}
          className="fixed inset-x-0 top-[var(--spacing-header)] bottom-0 z-30 overflow-y-auto border-b border-border bg-bg px-4 py-6"
        >
          <nav aria-label="Navegação principal">
            <ul className="flex flex-col gap-2">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `block min-h-12 rounded-[var(--radius-sm)] px-3 py-3 text-base ${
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
            className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-[var(--radius-sm)] bg-accent px-5 text-base font-semibold text-on-accent"
          >
            Solicitar orçamento
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
              <path d="M5 12h14M13 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </Link>
        </div>
      )}
    </div>
  );
}
