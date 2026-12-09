/**
 * Loads, centers and scales a GLB model for the viewer.
 * Ported from PortfólioEngendrar/features/viewer/model-loader.js (RF-03).
 */
import * as THREE from "three";
import { updateLoadingText } from "./fallback";

interface LoaderLike {
  load(
    url: string,
    onLoad: (gltf: { scene: THREE.Object3D }) => void,
    onProgress?: (event: { loaded: number; total?: number }) => void,
    onError?: (event: unknown) => void,
  ): void;
}

/**
 * Loads a GLB, centers it at the origin and scales it so its largest side is
 * `fitScale` scene units. Download progress is shown in the container.
 *
 * @returns The model root, ready to be added to the scene.
 */
export function loadModel(
  loader: LoaderLike,
  modelUrl: string,
  fitScale: number,
  container: HTMLElement,
): Promise<THREE.Object3D> {
  return new Promise((resolve, reject) => {
    loader.load(
      modelUrl,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = fitScale / maxDim;
        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));
        resolve(model);
      },
      (progress) => {
        if (progress.total) {
          const percent = Math.round((progress.loaded / progress.total) * 100);
          updateLoadingText(container, `Carregando modelo 3D... ${percent}%`);
        }
      },
      reject,
    );
  });
}
