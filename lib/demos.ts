export const demoSlugs = ["smart-financial-assistant", "healthcare-nlp"] as const;

export function hasDemo(slug: string): slug is (typeof demoSlugs)[number] {
  return demoSlugs.some((name) => name === slug);
}

export const languages = { en: "English", bn: "বাংলা", hi: "हिन्दी" };
export type Language = keyof typeof languages;

export const budgetFields = {
  income: { label: "Monthly take-home pay", min: 1000, max: 12000 },
  expenses: { label: "Monthly spending", min: 0, max: 12000 },
  saved: { label: "Already saved", min: 0, max: 20000 },
  goal: { label: "Savings target", min: 500, max: 30000 },
};
export type Budget = Record<keyof typeof budgetFields, number>;

export function calculateBudget({ income, expenses, saved, goal }: Budget) {
  const balance = income - expenses;
  const gap = Math.max(0, goal - saved);
  const months = (amount: number) =>
    gap === 0 ? 0 : amount > 0 ? Math.ceil(gap / amount) : null;
  const change = Math.min(200, expenses);
  return {
    balance,
    gap,
    months: months(balance),
    spendingReduction: change,
    adjustedBalance: balance + change,
    adjustedMonths: months(balance + change),
  };
}

// Clients select a sample ID. Only these fictional notes can reach the model.
export const notes = {
  visit: {
    title: "Clinic visit",
    text: "The patient reported a headache for three days and denied fever. The headache improved after rest. A follow-up visit was scheduled for Friday.",
  },
  review: {
    title: "Medication review",
    text: "At the follow-up appointment, the patient reported taking metformin for type 2 diabetes. Nausea began two days after starting metformin. No vomiting was reported. The clinician recorded the symptoms for review.",
  },
  rehab: {
    title: "Physiotherapy",
    text: "The patient attended physiotherapy for left knee pain after a fall. Walking improved over two weeks. Mild stiffness persisted in the morning. The patient reported no swelling.",
  },
} as const;
export type NoteId = keyof typeof notes;

export type DemoRequest =
  | { kind: "budget"; budget: Budget; language: Language }
  | { kind: "clinical"; note: NoteId; language: Language };
