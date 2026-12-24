import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { dyeBubble, dyeBurst, dyeFilm } from '../../shapes/metallic-dye-bubbles.ts';

const DURATION = 2.5;
const FILM_RIM = 0.93;
const BUBBLE_RIM = 0.9;
const RING_RIM = 0.7;

type Knob = 'filmRadius' | 'bubbles' | 'bubbleSize' | 'spread' | 'swirl' | 'sheen' | 'swell' | 'burst' | 'drops' | 'glints';

// A closed sphere turned on a lathe: radius 1 at the equator, 2 tall, resting on the film.
const BUBBLE: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [[0, 0], [0.5, 0.12], [0.82, 0.38], [0.98, 0.76], [1, 1], [0.98, 1.24], [0.82, 1.62], [0.5, 1.88], [0, 2]],
  segments: 12,
};

interface BubblePlan {
  x: number;
  y: number;
  r: number;
  start: number;
  pop: number;
  dur: number;
  phase: number;
}

interface Drop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  life: number;
  birth: number;
  tone: number;
  rot: number;
  spin: number;
}

interface SprayState {
  drops: Drop[];
  fired: boolean[];
}

const TONES: readonly Role[] = ['core', 'accent', 'primary', 'secondary'];

function make(fx: Fx<Knob>, calm: boolean): void {
  const { filmRadius, bubbles, bubbleSize, spread, swirl, sheen, swell, burst, drops, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = filmRadius * k;
  const phase = fx.rand.angle();
  const a0 = fx.rand.angle();
  const turn = fx.rand.sign();
  const popDur = 0.16;
  const burstDur = 0.62;
  const swellDur = swell;
  const n = Math.max(1, Math.round(bubbles * (0.6 + 0.4 * Math.min(2, fx.intensity))));
  const popLo = swellDur + 0.05;
  const popHi = DURATION - burstDur - 0.05;
  const popSpan = Math.max(0.06, popHi - popLo);
  const plans: BubblePlan[] = [];
  for (let i = 0; i < n; i++) {
    const r = bubbleSize * (0.72 + 0.34 * fx.rand.next()) * k;
    const maxDist = Math.max(0.04, R * spread - r * 0.55);
    const dist = maxDist * (0.25 + 0.75 * Math.sqrt((i + 0.35 + 0.3 * fx.rand.next()) / n));
    const ang = a0 + i * 2.399963 + fx.rand.range(-0.22, 0.22);
    const jitter = fx.rand.next();
    const pop = popLo + clamp01((i + 0.5 + 0.28 * (jitter - 0.5)) / n) * popSpan;
    const start = Math.max(0, pop - swellDur);
    plans.push({ x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, r, start, pop, dur: swellDur + popDur, phase: fx.rand.angle() });
  }

  // ---- 1. Metallic dye film spread across the floor with a swirling sheen that sweeps across it.
  const filmGrow = keys([0, 0], [0.035, 0.14], [0.16, 0.72], [0.3, 1], [0.78, 1], [0.86, 0.7], [0.91, 0.3], [0.94, 0.06], [0.96, 0], [1, 0]);
  const spinAt = (u: number): number => (calm ? 0.16 * (u - 0.5) : 1.5 * (u - 0.42) * turn);
  const sheenAt = (u: number): number => (calm ? 0.36 + 0.24 * u : 0.06 + 0.88 * ease.inOut(clamp01(u)));
  fx.shape(dyeFilm, {
    name: 'film', space: 'ground', dur: DURATION, pos: [0, 0, 0.002],
    size: (u: number) => (R / FILM_RIM) * filmGrow(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      radius: FILM_RIM, lobes: 7, bulge: 0.055, swirl: 0.45 + 0.95 * swirl, phase,
      spin: spinAt, sheen: sheenAt, gloss: sheen, wave: (0.3 + 0.5 * swirl) * (calm ? 0.5 : 1),
    },
  });

  // ---- 2. Bubbles swell out of the film in space and break into bursts and spray.
  for (const b of plans) {
    const growFrac = swellDur / b.dur;
    const inflate = (u: number): number => ease.outCubic(clamp01(u / growFrac));
    const popFrac = (u: number): number => clamp01((u - growFrac) / Math.max(0.001, 1 - growFrac));
    const radiusAt = (u: number): number => b.r * inflate(u) * (1 + 0.16 * ease.outCubic(popFrac(u)));
    const bottomAt = (u: number): number => b.r * (0.04 + 0.3 * Math.pow(inflate(u), 2.2));
    const bubbleP = {
      rim: 0.19, swirl: 0.6 + 0.9 * swirl, phase: b.phase,
      glint: 0.5 + 0.55 * sheen, wobble: calm ? 0.28 : 1, pop: popFrac,
    };
    fx.mesh({
      name: 'bubbles', at: b.start, dur: b.dur, geometry: BUBBLE,
      pos: (u: number): [number, number, number] => [b.x, b.y, bottomAt(u)],
      size: radiusAt, erode: popFrac,
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.9, emissive: 0.4, variation: 0.16,
      fallback: {
        shape: dyeBubble,
        spec: {
          at: b.start, dur: b.dur, space: 'ground',
          pos: (u: number): [number, number, number] => [b.x, b.y, bottomAt(u)],
          size: (u: number) => radiusAt(u) / BUBBLE_RIM,
          color: 'core', color2: 'accent', color3: 'primary', glow: calm ? 0.1 : 0.25, p: bubbleP,
        },
      },
    });

    // Broken ring left on the film where the bubble bursts: the scalloped rim spreads out while the clearing closes.
    const ringR = b.r * (1.35 + 0.75 * burst);
    const quad = ringR / RING_RIM;
    const ringCurve = (u: number): number => (0.16 + 0.84 * ease.outCubic(u)) * RING_RIM;
    const widthCurve = (u: number): number => 0.22 * Math.pow(1 - u, 1.1);
    const clearCurve = keys([0, 0], [0.08, 0.72], [0.46, 0.72], [1, 0]);
    const flashCurve = keys([0, 0], [0.06, 1], [0.4, 0], [1, 0]);
    const bphase = fx.rand.angle();
    fx.shape(dyeBurst, {
      name: 'bursts', at: b.pop, dur: burstDur, space: 'ground', pos: [b.x, b.y, 0.009],
      size: quad, color: 'accent', color2: 'secondary', color3: 'core', glow: calm ? 0 : 0.16,
      p: {
        ring: ringCurve, width: widthCurve, clear: clearCurve, lobes: 7, bulge: 0.07,
        phase: bphase, spin: (u: number) => (calm ? 0.18 : 0.95) * u * turn, flash: flashCurve,
      },
    });
  }

  // ---- 3. Metallic dye droplets flung up and out from each break, arcing back to the film.
  const dropsMax = Math.max(1, Math.round(drops));
  fx.sim<SprayState>({
    name: 'spray', space: 'ground',
    init: () => ({ drops: [], fired: plans.map(() => false) }),
    step(state, dt, t, rng, io) {
      for (let i = 0; i < plans.length; i++) {
        const b = plans[i]!;
        if (!state.fired[i] && t >= b.pop) {
          state.fired[i] = true;
          if (!io.partOff('spray')) {
            const count = Math.max(1, Math.round(dropsMax * io.intensity * io.density));
            for (let j = 0; j < count; j++) {
              const ang = rng.angle();
              const rad = b.r / Math.max(0.08, bubbleSize);
              const horiz = (0.42 + 0.85 * rng.next()) * (0.72 + 0.55 * rad) * (calm ? 0.72 : 1);
              const up = (0.8 + 1.15 * rng.next()) * (0.74 + 0.45 * rad) * (calm ? 0.8 : 1);
              const startR = rng.range(0.25, 0.55) * b.r;
              state.drops.push({
                x: b.x + Math.cos(ang) * startR, y: b.y + Math.sin(ang) * startR, z: b.r * 1.2,
                vx: Math.cos(ang) * horiz, vy: Math.sin(ang) * horiz, vz: up,
                r: (0.035 + 0.05 * rng.next()) * k * (0.7 + 0.55 * rad),
                life: 0.36 + 0.28 * rng.next(), birth: t, tone: (i + j) % 4,
                rot: rng.angle(), spin: rng.range(-4.5, 4.5),
              });
            }
          }
        }
      }
      const floorY = io.floor ? io.floor.y : 0.012;
      const g = 6.5 * (calm ? 0.8 : 1) * io.gravity;
      for (let i = state.drops.length - 1; i >= 0; i--) {
        const d = state.drops[i]!;
        const age = t - d.birth;
        if (age >= d.life) {
          state.drops.splice(i, 1);
        } else {
          d.vx += io.wind * dt * 0.6;
          const damp = Math.exp(-1.9 * dt);
          d.vx *= damp; d.vy *= damp;
          d.x += d.vx * dt; d.y += d.vy * dt;
          d.vz -= g * dt;
          d.z += d.vz * dt;
          if (d.z < floorY && d.vz < 0) {
            d.z = floorY;
            const bounce = io.floor ? Math.max(0.12, io.floor.bounce) : 0.32;
            const fric = io.floor ? clamp01(io.floor.friction) : 0.35;
            d.vz = -d.vz * bounce;
            d.vx *= 1 - fric; d.vy *= 1 - fric;
            if (Math.abs(d.vz) < 0.22) d.vz = 0;
          }
        }
      }
    },
    draw(state, pen, t) {
      for (const d of state.drops) {
        const age = t - d.birth;
        if (age >= 0 && age < d.life) {
          const u = age / d.life;
          const pop = Math.min(1, age / 0.035);
          // A droplet swells as it leaps and shrinks back into the film as it falls.
          const lift = clamp01((d.z - 0.02) / 0.38);
          const size = d.r * pop * (1 - 0.42 * u * u) * (0.62 + 0.38 * lift);
          const alpha = (1 - u * u) * pop * (0.5 + 0.5 * lift);
          if (size > 0 && alpha > 0.004) {
            pen.mark({
              x: d.x, y: d.y, z: d.z, size, sprite: 'mote', color: TONES[d.tone]!, alpha,
              rot: d.rot + d.spin * age, glow: calm ? 0.45 : 0.85,
            });
          }
        }
      }
    },
  });

  // ---- 4. Metallic glints drifting over the film and twinkling out.
  fx.sprites({
    name: 'glints', space: 'ground', at: 0.08, count: Math.max(1, Math.round(glints * fx.intensity)), emit: 1.42,
    life: [0.5, 0.86], sprite: 'mote',
    from: { shape: 'disc', r: R * 0.84 },
    speed: [0.02, 0.14], drag: 1.4,
    size: [0.04 * k, 0.092 * k],
    sizeOver: keys([0, 0], [0.22, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.55, 0.8], [0.86, 0.35], [1, 0]),
    depthOffset: (p) => 0.02 + p.r[3] * 0.4 + p.u * 0.22,
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.sound('bubble', { at: 0.05, volume: 0.2, pitch: 1.05 });
  fx.sound('splash', { at: Math.min(DURATION - 0.2, plans[0]?.pop ?? 0.6), volume: 0.16, pitch: 1.2 });
}

export default defineEffect({
  id: 'liquid.metallic-dye-bubbles',
  title: 'Metallic dye film bubbles',
  category: 'liquid',
  use: 'Place the effect on a puddle or vat of metallic dye on the floor as bubbles swell out of the film and break across it.',
  find: {
    en: ['bubbles breaking metallic dye film', 'metallic dye film bubbles', 'iridescent film bubbles popping', 'oil slick bubble burst',
      'metal paint film blisters', 'shiny dye bubbles popping'],
    zh: ['气泡冲破金属染膜', '金属染膜气泡', '金属漆膜起泡破裂', '闪亮染料薄膜气泡', '金属光泽薄膜气泡破开'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  extentMax: 2.55,
  kind: 'bubbles',
  objects: [],
  elemental: true,
  params: {
    filmRadius: { default: 1.45, min: 1.05, max: 1.85, about: 'Radius of the metallic dye film spread across the floor.' },
    bubbles: { default: 4, min: 3, max: 6, about: 'Number of bubbles that swell out of the film and break.' },
    bubbleSize: { default: 0.3, min: 0.2, max: 0.42, about: 'Radius of the largest bubble as it swells.' },
    spread: { default: 0.62, min: 0.35, max: 0.85, about: 'How far over the film the bubbles appear, as a share of its radius.' },
    swirl: { default: 1, min: 0.35, max: 1.8, about: 'How strongly the metallic dye swirls through the film and bubbles.' },
    sheen: { default: 1, min: 0.4, max: 1.8, about: 'Width and strength of the sweeping metallic highlight.' },
    swell: { default: 0.85, min: 0.55, max: 1.2, about: 'Seconds each bubble takes to swell before it breaks; longer makes them overlap.' },
    burst: { default: 1, min: 0.6, max: 1.5, about: 'Size and reach of the broken rings left where bubbles pop.' },
    drops: { default: 12, min: 4, max: 24, about: 'Droplets of metallic dye flung out as each bubble breaks.' },
    glints: { default: 10, min: 3, max: 20, about: 'Sparkling metallic glints drifting over the film.' },
  },
  variants: {
    chrome: {
      about: 'Mirror-silver metal with a wide bright sheen, larger bubbles and plenty of glints.',
      colors: ['#eef7ff', '#5f7f9e', '#a9dfff', '#ffffff'],
      params: { sheen: 1.6, swirl: 0.65, bubbles: 5, bubbleSize: 0.34, burst: 1.18, drops: 16, glints: 16 },
      speed: 1.08,
    },
    oilSlick: {
      about: 'A vivid oily rainbow film that bubbles quickly all over with many small breaks.',
      colors: ['#ff4fd8', '#2df0c8', '#ffd23f', '#fff4b0'],
      params: { swirl: 1.65, sheen: 1.25, bubbles: 6, bubbleSize: 0.24, spread: 0.78, swell: 0.62, burst: 0.85, drops: 20, glints: 18 },
      speed: 1.06,
    },
    heavySyrup: {
      about: 'Thick golden syrup metal with three fat slow bubbles and few sparkles.',
      colors: ['#ffb347', '#7a3a12', '#ffe07a', '#fff2c4'],
      params: { filmRadius: 1.55, bubbles: 3, bubbleSize: 0.4, spread: 0.5, swirl: 0.55, sheen: 0.8, burst: 1.3, drops: 8, glints: 7, swell: 1.05 },
      speed: 0.86,
    },
    mini: {
      about: 'A small compact patch for frequent triggers with quick little pops.',
      scale: 0.72,
      params: { filmRadius: 1.15, bubbles: 3, bubbleSize: 0.24, spread: 0.55, swell: 0.6, burst: 0.85, drops: 8, glints: 6 },
      speed: 1.14,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
