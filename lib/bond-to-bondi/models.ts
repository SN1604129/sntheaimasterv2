export type Place = {
  postcode: number;
  suburb: string;
  region: string;
  aliases: string[];
  median_rent: number;
};
type Linear = { intercept: number; features: string[]; coefficients: number[] };
type RentMetrics = { mae: number; rmse: number; r2: number };
export type FairRent = Linear & {
  month: string;
  target: "log_weekly_rent";
  labels: Record<string, string>;
  postcodes: Place[];
  baseline: { sydney_median: number; intercept_dollars: number };
  dwelling_types: { code: string; label: string }[];
  months_since_start_now: number;
  fair_band: { low_ratio: number; high_ratio: number };
  metrics: RentMetrics & { baseline_mae: number };
  results: Record<string, RentMetrics>;
  training_history: {
    epoch: number;
    intercept: number;
    top_coefficients: Record<string, number>;
    train_loss: number;
    val_loss: number;
  }[];
  train_n: number;
  test_n: number;
};
export type Beach = {
  name: string;
  type: "ocean" | "harbour";
  lat: number;
  lon: number;
};
export type Threshold = {
  t: number;
  precision: number;
  recall: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  accuracy: number;
  f1: number;
};
type SwimMetrics = Threshold & { pr_auc: number };
export type SwimCast = Linear & {
  scaler: { mean: number[]; std: number[] };
  beaches: Beach[];
  threshold: number;
  threshold_grid: Threshold[];
  curve: Record<Beach["type"], { rain: number; p: number }[]>;
  metrics: SwimMetrics;
  results: Record<string, SwimMetrics>;
  validation: Threshold;
  train_n: number;
  val_n: number;
  test_n: number;
};
export type Bias = {
  postcodes: {
    postcode: number;
    suburb: string;
    x: number[];
    y: number[];
    train_mask: boolean[];
    degrees: {
      degree: number;
      curve: number[];
      train_error: number;
      val_error: number;
    }[];
  }[];
};
export type Story = {
  rent_trend: {
    points: { month: string; median_rent: number }[];
    pct_change: number;
    biggest_jump_month: string;
  };
  postcode_extremes: {
    cheapest: Omit<Place, "aliases">[];
    priciest: Omit<Place, "aliases">[];
  };
  bedroom_cost: {
    rows: { bedrooms: number; dwelling: string; median_rent: number }[];
    per_extra_bedroom: number;
  };
  rain_vs_bacteria: {
    points: { rain_48h: number; enterococci: number }[];
    bins: { bin: string; pct_unsafe: number; n: number }[];
    safe_limit: number;
  };
  beach_ranking: {
    beaches: { name: string; type: string; pct_safe: number; n: number }[];
    heatmap: { beach: string; month: number; pct_unsafe: number }[];
  };
  model_check: {
    points: { actual: number; predicted: number }[];
    mae: number;
    pr_curve: { precision: number; recall: number }[];
  };
  bonds_n: number;
  samples_n: number;
};
export type Models = {
  fairrent: FairRent;
  swimcast: SwimCast;
  bias_variance: Bias;
  story: Story;
};
export type RentInputs = {
  postcode: number;
  bedrooms: number;
  dwelling: string;
  weekly: number;
  months?: number;
};
export type SwimInputs = {
  beach: Beach;
  rain: number;
  summer?: boolean;
  rain24?: number;
  rain72?: number;
};

export function predictRent(input: RentInputs, model: FairRent) {
  const pc = "pc_" + input.postcode;
  const keys = [
    "bedrooms",
    "dwelling_" + input.dwelling,
    model.features.includes(pc) ? pc : "pc_other",
    "months_since_start",
  ];
  const amounts = [
    input.bedrooms,
    1,
    1,
    input.months ?? model.months_since_start_now,
  ];
  let log = model.intercept;
  const contributions = [
    { label: "Sydney base", amount: Math.round(Math.exp(log)) },
  ];
  keys.forEach((key, i) => {
    const before = Math.round(Math.exp(log));
    const j = model.features.indexOf(key);
    if (j >= 0) log += model.coefficients[j] * amounts[i];
    const label = [
      input.bedrooms + " bedroom" + (input.bedrooms === 1 ? "" : "s"),
      model.dwelling_types.find((d) => d.code === input.dwelling)?.label ||
        model.labels[key] ||
        input.dwelling,
      model.labels[key],
      "Time trend",
    ][i];
    // Difference of rounded running totals keeps receipt and chart identical.
    contributions.push({ label, amount: Math.round(Math.exp(log)) - before });
  });
  const exact = Math.exp(log);
  const rent = Math.round(exact),
    low = Math.round(exact * model.fair_band.low_ratio),
    high = Math.round(exact * model.fair_band.high_ratio);
  return {
    rent,
    exact,
    low,
    high,
    verdict:
      input.weekly < low
        ? "Bargain"
        : input.weekly > high
          ? "Overpriced"
          : "Fair",
    contributions,
  };
}

export function predictSwimRisk(input: SwimInputs, model: SwimCast) {
  const { rain, beach } = input;
  const values: Record<string, number> = {
    rain_24h: input.rain24 ?? rain * 0.6,
    rain_48h: rain,
    rain_72h: input.rain72 ?? rain * 1.2,
    type_harbour: Number(beach.type === "harbour"),
    summer: Number(input.summer ?? true),
    ["site_" + beach.name]: 1,
  };
  const z = model.features.reduce(
    (sum, key, i) =>
      sum +
      (model.coefficients[i] * ((values[key] ?? 0) - model.scaler.mean[i])) /
        model.scaler.std[i],
    model.intercept,
  );
  const p = 1 / (1 + Math.exp(-z));
  return {
    p,
    verdict:
      p >= model.threshold
        ? "Flagged"
        : p >= model.threshold * 0.5
          ? "Near cutoff"
          : "Below cutoff",
  };
}

export function swimmersAtThreshold(grid: Threshold[], t: number) {
  const row = grid.reduce((best, r) =>
    Math.abs(r.t - t) < Math.abs(best.t - t) ? r : best,
  );
  const total = row.tp + row.tn + row.fp + row.fn;
  const counts = [row.tp, row.fp, row.tn, row.fn].map((n) => (n * 100) / total);
  const split = counts.map(Math.floor);
  // Largest remainders preserve a total of exactly 100 icons.
  const order = counts
    .map((v, i) => ({ i, f: v - split[i] }))
    .sort((a, b) => b.f - a.f);
  const left = 100 - split.reduce((a, b) => a + b, 0);
  order.slice(0, left).forEach(({ i }) => split[i]++);
  return { tp: split[0], fp: split[1], tn: split[2], fn: split[3] };
}
