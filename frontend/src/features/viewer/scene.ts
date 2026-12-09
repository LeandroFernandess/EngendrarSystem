/**
 * Three.js scene, camera, renderer, lights and controls.
 * Ported from PortfólioEngendrar/features/viewer/scene.js (RF-03).
 * DPR is capped at 1.25 on coarse pointers and 1.75 on fine pointers.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { PerspectiveCamera, WebGLRenderer } from "three";
import {
  createControls,
  createResizeObserver,
  type ControlsBundle,
} from "./controls";

export interface SceneBundle {
  scene: THREE.Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  controls: OrbitControls;
  controlsBundle: ControlsBundle;
  resizeObserver: ResizeObserver;
}

/**
 * Builds the scene, camera, lights, renderer and controls for a container,
 * and resizes them with it (DPR capped, see the file header).
 */
export function createScene(
  container: HTMLElement,
  interactive: boolean,
  options: { autoRotate?: boolean },
): SceneBundle {
  const width = container.clientWidth || 320;
  const height = container.clientHeight || 200;

  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 0.15, 5.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const pixelRatioCap = isCoarsePointer ? 1.25 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatioCap));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.pointerEvents = interactive ? "auto" : "none";
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444466, 2.2);
  scene.add(hemi);

  const dir1 = new THREE.DirectionalLight(0xffffff, 2.5);
  dir1.position.set(2, 3, 4);
  scene.add(dir1);

  const dir2 = new THREE.DirectionalLight(0x8899ff, 1);
  dir2.position.set(-3, -1, -2);
  scene.add(dir2);

  const controlsBundle = createControls(
    OrbitControls,
    camera,
    renderer.domElement,
    interactive,
    options,
  );

  const resizeObserver = createResizeObserver(camera, renderer, container);

  return {
    scene,
    camera,
    renderer,
    controls: controlsBundle.controls,
    controlsBundle,
    resizeObserver,
  };
}
