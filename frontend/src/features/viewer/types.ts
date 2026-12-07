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
}

export type ViewerFactory = (
  container: HTMLElement,
  modelUrl: string,
  options?: ViewerOptions,
) => Promise<ViewerHandle>;
