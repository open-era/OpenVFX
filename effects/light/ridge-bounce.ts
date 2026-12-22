import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

type Params = 'gap' | 'ridgeHeight' | 'jag' | 'peaks' | 'bounces' | 'width' | 'swing' | 'motes';

const DURATION = 1.7;
/** Seconds when the light enters the canyon top and when its head reaches the exit point. */
const ENTER = 0.12;
const EXIT = 0.94;
/** Ridge walls rise from the ground over this time and sink away at the end. */
const RISE_DUR = 0.14;
const SINK_AT = 1.12;
const SINK_DUR = 0.22;
/** Local thickness and depth of a ridge slab, in units before `size` scales it. */
const WALL_T = 0.4;
const WALL_D = 0.52;
const BACK_D = 0.3;
/** How far behind the canyon line the rear ridge stands, in effect units. */
const BACK_AWAY = 1.15;

interface Ridge {
  /** Local outline in [right, up], jagged inner face at positive x. */
  outline: Vec2[];
  /** Inner face polyline bottom to top: [inward offset, height 0..1]. */
  inner: Vec2[];
}

/** Seconds to layer time fractions, for keys() curves written in seconds. */
const secs = (...pairs: readonly (readonly [number, number])[]): ((u: number) => number) =>
  keys(...pairs.map(([s, v]): [number, number] => [s / DURATION, v]));

/** One jagged ridge wall: saw-toothed inner face facing the canyon and a ragged top sloping away. */
function sawRidge(teeth: number, jag: number, rnd: () => number): Ridge {
  const inner: Vec2[] = [];
  const notch = (): number => 0.02 + 0.055 * jag * rnd();
  inner.push([notch(), 0]);
  for (let i = 0; i < teeth; i += 1) {
    const y0 = i / teeth;
    const y1 = (i + 1) / teeth;
    const tipY = y0 + (y1 - y0) * (0.3 + 0.4 * rnd());
    const base = notch();
    const tip = base + (0.12 + 0.16 * rnd()) * (0.35 + 0.65 * jag);
    inner.push([tip, tipY]);
    inner.push([i === teeth - 1 ? base * 0.8 : notch(), y1]);
  }
  const outline: Vec2[] = inner.slice();
  let y = 1;
  for (let j = 1; j <= 5; j += 1) {
    const step = rnd() < 0.38 ? -(0.06 + 0.1 * rnd()) : 0.1 + 0.17 * (0.5 + 0.5 * jag) * rnd();
    y = Math.max(0.32, Math.min(0.99, y - step));
    outline.push([-WALL_T * (j / 5), y]);
  }
  outline.push([-WALL_T, 0]);
  return { outline, inner };
}

/** Rear ridge range: an irregular serrated silhouette seen through the canyon gap. */
function backRange(halfW: number, teeth: number, jag: number, rnd: () => number): Vec2[] {
  const n = Math.max(11, Math.round(teeth * 2 + 3));
  const pts: Vec2[] = [[-halfW, 0]];
  let peak = true;
  for (let i = 1; i < n; i += 1) {
    const f = i / n;
    const x = -halfW + 2 * halfW * f + (rnd() - 0.5) * (halfW / n) * 0.5;
    const env = 0.35 + 0.65 * Math.sin(f * Math.PI);
    const h = peak ? 0.45 + 0.55 * rnd() : 0.12 + 0.3 * rnd();
    const y = Math.max(0.06, Math.min(0.95, env * h * (0.7 + 0.45 * jag * rnd())));
    pts.push([x, y]);
    peak = !peak;
  }
  pts.push([halfW, 0]);
  return pts;
}

/** Inward offset of the jagged inner face at normalized height t. */
function innerAt(inner: readonly Vec2[], t: number): number {
  const y = clamp01(t);
  for (let i = 1; i < inner.length; i += 1) {
    const a = inner[i - 1]!;
    const b = inner[i]!;
    if (y <= b[1]) {
      const span = b[1] - a[1];
      const f = span > 1e-6 ? (y - a[1]) / span : 1;
      return a[0] + (b[0] - a[0]) * clamp01(f);
    }
  }
  return inner[inner.length - 1]![0];
}

const mirrorX = (pts: readonly Vec2[]): Vec2[] => pts.map(([x, y]): Vec2 => [-x, y]);

