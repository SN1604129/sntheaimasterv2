import Link from "next/link";
import {
  allProjects,
  projectGroups,
  projectLinks,
  type ProjectGroup,
} from "@/content/project-groups";
import {
  featuredProjects,
  moreProjects,
  projects,
  undergraduateThesis,
} from "@/content/projects";
import { LabCard } from "./bond-to-bondi/card";
import { DemoLink } from "./demo-link";
import { Icon } from "./icon";
import { ProjectVisual } from "./project-visual";

const ordered = [
  ...featuredProjects,
  ...projects.filter((project) => !project.featured),
];

// The lab and the shorter project summaries have their own layouts.
const sections = projectGroups.map((group) => {
  const studies = ordered.filter((project) => project.group === group.name);
  const lab = group.name === "Independent";
  const summaries = lab
    ? moreProjects
    : group.name === "University"
      ? [undergraduateThesis]
      : [];
  const count = studies.length + summaries.length + Number(lab);
  return { group, studies, lab, summaries, count };
});

export function ProjectsBrowser({ category }: { category?: ProjectGroup }) {
  const selected = category ?? allProjects;
  const visible = sections.filter(
    ({ group }) => !category || group.name === category.name,
  );
  const total = visible.reduce((sum, section) => sum + section.count, 0);
  const Heading = category ? "h2" : "h3";

  return (
    <div className="container projects-page">
      <header className="page-hero">
        <p className="eyebrow">Sudipta Nath · Portfolio</p>
        <h1>
          {selected.name} <span>Projects</span>
        </h1>
        <p>{selected.description}</p>
      </header>
      <div className="project-index-tools">
        <nav className="topic-filters" aria-label="Project categories">
          {projectLinks.map(({ name, href }) => (
            <Link
              href={href}
              key={href}
              aria-current={name === selected.name ? "page" : undefined}
            >
              {name === "All" ? "All projects" : name}
            </Link>
          ))}
        </nav>
        <p className="article-count">
          {total} {total === 1 ? "project" : "projects"}
        </p>
      </div>
      {visible.map(({ group, studies, lab, summaries, count }) => (
        <section
          className="projects-group"
          key={group.name}
          aria-label={group.name + " projects"}
        >
          {!category && (
            <div className="subsection-heading">
              <h2>
                <Link href={group.href}>{group.name} Projects</Link>
              </h2>
              <Link className="text-link" href={group.href}>
                {count} {count === 1 ? "project" : "projects"}
                <span className="sr-only"> in {group.name} Projects</span>
                <Icon name="arrow" />
              </Link>
            </div>
          )}
          {lab && <LabCard heading={Heading} />}
          {studies.length > 0 && (
            <div className="project-index-grid">
              {studies.map((project) => (
                <article key={project.slug}>
                  <Link
                    className="project-image-link"
                    href={`/projects/${project.slug}`}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <ProjectVisual variant={project.visual} />
                  </Link>
                  <div className="featured-copy">
                    <p className="eyebrow">{project.category}</p>
                    <Heading>
                      <Link href={`/projects/${project.slug}`}>
                        {project.title}
                      </Link>
                    </Heading>
                    <p className="project-outcome">{project.outcome}</p>
                    <ul className="tag-list" aria-label="Technologies">
                      {project.tags.map((tag) => (
                        <li key={tag}>{tag}</li>
                      ))}
                    </ul>
                    <Link
                      href={`/projects/${project.slug}`}
                      className="text-link"
                    >
                      Explore case study <Icon name="arrow" />
                    </Link>
                    <DemoLink project={project} />
                  </div>
                </article>
              ))}
            </div>
          )}
          {summaries.length > 0 && (
            <div className="more-projects">
              {summaries.map((project) => (
                <article className="small-project" key={project.title}>
                  <div className="small-project-top">
                    <p className="eyebrow">{project.category}</p>
                    {project.status && (
                      <span className="status-tag">{project.status}</span>
                    )}
                  </div>
                  <Heading>{project.title}</Heading>
                  <p>{project.description}</p>
                  <a
                    className="text-link"
                    href={project.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {project.linkLabel} <Icon name="external" />
                  </a>
                </article>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
