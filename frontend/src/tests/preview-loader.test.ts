import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectPreviewLoader } from "../features/projects/preview-loader";
import type { ViewerHandle } from "../features/viewer/types";

/** IntersectionObserver double that records observed cards. */
class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  callback: IntersectionObserverCallback;
  observed: Element[] = [];
  /** @param callback - Called by `trigger()` with one synthetic entry. */
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }
  /** Starts tracking a card. */
  observe(element: Element) {
    this.observed.push(element);
  }
  /** Stops tracking a card. */
  unobserve(element: Element) {
    this.observed = this.observed.filter((e) => e !== element);
  }
  /** Stops tracking every card. */
  disconnect() {
    this.observed = [];
  }
  /** Reports a card entering or leaving the viewport. */
  trigger(element: Element, isIntersecting: boolean) {
    this.callback(
      [{ target: element, isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

interface DeferredViewer {
  promise: Promise<ViewerHandle>;
  resolve: (viewer: ViewerHandle) => void;
}

/** Creates a viewer factory whose load the test resolves by hand. */
function deferredViewer(): DeferredViewer {
  let resolve!: DeferredViewer["resolve"];
  const promise = new Promise<ViewerHandle>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

/** Creates a card element with a model URL, as rendered by ProjectCard. */
function makeCard(index: number): HTMLElement {
  const el = document.createElement("div");
  el.dataset.cardModel = `/static/projects/${index}/model.glb`;
  return el;
}

/** Creates a viewer handle that does nothing. */
function noopViewer(): ViewerHandle {
  return {
    dispose: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
  };
}

describe("ProjectPreviewLoader (RF-03)", () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts at most `concurrency` simultaneous loads", () => {
    const root = document.createElement("div");
    const cards = [1, 2, 3, 4].map(makeCard);
    cards.forEach((card) => root.appendChild(card));
    const deferreds: DeferredViewer[] = [];
    const factory = vi.fn(() => {
      const d = deferredViewer();
      deferreds.push(d);
      return d.promise;
    });
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    loader.release();

    const observer = MockIntersectionObserver.instances.at(-1)!;
    cards.forEach((card) => observer.trigger(card, true));

    expect(factory).toHaveBeenCalledTimes(2);
    expect(cards[0].dataset.viewerStatus).toBe("loading");
    expect(cards[2].dataset.viewerStatus).toBe("queued");
  });

  it("starts the next queued load when one finishes", async () => {
    const root = document.createElement("div");
    const cards = [1, 2, 3].map(makeCard);
    cards.forEach((card) => root.appendChild(card));
    const deferreds: DeferredViewer[] = [];
    const factory = vi.fn(() => {
      const d = deferredViewer();
      deferreds.push(d);
      return d.promise;
    });
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    loader.release();
    const observer = MockIntersectionObserver.instances.at(-1)!;
    cards.forEach((card) => observer.trigger(card, true));
    expect(factory).toHaveBeenCalledTimes(2);

    deferreds[0].resolve(noopViewer());
    await vi.waitFor(() => expect(factory).toHaveBeenCalledTimes(3));
    expect(cards[0].dataset.viewerStatus).toBe("loaded");
    expect(cards[2].dataset.viewerStatus).toBe("loading");
  });

  it("does not re-enqueue cards already queued or loaded", () => {
    const root = document.createElement("div");
    const card = makeCard(1);
    root.appendChild(card);
    const deferreds: DeferredViewer[] = [];
    const factory = vi.fn(() => {
      const d = deferredViewer();
      deferreds.push(d);
      return d.promise;
    });
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    loader.release();
    const observer = MockIntersectionObserver.instances.at(-1)!;
    observer.trigger(card, true);
    observer.trigger(card, true);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("pauses and resumes loaded viewers", async () => {
    const root = document.createElement("div");
    const card = makeCard(1);
    root.appendChild(card);
    const deferreds: DeferredViewer[] = [];
    const factory = vi.fn(() => {
      const d = deferredViewer();
      deferreds.push(d);
      return d.promise;
    });
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    loader.release();
    const observer = MockIntersectionObserver.instances.at(-1)!;
    observer.trigger(card, true);
    const viewer = noopViewer();
    deferreds[0].resolve(viewer);
    await vi.waitFor(() => expect(card.dataset.viewerStatus).toBe("loaded"));

    loader.setPaused(true);
    expect(viewer.pause).toHaveBeenCalledTimes(1);
    loader.setPaused(false);
    expect(viewer.resume).toHaveBeenCalledTimes(1);
  });

  it("marks the card as failed without throwing when the viewer fails", async () => {
    const root = document.createElement("div");
    const card = makeCard(1);
    root.appendChild(card);
    const factory = vi.fn(() => Promise.reject(new Error("boom")));
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    loader.release();
    const observer = MockIntersectionObserver.instances.at(-1)!;
    observer.trigger(card, true);
    await Promise.resolve();
    await Promise.resolve();
    expect(card.dataset.viewerStatus).toBe("failed");
  });

  it("holds GLB downloads until release() (RNF-03)", () => {
    const root = document.createElement("div");
    const card = makeCard(1);
    root.appendChild(card);
    const factory = vi.fn(() => Promise.resolve(noopViewer()));
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    const observer = MockIntersectionObserver.instances.at(-1)!;
    observer.trigger(card, true);

    expect(card.dataset.viewerStatus).toBe("queued");
    expect(factory).not.toHaveBeenCalled();

    loader.release();
    expect(card.dataset.viewerStatus).toBe("loading");
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("starts no load while paused, and starts the queue when resumed (RF-04)", () => {
    const root = document.createElement("div");
    const cards = [1, 2].map(makeCard);
    cards.forEach((card) => root.appendChild(card));
    const factory = vi.fn(() => Promise.resolve(noopViewer()));
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    loader.release();
    loader.setPaused(true);
    const observer = MockIntersectionObserver.instances.at(-1)!;
    cards.forEach((card) => observer.trigger(card, true));

    expect(factory).not.toHaveBeenCalled();
    expect(cards[0].dataset.viewerStatus).toBe("queued");

    loader.setPaused(false);
    expect(factory).toHaveBeenCalledTimes(2);
    expect(cards[0].dataset.viewerStatus).toBe("loading");
  });

  it("a load that finishes while paused leaves the viewer paused and starts no other", async () => {
    const root = document.createElement("div");
    const cards = [1, 2, 3].map(makeCard);
    cards.forEach((card) => root.appendChild(card));
    const deferreds: DeferredViewer[] = [];
    const factory = vi.fn(() => {
      const d = deferredViewer();
      deferreds.push(d);
      return d.promise;
    });
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 1 });
    loader.observe(root);
    loader.release();
    const observer = MockIntersectionObserver.instances.at(-1)!;
    cards.forEach((card) => observer.trigger(card, true));
    expect(factory).toHaveBeenCalledTimes(1);

    loader.setPaused(true);
    const viewer = noopViewer();
    deferreds[0].resolve(viewer);
    await vi.waitFor(() =>
      expect(cards[0].dataset.viewerStatus).toBe("loaded"),
    );
    expect(viewer.pause).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(cards[1].dataset.viewerStatus).toBe("queued");
  });

  it("sends a card back to its cover when the viewer loses the WebGL context", async () => {
    const root = document.createElement("div");
    const card = makeCard(1);
    root.appendChild(card);
    const viewer = noopViewer();
    let lost: (() => void) | undefined;
    const factory = vi.fn(
      (
        _container: HTMLElement,
        _url: string,
        options?: { onContextLost?: () => void },
      ) => {
        lost = options?.onContextLost;
        return Promise.resolve(viewer);
      },
    );
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    loader.release();
    MockIntersectionObserver.instances.at(-1)!.trigger(card, true);
    await vi.waitFor(() => expect(card.dataset.viewerStatus).toBe("loaded"));

    lost?.();
    expect(card.dataset.viewerStatus).toBe("failed");
    expect(viewer.dispose).toHaveBeenCalledTimes(1);
    expect(card.querySelector(".project-loading")).toBeNull();
    loader.dispose();
    expect(viewer.dispose).toHaveBeenCalledTimes(1);
  });

  it("disposes loaded viewers and disconnects the observer", async () => {
    const root = document.createElement("div");
    const card = makeCard(1);
    root.appendChild(card);
    const deferreds: DeferredViewer[] = [];
    const factory = vi.fn(() => {
      const d = deferredViewer();
      deferreds.push(d);
      return d.promise;
    });
    const loader = new ProjectPreviewLoader(factory, { root, concurrency: 2 });
    loader.observe(root);
    loader.release();
    const observer = MockIntersectionObserver.instances.at(-1)!;
    observer.trigger(card, true);
    const viewer = noopViewer();
    deferreds[0].resolve(viewer);
    await vi.waitFor(() => expect(card.dataset.viewerStatus).toBe("loaded"));

    loader.dispose();
    expect(viewer.dispose).toHaveBeenCalledTimes(1);
    expect(observer.observed).toHaveLength(0);
  });
});
