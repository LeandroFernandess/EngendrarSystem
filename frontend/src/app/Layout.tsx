import { useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import Footer from "../components/Footer";
import Header from "../components/Header";
import WhatsAppButton from "../components/WhatsAppButton";
import { routeFromLegacyHash } from "../lib/legacyAnchors";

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

  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <Header />
      <main
        id="conteudo"
        ref={mainRef}
        tabIndex={-1}
        className="min-h-[calc(100vh-var(--spacing-header))] pt-[var(--spacing-header)]"
      >
        <Outlet />
      </main>
      <Footer />
      {/* RF-01/RF-09: floating WhatsApp CTA on every route (server-side redirect). */}
      <WhatsAppButton />
    </>
  );
}
