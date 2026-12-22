import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Pen, Role } from '../../core/index.ts';
import { crowdRow, crowdShadow } from '../../shapes/crowd-looking-up.ts';

type Params = 'count' | 'spacing' | 'travel' | 'tilt' | 'figureSize' | 'depth' | 'glints' | 'glintSize';

const D = 3.2;
const BASE = 0.3;
const OPEN_DUR = 0.4;
const SINK_START = D - 0.7;

interface Glint {
  x: number; y: number; z: number; t0: number; delay: number; dur: number;
  size: number; role: Role; rot: number; k: number; seed: number;
}

interface Mote {
  x: number; y: number; z: number; t0: number; dur: number; rise: number;
  drift: number; size: number; role: Role; k: number; seed: number;
}

interface SimList<T> { list: T[] }

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

// A crowd of side-on spectators stands in three depth rows on the floor. A look-up wave runs left to right
// through the whole crowd: each head tilts back skyward, holds, and a four-point star with a wisp of small
// motes pops in the sky above the raised face. The wave ends by lowering heads first and then sinking the
// whole crowd back into the floor. `calm` is the reduced-motion play: a quick near-simultaneous tilt.
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, spacing, travel: travelIn, tilt: tiltIn, figureSize: fig, depth, glints, glintSize } = fx.p as Record<Params, number>;
  const n = Math.max(2, Math.round(count));
  const den = n - 1;
  const soft = fx.look.solid > 0 ? 0 : 1;
  const flat = fx.look.solid > 0;
  const travel = calm ? Math.min(travelIn, 0.28) : travelIn;
  const tilt = tiltIn * (calm ? 0.8 : 1);
  const k = Math.sqrt(fx.intensity);

  // Three depth rows: front row nearest the camera at +z, back row farthest at -z. Rows are staggered across x
  // by a third of the spacing so the whole crowd stays centred and every head shows between the row in front.
  const rows = [
    { z: -depth, xoff: spacing / 3, dim: 0.3, seed: 2 },
    { z: 0, xoff: 0, dim: 0.16, seed: 1 },
    { z: depth, xoff: -spacing / 3, dim: 0, seed: 0 },
  ];
  const minX = -spacing / 3 - den * spacing * 0.5;
  const maxX = spacing / 3 + den * spacing * 0.5;
  const span = Math.max(1e-5, maxX - minX);
  const hw = den * 0.5 * spacing + 0.62;
  const shadowW = hw;

  const lineCurve = (u: number): number => {
    const t = u * D;
    const up = ease.outCubic(clamp01(t / OPEN_DUR));
    const down = smooth(clamp01((t - SINK_START) / (D - SINK_START - 0.08)));
    return -0.22 + 2.34 * up - 2.52 * down;
  };
  const showCurve = (u: number): number => {
    const t = u * D;
    return smooth(clamp01((t - 0.03) / 0.36)) * (1 - smooth(clamp01((t - (SINK_START - 0.02)) / 0.52)));
  };
  const layerAlpha = (u: number): number => 1 - smooth(clamp01((u * D - (D - 0.16)) / 0.12));

  // 1. The drawn crowd rows, upright in space at their own depth. Each row's shader draws its figures and runs
  // the look-up wave across them in world-x order.
  const spectators: { x: number; z: number; t0: number; row: number; i: number }[] = [];
  for (const row of rows) {
    const slotA = (row.xoff + spacing / 3) / span;
    const slotB = (den * spacing) / span;
    fx.shape(crowdRow, {
      name: 'crowd',
      dur: D,
      pos: [row.xoff, 0.92, row.z],
      facing: 'upright',
      size: [hw, 1.0],
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      alpha: layerAlpha,
      glow: soft ? 0.07 : 0,
      p: {
        n, step: spacing, travel, base: BASE, slotA, slotB,
        tilt, fig, dim: row.dim, line: lineCurve, seed: row.seed,
      },
    });
    // 2. Contact shadows and a soft ground mark under each row, lying on the floor at the row's depth.
    fx.shape(crowdShadow, {
      name: 'crowd',
      space: 'ground',
      dur: D,
      pos: [row.xoff, -row.z, 0.006],
      size: [shadowW, 1.0],
      color: 'dark',
      color2: 'secondary',
      color3: 'accent',
      alpha: layerAlpha,
      glow: 0,
      p: { n, step: spacing, show: showCurve },
    });
    for (let i = 0; i < n; i++) {
      const x = row.xoff + (i - den * 0.5) * spacing;
      const ph = clamp01((x - minX) / span);
      const t0 = BASE + travel * ph;
      const rowIdx = row === rows[0] ? 0 : row === rows[1] ? 1 : 2;
      spectators.push({ x, z: row.z, t0, row: rowIdx, i });
      fx.sound('tick', { at: t0, pitch: 0.95 + 0.35 * ph, volume: calm ? 0.09 : 0.15 });
      fx.sound('sparkle', { at: t0 + 0.29, pitch: 1.0 + 0.12 * ph, volume: calm ? 0.065 : 0.105 });
    }
  }

  // 3. Gaze glints: one four-point star (plus small companion twinkles) pops above each raised face in 3D at
  // the spectator's own depth, on the shared look-up timing.
  const glintList: Glint[] = [];
  const gx = [0.16, 0.36, -0.04];
  const gy = [0.14, 0.34, 0.50];
  for (const s of spectators) {
    const total = Math.min(3, Math.max(1, Math.round(glints)));
    for (let g = 0; g < total; g++) {
      const main = g === 0;
      glintList.push({
        x: s.x + (gx[g] ?? 0),
        y: 1.72 * fig + (gy[g] ?? 0),
        z: s.z + 0.015 + (main ? 0 : 0.02 * g),
        t0: s.t0,
        delay: main ? 0.28 : 0.28 + 0.12 * g,
        dur: main ? 0.56 : 0.46,
        size: (main ? 1 : 0.6) * glintSize * fig,
        role: main ? 'core' : 'accent',
        rot: fx.rand.range(-0.4, 0.4),
        k: g,
        seed: fx.rand.range(0, 1),
      });
    }
  }
  fx.sim<SimList<Glint>>({
    name: 'gaze',
    init: () => ({ list: glintList }),
    step: () => {},
    draw(s: SimList<Glint>, pen: Pen, t: number, io) {
      if (io.partOff('gaze')) return;
      const ks = Math.sqrt(Math.min(3, Math.max(0.25, io.intensity)));
      const maxK = Math.max(1, Math.round(glints * io.density));
      for (const g of s.list) {
        if (g.k < maxK) {
          const age = t - (g.t0 + g.delay);
          if (age >= 0 && age < g.dur) {
            const u = age / g.dur;
            const pop = Math.min(1, age / 0.1);
            const fade = 1 - smooth((u - 0.42) / 0.58);
            const grow = 1 + 0.22 * u;
            const sz = g.size * ks * (flat ? pop * fade : (0.45 + 0.55 * pop) * fade) * grow;
            if (sz >= 0.012) {
              pen.mark({
                x: g.x, y: g.y, z: g.z + 0.03,
                size: sz, sprite: 'star', color: g.role,
                alpha: flat ? 1 : pop * fade,
                rot: g.rot + age * 0.85,
                glow: flat ? 0.08 : 0.9, rand: g.seed,
              });
            }
          }
        }
      }
    },
  });

  // 4. Small motes lift off each head as the tilt happens and drift a short way skyward in the row's depth.
  const moteList: Mote[] = [];
  for (const s of spectators) {
    for (let j = 0; j < 2; j++) {
      moteList.push({
        x: s.x + (j === 0 ? 0.06 : -0.03) + fx.rand.range(-0.05, 0.05),
        y: (1.52 + (j === 0 ? 0.05 : 0.13)) * fig,
        z: s.z + (j === 0 ? 0.03 : -0.02),
        t0: s.t0 + 0.22 + j * 0.09 + fx.rand.range(-0.03, 0.03),
        dur: 0.48 + 0.12 * j,
        rise: (j === 0 ? 0.34 : 0.44) * fig,
        drift: (j === 0 ? -0.08 : 0.1) * fx.rand.range(0.5, 1.2),
        size: (j === 0 ? 0.075 : 0.058) * fig * (calm ? 0.9 : 1),
        role: j === 0 ? 'accent' : 'core',
        k: j,
        seed: fx.rand.range(0, 1),
      });
    }
  }
  fx.sim<SimList<Mote>>({
    name: 'motes',
    init: () => ({ list: moteList }),
    step: () => {},
    draw(s: SimList<Mote>, pen: Pen, t: number, io) {
      if (io.partOff('motes')) return;
      const ks = Math.sqrt(Math.min(3, Math.max(0.25, io.intensity)));
      const on = io.density >= 0.75 ? 2 : 1;
      const gs = 0.45 + 0.55 * clamp01(io.gravity * 0.5 + 0.5);
      for (const m of s.list) {
        if (m.k < on) {
          const age = t - m.t0;
          if (age >= 0 && age < m.dur) {
            const u = age / m.dur;
            const pop = Math.min(1, age / 0.1);
            const fade = 1 - smooth((u - 0.35) / 0.65);
            const sz = m.size * ks * (flat ? pop * fade : (0.4 + 0.6 * pop) * fade);
            if (sz >= 0.01) {
              pen.mark({
                x: m.x + m.drift * ease.outCubic(u) + io.wind * 0.012 * u * u, y: m.y + m.rise * gs * ease.outCubic(u), z: m.z + 0.025,
                size: sz, sprite: 'mote', color: m.role,
                alpha: flat ? 1 : pop * fade,
                rot: 0, glow: flat ? 0.05 : 0.85, rand: m.seed,
              });
            }
          }
        }
      }
    },
  });

  fx.feel({ shake: 0.04 * k });
}

