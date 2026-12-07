/**
 * OrbitControls creation and reduced-motion synchronization.
 * Ported from PortfólioEngendrar/features/viewer/controls.js (RF-03, RNF-04).
 */
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { PerspectiveCamera, WebGLRenderer } from "three";

export interface ControlsBundle {
  controls: OrbitControls;
  motionPreference: MediaQueryList;
  syncAutoRotate: () => void;
  removeMotionListener: () => void;
}

export function createControls(
  OrbitControlsCtor: new (camera: PerspectiveCamera, domElement: HTMLElement) => OrbitControls,
  camera: PerspectiveCamera,
  domElement: HTMLElement,
  interactive: boolean,
  options: { autoRotate?: boolean },
): ControlsBundle {
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const controls = new OrbitControlsCtor(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotateSpeed = interactive ? 1.5 : 1.1;
  controls.enablePan = false;
  controls.enableRotate = interactive;
  controls.enableZoom = interactive;
  controls.minDistance = 2;
  controls.maxDistance = 10;

  const syncAutoRotate = () => {
    controls.autoRotate =
      options.autoRotate === undefined ? !motionPreference.matches : options.autoRotate;
  };
  motionPreference.addEventListener("change", syncAutoRotate);
  syncAutoRotate();

  // RF-03/RNF-04: the preference is heard without reloading and the listener
  // is removed on dispose (see removeMotionListener).
  const removeMotionListener = () => {
    motionPreference.removeEventListener("change", syncAutoRotate);
  };

  return { controls, motionPreference, syncAutoRotate, removeMotionListener };
}

/** Keeps the renderer and camera in sync with the container size. */
export function createResizeObserver(
  camera: PerspectiveCamera,
  renderer: WebGLRenderer,
  container: HTMLElement,
): ResizeObserver {
  const fallbackWidth = container.clientWidth || 320;
  const fallbackHeight = container.clientHeight || 200;
  const resizeObserver = new ResizeObserver(() => {
    const nextWidth = container.clientWidth || fallbackWidth;
    const nextHeight = container.clientHeight || fallbackHeight;
    camera.aspect = nextWidth / nextHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(nextWidth, nextHeight);
  });
  resizeObserver.observe(container);
  return resizeObserver;
}
