/**
 * Visibility-aware render loop and teardown for the viewer.
 * Ported from PortfólioEngendrar/features/viewer/lifecycle.js (RF-03, RF-04):
 * the loop pauses when the container leaves the viewport and disposes
 * renderer/context/canvas completely.
 */
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";

export interface ViewerLoop {
  start(): void;
  pause(): void;
  resume(): void;
  isDisposed(): boolean;
  dispose(): void;
}

/**
 * Creates the render loop: it only draws while the container is visible, with a
 * full teardown of renderer, context and canvas on dispose (RF-03, RF-04).
 * A paused loop schedules no frame at all (RF-04: no preview of a card keeps
 * a `requestAnimationFrame` while the modal is open), and the visibility
 * observer cannot wake it. When the browser takes the WebGL context away
 * (`webglcontextlost`) the loop tears itself down, so no empty `<canvas>`
 * stays on screen, and tells the owner through `onContextLost`.
 */
export function createViewerLoop({
  container,
  controls,
  renderer,
  scene,
  camera,
  onContextLost,
}: {
  container: HTMLElement;
  controls: OrbitControls;
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  onContextLost?: () => void;
}): ViewerLoop {
  let disposed = false;
  let paused = false;
  let rafId = 0;
  let isVisible = true;

  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.01 },
  );
  visibilityObserver.observe(container);

  /**
   * Runs one animation frame: schedules the next one and renders when visible.
   * A paused or disposed loop does neither.
   */
  function animate() {
    rafId = 0;
    if (disposed || paused) return;
    rafId = requestAnimationFrame(animate);
    if (!isVisible) return;
    controls.update();
    renderer.render(scene, camera);
  }

  /** Handles the loss of the WebGL context: tear down, then tell the owner. */
  function handleContextLost(event: Event) {
    event.preventDefault();
    if (disposed) return;
    loop.dispose();
    onContextLost?.();
  }
  renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

  const loop: ViewerLoop = {
    start() {
      animate();
    },
    /** Stops the frame chain without disposing resources. */
    pause() {
      if (disposed || paused) return;
      paused = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    },
    /** Restarts the frame chain after a pause. */
    resume() {
      if (disposed || !paused) return;
      paused = false;
      isVisible = true;
      if (!rafId) rafId = requestAnimationFrame(animate);
    },
    isDisposed() {
      return disposed;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        handleContextLost,
      );
      visibilityObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
  return loop;
}
