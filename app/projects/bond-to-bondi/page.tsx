import Link from "next/link";
import Image from "next/image";
import { pageMetadata } from "@/lib/metadata";
import { Lab } from "@/components/bond-to-bondi/lab";
import styles from "@/components/bond-to-bondi/lab.module.css";
const repo =
  "https://github.com/SN1604129/ai-interview-prep/tree/main/week-01-bond-to-bondi";
const meta = pageMetadata(
  "Bond to Bondi · Sydney ML lab",
  "Explore two regression models trained on Sydney rental bonds, rainfall and beach water quality. Replay gradient descent and experiment with classification thresholds.",
  "/projects/bond-to-bondi",
);
const images = [
  {
    url: "/bond-to-bondi.png",
    width: 1200,
    height: 630,
    alt: "Bond to Bondi. A rental receipt above Sydney Harbour.",
  },
];
export const metadata = {
  ...meta,
  openGraph: { ...meta.openGraph, images },
  twitter: { ...meta.twitter, images },
};
export default function Page() {
  return (
    <article className={"container " + styles.lab}>
      <Link href="/projects/independent" className="back-link">
        <span aria-hidden="true">←</span> Independent Projects
      </Link>
      <header className={styles.hero}>
        <div>
          <p className="eyebrow">Project · Crack AI Interviews Week 1</p>
          <h1>
            Bond to <em>Bondi</em>
          </h1>
          <p>
            How does your rent compare with Sydney’s? What does rain tell us
            about beach water quality? Explore two models built from scratch on
            NSW data.
          </p>
          <div className={styles.links}>
            <a href="#fairrent" className="button button-primary">
              Check my rent
            </a>
            <a href="#swimcast" className="button">
              Check a beach
            </a>
            <a className="text-link" href={repo}>
              View code ↗
            </a>
          </div>
        </div>
        <Image
          src="/bond-to-bondi.svg"
          priority
          unoptimized
          width={560}
          height={390}
          alt="A rental receipt, Sydney Harbour and the surf"
        />
      </header>
      <Lab />
      <section className={styles.sources}>
        <h2>Follow the work</h2>
        <div className={styles.links}>
          <Link href="/blog/bond-to-bondi">How I built Bond to Bondi →</Link>
          <Link href="/blog/regression-metrics-bias-variance">
            Week 1 regression theory →
          </Link>
          <a href={repo}>Python and notebooks ↗</a>
          <a href="https://github.com/SN1604129/sntheaimasterv2/tree/main/components/bond-to-bondi">
            Interactive page code ↗
          </a>
          <a href={repo + "/reports/figures"}>Download charts ↗</a>
        </div>
        <p>
          Rental lodgements from{" "}
          <a href="https://www.nsw.gov.au/housing-and-construction/rental-forms-surveys-and-data/rental-bond-data">
            NSW Fair Trading
          </a>
          . Water samples from{" "}
          <a href="https://beachwatch.nsw.gov.au/waterMonitoring/waterQualityData">
            NSW Beachwatch
          </a>
          . Rain observations from the{" "}
          <a href="https://www.bom.gov.au/climate/data/">
            Bureau of Meteorology
          </a>{" "}
          via{" "}
          <a href="https://www.ncei.noaa.gov/pub/data/ghcn/daily/">
            NOAA GHCN-Daily
          </a>
          . Locality names from{" "}
          <a href="https://github.com/matthewproctor/australianpostcodes">
            Matthew Proctor and contributors
          </a>
          .
        </p>
      </section>
    </article>
  );
}
