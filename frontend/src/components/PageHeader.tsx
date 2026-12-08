import type { ReactNode } from "react";

/**
 * Shared intro band for inner pages: slab h1 (brand wordmark voice) and
 * lede over the soft surface, separated from the content by a hairline.
 */
export default function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="border-b border-border bg-surface-soft">
      <div className="shell py-14 lg:py-20">
        <h1 className="scroll-text max-w-3xl font-display text-[2.6rem] font-bold leading-[1.04] sm:text-5xl lg:text-6xl">
          {title}
        </h1>
        {children && <div className="scroll-text lede">{children}</div>}
      </div>
    </header>
  );
}
