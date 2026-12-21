import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { patchBeads, patchEdge, patchFill, patchHalo } from '../../shapes/patch-edge.ts';

type Params =
  | 'radius' | 'wobble' | 'thickness' | 'pulses' | 'tempo' | 'flare'
  | 'fill' | 'beads' | 'beadSize' | 'sparks' | 'sparkSpeed';

const DURATION = 2;
const ATTACK = 0.055;
const DECAY = 0.3;
const CALM_AT = 0.86;

/** One flash: a quick rise and a soft fall to exactly zero, never negative. */
function pulseShape(x: number): number {
  if (x <= -ATTACK || x >= DECAY) return 0;
  if (x < 0) return ease.outCubic((x + ATTACK) / ATTACK);
  const d = 1 - x / DECAY;
  return d * d;
}

/** Seconds of each flash's peak, spaced by tempo but always finishing before the effect ends. */
function pulseTimes(count: number, tempo: number): number[] {
  const n = Math.max(1, Math.min(5, Math.round(count)));
  if (n === 1) return [0.42];
  const gap = Math.min(0.56 * tempo, 1.26 / (n - 1));
  return Array.from({ length: n }, (_, i) => 0.12 + i * gap);
}

function heatAt(t: number, centers: number[]): number {
  let h = 0;
  for (const c of centers) {
    const v = pulseShape(t - c);
    if (v > h) h = v;
  }
  return h;
}

/** The calm reduced-motion swell: one slow rise and fall over the same play. */
function calmHeat(u: number): number {
  const rise = ease.smooth(clamp01(u / 0.34));
  const fall = 1 - ease.smooth(clamp01((u - 0.6) / 0.34));
  return 0.85 * rise * fall;
}

