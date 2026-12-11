import type { ReactNode } from "react";

/**
 * Inside of a `.btn-*` control (RF-14): the fill layer that the hover
 * brings in from the edge the cursor came through, and the label with its
 * rolling copy. An optional icon sits inside the label, so it rolls and
 * changes color with the text. The copy is hidden from assistive technology,
 * so the accessible name is the label alone.
 */
export default function ButtonFace({
  children,
  icon,
}: {
  children?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <>
      <span className="btn-fx__fill" aria-hidden="true" />
      <span className="btn-label">
        <span className="btn-label__text">
          {icon}
          {children}
        </span>
        <span className="btn-label__clone" aria-hidden="true">
          {icon}
          {children}
        </span>
      </span>
    </>
  );
}
