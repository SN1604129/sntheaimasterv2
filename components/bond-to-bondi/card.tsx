import Link from "next/link";
import Image from "next/image";
import { Icon } from "@/components/icon";
import styles from "./lab.module.css";
export function LabCard({
  heading: Heading = "h3",
}: {
  heading?: "h2" | "h3";
}) {
  return (
    <Link href="/projects/bond-to-bondi" className={styles.feature}>
      <Image
        unoptimized
        width={300}
        height={209}
        src="/bond-to-bondi.svg"
        alt=""
      />
      <div>
        <p className="eyebrow">Interactive project · Crack AI Interviews</p>
        <Heading>Bond to Bondi</Heading>
        <p>
          Explore Sydney rents and beach water quality. Check a rent estimate,
          move a rain cloud and see what two regression models learn.
        </p>
      </div>
      <span className="text-link">
        Open the lab <Icon name="arrow" />
      </span>
    </Link>
  );
}
