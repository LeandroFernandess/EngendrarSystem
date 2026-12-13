import type { ReactNode } from "react";

/**
 * Shared intro band for inner pages: slab h1 (brand wordmark voice) and
 * lede over the soft surface, separated from the content by a hairline.
 *
 * With a `scene` (RF-03, RF-15) the band has two columns from 1024 px: the
 * text on the left, centered on the height of the scene, and the 2.5D scene
 * filling the right side; below that the scene follows the text. The scene
 * reserves its own space (aspect-ratio), so it never moves the content under
 * the band. `extra` goes under the lede, in the text column (the step panel
 * of the partnership scene). With `fill` the band takes the first screen,
 * like the hero of the home page, so the content under it only shows on
 * scroll.
 */
export default function PageHeader({
  title,
  children,
  scene,
  extra,
  fill = false,
}: {
  title: string;
  children?: ReactNode;
  scene?: ReactNode;
  extra?: ReactNode;
  fill?: boolean;
}) {
  const classes = ["page-header"];
  if (scene) classes.push("page-header--scene");
  if (fill) classes.push("page-header--fill");
  return (
    <header className={classes.join(" ")}>
      <div className="shell page-header__inner">
        <div className="page-header__text">
          <h1 className="scroll-text page-header__title">{title}</h1>
          {children && <div className="scroll-text lede">{children}</div>}
          {extra && <div className="page-header__extra">{extra}</div>}
        </div>
        {scene && <div className="page-header__scene">{scene}</div>}
      </div>
    </header>
  );
}
