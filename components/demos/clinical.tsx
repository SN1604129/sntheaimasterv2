"use client";

import { useState, type ReactNode } from "react";
import type { ClinicalOutput } from "@/app/api/demo/model";
import { notes, type NoteId } from "@/lib/demos";
import { Actions, useAnalysis } from "./analysis";
import styles from "./demo.module.css";

function HighlightedNote({ text, entities }: { text: string; entities: ClinicalOutput["entities"] }) {
  const matches = entities.map((entity) => ({ ...entity, start: text.indexOf(entity.text) }))
    .sort((a, b) => a.start - b.start || b.text.length - a.text.length);
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start < cursor) continue;
    parts.push(text.slice(cursor, match.start));
    parts.push(
      <mark key={match.start} className={match.negated ? styles.negated : undefined}>
        {match.text}
      </mark>,
    );
    cursor = match.start + match.text.length;
  }
  return <>{parts}{text.slice(cursor)}</>;
}

const tasks = [
  ["Summary", "Read the main points in English, Bengali or Hindi."],
  ["Clinical terms", "Find symptoms, medications and events. Check which findings the note explicitly rules out."],
  ["Relationships", "See how the terms connect, including when events happened."],
];

export function ClinicalDemo() {
  const [note, setNote] = useState<NoteId>("visit");
  const analysis = useAnalysis<ClinicalOutput>();
  const { result, language, pending } = analysis;
  return (
    <div className={styles.grid}>
      <fieldset className={styles.panel} disabled={pending} aria-label="Source note">
        <h2>Sample note</h2>
        <select aria-label="Clinical example" value={note} onChange={(event) => {
          analysis.clear();
          setNote(event.target.value as NoteId);
        }}>
          {Object.entries(notes).map(([id, item]) => <option key={id} value={id}>{item.title}</option>)}
        </select>
        <div className={styles.note}>
          <p className="eyebrow">Fictional record / English</p>
          <p><HighlightedNote text={notes[note].text} entities={result?.entities ?? []} /></p>
        </div>
        <p className={styles.hint}>Groq receives only the selected sample and language. All three notes are fictional.</p>
        <Actions label="Analyse note" analysis={analysis}
          onRun={() => analysis.run({ kind: "clinical", note, language })} />
      </fieldset>
      <section className={styles.panel}>
        <h2>Note analysis</h2>
        <div id="analysis" aria-live="polite">
          {result ? (
            <>
              <h3>Summary</h3>
              <p lang={language}>{result.summary}</p>
              <h3>Clinical terms</h3>
              <ul className={styles.terms}>
                {result.entities.map(({ text, type, negated }, index) => (
                  <li key={index} className={negated ? styles.negated : undefined}>
                    {text} <span>{type}{negated && " · Negated"}</span>
                  </li>
                ))}
              </ul>
              <h3>Relationships</h3>
              {result.relations.length ? (
                <ul className={styles.facts}>
                  {result.relations.map(({ source, link, target }, index) => (
                    <li key={index}>{source} <span>{link}</span> {target}</li>
                  ))}
                </ul>
              ) : <p>No explicit relationships found.</p>}
            </>
          ) : (
            <>
              <p className={styles.hint}>{pending ? "Analysing the selected note…" : "Choose a language for the summary, then select “Analyse note”."}</p>
              <ol className={styles.tasks}>
                {tasks.map(([title, description], index) => (
                  <li key={title}>
                    <span aria-hidden="true">0{index + 1}</span>
                    <div><h3>{title}</h3><p>{description}</p></div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
