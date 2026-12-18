import { useMemo, useState, useRef, type PointerEvent } from "react";
import {
  CartesianGrid,
  LineChart,
  Line,
  ResponsiveContainer,
  ReferenceDot,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  type SwimCast,
  type SwimInputs,
  type Beach,
  predictSwimRisk,
  swimmersAtThreshold,
} from "@/lib/bond-to-bondi/models";
import { Section, Animated, Stat, axis, pct, tip } from "./shared";
import s from "./lab.module.css";

const point = (b: Beach) => [(b.lon - 151.1) * 1150, (-33.57 - b.lat) * 930];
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
      <svg
        viewBox="0 0 375 490"
        ref={svg}
        aria-label="Schematic Sydney coastline. Use the site selector and rainfall slider for keyboard controls."
      >
        <defs>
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
        <path
          fill="#14213d"
          stroke="#789492"
          strokeWidth="1.4"
          d="M0 0H222L247 54 260 24 268 45 266 66 248 104 238 131 232 152 239 164 229 173 228 186 217 199 216 208 227 214 226 227 207 215 175 220 150 202 116 182 154 215 134 220 155 226 168 222 178 248 159 244 140 251 121 238 90 252 70 236 40 249 0 245Z M0 261L47 258 76 266 101 259 128 266 150 257 171 281 190 278 188 263 206 254 204 234 227 284 204 299 195 310 193 320 181 326 183 358 175 362 178 380 155 391 134 360 86 356 82 405 119 429 115 437 98 433 73 441 62 454 69 470 49 490H0Z"
        />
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
              cx={cx}
              cy={cy}
              r={b.name === input.beach.name ? 6 : 4.5}
              stroke="#14213d"
              strokeWidth="1"
              fill={
                b.p >= model.threshold
                  ? "#fb8091"
                  : b.p >= model.threshold / 2
                    ? "#e9c46a"
                    : "#69e0b0"
              }
              onMouseEnter={() => setHover(b.name)}
              onMouseLeave={() => setHover(undefined)}
              onClick={() => {
                setHover(undefined);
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
          transform={"translate(" + (55 + input.rain * 2.65) + " 50)"}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={drag}
        >
          <rect x="-45" y="-43" width="90" height="96" fill="transparent" />
          <path
            d="M-25 12a15 15 0 0 1 -1 -30a22 22 0 0 1 41 -3a17 17 0 1 1 8 33Z"
            fill="#fafbf8"
          />
          {Array.from({ length: Math.ceil(input.rain / 10) }, (_, i) => (
            <path
              key={i}
              d={
                "M" +
                (-22 + (i % 5) * 11) +
                " " +
                (19 + Math.floor(i / 5) * 16) +
                " l-4 9"
              }
              stroke="#95e6ec"
              strokeLinecap="round"
              strokeWidth="3"
            />
          ))}
          <text
            textAnchor="middle"
            fill="#14213d"
            fontSize="13"
            fontWeight="bold"
            y="1"
          >
            {input.rain} mm
          </text>
        </g>
      </svg>
      <p>
        {shown.name} · {shown.type} · {pct(shown.p)} · {shown.verdict}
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
  const rows = useMemo(
    () =>
      model.curve.ocean.map(({ rain, p }, i) => ({
        rain,
        ocean: p,
        harbour: model.curve.harbour[i].p,
      })),
    [model],
  );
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
            Rain over two days <b>{input.rain} mm</b>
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
              <path
                d="M14 90A76 76 0 0 1 166 90"
                fill="none"
                stroke={p >= model.threshold ? "var(--warn)" : "var(--sea)"}
                strokeWidth="14"
                pathLength={100}
                strokeDasharray={100 * p + " 100"}
              />
              <text
                x="90"
                y="83"
                textAnchor="middle"
                fill="var(--text)"
                fontWeight="600"
                fontSize="29"
              >
                {pct(p)}
              </text>
            </svg>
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
          <div className={s.chart}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows} margin={{ top: 14, right: 16, left: 0 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis
                  {...axis}
                  dataKey="rain"
                  type="number"
                  domain={[0, 100]}
                  unit="mm"
                />
                <YAxis {...axis} width={44} tickFormatter={pct} />
                <Tooltip contentStyle={tip} formatter={(v) => pct(Number(v))} />
                {(["ocean", "harbour"] as const).map((type, i) => (
                  <Line
                    key={type}
                    dataKey={type}
                    stroke={i ? "var(--ink)" : "var(--sea)"}
                    strokeWidth={3}
                    strokeDasharray={i ? "5 4" : undefined}
                    dot={false}
                    isAnimationActive={false}
                  />
                ))}
                {(["ocean", "harbour"] as const).map((type) => (
                  <ReferenceDot
                    key={type}
                    x={input.rain}
                    y={rows[input.rain][type]}
                    r={5}
                    fill="var(--gold)"
                    stroke="var(--text)"
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className={s.small}>
            Solid · ocean. Dashed · harbour. Site scores vary. The scenario uses
            60% of the slider for one day and 120% for three days.
          </p>
        </div>
      </div>
    </Section>
  );
}

export function Swimmers({ model }: { model: SwimCast }) {
  const grid = model.threshold_grid;
  const chosen = grid.findIndex((row) => row.t === model.threshold);
  const [index, setIndex] = useState(chosen);
  const row = grid[index];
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
            {kinds.map(([key]) =>
              Array.from({ length: counts[key] }, (_, i) => (
                <svg viewBox="0 0 30 28" key={key + i} data-kind={key}>
                  <circle cx="21" cy="9" r="3.3" fill="currentColor" />
                  <path
                    d="M3 19L16 12 9 6 15 2 M1 23 Q4 20 8 23 T15 23 T22 23 T29 23"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="3"
                  />
                </svg>
              )),
            )}
          </div>
          <div className={s.legend}>
            {kinds.map(([key, title]) => (
              <span key={key}>
                <i data-kind={key} />
                {title} · {counts[key]}
              </span>
            ))}
          </div>
        </div>
        <div className={s.panel}>
          <label className={s.between} htmlFor="threshold-control">
            Decision threshold <b>{(row.t * 100).toFixed(2)}%</b>
          </label>
          <input
            type="range"
            aria-valuetext={pct(row.t)}
            id="threshold-control"
            min={0}
            max={grid.length - 1}
            value={index}
            onChange={(e) => setIndex(+e.target.value)}
          />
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
          <p aria-live="polite">
            At this threshold, about <b>{counts.fn} in 100</b> samples exceed
            the cutoff unnoticed and <b>{counts.fp}</b> trigger false alarms.
          </p>
          <p className={s.small}>
            Actual counts across {model.test_n} spring samples include {row.fn}{" "}
            misses and {row.fp} false alarms. The model cutoff was chosen on
            earlier winter data.
          </p>
        </div>
      </div>
    </Section>
  );
}
