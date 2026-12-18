import { ProjectsBrowser } from "@/components/projects-browser";
import { allProjects } from "@/content/project-groups";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(
  "All Projects",
  allProjects.description,
  allProjects.href,
);

export default function ProjectsPage() {
  return <ProjectsBrowser />;
}
