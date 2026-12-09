/**
 * Typed client for the projects read API (RF-03, RF-04, section 7.5).
 */

export interface CoverImage {
  url: string;
  width: number | null;
  height: number | null;
  alt: string;
}

export interface ProjectSummary {
  slug: string;
  title: string;
  summary: string;
  cover: CoverImage;
  model_url: string | null;
}

export interface ProjectDetail extends ProjectSummary {
  technical: string;
  solves: string;
  description: string;
  images: CoverImage[];
}

/**
 * Fetches the published projects in display order.
 *
 * @throws Error when the API does not answer with 2xx.
 */
export async function fetchProjects(): Promise<ProjectSummary[]> {
  const response = await fetch("/api/projects/");
  if (!response.ok)
    throw new Error(`Failed to load projects: ${response.status}`);
  return (await response.json()) as ProjectSummary[];
}

/**
 * Fetches the full detail of one published project.
 *
 * @throws Error when the project does not exist or is unpublished (404).
 */
export async function fetchProjectDetail(slug: string): Promise<ProjectDetail> {
  const response = await fetch(`/api/projects/${slug}/`);
  if (!response.ok)
    throw new Error(`Failed to load project ${slug}: ${response.status}`);
  return (await response.json()) as ProjectDetail;
}
