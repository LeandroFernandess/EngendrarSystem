import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { loadModel } from "../features/viewer/model-loader";

type LoaderShape = Parameters<typeof loadModel>[0];

describe("loadModel (RF-03)", () => {
  it("updates the loading text with progress percentages", async () => {
    const container = document.createElement("div");
    container.innerHTML =
      '<div class="project-loading"><div class="project-loading__text"></div></div>';
    const loader: LoaderShape = {
      load: (
        _url: string,
        onLoad: (gltf: { scene: THREE.Object3D }) => void,
        onProgress?: (e: ProgressEvent) => void,
      ) => {
        onProgress?.({ loaded: 25, total: 100 } as ProgressEvent);
        onLoad({ scene: new THREE.Object3D() });
      },
    };
    const model = await loadModel(
      loader,
      "/static/projects/model.glb",
      2.5,
      container,
    );
    expect(model).toBeInstanceOf(THREE.Object3D);
    expect(container.querySelector(".project-loading__text")?.textContent).toBe(
      "Carregando modelo 3D... 25%",
    );
  });

  it("centers and scales the model to the fit scale", async () => {
    const parent = new THREE.Object3D();
    const geometry = new THREE.BoxGeometry(2, 2, 2);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    mesh.position.set(1, 1, 1);
    parent.add(mesh);

    const loader: LoaderShape = {
      load: (
        _url: string,
        onLoad: (gltf: { scene: THREE.Object3D }) => void,
      ) => {
        onLoad({ scene: parent });
      },
    };
    const container = document.createElement("div");
    const model = await loadModel(
      loader,
      "/static/projects/model.glb",
      2.5,
      container,
    );
    expect(model.scale.x).toBeCloseTo(2.5 / 2);
  });

  it("rejects when the loader reports an error", async () => {
    const loader: LoaderShape = {
      load: (
        _url: string,
        _onLoad: (gltf: { scene: THREE.Object3D }) => void,
        _progress?: unknown,
        onError?: (e: unknown) => void,
      ) => {
        onError?.(new Error("404"));
      },
    };
    const container = document.createElement("div");
    await expect(
      loadModel(loader, "/static/projects/missing.glb", 2.5, container),
    ).rejects.toThrow();
  });
});
