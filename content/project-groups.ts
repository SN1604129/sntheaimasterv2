export const allProjects = {
  name: "All",
  href: "/projects",
  description:
    "Explore my university and independent projects, industry experience and software built for clients.",
} as const;

export const projectGroups = [
  {
    name: "University",
    href: "/projects/university",
    description:
      "Language models, clinical NLP, robotics and computer vision from my studies at Macquarie University and CUET.",
  },
  {
    name: "Independent",
    href: "/projects/independent",
    description:
      "Explore Sydney data in Bond to Bondi and follow my experiments with language models and multimodal AI.",
  },
  {
    name: "Industry",
    href: "/projects/industry",
    description:
      "How I tested vision models and built a document forensics pipeline during my AI engineering internship at Truuth.",
  },
  {
    name: "Client",
    href: "/projects/client",
    description:
      "Websites and AI tools I built for businesses, from online food orders to student enquiries.",
  },
] as const;

export type ProjectGroup = (typeof projectGroups)[number];
export const projectLinks = [allProjects, ...projectGroups];

export function groupForSlug(slug: string) {
  return projectGroups.find((group) => group.href === `/projects/${slug}`);
}
