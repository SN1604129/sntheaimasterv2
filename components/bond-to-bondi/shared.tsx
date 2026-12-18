import { useEffect, useRef, type ReactNode } from "react";
import s from "./lab.module.css";
export const dollars = (n: number) =>
  "$" + Math.round(n).toLocaleString("en-AU");
export const pct = (n: number) => (n * 100).toFixed(1) + "%";
export const number = (n: number) => Math.round(n).toLocaleString("en-AU");
export const month = (date: string) =>
  new Date(date + "-01T00:00:00Z").toLocaleDateString("en-AU", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export const palette = ["var(--ink)", "var(--sea)", "var(--gold)"];
export const axis = {
  fontSize: 11,
  stroke: "var(--muted)",
  axisLine: false,
  tickLine: false,
};
export const tip = {
  fontSize: 12,
  backgroundColor: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 5,
};
export function Animated({
  value,
  format = number,
}: {
  value: number;
  format?: (n: number) => string;
}) {
  const element = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    const from = prev.current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = format(value);
      prev.current = value;
      return;
    }
    let id = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / 350));
      prev.current = from + (value - from) * (1 - (1 - progress) ** 3);
      el.textContent = format(prev.current);
      if (progress < 1) id = requestAnimationFrame(tick);
    };
    tick(start);
    return () => cancelAnimationFrame(id);
  }, [value, format]);
  return <span ref={element}>{format(value)}</span>;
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
  return (
    <section className={s.section} id={id}>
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
