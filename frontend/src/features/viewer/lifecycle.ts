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
 */
export function createViewerLoop({
  container,
  controls,
  renderer,
  scene,
  camera,
}: {
  container: HTMLElement;
  controls: OrbitControls;
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
}): ViewerLoop {
  let disposed = false;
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
   */
  function animate() {
    rafId = requestAnimationFrame(animate);
    if (disposed || !isVisible) return;
    controls.update();
    renderer.render(scene, camera);
  }

  return {
    start() {
      animate();
    },
    /** Pauses rendering without disposing resources. */
    pause() {
      isVisible = false;
    },
    /** Resumes rendering after a pause. */
    resume() {
      isVisible = true;
    },
    isDisposed() {
      return disposed;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      visibilityObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
