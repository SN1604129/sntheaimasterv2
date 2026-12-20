"use client";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  type Models,
  type RentInputs,
  type SwimInputs,
  predictRent,
  predictSwimRisk,
} from "@/lib/bond-to-bondi/models";
import { useQuiet, easing } from "./motion";
import { Animated, Stat, Section, pct, dollars } from "./shared";
import { Rent as RentView, Replay as ReplayView } from "./rent";
import { Swim as SwimView, Swimmers as SwimmersView } from "./swim";
import { Chapters as ChaptersView, Overfit as OverfitView } from "./story";
import s from "./lab.module.css";

const Rent = memo(RentView);
const Replay = memo(ReplayView);
const Swim = memo(SwimView);
const Swimmers = memo(SwimmersView);
const Chapters = memo(ChaptersView);
const Overfit = memo(OverfitView);
async function load<K extends keyof Models>(
  key: K,
  signal: AbortSignal,
): Promise<Models[K]> {
  const response = await fetch("/models/bond-to-bondi/" + key + ".json", {
    signal,
    mode: "same-origin",
    redirect: "error",
    credentials: "omit",
  });
  if (!response.ok) throw Error(key);
  const json = await response.json();
  if (
    (key === "fairrent" && !json.postcodes?.length) ||
    (key === "swimcast" && !json.threshold_grid?.length) ||
    (key === "story" && !json.rent_trend?.points?.length) ||
    (key === "bias_variance" && !json.postcodes?.length)
  )
    throw Error(key);
  return json;
}

