import { z } from "zod";
import { budgetFields, calculateBudget, notes } from "@/lib/demos";

function amount({ min, max }: { min: number; max: number }) {
  return z.int().min(min).max(max).multipleOf(100);
}

const language = z.enum(["en", "bn", "hi"]);
export const requestSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("budget"),
    language,
    budget: z.strictObject({
      income: amount(budgetFields.income),
      expenses: amount(budgetFields.expenses),
      saved: amount(budgetFields.saved),
      goal: amount(budgetFields.goal),
    }),
  }),
  z.strictObject({
    kind: z.literal("clinical"),
    language,
    note: z.enum(["visit", "review", "rehab"]),
  }),
]);

const budgetOutput = z.strictObject({ summary: z.string(), comparison: z.string() });
const clinicalOutput = z.strictObject({
  summary: z.string(),
  entities: z.array(z.strictObject({
    text: z.string(),
    type: z.enum(["Symptom", "Condition", "Medication", "Care", "Time", "Event"]),
    negated: z.boolean(),
  })),
  relations: z.array(z.strictObject({
    source: z.string(), link: z.string(), target: z.string(),
  })),
});
export type BudgetOutput = z.infer<typeof budgetOutput>;
export type ClinicalOutput = z.infer<typeof clinicalOutput>;

function prepare(input: z.infer<typeof requestSchema>) {
  const outputLanguage = { en: "English", bn: "Bengali in Bengali script", hi: "Hindi in Devanagari" }[input.language];
  if (input.kind === "budget") {
    const budget = calculateBudget(input.budget);
    const timeline = (months: number | null) => months === null
      ? "unreachable at this rate"
      : months === 0 ? "already reached" : `${months} month(s)`;
    return {
      schema: budgetOutput,
      instructions: `Explain only this fictional monthly budget in ${outputLanguage}. Write naturally in the third person. Use AUD and the supplied numbers exactly. In summary describe the monthly balance and savings timeline assuming all surplus is saved. In comparison describe how the hypothetical change affects this specific timeline. At most two short sentences per field. No Markdown, general rules, investing, recommendations or personal advice.`,
      data: JSON.stringify({
        ...input.budget,
        monthlyBalance: budget.balance,
        timeToTarget: timeline(budget.months),
        hypotheticalMonthlySpendingReduction: budget.spendingReduction,
        newMonthlyBalance: budget.adjustedBalance,
        newTimeToTarget: timeline(budget.adjustedMonths),
      }),
    };
  }
  return {
    schema: clinicalOutput,
    instructions: `Analyse only the supplied fictional note. Give a concise two-sentence factual summary in ${outputLanguage}. Preserve negations and timing. Never infer diagnoses or causality, advise, prescribe or add facts. Extract up to eight distinct entities. Use exact, non-overlapping English substrings copied verbatim from the note, without punctuation or negation words. Set negated only when the note denies the finding. Extract up to three explicit relations between entities. Copy source and target verbatim from the note. Write the link as a short English phrase so source, link, target form a fact supported by the note. No Markdown.`,
    data: notes[input.note].text,
  };
}

export class DemoFailure extends Error {
  constructor(public status: number) {
    super("Demo unavailable");
  }
}

function checkText(value: string, max = 750) {
  if (!value.trim() || value.length > max) throw new DemoFailure(502);
  return value.trim();
}

export async function generate(input: z.infer<typeof requestSchema>, apiKey: string) {
  const { instructions, data, schema } = prepare(input);
  const jsonSchema = z.toJSONSchema(schema, { target: "draft-7" });
  delete jsonSchema.$schema;
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "openai/gpt-oss-120b",
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: data },
      ],
      reasoning_effort: "low",
      include_reasoning: false,
      max_completion_tokens: 1500,
      response_format: {
        type: "json_schema",
        json_schema: { name: input.kind, strict: true, schema: jsonSchema },
      },
    }),
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) {
    // Keep provider messages, prompts and authorisation headers out of logs and responses.
    console.warn("Groq demo request failed", input.kind, response.status);
    throw new DemoFailure(response.status === 429 ? 429 : 502);
  }
  const payload = await response.json();
  const result = JSON.parse(payload.choices[0].message.content);
  if (input.kind === "budget") {
    const value = budgetOutput.parse(result);
    return { summary: checkText(value.summary), comparison: checkText(value.comparison) };
  }
  const value = clinicalOutput.parse(result);
  const inNote = (phrase: string) => Boolean(phrase.trim()) && data.includes(phrase);
  const entities = value.entities.filter((entity) => inNote(entity.text)).slice(0, 8);
  if (!entities.length) throw new DemoFailure(502);
  const relations = value.relations.filter(({ source, target, link }) =>
    inNote(source) && inNote(target) && link.trim() && link.length <= 80,
  ).slice(0, 3);
  return { summary: checkText(value.summary), entities, relations };
}
