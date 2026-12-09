/**
 * Loading, fallback and disposal helpers for the 3D viewer.
 * Ported from PortfólioEngendrar/features/viewer/fallback.js (RF-03, RF-04).
 */

/** Updates the loading label of a viewer container (e.g. download progress). */
export function updateLoadingText(container: HTMLElement, text: string): void {
  const loading = container.querySelector(".project-loading__text");
  if (loading) loading.textContent = text;
  const fallback = container.querySelector(".project-viewer-loading");
  if (fallback) fallback.textContent = text;
}

/** Removes the loading overlay once the model is on screen. */
export function clearLoading(container: HTMLElement): void {
  container.querySelector(".project-loading")?.remove();
  container.querySelector(".project-viewer-loading")?.remove();
}

/** Replaces the viewer with the "Modelo 3D indisponível" message. */
export function showFallback(container: HTMLElement): void {
  clearLoading(container);
  container.innerHTML = "";
  const text = document.createElement("div");
  text.className = "project-no-image";
  text.textContent = "Modelo 3D indisponível";
  container.appendChild(text);
}

/**
 * Creates a viewer handle that does nothing, for when the model cannot load.
 */
export function createNoopViewer(): {
  dispose(): void;
  pause(): void;
  resume(): void;
} {
  return {
    dispose() {},
    pause() {},
    resume() {},
  };
}

interface Disposable {
  dispose(): void;
}

/** Recursively disposes geometries, materials and textures (RF-04). */
export function disposeObject(object: {
  traverse(callback: (child: unknown) => void): void;
}): void {
  object.traverse((raw) => {
    const child = raw as {
      geometry?: Disposable;
      material?: unknown;
    };
    if (child.geometry) child.geometry.dispose();
    if (!child.material) return;
    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material];
    for (const material of materials) {
      const values = Object.values(material as Record<string, unknown>);
      for (const value of values) {
        if (value && typeof (value as Disposable).dispose === "function") {
          (value as Disposable).dispose();
        }
      }
      (material as Disposable).dispose();
    }
  });
}
