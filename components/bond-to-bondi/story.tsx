import { useEffect, useRef, useState } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type Story, type Bias } from "@/lib/bond-to-bondi/models";
import { Section, axis, dollars, palette, month, tip, number } from "./shared";
import s from "./lab.module.css";

export function Overfit({ model }: { model: Bias }) {
  const [area, setArea] = useState(0);
  const [degree, setDegree] = useState(2);
  const d = model.postcodes[area];
  const fit = d.degrees[degree - 1];
  const best = d.degrees.reduce((a, b) => (b.val_error < a.val_error ? b : a));
  const lower = Math.min(...d.y) - 100,
    upper = Math.max(...d.y) + 100;
  const points = d.x.map((x, i) => ({
    x,
    train: d.train_mask[i] ? d.y[i] : null,
    val: d.train_mask[i] ? null : d.y[i],
    miss:
      !d.train_mask[i] && Math.abs(fit.curve[i] - d.y[i]) > 100 ? d.y[i] : null,
    curve: fit.curve[i],
  }));
  return (
    <Section
      id="overfit"
      index="05 / Bias and variance"
      title="Overfit-o-meter"
      lead="Fit a polynomial to the first 20 monthly medians. See what the curve predicts for the four months it has never seen."
    >
      <div className={s.panel}>
        <div className={s.play}>
          <select
            aria-label="Postcode history"
            value={area}
            onChange={(e) => setArea(+e.target.value)}
          >
            {model.postcodes.map((p, i) => (
              <option key={p.postcode} value={i}>
                {p.suburb} · {p.postcode}
              </option>
            ))}
          </select>
          <input
            aria-label="Polynomial degree"
            type="range"
            min={1}
            max={15}
            value={degree}
            onChange={(e) => setDegree(+e.target.value)}
          />
          <b>
            Degree {degree} ·{" "}
            {degree === best.degree
              ? "Best validation fit"
              : degree > best.degree
                ? "Overfitting"
                : "Underfitting"}
          </b>
        </div>
        <div className={s.duo}>
          <div>
            <h3>Monthly median rent</h3>
            <p className={s.small}>
              Circles · training. Diamonds · validation. Red marks a miss above
              $100.
            </p>
            <div className={s.chart}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={points} margin={{ right: 15, top: 14 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="x" type="number" domain={[0, 23]} {...axis} />
                  <YAxis
                    {...axis}
                    width={54}
                    tickFormatter={dollars}
                    domain={[lower, upper]}
                    allowDataOverflow
                  />
                  <Tooltip
                    contentStyle={tip}
                    formatter={(v) => dollars(Number(v))}
                  />
                  <ReferenceLine
                    x={19.5}
                    stroke="var(--muted)"
                    strokeDasharray="4 3"
                  />
                  <Line
                    dataKey="curve"
                    type="linear"
                    dot={false}
                    strokeWidth={2.5}
                    stroke="var(--sea)"
                    isAnimationActive={false}
                  />
                  <Scatter
                    dataKey="train"
                    fill="var(--ink)"
                    isAnimationActive={false}
                  />
                  <Scatter
                    dataKey="val"
                    shape="diamond"
                    fill="var(--gold)"
                    isAnimationActive={false}
                  />
                  <Scatter
                    dataKey="miss"
                    shape="diamond"
                    fill="var(--warn)"
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className={s.small}>
              Months from Dec 2024.{" "}
              {fit.curve.some((v) => v > upper || v < lower) &&
                "Parts of the curve go off scale. Errors include the full predictions."}
            </p>
          </div>
          <div>
            <h3>Error by degree</h3>
            <p className={s.small}>
              Mean absolute error on a log scale. Dashed · validation. Solid ·
              training.
            </p>
            <div className={s.chart}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={d.degrees} margin={{ right: 15, top: 14 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis {...axis} dataKey="degree" />
                  <YAxis
                    {...axis}
                    width={56}
                    scale="log"
                    domain={["auto", "auto"]}
                    tickFormatter={(v) =>
                      "$" +
                      Intl.NumberFormat("en", { notation: "compact" }).format(v)
                    }
                  />
                  <Tooltip
                    contentStyle={tip}
                    formatter={(v) => dollars(Number(v))}
                  />
                  <Line
                    dataKey="train_error"
                    stroke="var(--ink)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="val_error"
                    stroke="var(--sea)"
                    strokeDasharray="5 3"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <ReferenceLine
                    x={degree}
                    stroke="var(--muted)"
                    strokeWidth={2}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p aria-live="polite">
              Training <b>{dollars(fit.train_error)}</b> · Validation{" "}
              <b>{dollars(fit.val_error)}</b>
            </p>
          </div>
        </div>
        <p className={s.small}>
          Degree {best.degree} has the lowest error on these four months. The
          labels compare degrees on this split only.
        </p>
      </div>
    </Section>
  );
}

function Dots({ story, rain }: { story: Story; rain: boolean }) {
  const pairs = rain
    ? story.rain_vs_bacteria.points.map((p) => [p.rain_48h, p.enterococci])
    : story.model_check.points.map((p) => [p.actual, p.predicted]);
  const max = rain
    ? Math.ceil(Math.max(...pairs.map((p) => p[0])) / 50) * 50
    : Math.ceil(Math.max(...pairs.flat()) / 500) * 500;
  const x = (n: number) => 58 + (416 * n) / max;
  const y = (n: number) => 310 - 270 * (rain ? Math.log10(n + 1) / 5 : n / max);
  const ticks = rain
    ? [0, 10, 100, 1000, 10000, 100000]
    : [0, max / 4, max / 2, max * 0.75, max];
  return (
    <>
      <svg
        viewBox="0 0 510 360"
        className={s.dots}
        role="img"
        aria-label={
          rain
            ? "Rain in millimetres and observed enterococci"
            : "Actual and predicted weekly rent in AUD"
        }
      >
        {ticks.map((n) => (
          <g key={n}>
            <line y1={y(n)} y2={y(n)} x1={58} x2={474} stroke="var(--border)" />
            <text textAnchor="end" x={50} y={y(n) + 5}>
              {number(n)}
            </text>
          </g>
        ))}
        {[0, max / 4, max / 2, 0.75 * max, max].map((n) => (
          <text x={x(n)} y={338} textAnchor="middle" key={n}>
            {number(n)}
          </text>
        ))}
        <path
          d={pairs
            .map(
              ([a, b]) => "M" + x(a).toFixed(1) + " " + y(b).toFixed(1) + "h.1",
            )
            .join("")}
          stroke="var(--sea)"
          strokeWidth="4"
          opacity=".58"
          strokeLinecap="round"
        />
        <line
          x1={58}
          y1={rain ? y(100) : y(0)}
          x2={474}
          y2={rain ? y(100) : y(max)}
          stroke="var(--ink)"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
      </svg>
      <p className={s.small}>
        {rain
          ? "X · two-day rain (mm). Y · enterococci (cfu/100 mL, log₁₀ with 1 added). Dashed line · 100."
          : "X · actual rent. Y · predicted rent. Both in AUD/week. Dashed line · exact match."}
      </p>
      {rain && (
        <div className={s.bins}>
          {story.rain_vs_bacteria.bins.map((b) => (
            <div key={b.bin}>
              <span>{b.bin} mm</span>
              <b>{b.pct_unsafe.toFixed(1)}%</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Ranking({ story }: { story: Story }) {
  const [page, setPage] = useState(0);
  const [period, setPeriod] = useState(0);
  const ranking = story.beach_ranking;
  const sites = ranking.beaches.slice(page * 10, page * 10 + 10);
  const heat = new Map(
    ranking.heatmap.map((h) => [h.beach + h.month, h.pct_unsafe]),
  );
  return (
    <div>
      <p className={s.small}>
        Bars show the share at or below 100. Darker cells indicate more readings
        above the cutoff. Choose a month for exact rates.
      </p>
      <select
        aria-label="Show monthly exceedances"
        value={period}
        onChange={(e) => setPeriod(+e.target.value)}
      >
        <option value={0}>At or below 100 · all months</option>
        {"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
          .split(" ")
          .map((m, i) => (
            <option key={m} value={i + 1}>
              Above 100 · {m}
            </option>
          ))}
      </select>
      <div className={s.heat}>
        {Array.from("JFMAMJJASOND").map((m, i) => (
          <span key={i}>{m}</span>
        ))}
      </div>
      {sites.map((b) => (
        <div key={b.name} className={s.ranking}>
          <div className={s.between}>
            <span>
              {b.name} · {b.type}
            </span>
            <b>
              {period
                ? (heat.get(b.name + period)?.toFixed(1) ?? "–") + "%"
                : b.pct_safe.toFixed(1) + "%"}
            </b>
          </div>
          <div className={s.track}>
            <i
              style={{
                width:
                  (period ? (heat.get(b.name + period) ?? 0) : b.pct_safe) +
                  "%",
                background: b.type === "harbour" ? "var(--sea)" : "var(--ink)",
              }}
            />
          </div>
          <div className={s.heat}>
            {Array.from({ length: 12 }, (_, i) => {
              const n = heat.get(b.name + (i + 1));
              return (
                <i
                  key={i}
                  title={
                    b.name +
                    " · month " +
                    (i + 1) +
                    " · " +
                    (n === undefined
                      ? "No samples"
                      : n.toFixed(1) + "% above 100")
                  }
                  style={{
                    outline:
                      period === i + 1 ? "2px solid var(--ink)" : undefined,
                    opacity: n === undefined ? 0 : Math.min(1, 0.13 + n / 35),
                  }}
                />
              );
            })}
          </div>
        </div>
      ))}
      <div className={s.between}>
        <button disabled={!page} onClick={() => setPage(page - 1)}>
          ← Previous
        </button>
        <span>
          {page * 10 + 1}–{page * 10 + sites.length} / {ranking.beaches.length}
        </span>
        <button
          disabled={(page + 1) * 10 >= ranking.beaches.length}
          onClick={() => setPage(page + 1)}
        >
          Next →
        </button>
      </div>
    </div>
  );
}

function Figure({ i, data: d }: { i: number; data: Story }) {
  if (i === 1)
    return (
      <div className={s.ranks}>
        {[d.postcode_extremes.cheapest, d.postcode_extremes.priciest].map(
          (arr, j) => (
            <div key={j}>
              <h4>{j ? "Highest" : "Lowest"} medians</h4>
              {arr.map((p) => (
                <div key={p.postcode} title={p.suburb}>
                  <div className={s.between}>
                    <span>{p.postcode}</span>
                    <b>{dollars(p.median_rent)}</b>
                  </div>
                  <div className={s.track}>
                    <i
                      style={{
                        background: palette[j],
                        width:
                          (100 * p.median_rent) /
                            d.postcode_extremes.priciest[0].median_rent +
                          "%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ),
        )}
      </div>
    );
  if (i === 3 || i === 5) return <Dots story={d} rain={i === 3} />;
  if (i === 4) return <Ranking story={d} />;
  const rent = i === 0;
  const trend = d.rent_trend;
  const byType = Array.from({ length: 7 }, (_, bedrooms) => ({
    bedrooms,
    ...Object.fromEntries(
      d.bedroom_cost.rows
        .filter((a) => a.bedrooms === bedrooms)
        .map((r) => [r.dwelling, r.median_rent]),
    ),
  }));
  return (
    <>
      <h3>{rent ? "Median weekly rent" : "Rent by bedroom count"}</h3>
      <div className={s.storyPlot}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={
              (rent ? trend.points : byType) as Record<
                string,
                string | number
              >[]
            }
            margin={{ right: 24, top: 35 }}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              {...axis}
              dataKey={rent ? "month" : "bedrooms"}
              tickFormatter={(v) => (rent ? month(v).slice(0, 3) : v)}
              minTickGap={18}
            />
            <YAxis
              {...axis}
              domain={["auto", "auto"]}
              width={56}
              tickFormatter={dollars}
            />
            <Tooltip contentStyle={tip} formatter={(v) => dollars(Number(v))} />
            {rent ? (
              <Line
                dataKey="median_rent"
                name="Weekly median"
                stroke="var(--ink)"
                dot={{ r: 3 }}
                strokeWidth={3}
                isAnimationActive={false}
              />
            ) : (
              ["F", "H", "T"].map((key, k) => (
                <Scatter
                  key={key}
                  dataKey={key}
                  name={["Flat", "House", "Townhouse"][k]}
                  fill={palette[k]}
                  shape={(["circle", "square", "diamond"] as const)[k]}
                  isAnimationActive={false}
                />
              ))
            )}
            {rent && (
              <ReferenceLine
                x={trend.biggest_jump_month}
                stroke="var(--sea)"
                strokeDasharray="5 3"
                strokeWidth={2}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className={s.small}>
        {rent
          ? "Biggest jump · " + month(trend.biggest_jump_month)
          : "● Flat   ■ House   ◆ Townhouse · AUD/week"}
      </p>
    </>
  );
}

export function Chapters({ data: d }: { data: Story }) {
  const [active, setActive] = useState(0);
  const [wide, setWide] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const query = matchMedia("(min-width: 901px)");
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting)
            setActive(Number((e.target as HTMLElement).dataset.chapter));
      },
      { rootMargin: "-38% 0px -40% 0px" },
    );
    root.current
      ?.querySelectorAll("[data-chapter]")
      .forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      query.removeEventListener("change", sync);
    };
  }, []);
  const { points, pct_change } = d.rent_trend;
  const first = d.postcode_extremes.cheapest[0],
    last = d.postcode_extremes.priciest[0],
    sites = d.beach_ranking.beaches,
    bins = d.rain_vs_bacteria.bins;
  const chapters = [
    [
      "The rent squeeze",
      "Median weekly rent " +
        (pct_change >= 0 ? "rose " : "fell ") +
        Math.abs(pct_change).toFixed(1) +
        "%",
      dollars(points[0].median_rent) +
        " in " +
        month(points[0].month) +
        " became " +
        dollars(points.at(-1)!.median_rent) +
        " in " +
        month(points.at(-1)!.month) +
        ". The mix of new tenancies changes from month to month.",
    ],
    [
      "The postcode gap",
      dollars(last.median_rent - first.median_rent) + " separates the two ends",
      first.suburb +
        " (" +
        first.postcode +
        ") and " +
        last.suburb +
        " (" +
        last.postcode +
        ") mark the extremes for two bedrooms. Each postcode has at least 30 observations.",
    ],
    [
      "The next bedroom",
      dollars(d.bedroom_cost.per_extra_bedroom) + " more per week on average",
      "This averages the differences between neighbouring bedroom counts for the same dwelling type. Size and location can also change.",
    ],
    [
      "After the rain",
      bins.at(-1)!.pct_unsafe.toFixed(1) +
        "% above the cutoff after more than 20 mm",
      "On dry days the share was " +
        bins[0].pct_unsafe.toFixed(1) +
        "%. The scatter shows a sample of " +
        number(d.rain_vs_bacteria.points.length) +
        " tests. Percentages use all matched observations.",
    ],
    [
      "Around the coast",
      sites[0].name +
        " recorded " +
        sites[0].pct_safe.toFixed(1) +
        "% at or below 100",
      "That covers " +
        sites[0].n +
        " samples. At " +
        sites.at(-1)!.name +
        " the figure was " +
        sites.at(-1)!.pct_safe.toFixed(1) +
        "%. These past samples cannot tell you whether to swim today.",
    ],
    [
      "The model check",
      "An average miss of " + dollars(d.model_check.mae) + " a week",
      "The dots cover " +
        d.model_check.points.length +
        " held-out rentals. Higher rents are often underestimated. The error figure uses the full test quarter.",
    ],
  ];
  return (
    <Section
      id="story"
      index="06 / Data story"
      title="Sydney in data"
      lead="From Bond to Bondi in six charts. Scroll through the evidence behind both models."
    >
      <div ref={root} className={s.story}>
        <div>
          {chapters.map(([name, title, copy], i) => (
            <div className={s.chapter} data-chapter={i} key={i}>
              <p className="eyebrow">
                0{i + 1} / {name}
              </p>
              <h3>{title}</h3>
              <p>{copy}</p>
              {i === 5 && <a href="#fairrent">Try it yourself ↑</a>}
              {!wide && (
                <div className={s.panel}>
                  <Figure i={i} data={d} />
                </div>
              )}
            </div>
          ))}
        </div>
        {wide && (
          <div className={s.sticky}>
            <div className={s.panel}>
              <p className="eyebrow">{chapters[active][0]}</p>
              <Figure key={active} i={active} data={d} />
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}
