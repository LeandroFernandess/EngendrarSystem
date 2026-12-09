import BrandMark from "./BrandMark";

/**
 * Brand lockup mirroring the official full logo: symbol | vertical rule |
 * ENGENDRAR (slab) over "Soluções Mecânicas". The vector wordmark is not
 * available (the official full-logo SVG embeds a PNG), so the name is set in
 * the display slab stack. The text stays real (uppercase via CSS) so the
 * parent link's aria-label contains the visible label (WCAG 2.5.3).
 */
export default function BrandLockup({ size = "md" }: { size?: "md" | "lg" }) {
  const large = size === "lg";
  return (
    <span className={large ? "brand-lockup brand-lockup--lg" : "brand-lockup"}>
      <BrandMark size={large ? 52 : 40} className="brand-lockup__mark" />
      <span className="brand-lockup__rule" aria-hidden="true" />
      <span className="brand-lockup__text">
        <span className="brand-lockup__name">Engendrar&nbsp;</span>
        <span className="brand-lockup__tagline">Soluções Mecânicas</span>
      </span>
    </span>
  );
}
