import {
  useEffect,
  memo,
  useMemo,
  useState,
  useRef,
  useLayoutEffect,
} from "react";
import { motion, useTransform, useInView } from "motion/react";
import { easing, useFollow, useQuiet } from "./motion";
import {
  type FairRent,
  type RentInputs,
  type Place,
  predictRent,
} from "@/lib/bond-to-bondi/models";
import { Animated, Section, month, dollars } from "./shared";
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
const signed = (v: number) =>
  (Math.round(v) < 0 ? "−" : Math.round(v) > 0 ? "+" : "") +
  dollars(Math.abs(v));
function BarAmount({ amount, signed }: { amount: number; signed: boolean }) {
  const amountSpring = useFollow(amount);
  const label = useTransform(amountSpring, (v) => {
    const n = Math.round(v);
    return (signed && n > 0 ? "+" : "") + n;
  });
  return <motion.tspan>{label}</motion.tspan>;
}
function Waterfall({
  items,
  focus,
  highlight,
}: {
  items: { label: string; amount: number }[];
  focus: number;
  highlight: (i: number) => void;
}) {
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
          <g
            key={i}
            data-bar={i}
            data-focus={focus === i}
            onPointerEnter={() => highlight(i)}
            onPointerLeave={() => highlight(-1)}
          >
            <rect x={x} y={0} width={44} height={190} fill="transparent" />
            <rect
              style={{ transformOrigin: "center " + y(start) + "px" }}
              data-grow=""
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
              <BarAmount amount={v - start} signed={i > 0 && i < 5} />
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

function Band({
  low,
  high,
  weekly,
  verdict,
}: {
  low: number;
  high: number;
  weekly: number;
  verdict: string;
}) {
  // Map all three positions to one scale so the marker crosses the band
  // exactly when the input crosses the model bounds.
  const max = Math.max(high * 1.35, weekly * 1.05, 1250);
  const x = useFollow((low / max) * 100),
    width = useFollow((high - low) / max),
    marker = useFollow((weekly / max) * 100);
  const translate = useTransform(x, (n) => n + "%");
  const at = useTransform(marker, (n) => n + "%");
  return (
    <div className={s.range}>
      <motion.div className={s.band} style={{ x: translate, scaleX: width }} />
      {weekly > 0 && (
        <motion.div className={s.marker} style={{ x: at }}>
          <i key={verdict} data-verdict={verdict}>
            {verdict === "Bargain" &&
              [0, 1, 2, 3].map((i) => (
                <span
                  aria-hidden="true"
                  key={i}
                  style={{ transform: "rotate(" + i * 90 + "deg)" }}
                >
                  ✦
                </span>
              ))}
          </i>
        </motion.div>
      )}
    </div>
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
  const paper = useRef<HTMLDivElement>(null);
  const visible = useInView(paper, { once: true });
  const quiet = useQuiet();
  const [focus, highlight] = useState(-1);
  const previous = useRef(input);
  const [printed, setPrinted] = useState(result);
  useLayoutEffect(() => {
    const root = paper.current?.closest("section");
    const old = previous.current;
    previous.current = input;
    const pulse = input.bedrooms === old.bedrooms + 1;
    if (!root || !visible || quiet) return;
    const jobs: Animation[] = [];
    const play = (
      sel: string,
      frames: Keyframe[],
      duration: number,
      delay = 0,
      stagger = 0,
    ) => {
      root.querySelectorAll(sel).forEach((el, i) =>
        jobs.push(
          el.animate(frames, {
            duration,
            delay: delay + i * stagger,
            easing,
            fill: "backwards",
          }),
        ),
      );
    };
    play(
      "[data-row]",
      [
        { transform: "none", opacity: 1 },
        {
          transform: "perspective(200px) rotateX(85deg) translateY(-3px)",
          opacity: 0,
          offset: 0.25,
        },
        { transform: "translateY(-9px)", opacity: 0, offset: 0.26 },
        { transform: "none", opacity: 1 },
      ],
      360,
      0,
      60,
    );
    const timer = window.setTimeout(() => setPrinted(result), 90);
    play(
      "[data-grow]",
      [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }],
      255,
      95,
      60,
    );
    play(
      "[data-divider]",
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      210,
      320,
    );
    play(
      "[data-total]",
      [
        { opacity: 0, transform: "translateY(-5px)" },
        { opacity: 1, transform: "none" },
      ],
      260,
      490,
    );
    play(
      "[data-badge]",
      [
        { opacity: 0, transform: "perspective(300px) rotateX(-85deg)" },
        { opacity: 1, transform: "none" },
      ],
      300,
      360,
    );
    if (pulse)
      play(
        '[data-row="1"]',
        [
          { transform: "scale(1)" },
          { transform: "scale(1.04)" },
          { transform: "scale(1)" },
        ],
        360,
        335,
      );
    return () => {
      clearTimeout(timer);
      jobs.forEach((job) => job.cancel());
    };
  }, [input, quiet, result, visible]);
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
              <b>
                <Animated value={input.bedrooms} />
              </b>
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
          <div className={s.receipt} ref={paper}>
            <div className={s.between}>
              <b>FAIRRENT</b>
              <span>{month(model.month)} · AUD</span>
            </div>
            <div>
              {(quiet || !visible ? result : printed).contributions.map(
                ({ label, amount }, i) => (
                  <div
                    className={s.entry}
                    key={i}
                    data-row={i}
                    data-focus={focus === i}
                    onPointerEnter={() => highlight(i)}
                    onPointerLeave={() => highlight(-1)}
                  >
                    <span>{label}</span>
                    <span>
                      <Animated
                        value={amount}
                        format={i ? signed : dollars}
                        delay={i * 0.06}
                      />
                    </span>
                  </div>
                ),
              )}
              <i data-divider="" className={s.divider} />
            </div>
            <div
              className={s.between}
              data-total=""
              data-focus={focus === 5}
              onPointerEnter={() => highlight(5)}
              onPointerLeave={() => highlight(-1)}
            >
              <span>Fair rent</span>
              <strong>
                <Animated value={rent} format={dollars} delay={0.48} />
                <small> / wk</small>
              </strong>
            </div>
            {input.weekly > 0 && (
              <div className={s.between}>
                <span>Your rent</span>
                <b>
                  <Animated value={input.weekly} format={dollars} />
                </b>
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
          <Waterfall
            items={contributions}
            focus={focus}
            highlight={highlight}
          />
          <p className={s.small}>
            Each line adds a learned weight in log space. The dollar changes
            depend on the order shown. The base is a reference studio at the
            start of the study.
          </p>
        </div>
        <div className={s.panel}>
          <div aria-live="polite" className={s.between}>
            <h3 data-badge={input.weekly ? result.verdict : ""}>
              {input.weekly > 0 ? result.verdict : "Estimated range"}
            </h3>
            <b>
              {input.weekly > 0 ? (
                diff === 0 ? (
                  "At estimate"
                ) : (
                  <>
                    <Animated value={Math.abs(diff)} format={dollars} />
                    {diff < 0 ? " below estimate" : " above estimate"}
                  </>
                )
              ) : (
                ""
              )}
            </b>
          </div>
          <Band
            low={low}
            high={high}
            weekly={input.weekly}
            verdict={result.verdict}
          />
          <div className={s.between}>
            <b>
              <Animated value={low} format={dollars} />
            </b>
            <span>Middle 80%</span>
            <b>
              <Animated value={high} format={dollars} />
            </b>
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

type Frame = FairRent["training_history"][number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const lossY = (loss: number) =>
  144 - (130 * Math.log(loss / 0.02)) / Math.log(4);
const LossPaths = memo(function LossPaths({ history }: { history: Frame[] }) {
  return (
    <>
      {(["train_loss", "val_loss"] as const).map((key, i) => (
        <polyline
          key={key}
          fill="none"
          stroke={i ? "var(--sea)" : "var(--ink)"}
          strokeWidth={3}
          strokeDasharray={i ? "5 4" : undefined}
          points={history
            .map(
              (r, j) =>
                44 + (320 * j) / (history.length - 1) + "," + lossY(r[key]),
            )
            .join(" ")}
        />
      ))}
    </>
  );
});
// Compare like-for-like reference studios in the six postcodes on the left.
// The scatter uses the last snapshot on x and the current snapshot on y.
function Projection({ frame, last }: { frame: Frame; last: Frame }) {
  const points = Object.keys(last.top_coefficients).map((key) => ({
    x: Math.exp(last.intercept + last.top_coefficients[key]),
    y: Math.exp(frame.intercept + frame.top_coefficients[key]),
  }));
  const avg = (key: "x" | "y") =>
    points.reduce((sum, p) => sum + p[key], 0) / points.length;
  const x = avg("x"),
    y = avg("y");
  const slope =
    points.reduce((acc, p) => acc + (p.x - x) * (p.y - y), 0) /
    points.reduce((acc, p) => acc + (p.x - x) ** 2, 0);
  const lo = Math.min(...points.map((p) => p.x)) - 4,
    hi = Math.max(...points.map((p) => p.x)) + 4;
  const px = (v: number) => 18 + ((v - lo) / (hi - lo)) * 344;
  const ceiling = Math.max(hi, ...points.map((p) => p.y)) + 6;
  const py = (v: number) => 85 - ((v - lo) / (ceiling - lo)) * 76;
  return (
    <svg
      viewBox="0 0 380 96"
      className={s.fit}
      role="img"
      aria-label="Reference studio rents for the six postcode weights, final estimates across and current estimates up"
    >
      <path
        d={"M18 " + py(lo) + " L362 " + py(hi)}
        stroke="var(--muted)"
        strokeDasharray="4 4"
      />
      <line
        x1="18"
        x2="362"
        y1={py(y + slope * (lo - x))}
        y2={py(y + slope * (hi - x))}
        stroke="var(--sea)"
        strokeWidth="3"
        opacity=".54"
      />
      {points.map((p, i) => (
        <circle key={i} cx={px(p.x)} cy={py(p.y)} r="4" fill="var(--ink)">
          <title>
            {dollars(p.y)} / {dollars(p.x)}
          </title>
        </circle>
      ))}
    </svg>
  );
}
export function Replay({ model }: { model: FairRent }) {
  const history = model.training_history;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const max = history.length - 1;
  const quiet = useQuiet();
  const active = playing && step < max;
  useEffect(() => {
    if (!active) return;
    if (quiet) {
      const timer = window.setInterval(
        () => setStep((n) => Math.min(max, Math.floor(n) + 1)),
        3000 / max,
      );
      return () => window.clearInterval(timer);
    }
    let id = 0,
      last = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.max(0, now - last);
      setStep((x) => Math.min(max, x + (elapsed * max) / 3000));
      last = now;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [active, quiet, max]);
  const base = Math.floor(step),
    a = history[base],
    b = history[Math.min(max, base + 1)];
  const lerp = (u: number, v: number) => mix(u, v, step - base);
  const frame: Frame = {
    epoch: Math.round(lerp(a.epoch, b.epoch)),
    intercept: lerp(a.intercept, b.intercept),
    train_loss: lerp(a.train_loss, b.train_loss),
    val_loss: lerp(a.val_loss, b.val_loss),
    top_coefficients: Object.fromEntries(
      Object.entries(a.top_coefficients).map(([key, v]) => [
        key,
        lerp(v, b.top_coefficients[key]),
      ]),
    ),
  };
  const peak = useMemo(
    () =>
      Math.max(
        ...history.flatMap((r) =>
          Object.values(r.top_coefficients).map(Math.abs),
        ),
      ),
    [history],
  );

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
            value={Math.round(step)}
            onChange={(e) => {
              setPlaying(false);
              setStep(+e.target.value);
            }}
          />
          <span>
            Epoch {frame.epoch} / {history[max].epoch} · Loss{" "}
            {frame.train_loss.toFixed(4)}
            {step === max && (
              <span
                className={s.tick}
                role="img"
                aria-label="converged"
                title="converged"
              >
                {" "}
                ✓
              </span>
            )}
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
                      transform: "scaleX(" + Math.abs(v) / peak + ")",
                      background: v < 0 ? "var(--gold)" : "var(--sea)",
                    }}
                  >
                    <span
                      style={{
                        opacity: Math.min(
                          1,
                          Math.abs(
                            b.top_coefficients[name] - a.top_coefficients[name],
                          ) * 180,
                        ),
                      }}
                    />
                  </i>
                </div>
              </div>
            ))}
          </div>
          <div>
            <h3>Learning curve</h3>
            <p className={s.small}>
              Half mean squared log error · lower is better
            </p>
            <svg
              viewBox="0 0 380 170"
              className={s.curves}
              role="img"
              aria-label="Training and validation loss"
            >
              <defs>
                <clipPath id="loss-window">
                  <rect
                    x="44"
                    width="321"
                    height="152"
                    style={{
                      transformOrigin: "44px 0",
                      transform: "scaleX(" + step / max + ")",
                    }}
                  />
                </clipPath>
              </defs>
              {[0.02, 0.03, 0.05, 0.07].map((loss) => (
                <g key={loss}>
                  <text x="2" y={lossY(loss) + 4}>
                    {loss}
                  </text>
                  <path
                    d={"M44 " + lossY(loss) + "h320"}
                    stroke="var(--border)"
                  />
                </g>
              ))}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <text key={t} x={44 + 320 * t} textAnchor="middle" y="165">
                  {Math.round(t * history[max].epoch)}
                </text>
              ))}
              <g clipPath="url(#loss-window)">
                <LossPaths history={history} />
              </g>
              {(["train_loss", "val_loss"] as const).map((key, i) => (
                <circle
                  key={key}
                  r={4.5}
                  fill={i ? "var(--sea)" : "var(--ink)"}
                  style={{
                    transform:
                      "translate(" +
                      (44 + (320 * step) / max) +
                      "px," +
                      lerp(lossY(a[key]), lossY(b[key])) +
                      "px)",
                  }}
                >
                  <title>{frame[key].toFixed(5)}</title>
                </circle>
              ))}
            </svg>
            <Projection frame={frame} last={history[max]} />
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
