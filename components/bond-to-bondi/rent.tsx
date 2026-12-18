import { useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  type FairRent,
  type RentInputs,
  type Place,
  predictRent,
} from "@/lib/bond-to-bondi/models";
import { Animated, axis, tip, Section, month, dollars } from "./shared";
import s from "./lab.module.css";

function Picker({
  places,
  place,
  choose,
}: {
  places: Place[];
  place: Place;
  choose: (p: Place) => void;
}) {
  const [query, setQuery] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const matches = useMemo(
    () =>
      places
        .filter((p) =>
          [p.suburb, String(p.postcode), ...p.aliases].some((key) =>
            key.toLowerCase().includes(query?.trim().toLowerCase() || ""),
          ),
        )
        .slice(0, 9),
    [places, query],
  );
  const select = (p: Place) => {
    choose(p);
    setQuery(null);
    setIndex(0);
  };
  return (
    <div className={s.picker}>
      <label htmlFor="suburb">Suburb or postcode</label>
      <input
        id="suburb"
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={query !== null}
        aria-controls="places"
        aria-activedescendant={
          query !== null && matches[index] ? "option-" + index : undefined
        }
        value={query ?? place.suburb + " · " + place.postcode}
        onFocus={(e) => e.target.select()}
        onClick={() => {
          if (query === null) setQuery("");
        }}
        onBlur={() => {
          setQuery(null);
          setIndex(0);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setIndex(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setQuery(null);
          if (e.key === "Enter" && query !== null && matches[index])
            select(matches[index]);
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (query === null) {
              setQuery("");
              setIndex(0);
              return;
            }
            const next = Math.max(
              0,
              Math.min(
                matches.length - 1,
                index + (e.key === "ArrowDown" ? 1 : -1),
              ),
            );
            setIndex(next);
            document
              .getElementById("option-" + next)
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
      />
      <div
        role="listbox"
        id="places"
        aria-label="Matching postcodes"
        hidden={query === null}
      >
        {matches.map((p, i) => (
          <div
            key={p.postcode}
            id={"option-" + i}
            role="option"
            aria-selected={i === index}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => select(p)}
          >
            {p.suburb} · {p.postcode}
            <small>
              {p.aliases
                .filter(
                  (a) =>
                    a !== p.suburb &&
                    query &&
                    a.toLowerCase().includes(query.toLowerCase()),
                )
                .join(", ") || p.region}
            </small>
          </div>
        ))}
        {!matches.length && <p>No match. Try a Sydney postcode.</p>}
      </div>
    </div>
  );
}
function Waterfall({ items }: { items: { label: string; amount: number }[] }) {
  const sums = items.map((_, i) =>
    items.slice(0, i + 1).reduce((a, b) => a + b.amount, 0),
  );
  const max = Math.max(...sums);
  const y = (v: number) => 164 - (141 * v) / max;
  return (
    <svg
      className={s.waterfall}
      viewBox="0 0 360 196"
      role="img"
      aria-label="Waterfall of the receipt amounts, from base to predicted rent"
    >
      {sums.concat(sums.at(-1)!).map((v, i) => {
        const start = i === 5 ? 0 : sums[i - 1] || 0,
          x = 8 + i * 59;
        return (
          <g key={i}>
            <rect
              x={x}
              width="44"
              y={Math.min(y(v), y(start))}
              height={Math.max(2, Math.abs(y(v) - y(start)))}
              rx="3"
              fill={
                i === 5
                  ? "var(--sea)"
                  : v < start
                    ? "var(--gold)"
                    : "var(--ink)"
              }
            />
            {i < 5 && (
              <line
                x1={x + 44}
                x2={x + 59}
                y1={y(v)}
                y2={y(v)}
                stroke="var(--muted)"
                strokeDasharray="3 2"
              />
            )}
            <text
              x={x + 22}
              y={Math.min(y(v), y(start)) - 6}
              textAnchor="middle"
            >
              {i > 0 && i < 5 && v > start ? "+" : ""}
              {v - start}
            </text>
            <text x={x + 22} y="186" textAnchor="middle">
              {["Base", "Beds", "Type", "Area", "Time", "Rent"][i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Rent({
  model,
  input,
  update,
}: {
  model: FairRent;
  input: RentInputs;
  update: (next: RentInputs) => void;
}) {
  const place = model.postcodes.find((p) => p.postcode === input.postcode)!;
  const result = useMemo(() => predictRent(input, model), [input, model]);
  const { low, high, rent, contributions } = result;
  const marker = (v: number) =>
    Math.max(
      1,
      Math.min(99, 50 + ((v - (low + high) / 2) / (high - low)) * 48),
    );
  const local = model.postcodes
    .filter(
      (p) => p.region === place.region && p.median_rent < place.median_rent,
    )
    .sort((a, b) => a.median_rent - b.median_rent)
    .slice(0, 3);
  const diff = input.weekly - rent;
  return (
    <Section
      id="fairrent"
      index="01 / FairRent · Linear regression"
      title="Your rent, line by line."
      lead="Start with a Sydney postcode. Change one detail and watch the weekly estimate move."
    >
      <div className={s.duo}>
        <div className={s.panel}>
          <Picker
            places={model.postcodes}
            place={place}
            choose={(p) => update({ ...input, postcode: p.postcode })}
          />
          <p className={s.small}>
            Some suburbs share a postcode. Estimates cover the whole postcode.
          </p>
          <div className={s.between}>
            <span>Bedrooms</span>
            <div className={s.stepper}>
              <button
                aria-label="Fewer bedrooms"
                disabled={input.bedrooms === 0}
                onClick={() =>
                  update({ ...input, bedrooms: input.bedrooms - 1 })
                }
              >
                −
              </button>
              <b>{input.bedrooms}</b>
              <button
                aria-label="More bedrooms"
                disabled={input.bedrooms === 6}
                onClick={() =>
                  update({ ...input, bedrooms: input.bedrooms + 1 })
                }
              >
                +
              </button>
            </div>
          </div>
          <span>Dwelling type</span>
          <div role="group" aria-label="Dwelling type" className={s.choices}>
            {model.dwelling_types.map((d) => (
              <button
                key={d.code}
                aria-pressed={d.code === input.dwelling}
                onClick={() => update({ ...input, dwelling: d.code })}
              >
                {d.code === "T" ? "Townhouse" : d.label}
              </button>
            ))}
          </div>
          <label>
            Your weekly rent (AUD)
            <input
              type="number"
              autoComplete="off"
              inputMode="numeric"
              min="1"
              max="99999"
              value={input.weekly || ""}
              placeholder="Enter weekly rent"
              onChange={(e) =>
                update({
                  ...input,
                  weekly: Math.min(
                    99999,
                    Math.max(0, Math.round(Number(e.target.value))),
                  ),
                })
              }
            />
          </label>
          <p className={s.small}>
            Estimate for {month(model.month)}. Everything runs in your browser.
            Nothing you type is stored or sent.
          </p>
        </div>
        <div className={s.receiptGroup}>
          <div className={s.receipt}>
            <div className={s.between}>
              <b>FAIRRENT</b>
              <span>{month(model.month)} · AUD</span>
            </div>
            <div>
              {contributions.map(({ label, amount }, i) => (
                <div className={s.entry} key={label + amount}>
                  <span>{label}</span>
                  <span>
                    {amount < 0 ? "−" : i && amount ? "+" : ""}
                    {dollars(Math.abs(amount))}
                  </span>
                </div>
              ))}
            </div>
            <div className={s.between}>
              <span>Fair rent</span>
              <strong>
                <Animated value={rent} format={dollars} />
                <small> / wk</small>
              </strong>
            </div>
            {input.weekly > 0 && (
              <div className={s.between}>
                <span>Your rent</span>
                <b>{dollars(input.weekly)}</b>
              </div>
            )}
            <div className={s.barcode} aria-hidden="true" />
            <small>
              SYD · {place.postcode} · {input.bedrooms} BED · {input.dwelling}
            </small>
          </div>
          <p className={s.small}>
            An estimate from past rental bond data, not a valuation or financial
            advice.
          </p>
        </div>
      </div>
      <div className={s.duo}>
        <div className={s.panel}>
          <h3>What moves the estimate?</h3>
          <Waterfall items={contributions} />
          <p className={s.small}>
            Each line adds a learned weight in log space. The dollar changes
            depend on the order shown. The base is a reference studio at the
            start of the study.
          </p>
        </div>
        <div className={s.panel}>
          <div aria-live="polite" className={s.between}>
            <h3>{input.weekly > 0 ? result.verdict : "Estimated range"}</h3>
            <b>
              {input.weekly > 0
                ? diff === 0
                  ? "At estimate"
                  : dollars(Math.abs(diff)) +
                    (diff < 0 ? " below estimate" : " above estimate")
                : ""}
            </b>
          </div>
          <div className={s.range}>
            {input.weekly > 0 && (
              <i style={{ left: marker(input.weekly) + "%" }} />
            )}
          </div>
          <div className={s.between}>
            <b>{dollars(low)}</b>
            <span>Middle 80%</span>
            <b>{dollars(high)}</b>
          </div>
          <p className={s.small}>
            The range uses historical prediction errors. Individual homes vary
            in condition, size and location.
          </p>
          <h4>Lower medians in {place.region}</h4>
          {local.map((p) => (
            <button
              key={p.postcode}
              className={s.nearby}
              onClick={() => update({ ...input, postcode: p.postcode })}
            >
              <span>
                {p.suburb} ({p.postcode})
              </span>
              <b>{dollars(p.median_rent)} →</b>
            </button>
          ))}
          <p className={s.small}>
            {local.length
              ? "Training medians include all home types."
              : "No lower median in this region."}
          </p>
        </div>
      </div>
    </Section>
  );
}

export function Replay({ model }: { model: FairRent }) {
  const history = model.training_history;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const max = history.length - 1;
  useEffect(() => {
    if (!playing || step === max) return;
    const id = setTimeout(() => setStep((x) => Math.min(max, x + 1)), 190);
    return () => clearTimeout(id);
  }, [playing, max, step]);
  const frame = history[step];
  const rows = history.slice(0, step + 1);
  const peak = Math.max(
    ...history.flatMap((row) =>
      Object.values(row.top_coefficients).map(Math.abs),
    ),
  );
  const active = playing && step < max;
  return (
    <Section
      id="training"
      index="02 / Training replay"
      title="Watch the weights settle."
      lead="Replay gradient descent on 18 months of rental bonds. The next three months test each step of this training run."
    >
      <div className={s.panel}>
        <div className={s.play}>
          <button
            className="button button-primary"
            onClick={() => {
              if (step === max) setStep(0);
              setPlaying(!active);
            }}
          >
            {active ? "Pause" : step === max ? "Replay" : "Play"}
          </button>
          <input
            type="range"
            min={0}
            max={max}
            aria-label="Training snapshot"
            value={step}
            onChange={(e) => {
              setPlaying(false);
              setStep(+e.target.value);
            }}
          />
          <span>
            Epoch {frame.epoch} / {history[max].epoch} · Loss{" "}
            {frame.train_loss.toFixed(4)}
          </span>
        </div>
        <div className={s.duo}>
          <div>
            <h3>Largest postcode weights</h3>
            {Object.entries(frame.top_coefficients).map(([name, v]) => (
              <div className={s.weight} key={name}>
                <div className={s.between}>
                  <span>{model.labels[name] || name}</span>
                  <b>{v.toFixed(3)}</b>
                </div>
                <div>
                  <i
                    style={{
                      width: (100 * Math.abs(v)) / peak + "%",
                      background: v < 0 ? "var(--gold)" : "var(--sea)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div>
            <h3>Learning curve</h3>
            <p className={s.small}>
              Half mean squared log error · lower is better
            </p>
            <div className={s.chart}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={rows}
                  margin={{ top: 20, right: 22, bottom: 6, left: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    {...axis}
                    type="number"
                    domain={[0, history[max].epoch]}
                    dataKey="epoch"
                  />
                  <YAxis
                    {...axis}
                    width={48}
                    scale="log"
                    domain={[0.02, 0.08]}
                    ticks={[0.02, 0.03, 0.05, 0.07]}
                  />
                  <Tooltip
                    contentStyle={tip}
                    formatter={(v) => Number(v).toFixed(5)}
                  />
                  <Line
                    dataKey="train_loss"
                    name="Training"
                    stroke="var(--ink)"
                    strokeWidth={3}
                    dot={step === 0 ? { r: 4 } : false}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="val_loss"
                    name="Validation"
                    strokeDasharray="5 4"
                    strokeWidth={3}
                    stroke="var(--sea)"
                    dot={step === 0 ? { r: 4 } : false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className={s.small}>
              Solid · training &nbsp; / &nbsp; Dashed · validation &nbsp; /
              &nbsp; Horizontal axis · epoch
            </p>
          </div>
        </div>
      </div>
    </Section>
  );
}