export default defineEffect({
  id: 'ambient.crowd-looking-up',
  title: 'Crowd looking up in sequence',
  category: 'ambient',
  use: 'Play over a row of spectators or a stand when something appears in the sky and the onlookers lift their heads skyward one after another.',
  find: {
    en: ['crowd looking up in sequence', 'spectators tilt heads skyward one by one', 'crowd looks up in a wave', 'onlookers raise heads in turn', 'people look up at the sky'],
    zh: ['人群依次抬头', '观众接连仰望', '人群抬头望天波浪', '围观者一个接一个抬头', '人群依次仰头看天空'],
  },
  events: ['spawn', 'victory'],
  timing: 'once',
  duration: D,
  extent: 2.75,
  extentMax: 3.8,
  center: [0, 1.1],
  kind: 'wave',
  objects: ['crowd'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of spectators in each row of the crowd.' },
    spacing: { default: 1.12, min: 0.92, max: 1.32, about: 'Distance between neighbouring spectators in units, widening the rows.' },
    travel: { default: 1.25, min: 0.55, max: 1.55, about: 'Seconds the look-up wave takes to travel from the leftmost to the rightmost spectator.' },
    tilt: { default: 1.2, min: 0.7, max: 1.4, about: 'How far each head tips back skyward at the crest of the wave, in radians.' },
    figureSize: { default: 1.04, min: 0.86, max: 1.08, about: 'Height of each standing spectator as a scale factor on the drawn figures.' },
    depth: { default: 0.3, min: 0.12, max: 0.5, about: 'How far the front and back rows stand apart from the middle row, in units.' },
    glints: { default: 3, min: 1, max: 3, about: 'Stars twinkling above each raised face: one main star plus smaller companions.' },
    glintSize: { default: 0.22, min: 0.12, max: 0.28, about: 'Half-width of the main star glint in units.' },
  },
  variants: {
    stadiumWave: {
      about: 'Five tightly packed spectators snap their heads up fast in a dense rolling wave with bright twinkles.',
      params: { count: 5, spacing: 0.98, travel: 0.72, tilt: 1.3, figureSize: 1.02, depth: 0.42, glints: 3, glintSize: 0.2 },
      speed: 1.06,
    },
    slowGaze: {
      about: 'Three widely spaced onlookers tilt their heads up slowly and gently, each with a single soft star.',
      params: { count: 3, spacing: 1.26, travel: 1.45, tilt: 0.95, figureSize: 1.0, depth: 0.2, glints: 1, glintSize: 0.19 },
      speed: 0.9,
    },
    nightWatch: {
      about: 'A cool blue and gold crowd in close rows leans far back under large twinkles for a nighttime sky.',
      colors: ['#ffd166', '#223a6b', '#8ad8ff'],
      params: { count: 4, spacing: 1.1, travel: 1.0, tilt: 1.36, figureSize: 1.06, depth: 0.38, glints: 2, glintSize: 0.24 },
      speed: 0.95,
    },
    tallStand: {
      about: 'Five tall spectators stand in a deep stand and lean back in a long dramatic sweep of heads.',
      params: { count: 5, spacing: 1.16, travel: 1.3, tilt: 1.38, figureSize: 1.08, depth: 0.5, glints: 2, glintSize: 0.22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
