import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createViewerLoop } from "../features/viewer/lifecycle";

/** IntersectionObserver double whose visibility the test controls. */
class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  callback: IntersectionObserverCallback;
  /** @param callback - Called by `trigger()` with one synthetic entry. */
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }
  /** Does nothing: the test triggers entries directly. */
  observe() {}
  /** Does nothing: the test triggers entries directly. */
  unobserve() {}
  /** Does nothing: the test triggers entries directly. */
  disconnect() {}
  /** Reports the observed container as visible or hidden. */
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

  /** Creates renderer, scene, camera and controls doubles for the loop. */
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
    return {
      container,
      controls,
      renderer,
      camera: {},
      scene: {},
    } as unknown as LoopDeps & {
      renderer: typeof renderer;
      controls: typeof controls;
    };
  }

  it("renders only while the container is visible", () => {
    const deps = makeDependencies();
    const loop = createViewerLoop(deps);
    loop.start();
    expect(deps.renderer.render).toHaveBeenCalledTimes(1);

    let frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(2);

    MockIntersectionObserver.instances[0].trigger(false);
    frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(2);
    expect(deps.controls.update).toHaveBeenCalledTimes(2);

    MockIntersectionObserver.instances[0].trigger(true);
    frame = rafCallbacks[rafCallbacks.length - 1];
    frame(0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(3);
  });

  it("pause() and resume() control rendering without disposing", () => {
    const deps = makeDependencies();
    const loop = createViewerLoop(deps);
    loop.start();
    expect(deps.renderer.render).toHaveBeenCalledTimes(1);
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

  it("a paused loop schedules no frame at all and the observer does not wake it (RF-04)", () => {
    const deps = makeDependencies();
    const loop = createViewerLoop(deps);
    loop.start();
    const scheduled = rafCallbacks.length;
    loop.pause();
    expect(cancelledIds).toHaveLength(1);
    rafCallbacks[rafCallbacks.length - 1](0);
    expect(rafCallbacks).toHaveLength(scheduled);
    MockIntersectionObserver.instances[0].trigger(true);
    rafCallbacks[rafCallbacks.length - 1](0);
    expect(rafCallbacks).toHaveLength(scheduled);
    expect(deps.renderer.render).toHaveBeenCalledTimes(1);
  });

  it("resume() restarts one frame chain, however many times it is called", () => {
    const deps = makeDependencies();
    const loop = createViewerLoop(deps);
    loop.start();
    loop.pause();
    const scheduled = rafCallbacks.length;
    loop.resume();
    loop.resume();
    expect(rafCallbacks).toHaveLength(scheduled + 1);
    rafCallbacks[rafCallbacks.length - 1](0);
    expect(deps.renderer.render).toHaveBeenCalledTimes(2);
  });

  it("does not resume a disposed loop", () => {
    const deps = makeDependencies();
    const loop = createViewerLoop(deps);
    loop.start();
    loop.pause();
    loop.dispose();
    const scheduled = rafCallbacks.length;
    loop.resume();
    expect(rafCallbacks).toHaveLength(scheduled);
  });

  it("tells the owner when the WebGL context is lost and tears down (RF-04)", () => {
    const deps = makeDependencies();
    const onContextLost = vi.fn();
    const loop = createViewerLoop({ ...deps, onContextLost });
    deps.container.appendChild(deps.renderer.domElement);
    loop.start();
    const event = new Event("webglcontextlost", { cancelable: true });
    deps.renderer.domElement.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(onContextLost).toHaveBeenCalledTimes(1);
    expect(loop.isDisposed()).toBe(true);
    expect(deps.renderer.domElement.parentElement).toBeNull();
  });

  it("ignores a context loss after it was disposed on purpose", () => {
    const deps = makeDependencies();
    const onContextLost = vi.fn();
    const loop = createViewerLoop({ ...deps, onContextLost });
    loop.start();
    loop.dispose();
    deps.renderer.domElement.dispatchEvent(new Event("webglcontextlost"));
    expect(onContextLost).not.toHaveBeenCalled();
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

    loop.dispose();
    expect(cancelledIds).toHaveLength(1);
    container.remove();
  });
});
