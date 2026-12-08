import { useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import Footer from "../components/Footer";
import Header from "../components/Header";
import WhatsAppButton from "../components/WhatsAppButton";
import { routeFromLegacyHash } from "../lib/legacyAnchors";
import { animate } from "../lib/motion";

/** First path segment: /projetos and /projetos/:slug are the same page. */
function routeGroup(pathname: string): string {
  return pathname.split("/")[1] ?? "";
}

/**
 * Global layout (RF-01): skip link, fixed header, <main> focus target and
 * footer. Redirects legacy portfolio anchors and moves focus to <main> on
 * route changes (not on the initial load, so the first Tab reaches the
 * skip link).
 */
export default function Layout() {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const isFirstRender = useRef(true);
  const group = routeGroup(pathname);
  const lastGroup = useRef(group);

  // Legacy anchors from the static portfolio (#contact, #projects, ...).
  useEffect(() => {
    if (hash) {
      const target = routeFromLegacyHash(hash);
      if (target !== null) {
        navigate(target, { replace: true });
      }
    }
  }, [hash, navigate]);

  // Move focus to <main> on route change (visible focus stays on controls).
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    mainRef.current?.focus();
  }, [pathname]);

  // Page change: start at the top and fade the new page in (prevents a
  // jarring swap). Skipped on the initial load so the hero (LCP) is
  // never animated, and inside a page (/projetos ↔ /projetos/:slug).
  useEffect(() => {
    if (lastGroup.current === group) return;
    lastGroup.current = group;
    if (!hash && window.scrollY > 0)
      window.scrollTo({ top: 0, behavior: "instant" });
    void animate(
      mainRef.current,
      [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 260 },
    );
  }, [group, hash]);

  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <Header />
      {/* Content + WhatsApp dock: the dock is sticky inside this wrapper, so
          the floating button never goes past the footer (2026-12-08). */}
      <div>
        <main
          id="conteudo"
          ref={mainRef}
          tabIndex={-1}
          className="min-h-[calc(100vh-var(--spacing-header))] pt-[var(--spacing-header)]"
        >
          <Outlet />
        </main>
        {/* /seja-cliente already has its own WhatsApp panel: one is enough. */}
        {pathname !== "/seja-cliente" && (
          <div className="whatsapp-dock">
            <WhatsAppButton />
          </div>
        )}
      </div>
      <Footer />
    </>
  );
}
