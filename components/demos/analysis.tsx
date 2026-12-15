import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { languages, type DemoRequest, type Language } from "@/lib/demos";
import styles from "./demo.module.css";

export function useAnalysis<T>() {
  const [language, setLanguage] = useState<Language>("en");
  const [result, setResult] = useState<T | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!result) return;
    const output = document.getElementById("analysis");
    if (output && output.getBoundingClientRect().bottom > window.innerHeight)
      output.scrollIntoView({ block: "nearest" });
  }, [result]);

  function clear() {
    setResult(null);
    setError("");
  }

  async function run(input: DemoRequest) {
    if (pending) return;
    clear();
    setPending(true);
    try {
      const response = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (response.ok && data.summary) setResult(data);
      else setError(data.error || "No answer received. Please try again.");
    } catch {
      setError("Couldn’t reach the demo. Please try again.");
    } finally {
      setPending(false);
    }
  }

  function choose(value: Language) {
    if (value !== language) {
      clear();
      setLanguage(value);
    }
  }
  return { language, choose, result, pending, error, clear, run };
}

export function Actions({ analysis, label, onRun }: {
  analysis: ReturnType<typeof useAnalysis>;
  label: string;
  onRun: () => void;
}) {
  return (
    <div className={styles.actions}>
      <div role="group" aria-label="Response language" className={styles.languages}>
        {(Object.keys(languages) as Language[]).map((code) => (
          <button key={code} lang={code} aria-pressed={analysis.language === code}
            onClick={() => analysis.choose(code)}>
            {languages[code]}
          </button>
        ))}
      </div>
      <button className="button button-primary" onClick={onRun} aria-controls="analysis">
        {analysis.pending ? "Analysing…" : label} <Icon name="arrow" />
      </button>
      {analysis.error && <p role="alert" className={styles.error}>{analysis.error}</p>}
    </div>
  );
}
