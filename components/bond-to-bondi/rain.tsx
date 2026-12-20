import { useRef, useEffect, useLayoutEffect } from "react";
import type { Beach } from "@/lib/bond-to-bondi/models";
import { useRunning } from "./motion";
import s from "./lab.module.css";

export const coast =
  "M0 0H222L247 54 260 24 268 45 266 66 248 104 238 131 232 152 239 164 229 173 228 186 217 199 216 208 227 214 226 227 207 215 175 220 150 202 116 182 154 215 134 220 155 226 168 222 178 248 159 244 140 251 121 238 90 252 70 236 40 249 0 245Z M0 261L47 258 76 266 101 259 128 266 150 257 171 281 190 278 188 263 206 254 204 234 227 284 204 299 195 310 193 320 181 326 183 358 175 362 178 380 155 391 134 360 86 356 82 405 119 429 115 437 98 433 73 441 62 454 69 470 49 490H0Z";
export const point = (b: Beach) => [
  (b.lon - 151.1) * 1150,
  (-33.57 - b.lat) * 930,
];
type Site = Beach & { p: number };
export const cloudX = (mm: number) => 55 + mm * 2.65;
const green = "#69e0b0",
  amber = "#e9c46a",
  red = "#fb8091";
export function colour(p: number, cut: number) {
  return p >= cut ? red : p >= cut / 2 ? amber : green;
}
function palette(c: CanvasRenderingContext2D) {
  const colors = [green, amber, red];
  return Array.from({ length: 101 }, (_, i) => {
    const k = i < 50 ? 0 : 1;
    c.fillStyle = colors[Math.round(i / 50)];
    c.fillStyle =
      "color-mix(in oklch, " +
      colors[k] +
      " " +
      (100 - (i - k * 50) * 2) +
      "%, " +
      colors[k + 1] +
      ")";
    return c.fillStyle;
  });
}
export function Weather({
  sites,
  rain,
  cut,
  selected,
  hover,
}: {
  sites: Site[];
  rain: number;
  cut: number;
  selected: string;
  hover?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const running = useRunning(canvas);
  const state = useRef({ sites, rain, selected, hover });
  useLayoutEffect(() => {
    state.current = { sites, rain, selected, hover };
  }, [sites, rain, selected, hover]);
  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext("2d");
    if (!c || !el || !running) return;
    const colors = palette(c),
      land = new Path2D(coast),
      cloud = new Path2D(
        "M-25 12a15 15 0 0 1 -1 -30a22 22 0 0 1 41 -3a17 17 0 1 1 8 33Z",
      );
    const dots = state.current.sites.map((b) => {
      const [x, y] = point(b);
      const level = b.p >= cut ? 100 : b.p >= cut / 2 ? 50 : 0;
      return {
        x,
        y,
        level,
        lift: 0,
        samples: new Float32Array(16).fill(level),
      };
    });
    let cursor = 0,
      previous = performance.now(),
      id = 0;
    // Precompute wet pixels at each longitude in map coordinates. Impacts
    // always land on water, even when the cloud crosses the peninsula.
    c.resetTransform();
    const water = Array.from({ length: 94 }, (_, column) => {
      const x = column * 4;
      const ys: number[] = [];
      for (let y = 90; y < 480; y += 5)
        if (!c.isPointInPath(land, x, y)) ys.push(y);
      return ys;
    });
    c.setTransform(2, 0, 0, 2, 0, 0);
    const drops = Array.from({ length: 115 }, () => ({
      x: Math.random() * 68 - 34,
      progress: Math.random(),
      speed: 0.75 + Math.random() * 0.5,
      seed: Math.random(),
    }));
    // Retain elapsed time on fast displays without drawing redundant frames.
    const frameMs = 1000 / 60;
    let next = previous;
    const loop = (now: number) => {
      if (now + 0.5 < next) {
        id = requestAnimationFrame(loop);
        return;
      }
      next = Math.max(next + frameMs, now + frameMs * 0.5);
      const dt = Math.max(0, Math.min(now - previous, 40));
      previous = now;
      const { rain, sites, selected, hover } = state.current;
      const x = cloudX(rain),
        intensity = rain / 100;
      c.clearRect(0, 0, 375, 490);
      if (rain > 0) {
        c.strokeStyle = "#bdefff";
        c.lineWidth = 0.95;
        c.globalAlpha = 0.68;
        c.beginPath();
        for (let i = 0; i < Math.ceil(8 + intensity * 107); i++) {
          const d = drops[i],
            start = x + d.x,
            end = Math.max(0, Math.round(start - 19 * intensity));
          const wet = water[Math.round(end / 4)];
          if (!wet?.length) continue;
          const h = wet[Math.floor(d.seed * wet.length)] - 64;
          d.progress += (dt * d.speed * (0.17 + 0.68 * intensity)) / h;
          if (d.progress >= 1.17) {
            d.progress = 0;
            d.seed = Math.random();
          }
          if (d.progress < 1) {
            const y = 64 + d.progress * h,
              u = start - 19 * intensity * d.progress;
            c.moveTo(u, y);
            c.lineTo(
              u - 3 * intensity,
              Math.min(64 + h, y + 4 + d.speed * intensity * 12),
            );
          } else {
            const radius = 1 + (d.progress - 1) * 30;
            c.moveTo(end + radius, 64 + h);
            c.ellipse(end, 64 + h, radius, radius * 0.33, 0, 0, Math.PI * 2);
          }
        }
        c.stroke();
      }
      cursor = (cursor + 1) % 16;
      dots.forEach((d, i) => {
        const b = sites[i];
        // Delay the visual response only. The selected probability, flags
        // and model cutoff always come from the unmodified classifier.
        const distance = Math.hypot(d.x - x, d.y - 50);
        const lag = Math.min(15, Math.floor(distance / 35));
        d.samples[cursor] = b.p >= cut ? 100 : b.p >= cut / 2 ? 50 : 0;
        const target = d.samples[(cursor + 16 - lag) % 16];
        d.level +=
          (target - d.level) * (1 - Math.exp(-dt / (52 + distance * 0.1)));
        d.lift +=
          ((hover === b.name ? 4 : 0) - d.lift) * (1 - Math.exp(-dt / 70));
        const cy = d.y - d.lift,
          r = b.name === selected || b.name === hover ? 6 : 4.5;
        const color = colors[Math.round(d.level)];
        if (b.p >= cut) {
          const phase = (now * (0.00036 + b.p * 0.00057) + i * 0.18) % 1;
          c.globalAlpha = 0.54 * (1 - phase);
          c.lineWidth = 1.2;
          c.strokeStyle = color;
          c.beginPath();
          c.arc(d.x, cy, r + phase * 9, 0, Math.PI * 2);
          c.stroke();
        }
        c.globalAlpha = 1;
        c.fillStyle = color;
        c.strokeStyle = "#14213d";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(d.x, cy, r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      });
      // Keep the cloud and its millimetre readout in front of the dots.
      c.save();
      c.translate(x, 50);
      c.globalCompositeOperation = "destination-out";
      c.fill(cloud);
      c.restore();
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      c.clearRect(0, 0, 375, 490);
    };
  }, [running, cut]);
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      width="750"
      height="980"
      className={s.weather}
      data-running={running}
    />
  );
}
