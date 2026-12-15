import Link from "next/link";
import { hasDemo } from "@/lib/demos";
import { Icon } from "./icon";

export function DemoLink({ project, primary }: {
  project: { slug: string; title: string };
  primary?: boolean;
}) {
  if (!hasDemo(project.slug)) return null;
  return (
    <Link
      className={primary ? "button button-primary demo-link" : "text-link demo-link"}
      href={`/projects/${project.slug}/demo`}
      aria-label={`Try live demo of ${project.title}`}
    >
      Try live demo <Icon name="arrow" />
    </Link>
  );
}
