"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";

export function CodeBlock({
  language,
  ...props
}: ComponentProps<"pre"> & { language?: string }) {
  const pre = useRef<HTMLPreElement>(null);
  const [label, setLabel] = useState("Copy code");

  useEffect(() => {
    if (label === "Copy code") return;
    const timer = setTimeout(() => setLabel("Copy code"), 2500);
    return () => clearTimeout(timer);
  }, [label]);

  async function copy() {
    if (!pre.current) return;
    try {
      await navigator.clipboard.writeText(pre.current.textContent);
      setLabel("Copied");
    } catch {
      setLabel("Select and copy manually");
    }
  }

  return (
    <div className="article-code">
      <div>
        <span>{language || "Code"}</span>
        <button type="button" onClick={copy} aria-live="polite">{label}</button>
      </div>
      <pre {...props} ref={pre} tabIndex={0} />
    </div>
  );
}
