import { SYMBOL_PATH, SYMBOL_VIEWBOX } from "../lib/brandSymbol";

/**
 * Official symbol as inline SVG, painted with the current text color. `size`
 * is the height in pixels (the width keeps the symbol's ratio); `className`
 * sets the color or sizing context.
 */
export default function BrandMark({
  size = 32,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox={SYMBOL_VIEWBOX}
      width={Math.round(size * (363 / 392))}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path fill="currentColor" d={SYMBOL_PATH} />
    </svg>
  );
}
