import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, useInView } from "motion/react";
import { ease, useQuiet, useEntrance } from "./motion";
import s from "./lab.module.css";
export const dollars = (n: number) => "$" + integer.format(Math.round(n));
export const pct = (n: number) => (n * 100).toFixed(1) + "%";
export const number = (n: number) => integer.format(Math.round(n));
export const month = (date: string) =>
  new Date(date + "-01T00:00:00Z").toLocaleDateString("en-AU", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export const palette = ["var(--ink)", "var(--sea)", "var(--gold)"];
const integer = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 });
export function Animated({
  value,
  format = number,
  delay = 0,
  enter = false,
}: {
  value: number;
  format?: (n: number) => string;
  delay?: number;
  enter?: boolean;
}) {
  const [initial] = useState(enter ? 0 : value);
  const element = useRef<HTMLSpanElement>(null);
  const current = useRef(enter ? 0 : value);
  const visible = useInView(element, { once: true, initial: !enter });
  const quiet = useQuiet();
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    const draw = (n: number) => {
      current.current = n;
      const label = format(n);
      if (el.textContent !== label) el.textContent = label;
    };
    if (quiet || value === current.current) {
      draw(value);
      return;
    }
    if (enter && !visible) return;
    draw(current.current);
    const control = animate(current.current, value, {
      duration: 0.45,
      delay,
      ease,
      onUpdate: draw,
      onComplete: () => draw(value),
    });
    return () => control.stop();
  }, [value, format, delay, visible, quiet, enter]);
  return (
    <span className={s.count} role="group" aria-label={format(value)}>
      <span ref={element} aria-hidden="true">
        {quiet ? format(value) : format(initial)}
      </span>
    </span>
  );
}
export function Section({
  id,
  index,
  title,
  lead,
  children,
}: {
  id: string;
  index: string;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  const entrance = useEntrance<HTMLElement>();
  return (
    <section {...entrance} className={s.section} id={id}>
      <p className="eyebrow">{index}</p>
      <h2>{title}</h2>
      <p className={s.lead}>{lead}</p>
      {children}
    </section>
  );
}
export function Stat({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <strong>{children}</strong>
      <span>{label}</span>
    </div>
  );
}