/** A point on the lobed patch boundary in effect units; kept in step with the shape shader's formula. */
function boundaryAt(theta: number, radius: number, wobble: number, phase: number): [number, number] {
  const c = Math.abs(Math.cos(theta));
  const s = Math.abs(Math.sin(theta));
  const base = 0.1 + 0.9 * Math.pow(c ** 6 + s ** 6, -1 / 6) / 1.259921;
  const lobes = 1 + wobble * (
    0.50 * Math.sin(3 * theta + phase)
    + 0.28 * Math.sin(5 * theta + 1.7 * phase)
    + 0.15 * Math.sin(2 * theta + 2.4 * phase)
    + 0.07 * Math.sin(7 * theta + 0.7 * phase)
  );
  const r = radius * base * lobes;
  return [Math.cos(theta) * r, Math.sin(theta) * r];
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

interface Motes {
  list: Mote[];
  fired: boolean[];
}

/** Shared builder for normal and reduced-motion plays so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, wobble, thickness, pulses, tempo, flare, fill, beads, beadSize, sparks, sparkSpeed } = fx.p;
  const phase = fx.rand.range(0, TAU);
  const beadPhase = fx.rand.range(0, TAU);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const n = Math.max(1, Math.min(5, Math.round(pulses)));
  const centers = calm ? [CALM_AT] : pulseTimes(n, tempo);

  // The drawing square holds the patch, its halo, its beads and their glow, with a little room at the rim.
  const thickEff = thickness * (0.85 + 0.15 * fx.intensity);
  const beadEff = beadSize * k;
  const haloReach = (0.10 + 0.26 * flare) * (0.85 + 0.15 * fx.intensity);
  const reach = Math.max(haloReach, beadEff * 2.9, beadEff + thickEff * 0.5) + 0.05;
  const boundaryMax = radius * (1 + wobble);
  const quad = boundaryMax + reach;
  const invQuad = 1 / quad;
  const uvRadius = radius * invQuad;
  const thickUv = thickEff * invQuad;
  const haloReachUv = haloReach * invQuad;
  const haloHalfUv = thickUv * (0.42 + 0.55 * flare);
  const beadUv = beadEff * invQuad;
  const fillDepthUv = fill * 0.72 * invQuad;

  const heat = calm ? calmHeat : (u: number) => heatAt(u * DURATION, centers);
  const crest = (u: number) => phase + u * TAU * (calm ? 0.35 : 0.8);
  const widthCurve = (u: number) => Math.pow(heat(u), 0.65);
  // The shader already draws nothing between flashes; the layer alpha closes the quads at the very end as well.
  const settle = keys([0, 1], [0.9, 1], [0.95, 0]);

  // 1. Patch body: an inner wash that swells inward from the boundary with each pulse.
  fx.shape(patchFill, {
    name: 'fill',
    dur: DURATION,
    space: 'ground',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    alpha: settle,
    p: { radius: uvRadius, wobble, phase, depth: fillDepthUv, fill, heat, crest },
  });

  // 2. Halo that blooms around the boundary on every flash.
  fx.shape(patchHalo, {
    name: 'halo',
    dur: DURATION,
    space: 'ground',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.85 : 0.15,
    alpha: settle,
    p: {
      radius: uvRadius, wobble, phase, reach: haloReachUv, heat, crest,
      width: (u: number) => haloHalfUv * widthCurve(u),
    },
  });

  // 3. The boundary line itself: three flashes in the same place, never expanding.
  fx.shape(patchEdge, {
    name: 'edge',
    dur: DURATION,
    space: 'ground',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.8 : 0.25,
    alpha: settle,
    p: {
      radius: uvRadius, wobble, phase, heat, crest,
      width: (u: number) => thickUv * 0.5 * widthCurve(u),
    },
  });

  // 4. Beads seated on the boundary, flaring with the line.
  fx.shape(patchBeads, {
    name: 'beads',
    dur: DURATION,
    space: 'ground',
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.7 : 0.2,
    alpha: settle,
    p: {
      radius: uvRadius, wobble, phase, beadPhase, heat, size: beadUv,
      cap: thickUv * 0.62,
      count: Math.max(3, Math.round(beads * k)),
    },
  });

  // 5. Motes that lift off the boundary with each flash.
  fx.sim<Motes>({
    name: 'motes',
    space: 'ground',
    init(): Motes {
      return { list: [], fired: centers.map(() => false) };
    },
    step(state: Motes, dt: number, t: number, rng: RngLike, io: SimIo) {
      for (let i = 0; i < centers.length; i += 1) {
        const at = centers[i] ?? 0;
        if (!state.fired[i] && t >= at) {
          state.fired[i] = true;
          const count = Math.max(1, Math.round(sparks * fx.intensity * io.density));
          for (let j = 0; j < count; j += 1) {
            const a = ((j + rng.next()) / count) * TAU + beadPhase * 0.31;
            const [x, y] = boundaryAt(a, radius, wobble, phase);
            const dir = a + rng.range(-0.42, 0.42);
            const sp = sparkSpeed * rng.range(0.35, 1) * (calm ? 0.55 : 1);
            const life = Math.min(rng.range(0.26, 0.42) * (calm ? 1.35 : 1), Math.max(0.08, DURATION - 0.16 - t));
            state.list.push({
              x, y,
              vx: Math.cos(dir) * sp,
              vy: Math.sin(dir) * sp + sp * 0.22,
              age: 0, life,
              size: (0.028 + thickness * 0.65) * rng.range(0.72, 1.12) * k,
            });
          }
        }
      }
      for (let i = state.list.length - 1; i >= 0; i -= 1) {
        const p = state.list[i];
        if (p) {
          p.age += dt;
          if (p.age >= p.life) {
            state.list.splice(i, 1);
          } else {
            p.vx = (p.vx + io.wind * dt) * Math.max(0, 1 - 1.9 * dt);
            p.vy = (p.vy - 1.5 * io.gravity * dt) * Math.max(0, 1 - 1.9 * dt);
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const floor = io.floor;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              if (p.vy < 0) p.vy = -p.vy * floor.bounce;
              p.vx *= Math.max(0, 1 - floor.friction * dt);
            }
          }
        }
      }
    },
    draw(state: Motes, pen: Pen) {
      for (const p of state.list) {
        const u = clamp01(p.age / p.life);
        const size = p.size * (1 - u * u);
        if (size >= 0.004) {
          const fade = 1 - u;
          const alpha = flat ? 1 : fade * fade * (3 - 2 * fade);
          const color = u < 0.28 ? 'core' : u < 0.62 ? 'accent' : 'primary';
          pen.mark({ x: p.x, y: p.y, size, sprite: 'mote', color, alpha, glow: 0.8 });
        }
      }
    },
  });

  // One chime for each flash.
  const soundTimes = calm ? [CALM_AT] : centers;
  soundTimes.forEach((at, i) => {
    fx.sound('chime', { at, volume: 0.3, pitch: 1.02 + 0.07 * i });
  });
}

export default defineEffect({
  id: 'aura.patch-edge-pulse',
  title: 'Patch edge triple pulse',
  category: 'aura',
  use: 'Place on a ground point or zone to flash the edge of a local patch three times: a target marker, a spell area, a trap or an alert.',
  find: {
    en: ['patch edge pulses orange thrice', 'local patch boundary flash', 'triple pulse patch outline', 'ground patch edge pulse', 'area patch three flashes', 'patch border triple ping'],
    zh: ['斑块边缘闪三次', '局部区域边缘脉冲', '地面光斑三次闪光', '地方块边界闪烁', '区域轮廓三连脉冲'],
  },
  events: ['spell.cast', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.8,
  kind: 'rim',
  objects: [],
  params: {
    radius: { default: 1.05, min: 0.72, max: 1.42, about: 'Average radius of the patch in units.' },
    wobble: { default: 0.26, min: 0.14, max: 0.36, about: 'How far the boundary lobes push in and out.' },
    thickness: { default: 0.065, min: 0.035, max: 0.1, about: 'Width of the bright boundary line at each flash.' },
    pulses: { default: 3, min: 1, max: 5, about: 'Number of flashes along the boundary; 1 fires once and 5 flickers a rapid train.' },
    tempo: { default: 1, min: 0.75, max: 1.3, about: 'Spacing of the flashes in the train.' },
    flare: { default: 0.75, min: 0.35, max: 1, about: 'How far the halo blooms around the edge at each flash.' },
    fill: { default: 0.45, min: 0.15, max: 0.85, about: 'How deep the inner wash reaches into the patch with each flash.' },
    beads: { default: 7, min: 3, max: 12, about: 'Number of bright beads seated along the boundary.' },
    beadSize: { default: 0.06, min: 0.038, max: 0.105, about: 'Radius of each bead on the boundary, in units.' },
    sparks: { default: 16, min: 4, max: 36, about: 'Motes released along the boundary with each flash.' },
    sparkSpeed: { default: 1.05, min: 0.5, max: 1.8, about: 'Outward speed of the motes in units per second.' },
  },
  variants: {
    signal: {
      about: 'A cool four-pulse ping with a wide halo for a calm matched target.',
      colors: ['#39d6ff', '#1559b0', '#e8fbff'],
      params: { pulses: 4, tempo: 1.05, flare: 0.95, beads: 5, sparks: 12, thickness: 0.08, fill: 0.6 },
    },
    wide: {
      about: 'A broad, heavily lobed patch crowded with beads and sparks for a loud zone warning.',
      params: { radius: 1.28, wobble: 0.34, thickness: 0.085, beads: 12, beadSize: 0.1, flare: 0.95, fill: 0.7, sparks: 26 },
    },
    rapid: {
      about: 'Five quick thin flashes with few sparks for a snappy high-priority ping.',
      params: { pulses: 5, tempo: 0.8, thickness: 0.045, fill: 0.25, flare: 0.5, sparks: 6, beads: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