export function Lab() {
  const [data, setData] = useState<Models>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    Promise.all([
      load("fairrent", signal),
      load("swimcast", signal),
      load("bias_variance", signal),
      load("story", signal),
    ])
      .then(([fairrent, swimcast, bias_variance, story]) => {
        if (!signal.aborted)
          setData({ fairrent, swimcast, bias_variance, story });
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    if (data && location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [data]);
  if (failed)
    return (
      <div role="alert" className={s.panel}>
        The model files could not load.{" "}
        <button
          className="button"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  return (
    <div className={s.stage} data-ready={!!data}>
      {data && (
        <div className={s.workspace}>
          <Workspace data={data} />
        </div>
      )}
      <div className={s.skeleton} aria-hidden={!!data} role="status">
        Loading Sydney data…
      </div>
    </div>
  );
}

function Workspace({ data }: { data: Models }) {
  const { fairrent: rent, swimcast: swim, story } = data;
  const [home, setHome] = useState<RentInputs>({
    postcode:
      rent.postcodes.find((p) => p.postcode === 2150)?.postcode ??
      rent.postcodes[0].postcode,
    bedrooms: 2,
    dwelling: "F",
    weekly: 700,
  });
  const [water, setWater] = useState<SwimInputs>({
    beach:
      swim.beaches.find((b) => b.name === "Bondi Beach") || swim.beaches[0],
    rain: 12,
  });
  const [homeChecked, checkHome] = useState(false);
  const [waterChecked, checkWater] = useState(false);
  const updateHome = useCallback((next: RentInputs) => {
    setHome(next);
    checkHome(true);
  }, []);
  const updateWater = useCallback((next: SwimInputs) => {
    setWater(next);
    checkWater(true);
  }, []);
  return (
    <>
      <div className={s.stats}>
        <Stat label="Sydney rental bonds">
          <Animated enter value={story.bonds_n} />
        </Stat>
        <Stat label="Average weekly rent error">
          <Animated
            enter
            value={rent.metrics.mae}
            delay={0.12}
            format={dollars}
          />
        </Stat>
        <Stat label="Elevated samples detected">
          <Animated
            enter
            value={swim.metrics.recall}
            delay={0.24}
            format={pct}
          />
        </Stat>
      </div>
      <nav className={s.jump} aria-label="Lab sections">
        {Object.entries({
          fairrent: "Rent",
          training: "Training",
          swimcast: "Rain",
          threshold: "100 swimmers",
          overfit: "Overfitting",
          story: "Data story",
          card: "Share",
          methods: "Results",
        }).map(([key, label]) => (
          <a href={"#" + key} key={key}>
            {label}
          </a>
        ))}
      </nav>
      <Rent model={rent} input={home} update={updateHome} />
      <Replay model={rent} />
      <Swim model={swim} input={water} update={updateWater} />
      <Swimmers model={swim} />
      <Overfit model={data.bias_variance} />
      <Chapters data={story} />
      <SydneyCard
        data={data}
        home={home}
        water={water}
        ready={!!home.weekly && homeChecked && waterChecked}
      />
      <Section
        id="methods"
        index="08 / How it works"
        title="From public records to this page"
        lead="The models train in Python. Your browser loads the resulting weights and does all scenario calculations locally."
      >
        <ol className={s.flow}>
          {[
            "NSW data",
            "Clean and match",
            "Train and compare",
            "Export JSON",
            "Run in browser",
          ].map((t, i) => (
            <li key={t}>
              <span>0{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
        <div className={s.duo}>
          <div>
            <h3>FairRent</h3>
            <p>
              Log rent lets a bedroom or a postcode change an estimate
              proportionally. The model trains on 21 months of lodgements across
              selected Sydney postcode ranges. We test on September to November
              2026, keeping later records out of training.
            </p>
          </div>
          <div>
            <h3>SwimCast</h3>
            <p>
              Logistic regression turns rainfall, summer, site and beach type
              into an exceedance score. We use three prior days of SILO rain
              from the nearer of Sydney Airport (patched observations) and a
              grid point near Terrey Hills (estimates). Winter validation sets
              the highest cutoff with at least 80% recall. Spring 2026 is held
              out.
            </p>
          </div>
        </div>
        <h3>How the models compared</h3>
        <div
          className={s.table}
          tabIndex={0}
          role="region"
          aria-label="FairRent results"
        >
          <table>
            <caption>
              FairRent · {rent.test_n.toLocaleString("en-AU")} held-out
              lodgements
            </caption>
            <thead>
              <tr>
                <th>Model</th>
                <th>MAE / wk</th>
                <th>RMSE / wk</th>
                <th>R²</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(rent.results).map(([name, v]) => (
                <tr key={name}>
                  <th>{name}</th>
                  <td>${v.mae.toFixed(2)}</td>
                  <td>${v.rmse.toFixed(2)}</td>
                  <td>{v.r2.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          The postcode and bedroom median beat the from-scratch linear model by{" "}
          {dollars(rent.metrics.mae - rent.metrics.baseline_mae)} a week in mean
          absolute error. The linear model applies one bedroom effect across all
          areas.
        </p>
        <div
          className={s.table}
          tabIndex={0}
          role="region"
          aria-label="SwimCast results"
        >
          <table>
            <caption>SwimCast · {swim.test_n} held-out samples</caption>
            <thead>
              <tr>
                <th>Model</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1</th>
                <th>PR-AUC</th>
                <th>Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(swim.results).map(([name, v]) => (
                <tr key={name}>
                  <th>{name}</th>
                  <td>{pct(v.precision)}</td>
                  <td>{pct(v.recall)}</td>
                  <td>{v.f1.toFixed(3)}</td>
                  <td>{v.pr_auc.toFixed(3)}</td>
                  <td>{pct(v.accuracy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Gradient descent (GD) caught {swim.metrics.tp} of{" "}
          {swim.metrics.tp + swim.metrics.fn} elevated samples. It also raised{" "}
          {swim.metrics.fp} false alarms. Always predicting a negative would
          score {pct((swim.metrics.tn + swim.metrics.fp) / swim.test_n)}{" "}
          accuracy and miss every exceedance.
        </p>
      </Section>
    </>
  );
}
function SydneyCard({
  home,
  water,
  ready,
  data,
}: {
  home: RentInputs;
  water: SwimInputs;
  ready: boolean;
  data: Models;
}) {
  const quiet = useQuiet();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [generated, setGenerated] = useState<{
    home: RentInputs;
    water: SwimInputs;
  }>();
  const made = generated?.home === home && generated?.water === water;
  const [copy, setCopy] = useState("");
  const url = "https://www.sntheaimaster.com/projects/bond-to-bondi";
  function make() {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const rent = predictRent(home, data.fairrent);
    const place = data.fairrent.postcodes.find(
      (p) => p.postcode === home.postcode,
    )!;
    const type = data.fairrent.dwelling_types.find(
      (d) => d.code === home.dwelling,
    )!.label;
    const { p } = predictSwimRisk(water, data.swimcast);
    ctx.fillStyle = "#14213d";
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = "#e9c46a";
    ctx.beginPath();
    ctx.arc(910, 148, 79, 0, 2 * Math.PI);
    ctx.fill();
    for (let n = 0; n < 7; n++) {
      ctx.beginPath();
      ctx.moveTo(0, 820 + 16 * n);
      for (let i = 0; i < 9; i++)
        ctx.quadraticCurveTo(
          i * 120 + 60,
          820 + 16 * n + (i % 2 ? 45 : -45),
          (i + 1) * 120,
          820 + 16 * n,
        );
      ctx.strokeStyle = "#52bdb5";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    const draw = (
      text: string,
      y: number,
      size: number,
      colour = "#f8f9f6",
    ) => {
      ctx.font = "600 " + size + "px Arial";
      ctx.fillStyle = colour;
      ctx.fillText(text, 70, y, 940);
    };
    draw("MY SYDNEY    /    MODEL SCENARIO", 100, 26, "#93e2d7");
    draw("Bond to Bondi", 216, 89);
    draw(place.suburb + " · " + home.bedrooms + " bed · " + type, 350, 38);
    draw(
      rent.verdict + " · " + dollars(rent.rent) + "/week estimate",
      437,
      52,
      "#e9c46a",
    );
    draw(water.beach.name + " · " + water.rain + " mm rain", 562, 38);
    draw(pct(p) + " modelled exceedance probability", 643, 48, "#93e2d7");
    draw(
      "Historical study only. Check NSW Beachwatch for current conditions.",
      738,
      25,
    );
    draw(url.replace("https://www.", ""), 1010, 30);
    setGenerated({ home, water });
    setCopy("");
    if (!quiet) {
      canvas.current?.animate(
        [
          { transform: "translateY(-18px) rotate(-2deg)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 460, easing },
      );
      canvas.current?.nextElementSibling?.animate(
        [{ opacity: 0 }, { opacity: 0.6, offset: 0.28 }, { opacity: 0 }],
        { duration: 300 },
      );
    }
  }
  return (
    <Section
      id="card"
      index="07 / Take it with you"
      title="My Sydney card"
      lead="Change a rent input and a beach setting to unlock a personal scenario card. The image stays in your browser. The link opens the lab without your entries."
    >
      <div className={s.duo}>
        <div>
          {!ready && (
            <p>
              <a href="#fairrent">Adjust the rent</a> and{" "}
              <a href="#swimcast">try a beach</a> first.
            </p>
          )}
          <div className={s.links}>
            <button
              className="button button-primary"
              disabled={!ready}
              onClick={make}
            >
              Make my Sydney card
            </button>
            {made && (
              <>
                <button
                  className="button"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.download = "my-sydney.png";
                    a.href = canvas.current!.toDataURL("image/png");
                    a.click();
                  }}
                >
                  Download PNG
                </button>
                <button
                  className="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url);
                      setCopy("Link copied");
                    } catch {
                      setCopy(url);
                    }
                  }}
                >
                  Copy link
                </button>
              </>
            )}
          </div>
          <p role="status">{made ? copy : ""}</p>
        </div>
        <div className={s.photo} hidden={!made}>
          <canvas
            hidden={!made}
            className={s.canvas}
            ref={canvas}
            width={1080}
            height={1080}
            aria-label="My Sydney rent and rain scenario card"
          />
          <i aria-hidden="true" />
        </div>
      </div>
    </Section>
  );
}
