import { useEffect, useRef } from "react";
import { useLocation, useNavigate, useOutlet } from "react-router";
import Footer from "../components/Footer";
import Header from "../components/Header";
import WhatsAppButton from "../components/WhatsAppButton";
import { useHoverMotion } from "../hooks/useHoverMotion";
import { useRouteTransition } from "../hooks/useRouteTransition";
import { routeFromLegacyHash } from "../lib/legacyAnchors";

/**
 * Global layout (RF-01): skip link, fixed header, <main> focus target and
 * footer. Redirects legacy portfolio anchors, runs the animated route
 * transition (RF-14) and moves focus to <main> on route changes (not on the
 * initial load, so the first Tab reaches the skip link).
 */
export default function Layout() {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();
  const mainRef = useRef<HTMLElement>(null);
  const bandsRef = useRef<HTMLDivElement>(null);
  const redirecting = Boolean(hash) && routeFromLegacyHash(hash) !== null;

  useHoverMotion();
  const content = useRouteTransition({
    pathname,
    hash,
    redirecting,
    outlet,
    mainRef,
    bandsRef,
  });

  useEffect(() => {
    if (hash) {
      const target = routeFromLegacyHash(hash);
      if (target !== null) {
        navigate(target, { replace: true });
      }
    }
  }, [hash, navigate]);

  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <Header />
      <div className="site-body">
        <div
          ref={bandsRef}
          className="route-bands"
          data-phase="idle"
          aria-hidden="true"
        >
          <span className="route-band route-band--accent" />
          <span className="route-band route-band--ink" />
        </div>
        <main id="conteudo" ref={mainRef} tabIndex={-1} className="site-main">
          {content}
        </main>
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
