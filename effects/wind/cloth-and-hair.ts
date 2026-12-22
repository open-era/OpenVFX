import { bump, clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { clothSheet } from '../../shapes/wind-cloth-sheet.ts';

type Param = 'width' | 'drop' | 'hemWeight' | 'folds' | 'gustSpeed' | 'belly' | 'streaks' | 'fluff';

/** Seconds in one gust cycle: the gust rises, holds, drops and the sheet settles, then it comes round again. */
const PERIOD = 2;

/**
 * The belly of the sheet at cycle time u (0..1): 0 at rest, up to 1 in the gust, then the snap back, a swing below
 * rest and a few damped swings. A heavier hem swings less often and settles sooner. Zero at both ends of the cycle.
 */
function gust(u: number, weight: number): number {
  if (u < 0.08) return 0;
  if (u < 0.26) return ease.outCubic((u - 0.08) / 0.18);
  if (u < 0.5) {
    const t = (u - 0.26) / 0.24;
    return 1 - 0.08 * t + 0.05 * Math.sin(t * TAU * 2);
  }
  const t = (u - 0.5) * PERIOD;
  const swing = 5.2 - 1.8 * clamp01((weight - 0.3) / 1.2);
  return 0.92 * Math.exp(-t * (7 + 5 * weight)) * Math.cos(t * swing);
}

/**
 * A sheet pegged on a line. A gust hits, the sheet bellies out and the folds slide along it with a band of light, then
 * the hem drops back into its sagging curve. `calm` is the reduced-motion version: the sheet sways gently and the
 * band of light still crosses it, without streaks of wind or fluff.
 */
function sheet(fx: Fx<Param>, calm: boolean): void {
  const W = fx.p.width;
  const H = fx.p.drop / 2;
  const w = fx.p.hemWeight;
  const g = fx.p.gustSpeed;
  const amount = (calm ? 0.45 : 1) * fx.p.belly;
  const sag = 0.05 + 0.1 * w;
  const k = Math.sqrt(fx.intensity);
  const cy = -0.9 * H; // the quad's centre, so its top edge (0.9 of the half height) is the line at y = 0
  const belly = (u: number): number => amount * gust(u, w);
  const rate = (u: number): number => Math.abs(belly(u + 0.01) - belly(u - 0.01));
  // Fold slide: the folds are carried along as the gust comes and goes. It is a function of the belly, so it closes.
  const slide = (u: number): number => 1.6 * g * belly(u) + 0.5 * Math.sin(TAU * u);
  const sheen = (u: number): number => {
    const t = clamp01((u - 0.1) / (0.5 / g));
    return t > 0 && t < 1 ? -1.3 + 2.6 * ease.inOut(t) : 3;
  };

  const ripple = (u: number): number => 0.02 + (calm ? 0.12 : 0.35) * rate(u) * 3;
  const phase = (u: number): number => u * TAU * 2;
  const pull = 0.1 + 0.05 * fx.p.folds / 8;
  const sheetZ = (u: number): number => 0.035 * Math.max(belly(u), -0.1);

  // The line the sheet hangs from, bowing slightly in both y and z when the gust fills the cloth.
  fx.ribbon({
    name: 'line', color: 'secondary', width: () => 0.045 * fx.look.chunk ** 0.5, taper: () => 1, glow: 0, segments: 8,
    path: (s, u) => {
      const arch = 1 - (2 * s - 1) ** 2;
      const bPos = Math.max(belly(u), 0);
      return [(s - 0.5) * 2 * (W + 0.55), -0.035 * (1 + 2 * bPos) * arch, 0.04 * bPos * arch];
    },
    close: { size: keys([0, 1], [0.6, 0]), alpha: keys([0, 1], [0.6, 1], [0.65, 0]) },
  });

  // Layered cloth slices swing forward with the gust while keeping the 2D folds exact.
  for (const sz of [-0.036, 0, 0.036] as const) {
    fx.shape(clothSheet, {
      name: 'sheet', facing: 'upright', pos: (u) => [0, cy, sz + sheetZ(u)],
      size: [W, H], color: 'primary', color2: 'secondary', color3: 'accent', glow: sz === 0 ? 0.3 : 0,
      close: { size: keys([0, 1], [0.5, 1], [0.8, 0]) },
      p: {
        belly, sag, folds: Math.round(fx.p.folds), slide, ripple,
        phase, sheen, sheenW: 0.38, pull,
      },
    });
  }
  // Synced 3D hem ribbon bellies gently forward out of the plane while staying pinned to the cloth hem.
  fx.ribbon({
    name: 'sheet', segments: 20, glow: 0.12,
    color: ['accent', 'core', 'accent'],
    width: () => 0.032 * Math.sqrt(fx.look.chunk),
    path: (s, u) => {
      const b = Math.max(-0.3, Math.min(1, belly(u)));
      const xUv = (s - 0.5) * 2 * 0.94;
      const mid = Math.max(1 - xUv * xUv, 0);
      const hemUv = -0.42 - sag * mid + b * 0.72 * mid ** 0.7 + ripple(u) * Math.sin(xUv * 6 + phase(u)) * (0.35 + 0.65 * mid);
      return [xUv * W, cy + hemUv * H, 0.038 + sheetZ(u) + 0.095 * Math.max(b, 0) * mid ** 0.7];
    },
    close: { size: keys([0, 1], [0.5, 1], [0.8, 0]), alpha: keys([0, 1], [0.42, 1], [0.48, 0]) },
  });

  // The two pegs clamping both sides of the washing line.
  for (const sx of [-1, 1]) {
    for (const pz of [-0.045, 0.045] as const) {
      fx.shape(disc, {
        name: 'pegs', facing: 'upright', pos: [sx * W * 0.94, 0.02, pz], size: 0.11, color: 'accent', color2: 'accent',
        glow: pz > 0 ? 0.2 : 0, p: { radius: 0.8, hole: -0.1, bloom: 0.3 },
        close: { size: keys([0, 1], [0.6, 0]) },
      });
    }
  }

  // Streaks of wind that run over the sheet in 3D during the gust.
  if (!calm && fx.p.streaks >= 1) {
    fx.sprites({
      name: 'gust', sprite: 'spark', at: 0.08 * PERIOD, count: fx.p.streaks * k, emit: 0.28 * PERIOD * 0.5, life: [0.3, 0.45],
      from: { shape: 'box', w: 0.05, h: H * 0.8, at: [-W - 0.6, cy + 0.1] },
      flight: { from3d: { shape: 'sphere', at: [-W - 0.6, cy + 0.1, 0.08], r: H * 0.45 }, tilt: 0.12, dragZ: 0.5, flowZ: 0.18 },
      dir: 0, spread: 0.12,
      speed: [3.5 * g, 5.5 * g], drag: 0.5, size: [0.035, 0.06], aspect: [4, 8], alphaOver: fade(0.15, 0.4),
      color: ['accent', 'accent', 'core'], glow: 0.8, close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  // Fluff caught in the gust and blown off the sheet's hem in 3D space.
  if (!calm && fx.p.fluff >= 1) {
    fx.sprites({
      name: 'fluff', sprite: 'mote', rate: fx.p.fluff, life: [0.5, 1], from: { shape: 'line', from: [-W * 0.8, cy - 0.3 * H], to: [W * 0.8, cy - 0.3 * H] },
      flight: { from3d: { shape: 'sphere', at: [0, cy - 0.3 * H, 0.12], r: W * 0.55 }, tilt: 0.2, dragZ: 1.1, flowZ: 0.2 },
      dir: Math.PI / 2, spread: 2.4, speed: [0.2, 0.7], drag: 1.5, gravity: -0.4, size: [0.05, 0.085], sizeOver: bump(0.4),
      alphaOver: bump(0.4), color: ['core', 'primary'], glow: 0.4, close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  fx.light({
    name: 'sheen', color: 'core', radius: W + 1, intensity: (u) => 0.1 + 0.5 * Math.max(belly(u), 0), pos: [0, cy],
    close: { alpha: ramp(1, 0) },
  });
  fx.sound('whoosh', { volume: 0.3 });
}

export default defineEffect({
  id: 'wind.cloth-and-hair',
  title: 'Sheet on the line',
  category: 'wind',
  kind: 'strips',
  objects: ['line', 'pegs'],
  use: 'A bedsheet pegged on a washing line catches a gust, bellies out with the light sliding across its folds, then sags again: a windy yard, a village scene or a sign of weather. Play it at the line and stop it when the wind drops.',
  find: {
    en: ['bedsheet', 'washing line', 'cloth in the wind', 'gust', 'flapping sheet', 'laundry', 'billowing cloth', 'banner in the wind'],
    zh: ['床单', '晾衣绳', '风吹布', '阵风', '飘动的布', '衣物'],
  },
  events: ['weather.storm'],
  source: 'cloth-and-hair/sheet-on-the-line',
  timing: 'sustained',
  duration: PERIOD,
  release: 0.5,
  attack: 0.25,
  extent: 2.2,
  extentMax: 4,
  params: {
    width: { default: 1.3, min: 0.7, max: 2.2, about: 'Half the width of the sheet in units: how far it hangs along the line.' },
    drop: { default: 1.3, min: 0.7, max: 2, about: 'How far the sheet hangs below the line, in units.' },
    hemWeight: { default: 0.8, min: 0.3, max: 1.5, about: 'How heavy the hem is: light hems sag little and flutter long, heavy ones sag deep and settle quickly.' },
    folds: { default: 4, min: 2, max: 8, about: 'How many folds run down the sheet. Rounded to a whole number.' },
    gustSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the gust runs: faster streaks of wind, and the band of light crosses the folds sooner.' },
    belly: { default: 1, min: 0.2, max: 1, about: 'How far the sheet bellies out in the gust: 1 lifts the hem right up to the line.' },
    streaks: { default: 6, min: 0, max: 16, about: 'Streaks of wind that cross the sheet in each gust; 0 for none.' },
    fluff: { default: 3, min: 0, max: 8, about: 'Bits of fluff blown off the sheet each second; 0 for none.' },
  },
  variants: {
    storm: {
      about: 'A hard storm gust: a wide, light sheet that bellies to the line with fast streaks of wind and plenty of fluff.',
      params: { belly: 1, hemWeight: 0.35, gustSpeed: 1.9, streaks: 14, fluff: 7, width: 1.8 }, colors: ['#e8f2ff', '#7a8fb0', '#ffffff', '#c7d6ee'], speed: 1.2,
    },
    heavyLinen: {
      about: 'A heavy wet blanket: deep sag, a slow lazy belly and very few streaks.',
      params: { hemWeight: 1.5, belly: 0.5, gustSpeed: 0.5, streaks: 2, fluff: 0, folds: 3 },
    },
    banner: {
      about: 'A bright festival banner with many narrow folds and a quick flutter of gold light.',
      colors: ['#ff4b3a', '#8a1c14', '#ffd23f', '#fff1c4'], params: { folds: 8, width: 1.8, drop: 0.8, hemWeight: 0.4, gustSpeed: 1.5 },
    },
    dusk: {
      about: 'A violet evening breeze: soft, slow and almost no wind streaks.',
      colors: ['#b79cff', '#4a2d9c', '#ffd1f0', '#fff0fa'], params: { gustSpeed: 0.6, belly: 0.6, streaks: 1, fluff: 5 }, glow: 1.4,
    },
    plasmaSheet: {
      about: 'A glowing cyan-and-magenta folding plasma sheet with luminous field lines sweeping across its ripples.',
      colors: ['#1cc8ff', '#1b0859', '#ff4ce2', '#e8ffff'],
      params: { width: 1.75, drop: 1.75, hemWeight: 0.3, folds: 8, gustSpeed: 1.35, belly: 1, streaks: 16, fluff: 3 },
      glow: 2.2,
      parts: {
        line: { off: true },
        pegs: { off: true },
        gust: { size: 1.15, stretch: [1.5, 0.5], speed: 0.75, offset: [0.75, 0], colors: ['#9ef8ff', '#ff70ee', '#ffffff'] },
        fluff: { size: 0.85, colors: ['#c8ffff', '#ff80f0'] },
      },
    },
    clothShelter: {
      about: 'A weathered khaki-canvas shelter tarp lashed along a taut ridge rope, billowing deeply as wind gusts sweep across its folds.',
      colors: ['#b5ab8d', '#4a4637', '#ded8c3', '#f4f0e4'],
      params: { width: 2, drop: 2, hemWeight: 0.95, folds: 5, gustSpeed: 1.3, belly: 0.92, streaks: 12, fluff: 0 },
      glow: 0.4,
      parts: {
        line: { size: 1.9, colors: ['#6b533b'] },
        pegs: { off: true },
        gust: { size: 0.85, stretch: [1.8, 0.45], offset: [0.65, 0], colors: ['#e8e3d3', '#cfc8b4', '#f7f4eb'] },
      },
    },
  },
  build(fx) {
    sheet(fx, false);
  },
  reduced(fx) {
    sheet(fx, true);
  },
});
