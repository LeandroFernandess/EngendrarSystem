import type { ReactNode } from "react";

/**
 * Inside of a round `.dot-btn` control (RF-14): the fill circle that the hover
 * grows from the center, and the glyph with the copy that takes the hover
 * color. With `spin` the glyph also turns a quarter (the close button of the
 * modal). The copy is hidden from assistive technology, so the accessible
 * name is the glyph alone.
 */
export default function DotFace({
  children,
  spin = false,
}: {
  children: ReactNode;
  spin?: boolean;
}) {
  return (
    <>
      <span className="dot-fill" aria-hidden="true" />
      <span className="dot-glyph" data-spin={spin}>
        <span className="dot-glyph__base">{children}</span>
        <span className="dot-glyph__on" aria-hidden="true">
          {children}
        </span>
      </span>
    </>
  );
}
