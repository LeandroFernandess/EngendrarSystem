/**
 * Lazy Three.js viewer used by project cards and the modal.
 * Ported from PortfólioEngendrar/features/viewer/index.js (RF-03, RF-04).
 *
 * Three.js, loaders and the Draco decoder are loaded through dynamic
 * `import()` — never on the initial page load (RNF-03). The Draco decoder
 * is self-hosted at /draco/ (RNF-05: no third-party CDN).
 */
import {
  clearLoading,
  createNoopViewer,
  disposeObject,
  showFallback,
} from "./fallback";
import { loadModel } from "./model-loader";
import { createScene } from "./scene";
import { createViewerLoop } from "./lifecycle";
import type { ViewerHandle, ViewerOptions } from "./types";

/**
 * Mounts a Three.js viewer for a GLB model inside `container`. Three.js and
 * the loaders are imported on demand; on any failure the container shows the
 * fallback message and a no-op handle is returned.
 *
 * @param modelUrl - URL of the .glb file (Draco-compressed or not).
 * @param options - Interactivity, fit scale and auto-rotation.
 * @returns Handle to pause, resume and dispose the viewer.
 */
export async function initViewer3D(
  container: HTMLElement,
  modelUrl: string,
  options: ViewerOptions = {},
): Promise<ViewerHandle> {
  const interactive = options.interactive !== false;
  const fitScale = options.fitScale || 2.5;

  let GLTFLoader: new () => import("three/addons/loaders/GLTFLoader.js").GLTFLoader;
  let DRACOLoader: new () => import("three/addons/loaders/DRACOLoader.js").DRACOLoader;
  try {
    GLTFLoader = (await import("three/addons/loaders/GLTFLoader.js"))
      .GLTFLoader;
    DRACOLoader = (await import("three/addons/loaders/DRACOLoader.js"))
      .DRACOLoader;
  } catch (err) {
    console.error("[viewer] Failed to import Three.js:", err);
    showFallback(container);
    return createNoopViewer();
  }

  const { scene, camera, renderer, controls, controlsBundle, resizeObserver } =
    createScene(container, interactive, options);

  const loop = createViewerLoop({
    container,
    controls,
    renderer,
    scene,
    camera,
    onContextLost: () => {
      releaseResources();
      if (options.onContextLost) options.onContextLost();
      else showFallback(container);
    },
  });
  loop.start();

  const viewer: ViewerHandle = {
    dispose,
    pause: () => loop.pause(),
    resume: () => loop.resume(),
  };

  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("/static/draco/");
  loader.setDRACOLoader(dracoLoader);

  try {
    const model = await loadModel(loader, modelUrl, fitScale, container);
    if (loop.isDisposed()) {
      disposeObject(model);
      return viewer;
    }
    scene.add(model);
    clearLoading(container);
    return viewer;
  } catch (err) {
    if (!loop.isDisposed()) {
      console.error("[viewer] Failed to load GLB model:", err);
      showFallback(container);
    }
    dispose();
    return createNoopViewer();
  }

  /** Stops the render loop and releases every GPU and DOM resource (RF-04). */
  function dispose() {
    if (loop.isDisposed()) return;
    loop.dispose();
    releaseResources();
  }

  /** Releases what the loop does not own: observers, listeners, decoder, scene. */
  function releaseResources() {
    resizeObserver.disconnect();
    controlsBundle.removeMotionListener();
    dracoLoader.dispose();
    disposeObject(scene);
  }
}
