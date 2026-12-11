/**
 * Queues and manages lazy 3D previews for project cards.
 * Ported from PortfólioEngendrar/features/projects/preview-loader.js (RF-03):
 * loads card viewers only when they enter the viewport (rootMargin 160 px),
 * with bounded concurrency (default 2).
 */
import type { ViewerFactory, ViewerHandle } from "../viewer/types";

type Status = "queued" | "loading" | "loaded" | "failed";

interface CardElement extends HTMLElement {
  dataset: DOMStringMap & { viewerStatus?: Status; cardModel?: string };
  _viewer?: ViewerHandle;
}

/**
 * Lazy loader for the 3D previews of the project cards: observes the cards,
 * queues the ones that enter the viewport and opens at most `concurrency`
 * viewers at a time.
 */
export class ProjectPreviewLoader {
  private readonly createViewer: ViewerFactory;
  private root: ParentNode;
  readonly concurrency: number;
  private observer: IntersectionObserver | null = null;
  private activeLoads = 0;
  private pendingLoads: CardElement[] = [];
  private paused = false;
  private held = true;
  private readonly lost = new WeakSet<CardElement>();

  /**
   * @param createViewer - Factory that mounts a viewer in a card container.
   * @param options - Loader settings.
   * @param options.root - Where to look for cards (defaults to the document).
   * @param options.concurrency - Viewers loading at the same time (default 2).
   */
  constructor(
    createViewer: ViewerFactory,
    options: { root?: ParentNode; concurrency?: number } = {},
  ) {
    this.createViewer = createViewer;
    this.root = options.root ?? document;
    this.concurrency = options.concurrency ?? 2;
  }

  /** Observes project cards that contain a 3D model. */
  observe(root: ParentNode = this.root): void {
    this.root = root;
    const mediaNodes = Array.from(
      root.querySelectorAll("[data-card-model]"),
    ) as CardElement[];
    if (mediaNodes.length === 0) return;

    this.observer?.disconnect();
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const mediaEl = entry.target as CardElement;
          this.enqueue(mediaEl);
          this.observer?.unobserve(mediaEl);
        });
      },
      { rootMargin: "160px 0px", threshold: 0.05 },
    );

    mediaNodes.forEach((node) => this.observer?.observe(node));
  }

  /** Adds a card to the loading queue. */
  enqueue(mediaEl: CardElement): void {
    if (!mediaEl || mediaEl.dataset.viewerStatus) return;
    mediaEl.dataset.viewerStatus = "queued";
    this.pendingLoads.push(mediaEl);
    this.flush();
  }

  /**
   * Holds back GLB downloads until `release()` (RF-03/RNF-03): large models
   * must not compete with the LCP image for bandwidth right after render.
   * The page releases on idle (fallback timeout).
   */
  hold(): void {
    this.held = true;
  }

  /** Lets the queued GLB downloads start (see `hold()`). */
  release(): void {
    this.held = false;
    this.flush();
  }

  /**
   * Starts queued loads up to the concurrency limit. Nothing starts while the
   * loader is held back (see `hold()`) or paused (modal open, hidden tab):
   * the cards stay queued and no GLB is requested (RF-04).
   */
  flush(): void {
    if (this.held || this.paused) return;
    while (
      this.activeLoads < this.concurrency &&
      this.pendingLoads.length > 0
    ) {
      const mediaEl = this.pendingLoads.shift();
      if (!mediaEl || mediaEl.dataset.viewerStatus === "loaded") continue;
      this.activeLoads += 1;
      mediaEl.dataset.viewerStatus = "loading";

      this.createViewer(mediaEl, mediaEl.dataset.cardModel ?? "", {
        interactive: false,
        fitScale: 2.9,
        onContextLost: () => this.backToCover(mediaEl),
      })
        .then((viewer) => {
          if (this.lost.has(mediaEl)) {
            viewer.dispose();
            return;
          }
          mediaEl._viewer = viewer;
          mediaEl.dataset.viewerStatus = "loaded";
          if (this.paused) viewer.pause();
        })
        .catch(() => {
          mediaEl.dataset.viewerStatus = "failed";
        })
        .finally(() => {
          this.activeLoads -= 1;
          this.flush();
        });
    }
  }

  /**
   * Sends a card back to its cover when its viewer loses the WebGL context:
   * the viewer is released, no empty canvas or spinner stays and the card is
   * not loaded again (RF-04).
   */
  private backToCover(mediaEl: CardElement): void {
    this.lost.add(mediaEl);
    mediaEl._viewer?.dispose();
    delete mediaEl._viewer;
    mediaEl.querySelector("canvas")?.remove();
    mediaEl.querySelector(".project-loading")?.remove();
    mediaEl.dataset.viewerStatus = "failed";
  }

  /**
   * Pauses or resumes every loaded card viewer. While paused no queued card
   * starts loading; resuming starts the queue again.
   */
  setPaused(paused: boolean): void {
    this.paused = paused;
    const nodes = Array.from(
      this.root.querySelectorAll("[data-card-model]"),
    ) as CardElement[];
    nodes.forEach((node) => {
      const viewer = node._viewer;
      if (!viewer) return;
      if (paused) viewer.pause();
      else viewer.resume();
    });
    if (!paused) this.flush();
  }

  /** Disconnects the observer and disposes loaded card viewers. */
  dispose(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.pendingLoads.length = 0;
    const nodes = Array.from(
      this.root.querySelectorAll("[data-card-model]"),
    ) as CardElement[];
    nodes.forEach((node) => {
      node._viewer?.dispose();
      delete node._viewer;
    });
  }
}
