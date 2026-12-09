import type { ReactNode } from "react";

/**
 * Shared intro band for inner pages: slab h1 (brand wordmark voice) and
 * lede over the soft surface, separated from the content by a hairline.
 */
export default function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="shell page-header__inner">
        <h1 className="scroll-text page-header__title">{title}</h1>
        {children && <div className="scroll-text lede">{children}</div>}
      </div>
    </header>
  );
}
