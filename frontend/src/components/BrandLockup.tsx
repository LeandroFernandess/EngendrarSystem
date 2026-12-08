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
  // Below 400 px the lockup shrinks so header + "Menu" fit 320 px (RNF-01).
  return (
    <span className="flex items-center gap-2 min-[400px]:gap-3">
      <BrandMark size={large ? 52 : 40} className="h-8 w-auto min-[400px]:h-auto" />
      <span
        className={`w-0.5 bg-current opacity-80 ${large ? "h-8 min-[400px]:h-11" : "h-8 min-[400px]:h-9"}`}
        aria-hidden="true"
      />
      <span className="flex flex-col leading-none">
        {/* Trailing space: the accessible name concatenates "Engendrar Soluções…". */}
        <span
          className={`font-display text-[1.05rem] font-bold uppercase tracking-[0.02em] ${large ? "min-[400px]:text-[1.75rem]" : "min-[400px]:text-[1.3rem]"}`}
        >
          Engendrar&nbsp;
        </span>
        <span className="mt-1 text-[0.5625rem] font-medium uppercase tracking-[0.16em] opacity-80 min-[400px]:text-[0.625rem] min-[400px]:tracking-[0.22em]">
          Soluções Mecânicas
        </span>
      </span>
    </span>
  );
}
