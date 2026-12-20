import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useTransform,
  useInView,
  useScroll,
  useMotionValueEvent,
} from "motion/react";
import { ease, useFollow, useQuiet, useRunning } from "./motion";
import { type Story, type Bias } from "@/lib/bond-to-bondi/models";
import { Section, Animated, dollars, palette, month, number } from "./shared";
import s from "./lab.module.css";

type Area = Bias["postcodes"][number];
const compact = new Intl.NumberFormat("en", { notation: "compact" });
function FitCharts({
  d,
  degree,
  best,
  lower,
  upper,
}: {
  d: Area;
  degree: number;
  best: number;
  lower: number;
  upper: number;
}) {
  const fit = d.degrees[degree - 1],
    quiet = useQuiet();
  const lines = useRef<SVGGElement>(null);
  const running = useRunning(lines);
  const xx = (n: number) => 60 + (n * 326) / 23;
  const yy = (v: number) => 207 - (190 * (v - lower)) / (upper - lower);
  const pos = useFollow((degree - 1) / 14);
  const marker = useTransform(pos, (n) => 326 * n);
  const badge = useTransform(pos, (n) => 100 * n + "%");
  const move = useTransform(pos, (n) => -100 * n + "%");
  const current = useRef(fit.curve);
  useLayoutEffect(() => {
    const from = current.current;
    const segments = Array.from(lines.current!.children);
    const draw = (t: number) => {
      const values = fit.curve.map((v, i) => from[i] + (v - from[i]) * t);
      current.current = values;
      // Each line is a horizontal unit segment. Mapping its two ends
      // separately preserves the actual off-scale values during the morph.
      const y = (v: number) => 207 - (190 * (v - lower)) / (upper - lower);
      segments.forEach((line, i) => {
        const y1 = y(values[i]),
          y2 = y(values[i + 1]);
        line.setAttribute(
          "transform",
          "matrix(1 " +
            ((y2 - y1) * 23) / 326 +
            " 0 1 " +
            xx(i) +
            " " +
            y1 +
            ")",
        );
      });
    };
    if (quiet || from === fit.curve) {
      draw(1);
      return;
    }
    const control = animate(0, 1, { duration: 0.44, ease, onUpdate: draw });
    return () => control.stop();
  }, [fit, quiet, lower, upper]);
  const ex = (v: number) => 60 + (326 * (v - 1)) / 14;
  const errors = d.degrees.flatMap((r) => [r.train_error, r.val_error]);
  const min = Math.floor(Math.log10(Math.min(...errors))),
    max = Math.ceil(Math.log10(Math.max(...errors)));
  const ey = (v: number) => 207 - (190 * (Math.log10(v) - min)) / (max - min);
  const ticks = Array.from(
    { length: max - min + 1 },
    (_, i) => 10 ** (min + i),
  );
  const status =
    degree === best
      ? "Best validation fit"
      : degree > best
        ? "Overfitting"
        : "Underfitting";
  return (
    <div className={s.duo}>
      <div>
        <h3>Monthly median rent</h3>
        <p className={s.small}>
          Circles · training. Diamonds · validation. Red marks a miss above
          $100.
        </p>
        <svg
          className={s.curves}
          viewBox="0 0 405 237"
          role="img"
          aria-label="Monthly median rent and fitted polynomial"
        >
          <defs>
            <clipPath id="poly-box">
              <rect x="57" y="16" width="334" height="192" />
            </clipPath>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <path
                d={"M60 " + (207 - 190 * t) + "h326"}
                stroke="var(--border)"
              />
              <text x="52" y={211 - 190 * t} textAnchor="end">
                {dollars(lower + (upper - lower) * t)}
              </text>
            </g>
          ))}
          {[0, 4, 8, 12, 16, 20, 23].map((x) => (
            <text key={x} textAnchor="middle" x={xx(x)} y={228}>
              {x}
            </text>
          ))}
          <path
            d={"M" + xx(19.5) + " 16v191"}
            stroke="var(--muted)"
            strokeDasharray="4 3"
          />
          <g clipPath="url(#poly-box)">
            <g
              ref={lines}
              className={
                running && degree >= 9 && degree > best ? s.unsteady : undefined
              }
              stroke="var(--sea)"
              strokeWidth="2.5"
              strokeLinecap="round"
            >
              {d.x.slice(1).map((i) => (
                <line key={i} x2={326 / 23} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          </g>
          {d.y.map((v, i) => {
            const missed = !d.train_mask[i] && Math.abs(fit.curve[i] - v) > 100;
            return (
              <g key={i} transform={"translate(" + xx(i) + " " + yy(v) + ")"}>
                <title>
                  {dollars(v)} / {dollars(fit.curve[i])}
                </title>
                {d.train_mask[i] ? (
                  <circle r="4" fill="var(--ink)" />
                ) : (
                  <path
                    d="M0 -6L5 0L0 6L-5 0Z"
                    fill={missed ? "var(--warn)" : "var(--gold)"}
                  />
                )}
                {missed && (
                  <circle
                    className={s.missed}
                    r="7"
                    fill="var(--warn)"
                    opacity="0"
                  />
                )}
              </g>
            );
          })}
        </svg>
        <div className={s.fitTrack}>
          <motion.div style={{ x: badge }}>
            <motion.b style={{ x: move }}>{status}</motion.b>
          </motion.div>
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
        <svg
          className={s.curves}
          viewBox="0 0 405 237"
          role="img"
          aria-label="Training and validation error by degree"
        >
          {ticks.map((t) => (
            <g key={t}>
              <path d={"M60 " + ey(t) + "h326"} stroke="var(--border)" />
              <text textAnchor="end" x="52" y={ey(t) + 4}>
                ${compact.format(t)}
              </text>
            </g>
          ))}
          <motion.rect
            x="52"
            y="15"
            width="16"
            height="193"
            rx="6"
            fill="var(--sea)"
            opacity=".18"
            style={{ x: marker }}
          />
          {(["train_error", "val_error"] as const).map((key, i) => (
            <polyline
              key={key}
              points={d.degrees
                .map((r) => ex(r.degree) + "," + ey(r[key]))
                .join(" ")}
              stroke={palette[i]}
              strokeWidth="2.6"
              strokeDasharray={i ? "5 3" : undefined}
              fill="none"
            />
          ))}
          {d.degrees.map((r) => (
            <g key={r.degree}>
              <title>
                {dollars(r.train_error)} / {dollars(r.val_error)}
              </title>
              <rect
                x={ex(r.degree) - 10}
                width="20"
                height="210"
                fill="transparent"
              />
              <text textAnchor="middle" x={ex(r.degree)} y="228">
                {r.degree}
              </text>
            </g>
          ))}
        </svg>
        <p aria-live="polite">
          Training{" "}
          <b>
            <Animated value={fit.train_error} format={dollars} />
          </b>{" "}
          · Validation{" "}
          <b>
            <Animated value={fit.val_error} format={dollars} />
          </b>
        </p>
      </div>
    </div>
  );
}
export function Overfit({ model }: { model: Bias }) {
  const [area, setArea] = useState(0);
  const [degree, setDegree] = useState(2);
  const d = model.postcodes[area];

  const best = d.degrees.reduce((a, b) => (b.val_error < a.val_error ? b : a));
  const lower = Math.min(...d.y) - 100,
    upper = Math.max(...d.y) + 100;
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
            Degree <Animated value={degree} />
          </b>
        </div>
        <FitCharts
          d={d}
          degree={degree}
          best={best.degree}
          lower={lower}
          upper={upper}
        />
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
        <defs>
          <clipPath id={rain ? "rain-box" : "rent-box"}>
            <rect x="55" y="10" width="424" height="304" />
          </clipPath>
        </defs>
        <g clipPath={rain ? "url(#rain-box)" : "url(#rent-box)"}>
          {Array.from({ length: rain ? 16 : 1 }, (_, i) => (
            <path
              key={i}
              className={rain ? s.falling : undefined}
              style={{ animationDelay: i * 19 + "ms" }}
              d={pairs
                .filter((_, j) => !rain || j % 16 === i)
                .map(
                  ([a, b]) =>
                    "M" + x(a).toFixed(1) + " " + y(b).toFixed(1) + "h.1",
                )
                .join("")}
              stroke="var(--sea)"
              strokeWidth="4"
              opacity=".58"
              strokeLinecap="round"
            />
          ))}
        </g>
        <line
          className={s.rule}
          x1={58}
          y1={rain ? y(100) : y(0)}
          x2={474}
          y2={rain ? y(100) : y(max)}
          stroke="var(--ink)"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
      </svg>
      <p className={s.small + " " + s.annotation}>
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
      {sites.map((b, index) => (
        <div key={b.name} className={s.ranking}>
          <div className={s.between}>
            <span>
              {b.name} · {b.type}
            </span>
            <b>
              {period && !heat.has(b.name + period) ? (
                "–%"
              ) : (
                <Animated
                  value={period ? heat.get(b.name + period)! : b.pct_safe}
                  format={oneDecimal}
                />
              )}
            </b>
          </div>
          <div className={s.track}>
            <i
              key={period}
              style={{
                animationDelay: index * 38 + "ms",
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
              {arr.map((p, index) => (
                <div key={p.postcode} title={p.suburb}>
                  <div className={s.between}>
                    <span>{p.postcode}</span>
                    <b>{dollars(p.median_rent)}</b>
                  </div>
                  <div className={s.track}>
                    <i
                      style={{
                        background: palette[j],
                        animationDelay: index * 34 + "ms",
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
  const rows = d.bedroom_cost.rows;
  const range = rent
    ? trend.points.map((p) => p.median_rent)
    : rows.map((r) => r.median_rent);
  const step = rent ? 20 : 250,
    min = Math.floor(Math.min(...range) / step) * step,
    max = Math.ceil(Math.max(...range) / step) * step;
  const x = (n: number) =>
    66 + (414 * n) / (rent ? trend.points.length - 1 : 6);
  const y = (n: number) => 274 - (222 * (n - min)) / (max - min);
  const jump = trend.points.findIndex(
    (p) => p.month === trend.biggest_jump_month,
  );
  const tickValues = Array.from(
    { length: 1 + (max - min) / step },
    (_, i) => min + i * step,
  );
  return (
    <>
      <h3>{rent ? "Median weekly rent" : "Rent by bedroom count"}</h3>
      <svg
        className={s.dots}
        viewBox="0 0 510 320"
        role="img"
        aria-label={rent ? "Weekly median" : "Rent by bedroom count"}
      >
        {tickValues.map((n) => (
          <g key={n}>
            <path d={"M66 " + y(n) + "h414"} stroke="var(--border)" />
            <text x="56" y={y(n) + 5} textAnchor="end">
              {dollars(n)}
            </text>
          </g>
        ))}
        {(rent ? [0, 4, 8, 12, 16, 20, 23] : [0, 1, 2, 3, 4, 5, 6]).map((n) => (
          <text key={n} y="300" x={x(n)} textAnchor="middle">
            {rent ? month(trend.points[n].month).slice(0, 3) : n}
          </text>
        ))}
        {rent ? (
          <>
            <polyline
              pathLength={1}
              className={s.draw}
              points={trend.points
                .map((p, j) => x(j) + "," + y(p.median_rent))
                .join(" ")}
              fill="none"
              stroke="var(--ink)"
              strokeWidth="3"
            />
            {trend.points.map((p, j) => (
              <circle
                key={j}
                className={s.trendDot}
                style={{ animationDelay: j * 23 + "ms" }}
                cx={x(j)}
                cy={y(p.median_rent)}
                r="4"
                fill="var(--ink)"
              >
                <title>
                  {month(p.month)} · {dollars(p.median_rent)}
                </title>
              </circle>
            ))}
            {jump > 0 && (
              <g stroke="var(--sea)" fill="none" strokeWidth={2}>
                <path
                  className={s.rule}
                  d={"M" + x(jump) + " 52V274"}
                  strokeDasharray="5 3"
                />
                <path
                  className={s.arrow}
                  pathLength="1"
                  d={
                    "M" +
                    (x(jump) + 6) +
                    " " +
                    y(range[jump]) +
                    "h12V" +
                    y(range[jump - 1]) +
                    "h-12 M" +
                    (x(jump) + 76) +
                    " " +
                    (y(range[jump]) + 28) +
                    "h-52l8 -6m-8 6l8 6"
                  }
                />
              </g>
            )}
          </>
        ) : (
          rows.map((r) => {
            const k = ["F", "H", "T"].indexOf(r.dwelling);
            return (
              <g
                key={r.bedrooms + r.dwelling}
                transform={
                  "translate(" + x(r.bedrooms) + " " + y(r.median_rent) + ")"
                }
                fill={palette[k]}
              >
                <title>
                  {["Flat", "House", "Townhouse"][k]} · {dollars(r.median_rent)}
                </title>
                {k === 0 ? (
                  <circle r="5" />
                ) : k === 1 ? (
                  <rect x="-5" y="-5" width="10" height="10" />
                ) : (
                  <path d="M0 -7L6 0 0 7 -6 0Z" />
                )}
              </g>
            );
          })
        )}
      </svg>
      <p className={s.small + " " + s.annotation}>
        {rent
          ? "Biggest jump · " + month(trend.biggest_jump_month)
          : "● Flat   ■ House   ◆ Townhouse · AUD/week"}
      </p>
    </>
  );
}

function Chapter({ index, children }: { index: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  return (
    <div ref={ref} className={s.chapter} data-chapter={index} data-seen={seen}>
      {children}
    </div>
  );
}
const oneDecimal = (value: number) => value.toFixed(1) + "%";

export function Chapters({ data: d }: { data: Story }) {
  const [active, setActive] = useState(0);
  const [wide, setWide] = useState(
    () =>
      typeof window !== "undefined" && matchMedia("(min-width: 901px)").matches,
  );
  const root = useRef<HTMLDivElement>(null);
  const entered = useInView(root, { once: true, margin: "0px 0px -12% 0px" });
  useEffect(() => {
    const query = matchMedia("(min-width: 901px)");
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => {
      query.removeEventListener("change", sync);
    };
  }, []);
  const quiet = useQuiet();
  const { scrollYProgress } = useScroll({
    target: root,
    offset: ["start center", "end center"],
  });
  useMotionValueEvent(scrollYProgress, "change", () => {
    const list = root.current?.querySelectorAll<HTMLElement>("[data-chapter]");
    if (!list) return;
    let current = 0;
    for (const c of list)
      if (c.getBoundingClientRect().top <= innerHeight * 0.5)
        current = Number(c.dataset.chapter);
    setActive(current);
  });
  const { points, pct_change } = d.rent_trend;
  const first = d.postcode_extremes.cheapest[0],
    last = d.postcode_extremes.priciest[0],
    sites = d.beach_ranking.beaches,
    bins = d.rain_vs_bacteria.bins;
  const chapters = [
    [
      "The rent squeeze",
      <>
        Median weekly rent {pct_change >= 0 ? "rose " : "fell "}
        <Animated enter value={Math.abs(pct_change)} format={oneDecimal} />
      </>,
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
      <>
        <Animated
          enter
          value={last.median_rent - first.median_rent}
          format={dollars}
        />{" "}
        separates the two ends
      </>,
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
      <>
        <Animated
          enter
          value={d.bedroom_cost.per_extra_bedroom}
          format={dollars}
        />{" "}
        more per week on average
      </>,
      "This averages the differences between neighbouring bedroom counts for the same dwelling type. Size and location can also change.",
    ],
    [
      "After the rain",
      <>
        <Animated enter value={bins.at(-1)!.pct_unsafe} format={oneDecimal} />{" "}
        above the cutoff after more than 20 mm
      </>,
      "On dry days the share was " +
        bins[0].pct_unsafe.toFixed(1) +
        "%. The scatter shows a sample of " +
        number(d.rain_vs_bacteria.points.length) +
        " tests. Percentages use all matched observations.",
    ],
    [
      "Around the coast",
      <>
        {sites[0].name} recorded{" "}
        <Animated enter value={sites[0].pct_safe} format={oneDecimal} /> at or
        below 100
      </>,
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
      <>
        An average miss of{" "}
        <Animated enter value={d.model_check.mae} format={dollars} /> a week
      </>,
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
      <div ref={root} className={s.chapters}>
        <div className={s.progress} aria-hidden="true">
          <motion.div
            style={{ scaleX: quiet ? active / 5 : scrollYProgress }}
          />
          {chapters.map((_, i) => (
            <i key={i} data-on={active >= i} />
          ))}
        </div>
        <div className={s.story}>
          <div>
            {chapters.map(([name, title, copy], i) => (
              <Chapter index={i} key={i}>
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
              </Chapter>
            ))}
          </div>
          {wide && (
            <div className={s.sticky} data-seen={entered}>
              <div className={s.panel}>
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.div
                    key={active}
                    initial={quiet ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: quiet ? 0 : -7 }}
                    transition={{ duration: quiet ? 0 : 0.32, ease }}
                  >
                    <p className="eyebrow">{chapters[active][0]}</p>
                    <Figure i={active} data={d} />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
