/**
 * Viewer contracts shared by cards and the modal (RF-03, RF-04).
 */
export interface ViewerHandle {
  dispose(): void;
  pause(): void;
  resume(): void;
}

export interface ViewerOptions {
  interactive?: boolean;
  autoRotate?: boolean;
  fitScale?: number;
  /**
   * Called once when the browser takes the WebGL context away
   * (`webglcontextlost`), after the viewer released everything and removed its
   * canvas. Without it the container shows the "Modelo 3D indisponível" notice.
   */
  onContextLost?: () => void;
}

export type ViewerFactory = (
  container: HTMLElement,
  modelUrl: string,
  options?: ViewerOptions,
) => Promise<ViewerHandle>;
