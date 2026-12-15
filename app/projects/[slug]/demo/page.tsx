import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject } from "@/content/projects";
import { demoSlugs, hasDemo } from "@/lib/demos";
import { pageMetadata } from "@/lib/metadata";
import { BudgetDemo } from "@/components/demos/budget";
import { ClinicalDemo } from "@/components/demos/clinical";
import styles from "@/components/demos/demo.module.css";

export const dynamicParams = false;
export function generateStaticParams() {
  return demoSlugs.map((slug) => ({ slug }));
}

const descriptions = {
  "smart-financial-assistant":
    "Adjust a fictional budget, track a savings goal and get an explanation in your language.",
  "healthcare-nlp":
    "Explore a fictional clinical note. See what the model extracts and check it against the original text.",
};

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project || !hasDemo(slug)) return {};
  return pageMetadata(`${project.title} demo`, descriptions[slug], `/projects/${slug}/demo`);
}

export default async function DemoPage({ params }: Props) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project || !hasDemo(slug)) notFound();
  const finance = slug === "smart-financial-assistant";
  const other = getProject(finance ? "healthcare-nlp" : "smart-financial-assistant");
  return (
    <article className={`container ${styles.page}`}>
      <div className={styles.row}>
        <Link className="back-link" href={`/projects/${slug}`}>← Project case study</Link>
        <p className="eyebrow"><span>Live demo</span> Groq / GPT-OSS 120B</p>
      </div>
      <h1>{project.title}</h1>
      <p className={styles.lead}>{descriptions[slug]}</p>
      {finance ? <BudgetDemo /> : <ClinicalDemo />}
      <div className={styles.foot}>
        <p>
          This web demo uses Groq to illustrate the original project. AI can make mistakes.
          For learning only. Do not use it for {finance ? "financial" : "medical"} decisions.{" "}
          <Link href="/privacy">Privacy</Link>
        </p>
        {other && <Link href={`/projects/${other.slug}/demo`}>{other.title} demo →</Link>}
      </div>
    </article>
  );
}
