import { useEffect, useMemo, useState, useRef, type PointerEvent } from "react";
import { motion, useTransform, type MotionValue } from "motion/react";
import { useFollow } from "./motion";
import { Weather, point, coast, cloudX, colour } from "./rain";
import {
  type SwimCast,
  type SwimInputs,
  predictSwimRisk,
  swimmersAtThreshold,
} from "@/lib/bond-to-bondi/models";
import { Section, Animated, Stat, pct } from "./shared";
import s from "./lab.module.css";

function Curve({
  series,
  rain,
  dashed,
  scale,
}: {
  series: SwimCast["curve"]["ocean"];
  rain: MotionValue<number>;
  dashed: boolean;
  scale: number;
}) {
  const path = useMemo(
    () =>
      series
        .map((r) => 42 + 3.12 * r.rain + "," + (186 - scale * r.p))
        .join(" "),
    [series, scale],
  );
  const x = useTransform(rain, (n) => 3.12 * Math.min(100, Math.max(0, n)));
  const y = useTransform(rain, (n) => {
    const r = Math.min(100, Math.max(0, n)),
      i = Math.floor(r),
      p = series[i].p;
    return -scale * (p + ((series[i + 1]?.p ?? p) - p) * (r - i));
  });
  const length = useTransform(y, (n) => -n / 168);
  const color = dashed ? "var(--ink)" : "var(--sea)";
  return (
    <>
      <polyline
        fill="none"
        points={path}
        stroke={color}
        strokeWidth={3}
        strokeDasharray={dashed ? "5 4" : undefined}
      />
      <motion.line
        x1="42"
        x2="42"
        y1="186"
        y2="18"
        style={{ x, scaleY: length, originY: "100%" }}
        stroke={color}
        strokeDasharray="3 3"
        opacity={0.7}
      />
      <motion.circle
        cx={42}
        cy={186}
        style={{ x, y }}
        r={5}
        fill="var(--gold)"
        stroke="var(--text)"
      />
    </>
  );
}
function Gauge({ p, threshold }: { p: number; threshold: number }) {
  const risk = useFollow(p);
  const angle = useTransform(risk, (n) => n * 180);
  const label = useTransform(risk, (n) => pct(Math.max(0, Math.min(1, n))));
  const dash = useTransform(
    risk,
    (n) => Math.max(0, Math.min(100, n * 100)) + " 100",
  );
  return (
    <svg
      viewBox="0 0 180 106"
      role="img"
      aria-label={"Model estimate " + pct(p)}
    >
      <path
        d="M14 90A76 76 0 0 1 166 90"
        fill="none"
        stroke="var(--border)"
        strokeWidth="14"
      />
      <motion.path
        d="M14 90A76 76 0 0 1 166 90"
        fill="none"
        stroke={p >= threshold ? "var(--warn)" : "var(--sea)"}
        strokeWidth="14"
        pathLength={100}
        strokeDasharray={dash}
      />
      <motion.g style={{ rotate: angle }}>
        <circle cx="90" cy="90" r="89" fill="none" />
        <path d="M2 90L26 85V95Z" fill="var(--ink)" />
      </motion.g>
      <motion.text
        x="90"
        y="83"
        textAnchor="middle"
        fill="var(--text)"
        fontWeight="600"
        fontSize="28"
      >
        {label}
      </motion.text>
    </svg>
  );
}
function MapView({
  model,
  input,
  update,
}: {
  model: SwimCast;
  input: SwimInputs;
  update: (v: SwimInputs) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const mm = useFollow(input.rain);
  const rainLabel = useTransform(
    mm,
    (v) => Math.min(100, Math.max(0, Math.round(v))) + " mm",
  );
  const sites = useMemo(
    () =>
      model.beaches.map((beach) => ({
        ...beach,
        ...predictSwimRisk({ beach, rain: input.rain }, model),
      })),
    [model, input.rain],
  );
  const [hover, setHover] = useState<string>();
  const shown = sites.find((b) => b.name === (hover || input.beach.name))!;
  useEffect(() => {
    if (!hover) return;
    const stop = () => setHover(undefined);
    window.addEventListener("pointerdown", stop);
    return () => window.removeEventListener("pointerdown", stop);
  }, [hover]);
  function drag(e: PointerEvent<SVGGElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return;
    const x = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    ).x;
    update({
      ...input,
      rain: Math.min(100, Math.max(0, Math.round((x - 55) / 2.65))),
    });
  }
  const [x, y] = point(input.beach);
  return (
    <div className={s.map}>
      <div className={s.mapArea}>
        <svg
          viewBox="0 0 375 490"
          ref={svg}
          aria-label="Schematic Sydney coastline. Use the site selector and rainfall slider for keyboard controls."
        >
          <defs>
            <radialGradient id="harbour-risk">
              <stop stopColor="#ad9441" />
              <stop stopColor="#738a42" offset="100%" stopOpacity="0" />
            </radialGradient>
            <pattern
              id="sea-lines"
              width="32"
              height="32"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M0 16Q8 11 16 16T32 16"
                fill="none"
                stroke="#b5e6e1"
                opacity=".22"
              />
            </pattern>
          </defs>
          <rect width="375" height="490" fill="#164959" />
          <rect width="375" height="490" fill="url(#sea-lines)" />
          <ellipse
            cx="179"
            cy="251"
            rx="193"
            ry="130"
            fill="url(#harbour-risk)"
            opacity={(sites.reduce((a, b) => a + b.p, 0) / sites.length) * 0.35}
          />
          <ellipse
            cx={cloudX(input.rain)}
            cy="93"
            rx="45"
            ry="11"
            opacity=".34"
            fill="#031122"
            style={{ filter: "blur(6px)" }}
          />
          <path fill="#14213d" stroke="#789492" strokeWidth="1.4" d={coast} />
          <g fill="#d8e5e3" fontSize="12" letterSpacing="1">
            <text x="32" y="158">
              SYDNEY
            </text>
            <text x="275" y="208">
              Manly
            </text>
            <text x="244" y="303">
              Bondi
            </text>
            <text x="123" y="461">
              Cronulla
            </text>
            <text x="27" y="300">
              Harbour
            </text>
          </g>
          <circle
            cx={x}
            cy={y}
            r="11"
            fill="none"
            stroke="white"
            strokeWidth="2"
          />
          {sites.map((b) => {
            const [cx, cy] = point(b);
            return (
              <circle
                key={b.name}
                className={s.site}
                cx={cx}
                cy={cy}
                r={b.name === input.beach.name ? 6 : 4.5}
                stroke="#14213d"
                strokeWidth="1"
                fill={colour(b.p, model.threshold)}
                onMouseEnter={() => setHover(b.name)}
                onPointerLeave={() => setHover(undefined)}
                onClick={() => {
                  setHover(b.name);
                  update({ ...input, beach: b });
                }}
              >
                <title>
                  {b.name} · {b.type} · {pct(b.p)} · {b.verdict}
                </title>
              </circle>
            );
          })}
          <path
            d="M55 50H320"
            stroke="#fafafa"
            strokeDasharray="3 7"
            opacity=".6"
          />
          <g
            className={s.cloud}
            transform={"translate(" + cloudX(input.rain) + " 50)"}
            onPointerDown={(e) => {
              setHover(undefined);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={drag}
          >
            <rect x="-45" y="-43" width="90" height="96" fill="transparent" />
            <path
              d="M-25 12a15 15 0 0 1 -1 -30a22 22 0 0 1 41 -3a17 17 0 1 1 8 33Z"
              fill="#fafbf8"
            />
            <text
              textAnchor="middle"
              fill="#14213d"
              fontSize="13"
              fontWeight="bold"
              y="1"
            >
              <motion.tspan>{rainLabel}</motion.tspan>
            </text>
          </g>
        </svg>
        <Weather
          sites={sites}
          rain={input.rain}
          cut={model.threshold}
          hover={hover}
          selected={input.beach.name}
        />
        {hover && (
          <div
            role="tooltip"
            key={shown.name}
            className={s.siteTip}
            style={{
              left: Math.max(30, Math.min(70, point(shown)[0] / 3.75)) + "%",
              top: Math.max(3, point(shown)[1] / 4.9 - 15) + "%",
            }}
          >
            {shown.name} · <Animated enter value={shown.p} format={pct} />
          </div>
        )}
      </div>
      <p>
        {shown.name} · {shown.type} · <Animated value={shown.p} format={pct} />{" "}
        · {shown.verdict}
      </p>
    </div>
  );
}

export function Swim({
  model,
  input,
  update,
}: {
  model: SwimCast;
  input: SwimInputs;
  update: (v: SwimInputs) => void;
}) {
  const { p, verdict } = predictSwimRisk(input, model);
  const rainfall = useFollow(input.rain);
  const ceiling =
    Math.ceil(
      10 *
        Math.max(
          ...model.curve.ocean.map((r) => r.p),
          ...model.curve.harbour.map((r) => r.p),
        ),
    ) / 10;
  const scale = 168 / ceiling;
  return (
    <Section
      id="swimcast"
      index="03 / SwimCast · Logistic regression"
      title="Move a storm across Sydney."
      lead="Drag the cloud or use the slider. Compare the modelled chance of a water sample exceeding 100 cfu of enterococci per 100 mL in a historical summer scenario."
    >
      <div className={s.duo}>
        <div>
          <MapView model={model} input={input} update={update} />
          <p className={s.small}>
            Schematic coast · {model.beaches.length} sites. Green below half the
            cutoff, amber near it, red flagged. Select a dot or choose a site
            for details.
          </p>
        </div>
        <div className={s.panel}>
          <label>
            Swim site
            <select
              aria-label="Swim site"
              value={input.beach.name}
              onChange={(e) =>
                update({
                  ...input,
                  beach: model.beaches.find((b) => b.name === e.target.value)!,
                })
              }
            >
              {model.beaches.map((b) => (
                <option key={b.name}>{b.name}</option>
              ))}
            </select>
          </label>
          <label className={s.between} htmlFor="rain">
            Rain over two days{" "}
            <b>
              <Animated value={input.rain} /> mm
            </b>
          </label>
          <input
            id="rain"
            type="range"
            min={0}
            max={100}
            value={input.rain}
            onChange={(e) => update({ ...input, rain: +e.target.value })}
          />
          <div className={s.gauge}>
            <Gauge p={p} threshold={model.threshold} />
            <div aria-live="polite">
              <h3>{verdict}</h3>
              <p>
                {input.beach.type} · {pct(model.threshold)} cutoff
              </p>
            </div>
          </div>
          <aside className={s.notice}>
            Learning project, not official advice. It misses some unsafe days.
            Always check the official{" "}
            <a href="https://beachwatch.nsw.gov.au/">NSW Beachwatch forecast</a>{" "}
            before swimming.
          </aside>
          <h4>Average probability by site type</h4>
          <svg
            viewBox="0 0 375 218"
            role="img"
            aria-label="Mean probability by rain with site-type curves and model cutoff"
            className={s.curves}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((p) => (
              <g key={p}>
                <text x="0" y={190 - 168 * p}>
                  {Math.round(100 * p * ceiling)}%
                </text>
                <path
                  d={"M42 " + (186 - 168 * p) + "H354"}
                  stroke="var(--border)"
                />
              </g>
            ))}
            {[0, 25, 50, 75, 100].map((n) => (
              <text key={n} textAnchor="middle" x={42 + 3.12 * n} y={207}>
                {n}mm
              </text>
            ))}
            <path
              d={"M42 " + (186 - model.threshold * scale) + "H354"}
              stroke="var(--warn)"
              strokeWidth="1.6"
              strokeDasharray="3 4"
            />
            <text
              x="350"
              y={178 - model.threshold * scale}
              textAnchor="end"
              fill="var(--warn)"
            >
              {pct(model.threshold)}
            </text>
            <Curve
              scale={scale}
              series={model.curve.ocean}
              rain={rainfall}
              dashed={false}
            />
            <Curve
              scale={scale}
              series={model.curve.harbour}
              rain={rainfall}
              dashed
            />
            <title>
              {pct(model.curve.ocean[input.rain].p)} /{" "}
              {pct(model.curve.harbour[input.rain].p)}
            </title>
          </svg>
          <p className={s.small}>
            Solid · ocean. Dashed · harbour. Site scores vary. The scenario uses
            60% of the slider for one day and 120% for three days.
          </p>
        </div>
      </div>
    </Section>
  );
}

const percent2 = (v: number) => (v * 100).toFixed(2) + "%";
export function Swimmers({ model }: { model: SwimCast }) {
  const grid = model.threshold_grid;
  const chosen = grid.findIndex((row) => row.t === model.threshold);
  const [index, setIndex] = useState(chosen);
  const row = grid[index];
  const pointer = useRef(false);
  const balance = useFollow(row.precision / (row.precision + row.recall || 1));
  const indicator = useTransform(balance, (v) => 100 * v + "%");
  const counts = swimmersAtThreshold(grid, row.t);
  const kinds = [
    ["fn", "Missed"],
    ["fp", "False alarm"],
    ["tp", "Correct flag"],
    ["tn", "Correct negative"],
  ] as const;
  return (
    <Section
      id="threshold"
      index="04 / The 100 swimmers game"
      title="What does a missed sample cost?"
      lead="The 100 icons represent historical water samples. Change the threshold to see missed elevated counts and false alarms. These results cannot establish swimming safety."
    >
      <div className={s.duo}>
        <div className={s.panel}>
          <div className={s.swimmers} aria-hidden="true">
            {kinds
              .flatMap(([kind]) =>
                Array.from({ length: counts[kind] }, () => kind),
              )
              .map((key, i) => (
                <svg
                  viewBox="0 0 30 28"
                  key={i}
                  data-kind={key}
                  style={
                    {
                      "--lag":
                        (9 - (i % 10)) * 20 + Math.floor(i / 10) * 9 + "ms",
                    } as React.CSSProperties
                  }
                >
                  <circle cx="21" cy="9" r="3.3" fill="currentColor" />
                  <path
                    d="M3 19L16 12 9 6 15 2 M1 23 Q4 20 8 23 T15 23 T22 23 T29 23"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="3"
                  />
                  {key === "fp" && (
                    <g className={s.stop}>
                      <circle
                        cx="6"
                        cy="8"
                        r="5.3"
                        fill="var(--warn)"
                        stroke="var(--surface)"
                      />
                      <path
                        d="M3 8h6"
                        stroke="var(--surface)"
                        strokeWidth="2"
                      />
                    </g>
                  )}
                </svg>
              ))}
          </div>
          <div className={s.legend}>
            {kinds.map(([key, title]) => (
              <span key={key}>
                <i data-kind={key} />
                {title} · <Animated value={counts[key]} />
              </span>
            ))}
          </div>
        </div>
        <div className={s.panel}>
          <label className={s.between} htmlFor="threshold-control">
            Decision threshold{" "}
            <b>
              <Animated value={row.t} format={percent2} />
            </b>
          </label>
          <div className={s.magnet} data-snapped={index === chosen}>
            <i style={{ left: (100 * chosen) / (grid.length - 1) + "%" }} />
            <input
              type="range"
              onPointerDown={() => {
                pointer.current = true;
              }}
              onPointerUp={() => {
                pointer.current = false;
              }}
              onPointerCancel={() => {
                pointer.current = false;
              }}
              onKeyDown={() => {
                pointer.current = false;
              }}
              aria-valuetext={pct(row.t)}
              id="threshold-control"
              min={0}
              max={grid.length - 1}
              value={index}
              onChange={(e) => {
                const n = +e.target.value;
                setIndex(
                  pointer.current &&
                    Math.abs(grid[n].t - model.threshold) <= 0.02
                    ? chosen
                    : n,
                );
              }}
            />
          </div>
          <div className={s.between}>
            <button className={s.cut} onClick={() => setIndex(chosen)}>
              ▲ Model cutoff · {pct(model.threshold)}
            </button>
            <span>95%</span>
          </div>
          <div className={s.stats}>
            <Stat label="Precision">
              <Animated value={row.precision} format={pct} />
            </Stat>
            <Stat label="Recall">
              <Animated value={row.recall} format={pct} />
            </Stat>
          </div>
          <div className={s.tug} aria-hidden="true">
            <motion.div style={{ scaleX: balance }} />
            <motion.i style={{ x: indicator }} />
          </div>
          <p aria-live="polite">
            At this threshold, about{" "}
            <b>
              <Animated value={counts.fn} /> in 100
            </b>{" "}
            samples exceed the cutoff unnoticed and{" "}
            <b>
              <Animated value={counts.fp} />
            </b>{" "}
            trigger false alarms.
          </p>
          <p className={s.small}>
            Actual counts across {model.test_n} spring samples include{" "}
            <Animated value={row.fn} /> misses and <Animated value={row.fp} />{" "}
            false alarms. The model cutoff was chosen on earlier winter data.
          </p>
        </div>
      </div>
    </Section>
  );
}