/** Arclength point along the bouncing light path, in view axes [right, height, toward viewer]. */
function route(pts: readonly Vec3[]): { at: (s: number) => Vec3; cum: number[]; total: number } {
  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const total = Math.max(cum[cum.length - 1]!, 1e-5);
  const at = (s: number): Vec3 => {
    const target = clamp01(s) * total;
    for (let i = 1; i < pts.length; i += 1) {
      if (target <= cum[i]! || i === pts.length - 1) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        const seg = Math.max(cum[i]! - cum[i - 1]!, 1e-6);
        const f = clamp01((target - cum[i - 1]!) / seg);
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      }
    }
    return pts[pts.length - 1]!;
  };
  return { at, cum, total };
}

function draw(fx: Fx<Params>, calm: boolean): void {
  const { gap, ridgeHeight, jag, peaks, bounces, width, swing, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const teeth = Math.max(3, Math.round(peaks));
  const halfGap = gap * 0.5;
  const ridgeH = Math.max(0.4, ridgeHeight);
  const rnd = (): number => fx.rand.next();

  // Two jagged canyon walls, each its own solid with real thickness in depth, plus a rear range.
  const leftRidge = sawRidge(teeth, jag, rnd);
  const rightRidge = sawRidge(teeth, jag, rnd);
  const leftSolid = { kind: 'extrude' as const, outline: leftRidge.outline, depth: WALL_D };
  const rightSolid = { kind: 'extrude' as const, outline: mirrorX(rightRidge.outline), depth: WALL_D };
  const backSize = ridgeH * 0.42;
  const backHalf = (halfGap + 0.45) / backSize;
  const backSolid = { kind: 'extrude' as const, outline: backRange(backHalf, teeth, jag, rnd), depth: BACK_D };

  const wallScale = (u: number): number => {
    const t = u * DURATION;
    const up = ease.outCubic(clamp01(t / RISE_DUR));
    const down = 1 - ease.inCubic(clamp01((t - SINK_AT) / SINK_DUR));
    return up * down;
  };

  fx.mesh({
    name: 'ridges', geometry: leftSolid, dur: DURATION,
    size: (u) => ridgeH * wallScale(u), pos: [-halfGap, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.62, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'ridges', geometry: rightSolid, dur: DURATION,
    size: (u) => ridgeH * wallScale(u), pos: [halfGap, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.62, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'ridges', geometry: backSolid, dur: DURATION,
    size: (u) => backSize * wallScale(u), pos: [0, BACK_AWAY, 0],
    color: 'accent', color2: 'secondary', color3: 'primary',
    rim: 0.42, emissive: 0.05, fallback: 'none',
  });

  // Bounce contacts: alternating walls, irregular heights and depths, each landing on the jagged face.
  const nB = Math.max(2, Math.min(6, Math.round(bounces)));
  const firstSide = fx.rand.sign();
  const startT = calm ? 0.08 : ENTER;
  const endT = calm ? 0.86 : EXIT;
  const spanT = endT - startT;
  const startZ = (rnd() * 2 - 1) * 0.09;
  const pts: Vec3[] = [[-firstSide * 0.14 * gap, ridgeH * 0.94, startZ]];
  const contacts: Vec3[] = [];
  // Heights follow a varied cycle, so consecutive contacts differ without pairing a wall with one height.
  const heightCycle = [0.8, 0.2, 0.58, 0.32, 0.86, 0.16];
  const heightAmp = 0.55 + 0.75 * swing;
  for (let n = 1; n <= nB; n += 1) {
    const side = n % 2 === 1 ? firstSide : -firstSide;
    const base = heightCycle[(n - 1) % heightCycle.length]!;
    const t = Math.max(0.1, Math.min(0.9, 0.5 + (base - 0.5) * heightAmp + (rnd() - 0.5) * 0.1));
    const mag = innerAt(side < 0 ? leftRidge.inner : rightRidge.inner, t);
    const x = side * (halfGap - mag * ridgeH);
    const away = (rnd() * 2 - 1) * 0.26;
    const c: Vec3 = [x, t * ridgeH, -away];
    contacts.push(c);
    pts.push(c);
  }
  const lastSide = nB % 2 === 1 ? firstSide : -firstSide;
  pts.push([lastSide * 0.14 * gap, ridgeH * 0.96, (rnd() * 2 - 1) * 0.1]);
  const path = route(pts);
  const headAt = (u: number): number => clamp01((u * DURATION - startT) / spanT);
  const beamW = Math.max(0.02, width) * k;
  const phase = fx.rand.next() * Math.PI * 2;
  const outStart = endT + 0.02;

  const beamWidth = (u: number): number => {
    const t = u * DURATION;
    const grow = ease.outCubic(clamp01(t / 0.1));
    const out = 1 - ease.inOut(clamp01((t - outStart) / (calm ? 0.34 : 0.16)));
    return beamW * grow * out;
  };
  const beamFade = (u: number): number => 1 - ease.inOut(clamp01((u * DURATION - outStart) / (calm ? 0.34 : 0.16)));
  const headSize = (u: number): number => {
    const t = u * DURATION;
    const inn = ease.outCubic(clamp01(t / Math.max(startT, 0.04)));
    const out = 1 - ease.inCubic(clamp01((t - (endT - 0.02)) / 0.16));
    const pulse = calm ? 1 : 1 + 0.14 * Math.sin(t * 19 + phase);
    return (0.16 + 2.1 * width) * k * inn * out * pulse;
  };
  const taper = (s: number): number => 0.5 + 0.5 * Math.sin(Math.PI * clamp01(s));
  const headPos = (u: number): Vec3 => path.at(headAt(u));

  // The bouncing beam: a bright core ribbon and a soft sheath drawn along the same spatial route.
  fx.ribbon({
    name: 'beam', dur: DURATION, segments: calm ? 44 : 64,
    path: (s) => path.at(s), tail: () => 0, head: headAt,
    width: beamWidth, alpha: beamFade, taper,
    color: ['secondary', 'primary', 'accent', 'core', 'primary', 'accent', 'secondary'],
    glow: 0.92,
  });
  fx.ribbon({
    name: 'beam', dur: DURATION, segments: calm ? 36 : 48,
    path: (s) => path.at(s), tail: () => 0, head: headAt,
    width: (u) => beamWidth(u) * 2.9,
    taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * clamp01(s)),
    color: ['accent', 'primary', 'secondary', 'accent', 'primary'],
    alpha: (u) => beamFade(u) * (soft ? 0.38 : 1), glow: 0.3,
  });

  // The bright head that rides the route.
  fx.shape(glow, {
    name: 'beam', dur: DURATION, pos: headPos,
    size: (u) => headSize(u),
    color: 'core', color2: 'accent', glow: 0.96, p: { power: 1.8 },
  });

  // Reflection flares on the jagged faces, timed to the head's arrival at each contact.
  const flareR = (0.18 + 2.3 * width) * k;
  for (let n = 1; n <= nB; n += 1) {
    const frac = path.cum[n]! / path.total;
    const at = Math.max(0.01, startT + spanT * frac - 0.012);
    const dur = Math.min(calm ? 0.7 : 0.5, DURATION - 0.12 - at);
    if (dur > 0.06) {
      const c = contacts[n - 1]!;
      const spin0 = fx.rand.next() * Math.PI;
      const spinV = (fx.rand.next() * 2 - 1) * (calm ? 0.22 : 1.1);
      fx.shape(burst, {
        name: 'flares', at, dur, pos: c,
        size: (u) => flareR * keys([0, 0], [0.15, 1], [0.55, 0.72], [1, 0])(u) * (calm ? 0.85 : 1),
        rot: (u) => spin0 + spinV * u,
        color: 'core', color2: 'accent',
        glow: 0.96,
        p: { radius: 0.9, spikes: 6 + (n % 3), sharp: 1.55, inner: 0.2, jitter: 0.45 },
      });
      fx.sound('sparkle', { at, pitch: 0.95 + 0.15 * n, volume: 0.3 - 0.03 * n });
    }
  }
  fx.sound('sweep', { at: 0.03, pitch: 1.15, volume: 0.2 });

  // A pool of spilled light on the canyon floor beneath the travelling beam.
  const spillIn = (u: number): number => ease.outCubic(clamp01((u * DURATION) / 0.12));
  const spillOut = (u: number): number => 1 - ease.inOut(clamp01((u * DURATION - outStart) / 0.34));
  const spillScale = (u: number): number => spillIn(u) * (flat ? 1 - ease.inCubic(clamp01((u * DURATION - outStart) / 0.34)) : 1);
  fx.shape(disc, {
    name: 'spill', space: 'ground', dur: DURATION,
    pos: (u) => {
      const p = headPos(u);
      return [p[0], -p[2], 0.03];
    },
    size: [(u) => gap * 0.42 * k * spillScale(u) * (flat ? 0.65 : 1), (u) => 0.72 * k * spillScale(u) * (flat ? 0.65 : 1)],
    color: 'primary', color2: 'accent',
    alpha: (u) => (flat ? 1 : 0.55 * spillIn(u) * spillOut(u)),
    glow: 0.38, p: { radius: 0.82, hole: -0.25, bloom: 0.4 },
  });

  // Dust motes drifting through the canyon air in three dimensions.
  const moteCount = Math.max(4, Math.round(motes * fx.intensity));
  const motesAt = 0.05;
  const moteLifeMax = 0.72;
  const moteEmit = Math.max(0.2, Math.min(calm ? 0.7 : 0.85, DURATION - 0.1 - motesAt - moteLifeMax));
  fx.field({
    name: 'motes', sprite: 'mote', count: moteCount, at: motesAt, emit: moteEmit,
    life: [0.4, moteLifeMax],
    from: { shape: 'box', w: gap * 0.86, h: ridgeH * 0.74, at: [0, ridgeH * 0.44] },
    from3d: { shape: 'box', w: gap * 0.86, h: ridgeH * 0.74, d: 0.6, at: [0, ridgeH * 0.44, 0] },
    dir: Math.PI / 2, spread: 1.5,
    speed: [0.02, 0.16],
    gravity: calm ? -0.05 : -0.14,
    drag: 0.8,
    size: [0.02 * k, 0.052 * k],
    sizeOver: keys([0, 0.45], [0.2, 1], [0.7, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.66, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
  });

  if (soft) {
    fx.light({
      name: 'beam', color: 'accent', radius: gap * 0.75,
      intensity: secs([0, 0], [0.12, 0.35], [0.5, 0.75], [0.85, 0.5], [1.25, 0]),
    });
  }
}

export default defineEffect({
  id: 'light.ridge-bounce',
  title: 'Light bouncing between jagged ridges',
  category: 'light',
  use: 'Place in a jagged canyon or ravine where a beam of light should bounce from ridge to ridge.',
  find: {
    en: ['light bouncing between jagged ridges', 'jagged ridge reflection', 'light beam bouncing between ridges', 'bouncing light in a jagged canyon'],
    zh: ['光线在锯齿山脊间弹射', '山脊间反射的光', '锯齿岩壁间弹跳的光束', '峡谷光弹'],
  },
  events: ['spell.cast', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.72],
  extent: 2.3,
  extentMax: 2.9,
  kind: 'sweep',
  objects: ['ridges'],
  elemental: true,
  params: {
    gap: { default: 3, min: 2.2, max: 3.8, about: 'Distance across the canyon between the two jagged walls.' },
    ridgeHeight: { default: 1.45, min: 1.05, max: 1.9, about: 'Height of the jagged ridge walls.' },
    jag: { default: 0.6, min: 0.25, max: 1, about: 'How deeply the ridgelines are notched and toothed.' },
    peaks: { default: 7, min: 4, max: 10, about: 'Number of jagged teeth on each inner ridge face.' },
    bounces: { default: 4, min: 2, max: 6, about: 'Number of reflections between the ridges.' },
    width: { default: 0.095, min: 0.06, max: 0.16, about: 'Thickness of the bouncing light beam.' },
    swing: { default: 0.6, min: 0.25, max: 0.85, about: 'How far the bounce heights swing up and down the ridges.' },
    motes: { default: 34, min: 8, max: 70, about: 'Dust motes drifting in the canyon air.' },
  },
  variants: {
    narrowGorge: {
      about: 'A tall, tightly serrated gorge with a thin cool beam that bounces many times.',
      colors: ['#66f0ff', '#2a4bff', '#ffffff', '#d6fbff'],
      params: { gap: 2.3, ridgeHeight: 1.8, jag: 0.82, peaks: 9, bounces: 6, width: 0.072, swing: 0.72, motes: 46 },
      speed: 1.12,
    },
    wideCanyon: {
      about: 'A broad, low valley with warm golden light swinging in a few wide reflections.',
      colors: ['#ffd479', '#c96a2e', '#fff4c9', '#ffe9a8'],
      params: { gap: 3.75, ridgeHeight: 1.15, jag: 0.38, peaks: 5, bounces: 3, width: 0.14, swing: 0.42, motes: 24 },
      speed: 0.86,
    },
    emberRidge: {
      about: 'Red-orange embers and a thick fiery beam leaping along deeply notched ridges.',
      colors: ['#ff7a3d', '#b02a4b', '#ffd36a', '#fff1d0'],
      params: { gap: 2.9, ridgeHeight: 1.5, jag: 0.75, peaks: 8, bounces: 5, width: 0.115, swing: 0.62, motes: 64 },
      speed: 1.05,
    },
    moonlit: {
      about: 'A slow pale violet beam making long high reflections in a misty tall canyon.',
      colors: ['#9fdcff', '#3b4b9b', '#e7f6ff', '#c5e8ff'],
      params: { gap: 3.3, ridgeHeight: 1.72, jag: 0.5, peaks: 6, bounces: 4, width: 0.07, swing: 0.82, motes: 36 },
      speed: 0.78, glow: 1.15,
    },
  },
  build: (fx) => draw(fx, false),
  reduced: (fx) => draw(fx, true),
});
