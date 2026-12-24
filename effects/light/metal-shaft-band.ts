import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { shaftGlare } from '../../shapes/metal-shaft-glare.ts';

type Controls =
  | 'height'
  | 'radius'
  | 'bandWidth'
  | 'descent'
  | 'wrap'
  | 'slant'
  | 'brightness'
  | 'glints'
  | 'spread'
  | 'pool';

const DURATION = 1.9;

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Turned column: plinth, stepped base collar, body, upper collar and cap. Radii in multiples of R, heights as fractions of H. */
const SHAFT_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [1.85, 0], [1.85, 0.022], [1.68, 0.034], [1.3, 0.05], [1.33, 0.066],
  [1.06, 0.08], [1, 0.095], [1, 0.855], [1.07, 0.862], [1.36, 0.875], [1.36, 0.912],
  [1.12, 0.928], [1, 0.942], [1, 0.972], [1.26, 0.985], [1.26, 1], [0, 1],
];

/** Slim side pipe standing beside the column. Radii in multiples of its own radius, heights as fractions of its height. */
const PIPE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [1.05, 0], [1.05, 0.045], [0.78, 0.07], [0.78, 0.085], [0.56, 0.105],
  [0.56, 0.9], [0.78, 0.925], [0.78, 0.96], [0.5, 0.985], [0, 1],
];

interface GlintPlan {
  t: number;
  a: number;
  r: number;
  y0: number;
  out: number;
  vy: number;
  life: number;
  size: number;
  spin: number;
  tone: 'core' | 'accent' | 'primary';
  streak: boolean;
}

