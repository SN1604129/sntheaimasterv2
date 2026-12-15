"use client";

import { useState } from "react";
import type { BudgetOutput } from "@/app/api/demo/model";
import { budgetFields, calculateBudget, type Budget } from "@/lib/demos";
import { Actions, useAnalysis } from "./analysis";
import styles from "./demo.module.css";

const examples = {
  Graduate: { income: 5200, expenses: 3700, saved: 2400, goal: 12000 },
  Student: { income: 2400, expenses: 2100, saved: 800, goal: 2000 },
  Shortfall: { income: 3900, expenses: 4000, saved: 1800, goal: 3000 },
};
const money = new Intl.NumberFormat("en-AU", {
  style: "currency", currency: "AUD", maximumFractionDigits: 0,
});

function timeline(months: number | null) {
  if (months === null) return "No surplus";
  if (months === 0) return "Reached";
  return months === 1 ? "1 month" : `${months} months`;
}

export function BudgetDemo() {
  const [example, setExample] = useState<keyof typeof examples>("Graduate");
  const [budget, setBudget] = useState<Budget>(examples.Graduate);
  const analysis = useAnalysis<BudgetOutput>();
  const { language, pending, result } = analysis;
  const { balance, gap, months, spendingReduction, adjustedMonths } = calculateBudget(budget);
  const percent = Math.min(100, 100 * budget.saved / budget.goal);

  function update(next: Budget) {
    analysis.clear();
    setBudget(next);
  }

  return (
    <div className={styles.grid}>
      <fieldset className={styles.panel} disabled={pending} aria-label="Monthly budget">
        <div className={styles.row}>
          <h2>Monthly budget</h2>
          <button className={styles.reset} onClick={() => update(examples[example])}>Reset</button>
        </div>
        <select aria-label="Example budget" value={example} onChange={(event) => {
          const next = event.target.value as keyof typeof examples;
          setExample(next);
          update(examples[next]);
        }}>
          {Object.keys(examples).map((name) => <option key={name} value={name}>{name} · AUD</option>)}
        </select>
        <div className={styles.sliders}>
          {(Object.keys(budgetFields) as (keyof Budget)[]).map((key) => {
            const { label, min, max } = budgetFields[key];
            const amount = money.format(budget[key]);
            return (
              <div key={key}>
                <div className={styles.row}>
                  <label htmlFor={key}>{label}</label><strong>{amount}</strong>
                </div>
                <input id={key} type="range" min={min} max={max} step={100} value={budget[key]}
                  aria-valuetext={amount}
                  onChange={(event) => update({ ...budget, [key]: event.target.valueAsNumber })} />
              </div>
            );
          })}
        </div>
        <p className={styles.hint}>Use invented amounts. Groq receives the figures when you request an explanation.</p>
        <Actions label="Explain budget" analysis={analysis}
          onRun={() => analysis.run({ kind: "budget", budget, language })} />
      </fieldset>
      <section className={styles.panel}>
        <h2>Savings outlook</h2>
        <div className={styles.figures}>
          <div>
            <span>Monthly {balance < 0 ? "shortfall" : "surplus"}</span>
            <strong className={balance < 0 ? styles.error : undefined}>{money.format(Math.abs(balance))}</strong>
          </div>
          <div><span>Time to target</span><strong>{timeline(months)}</strong></div>
        </div>
        <div className={styles.row}>
          <span>Saved so far</span><strong>{money.format(budget.saved)} of {money.format(budget.goal)}</strong>
        </div>
        <div className={styles.bar} aria-hidden="true"><div style={{ width: `${percent}%` }} /></div>
        <div className={styles.row}>
          <span>{Math.floor(percent)}% funded</span><span>{money.format(gap)} remaining</span>
        </div>
        <p className={styles.hint}>The calculation assumes all monthly surplus goes into savings, with no interest or fees.</p>
        {spendingReduction > 0 && (
          <div className={styles.scenario}>
            <span>With {money.format(spendingReduction)} less spending each month</span>
            <strong>{timeline(adjustedMonths)}</strong>
          </div>
        )}
        <div id="analysis" className={styles.explanation} aria-live="polite">
          <h3>AI explanation</h3>
          {result ? (
            <div lang={language}>
              <p>{result.summary}</p>
              {spendingReduction > 0 && <p>{result.comparison}</p>}
            </div>
          ) : <p>{pending ? "Writing the explanation…" : "Choose a language and select “Explain budget” for a breakdown of the savings timeline."}</p>}
        </div>
      </section>
    </div>
  );
}
