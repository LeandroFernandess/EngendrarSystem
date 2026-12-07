import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createViewerLoop } from "../features/viewer/lifecycle";

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  trigger(isIntersecting: boolean) {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

type LoopDeps = Parameters<typeof createViewerLoop>[0];

describe("createViewerLoop (RF-03, RF-04)", () => {
  let rafCallbacks: FrameRequestCallback[];
  let cancelledIds: number[];

  beforeEach(() => {
    rafCallbacks = [];
    cancelledIds = [];
    MockIntersectionObserver.instances = [];
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      rafCallbacks.push(callback);
      return rafCallbacks.length as unknown as number;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      cancelledIds.push(id);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function makeDependencies() {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const controls = { update: vi.fn(), dispose: vi.fn() };
    const renderer = {
      render: vi.fn(),
      dispose: vi.fn(),
      forceContextLoss: vi.fn(),
      domElement: document.createElement("canvas"),
    };
    return { container, controls, renderer, camera: {}, scene: {} } as unknown as LoopDeps & {
      renderer: typeof renderer;
      controls: typeof controls;
    };
  }

  it("renders only while the container is visible", () => {
    const deps = makeDependencies();
    const loop = createViewerLoop(deps);
    loop.start();
    // start() renders synchronously once.
    expect(deps.renderer.render).toHaveBeenCalledTimes(1);

    // Each frame schedules the next one.
    let frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(2);

    // Container left the viewport: frames keep being scheduled but render pauses.
    MockIntersectionObserver.instances[0].trigger(false);
    frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(2);
    expect(deps.controls.update).toHaveBeenCalledTimes(2);

    // Back into the viewport: rendering resumes.
    MockIntersectionObserver.instances[0].trigger(true);
    frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(3);
  });

  it("pause() and resume() control rendering without disposing", () => {
    const deps = makeDependencies();
    const loop = createViewerLoop(deps);
    loop.start();
    expect(deps.renderer.render).toHaveBeenCalledTimes(1); // synchronous start
    loop.pause();
    let frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(1);
    loop.resume();
    frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(2);
    expect(loop.isDisposed()).toBe(false);
  });

  it("dispose() cancels the frame, releases resources and removes the canvas", () => {
    const deps = makeDependencies();
    const container = deps.container;
    const loop = createViewerLoop(deps);
    loop.start();
    loop.dispose();

    expect(cancelledIds).toHaveLength(1);
    expect(deps.controls.dispose).toHaveBeenCalledTimes(1);
    expect(deps.renderer.dispose).toHaveBeenCalledTimes(1);
    expect(deps.renderer.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(deps.renderer.domElement.parentElement).toBeNull();
    expect(loop.isDisposed()).toBe(true);

    // Double dispose is a no-op.
    loop.dispose();
    expect(cancelledIds).toHaveLength(1);
    container.remove();
  });
});