interface GlintLive extends GlintPlan {
  born: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

interface GlintState {
  next: number;
  live: GlintLive[];
}

/** Shared builder: the turned shaft, the bright band of light sliding down it and what it sheds on the way. */
function compose(fx: Fx<Controls>, calm: boolean): void {
  const { height, radius, bandWidth, descent, wrap, slant, brightness, glints, spread, pool } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = height * k;
  const W = bandWidth * k * (0.6 + 0.4 * brightness) * (calm ? 0.85 : 1);
  const glintA = fx.rand.range(-0.55, 0.55);
  const sashA = glintA * 0.3;

  // Timing: the band drops from under the top collar to the top of the plinth, then thins out into the spill.
  const dCal = calm ? Math.min(1.4, descent + 0.3) : descent;
  const bandDur = Math.min(DURATION - 0.2, dCal + (calm ? 0.26 : 0.26));
  const travelU = dCal / bandDur;
  const yTop = H * 0.84 - W * 0.5;
  const yBase = H * 0.1 + W * 0.5;
  const yBand = (u: number): number => {
    const p = ease.inOut(clamp01(u / travelU));
    return yTop + (yBase - yTop) * p;
  };
  const open = (u: number): number => smooth(0, 0.07, u) * (1 - smooth(travelU, 1, u));
  const uArr = dCal / DURATION;
  const tail = Math.min(0.42, (1 - uArr) * 0.9);
  const lit = (u: number): number => smooth(0, uArr, u) ** 0.8 * (1 - smooth(uArr + tail * 0.2, uArr + tail, u));
  const swell = (u: number): number => (0.42 + 0.58 * smooth(0, uArr, u)) * (1 + 0.14 * smooth(uArr, uArr + tail * 0.35, u));

  // 1. The floor spill first: a pool that swells as the band comes down, and a ring that spreads where it lands.
  fx.shape(disc, {
    name: 'spill', space: 'ground', pos: [0.2 * R, 0, 0.006],
    size: (u) => pool * k * 0.95 * swell(u),
    color: 'secondary', color2: 'primary', alpha: (u) => lit(u) * 0.85, glow: 0.5,
    p: { radius: 0.8, hole: -0.1, bloom: 1.1 },
  });
  fx.shape(disc, {
    name: 'spill', space: 'ground', pos: [0.2 * R, 0, 0.009],
    size: (u) => pool * k * 0.55 * swell(u),
    color: 'primary', color2: 'accent', alpha: (u) => lit(u), glow: 0.7,
    p: { radius: 0.8, hole: -0.1, bloom: 1 },
  });
  const ringDur = Math.min(0.5, DURATION - dCal - 0.04);
  fx.shape(ring, {
    name: 'spill', space: 'ground', at: dCal, dur: ringDur, pos: [0, 0, 0.012],
    size: (u) => pool * k * (0.36 + 0.72 * ease.outCubic(u)),
    color: 'accent', color2: 'core', alpha: (u) => (calm ? 0.6 : 0.95) * (1 - u) ** 1.4, glow: 0.8,
    p: { radius: 0.7, width: (u) => 0.15 * (1 - 0.85 * u), bloom: 1 },
  });

  // 2. The shaft prop: slim side pipe, its valve housing and the turned main column (objects: ['shaft']).
  const pipeR = 0.55 * R;
  const pipeX = 2.0 * R;
  const erode = (u: number): number => 1 - clamp01((1 - u) * 10);
  fx.mesh({
    name: 'shaft', geometry: { kind: 'lathe', segments: 12, profile: PIPE_PROFILE.map(([r, z]) => [r * pipeR, z * 0.66 * H] as [number, number]) },
    pos: [pipeX, 0, 0], size: 1, variation: 0, color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: 0.04, erode, fallback: 'none',
  });
  fx.mesh({
    name: 'shaft', geometry: { kind: 'extrude', depth: 2.1 * pipeR, bevel: 0.14 * pipeR,
      outline: [[-1.08 * pipeR, 0.63 * H], [1.08 * pipeR, 0.63 * H], [1.08 * pipeR, 0.72 * H], [-1.08 * pipeR, 0.72 * H]] },
    pos: [pipeX, 0, 0], size: 1, variation: 0, color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.55, emissive: 0.05, erode, fallback: 'none',
  });
  fx.mesh({
    name: 'shaft', geometry: { kind: 'lathe', segments: 14, profile: SHAFT_PROFILE.map(([r, z]) => [r * R, z * H] as [number, number]) },
    pos: [0, 0, 0], size: 1, variation: 0, color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.65, emissive: 0.03, erode, fallback: 'none',
  });

  // 3. The band: a bright sash of light wrapping the visible front of the shaft and sliding from the top collar to
  // the plinth. Its x runs one way across the shaft, so the strip never turns back on itself in the flat projection.
  const halfArc = wrap * 1.45;
  const bandPath = (rOff: number) => (s: number, u: number): [number, number, number] => {
    const a = sashA + (s - 0.5) * 2 * halfArc;
    const r = R + rOff;
    const y = yBand(u) + slant * k * (0.5 - s);
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  const taper = (s: number): number => Math.min(1, Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.32));
  fx.ribbon({
    name: 'band', dur: bandDur, path: bandPath(0.045 * k), taper, segments: 28,
    width: (u) => W * open(u), color: ['secondary', 'primary', 'accent'],
    glow: Math.min(1, 0.5 + 0.45 * brightness), alpha: 1,
  });
  fx.ribbon({
    name: 'band', dur: bandDur, path: bandPath(0.085 * k), taper, segments: 28,
    width: (u) => W * 0.42 * open(u), color: ['accent', 'core', 'primary'], glow: 1, alpha: 1,
  });

  // 4. The flare where the band crosses the front of the shaft.
  const glare = (W * 1.0 + 0.04 * k) * (calm ? 0.78 : 1);
  fx.shape(shaftGlare, {
    name: 'flare', dur: bandDur,
    pos: (u) => [Math.sin(glintA) * (R + 0.15 * k), yBand(u), Math.cos(glintA) * (R + 0.15 * k)],
    size: (u) => glare * (0.35 + 0.65 * smooth(0, 0.09, u))
      * (1 + (calm ? 0 : 0.28) * smooth(travelU * 0.55, travelU, u)) * (1 - smooth(travelU, 1, u)),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
  });

  // 5. Glints shed where the band passes, plus a small burst thrown off the plinth as it lands.
  const n = Math.max(1, Math.round(glints * fx.intensity));
  const bursts = Math.max(1, Math.round(n * 0.32));
  const drops: GlintPlan[] = Array.from({ length: n }, (_, i) => {
    const base = i < bursts;
    const along = base ? 0 : (i - bursts) / Math.max(1, n - bursts);
    const t = base ? dCal + fx.rand.range(0, 0.05) : 0.02 + (along + fx.rand.range(0, 0.08)) * dCal * 0.9;
    const a = fx.rand.angle();
    const r = base ? R * fx.rand.range(1.3, 1.72) : R + 0.06 * k;
    const y0 = base ? 0.062 * H + fx.rand.range(0, 0.025 * H)
      : yBand(clamp01(t / bandDur)) + fx.rand.range(-0.38, 0.38) * W;
    const out = (base ? fx.rand.range(0.7, 1.4) : fx.rand.range(0.45, 1.35)) * spread * k * (calm ? 0.55 : 1);
    const vy = (base ? fx.rand.range(0.5, 1.2) : fx.rand.range(-0.55, 0.1)) * k * (calm ? 0.55 : 1);
    const life = fx.rand.range(0.28, calm ? 0.34 : 0.48);
    const size = fx.rand.range(0.034, 0.064) * k;
    const spin = fx.rand.angle();
    const tone: GlintPlan['tone'] = i % 5 === 0 ? 'primary' : i % 2 === 0 ? 'core' : 'accent';
    const streak = i % 3 !== 0;
    return { t, a, r, y0, out, vy, life, size, spin, tone, streak };
  });
  drops.sort((a, b) => a.t - b.t);
  const glintG = 6.4 * k;
  fx.sim<GlintState>({
    name: 'glints',
    init: (): GlintState => ({ next: 0, live: [] }),
    step(state, dt, t, rng, io) {
      while (state.next < drops.length && drops[state.next]!.t <= t) {
        const d = drops[state.next++]!;
        if (!io.stopped && rng.next() < io.density) {
          const c = Math.cos(d.a), sn = Math.sin(d.a);
          state.live.push({ ...d, born: t, x: c * d.r, y: d.y0, z: -sn * d.r, vx: c * d.out, vy: d.vy, vz: -sn * d.out });
        }
      }
      const g = glintG * io.gravity;
      const damp = Math.max(0, 1 - 1.5 * dt);
      state.live = state.live.filter((p) => {
        if (t - p.born >= p.life) return false;
        const oldY = p.y;
        p.vx = (p.vx + io.wind * dt) * damp;
        p.vz *= damp;
        p.vy -= g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (io.floor && oldY >= io.floor.y && p.y < io.floor.y) {
          p.y = io.floor.y;
          p.vy = -p.vy * io.floor.bounce;
          p.vx *= 1 - io.floor.friction;
          p.vz *= 1 - io.floor.friction;
        } else if (p.y < 0.02) {
          p.y = 0.02;
          p.vy = -p.vy * 0.32;
          p.vx *= 0.55;
          p.vz *= 0.55;
        }
        return true;
      });
    },
    draw(state, pen, t) {
      for (const p of state.live) {
        const q = clamp01((t - p.born) / p.life);
        const size = p.size * (1 - q * q);
        if (size > 0.005) {
          if (p.streak) {
            pen.mark({ x: p.x, y: p.y, z: p.z, size, sprite: 'spark', color: p.tone, rot: Math.atan2(p.vy, p.vx), aspect: 2.3, glow: 0.85 });
          } else {
            pen.mark({ x: p.x, y: p.y, z: p.z, size: size * 0.9, sprite: 'mote', color: p.tone, rot: p.spin + q * 3.2, glow: 0.8 });
          }
        }
      }
    },
  });

  // 6. The light the band carries down the shaft.
  fx.light({
    name: 'bandLight', color: 'primary', pos: [0, H * 0.52, 0.5 * R], radius: 2.6 * k,
    intensity: (u) => lit(u) * (0.45 + 0.6 * smooth(uArr * 0.5, uArr, u)) * 1.1,
  });

  fx.sound('sweep', { volume: 0.45, pitch: 0.85 });
  fx.sound('chime', { at: dCal, volume: 0.24, pitch: 1.2 });
}

export default defineEffect({
  id: 'light.metal-shaft-band',
  title: 'Bright band down a metal shaft',
  category: 'light',
  use: 'Place on a tall turned metal shaft or pillar when a bright ring of light should slide down it and spill onto the floor.',
  find: {
    en: ['bright band down metal shaft', 'light band sliding down a steel column', 'glint ring running down a metal post', 'reflection sweeping down a shaft', 'bright ring descending a pillar'],
    zh: ['亮带滑下金属轴', '金属柱上的光环下滑', '光带沿钢柱下降', '亮环扫过金属立柱', '轴身上的反光带'],
  },
  events: ['level.start', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.1],
  extent: 2.4,
  extentMax: 3.2,
  kind: 'sweep',
  objects: ['shaft'],
  params: {
    height: { default: 2.9, min: 2.2, max: 3.5, about: 'Height of the metal shaft above the floor.' },
    radius: { default: 0.24, min: 0.17, max: 0.32, about: 'Radius of the turned shaft body.' },
    bandWidth: { default: 0.5, min: 0.26, max: 0.8, about: 'Thickness of the bright band wrapping the shaft.' },
    descent: { default: 0.95, min: 0.55, max: 1.25, about: 'Seconds the band takes to slide from the top collar to the plinth.' },
    wrap: { default: 0.86, min: 0.55, max: 0.94, about: 'Share of the front of the shaft the band wraps across.' },
    slant: { default: 0.3, min: 0, max: 0.6, about: 'Drop of the band from the left end of its wrap to the right.' },
    brightness: { default: 0.9, min: 0.45, max: 1.4, about: 'Brightness and thickness of the band and its flare.' },
    glints: { default: 18, min: 6, max: 36, about: 'Metal glints shed as the band passes.' },
    spread: { default: 0.8, min: 0.35, max: 1.5, about: 'How far the shed glints fly out from the shaft.' },
    pool: { default: 1.15, min: 0.65, max: 1.7, about: 'Reach of the pool of light on the floor.' },
  },
  variants: {
    moonlit: {
      about: 'Cool moonlight slides slowly down a wider shaft and settles in a broad pale pool.',
      colors: ['#8fc7ea', '#3b5d80', '#cfe9ff', '#f4fbff'], speed: 0.78,
      params: { descent: 1.25, bandWidth: 0.68, brightness: 0.8, glints: 8, pool: 1.5, wrap: 0.93, slant: 0.2 },
    },
    ember: {
      about: 'A narrow hot ember band drops fast and throws a shower of bright sparks.',
      colors: ['#ff7a2e', '#9c3410', '#fff0a8', '#fff8de'], speed: 1.15,
      params: { descent: 0.6, bandWidth: 0.32, brightness: 1.25, glints: 36, spread: 1.35, pool: 0.9, wrap: 0.72 },
    },
    flash: {
      about: 'A wide quick flash of light snaps down the shaft in one bright pass.',
      colors: ['#ffe9a8', '#c98a2e', '#fff7d0', '#ffffff'], speed: 1.3,
      params: { descent: 0.55, bandWidth: 0.8, brightness: 1.4, glints: 6, pool: 1.6, slant: 0.05, wrap: 0.94 },
    },
    creep: {
      about: 'A slow spiral band creeps down the shaft and lingers long on the floor.',
      speed: 0.85,
      params: { descent: 1.25, wrap: 0.6, slant: 0.6, bandWidth: 0.36, brightness: 0.75, glints: 10, pool: 1.3 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
