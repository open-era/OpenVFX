import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { cloudHalo, cloudPlatform } from '../../shapes/cloud-platform-sequence.ts';

type Param = 'count' | 'span' | 'climb' | 'size' | 'step' | 'hold' | 'halo' | 'sparks' | 'puff';

/** Total play length in seconds. */
const DURATION = 2.4;
/** Seconds one platform takes to warm from a dim cloud into a fully lit platform. */
const RISE = 0.28;
/** Delay before the first platform on the left lights. */
const LEAD = 0.06;

/** A row of cumulus platforms that light up one after another, left to right, with a hop of light between each. */
function lightRow(fx: Fx<Param>): void {
  const { count, span, climb, size, step, hold, halo, sparks, puff } = fx.p;
  const n = Math.max(3, Math.min(6, Math.round(count)));
  const gap = Math.max(0.1, step);
  const lead = LEAD;
  const ignite = (i: number): number => lead + i * gap;
  const lightEnd = ignite(n - 1) + RISE;
  const fadeStart = Math.min(lightEnd + hold, DURATION - 0.42);
  const fadeEnd = DURATION - 0.08;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const fade = (u: number): number => {
    const t = u * DURATION;
    if (t <= fadeStart) return 1;
    return 1 - ease.inOut(clamp01((t - fadeStart) / Math.max(0.05, fadeEnd - fadeStart)));
  };
  const litOf = (i: number, u: number): number => {
    const t = u * DURATION;
    return ease.outCubic(clamp01((t - ignite(i)) / RISE));
  };
  const flashOf = (i: number, u: number): number => {
    const t = u * DURATION;
    const a = clamp01((t - ignite(i)) / 0.12);
    const d = clamp01((t - ignite(i)) / 0.46);
    return ease.outCubic(a) * (1 - d) * (1 - d);
  };

  // Seeded row: evenly spaced left to right and climbing, with a little natural jitter in place and size.
  const items = [];
  for (let i = 0; i < n; i += 1) {
    const f = n === 1 ? 0.5 : i / (n - 1);
    const jx = (fx.rand.next() - 0.5) * 0.14;
    const jy = (fx.rand.next() - 0.5) * 0.16;
    const sc = 0.94 + 0.12 * fx.rand.next();
    items.push({
      i,
      sx: (-span + 2 * span * f + jx) * k,
      sy: (climb * (f - 0.5) + jy) * k,
      sz: (Math.sin(f * Math.PI * 1.15 - 0.35) * 0.24 * span + (fx.rand.next() - 0.5) * 0.12) * k,
      w: size * sc * k,
      salt: fx.rand.range(0, 20),
    });
  }

  // 1. Soft halos bloom behind each platform as it lights.
  for (const it of items) {
    const i = it.i;
    const baseHalo = it.w * (1.05 + 0.55 * halo);
    if (flat) {
      fx.shape(cloudPlatform, {
        name: 'glow',
        facing: 'upright',
        dur: DURATION,
        pos: [it.sx, it.sy, it.sz - 0.08 * it.w],
        size: (u: number) => it.w * 1.2 * (0.8 + 0.2 * litOf(i, u)) * (1 + 0.08 * flashOf(i, u)),
        color: 'accent',
        color2: 'core',
        alpha: (u: number) => fade(u) * Math.min(1, 0.35 + 0.65 * litOf(i, u) + 0.3 * flashOf(i, u)),
        glow: 0.95,
        p: { lit: (u: number) => litOf(i, u), flash: (u: number) => flashOf(i, u), puff, salt: it.salt, aura: 1 },
      });
    } else {
      fx.shape(cloudHalo, {
        name: 'glow',
        facing: 'upright',
        dur: DURATION,
        pos: [it.sx, it.sy, it.sz - 0.08 * it.w],
        size: (u: number) => baseHalo * (0.78 + 0.22 * litOf(i, u)) * (1 + 0.1 * flashOf(i, u)),
        color: 'accent',
        color2: 'core',
        alpha: (u: number) => fade(u) * Math.min(1, 0.2 + 0.8 * litOf(i, u) + 0.25 * flashOf(i, u)),
        glow: 0.95,
        p: { hot: 0.5 },
      });
    }
  }

  // 2. The cloud platforms themselves: dim silhouettes positioned along the 3D arc that warm and glow one by one.
  for (const it of items) {
    const i = it.i;
    fx.shape(cloudPlatform, {
      name: 'platforms',
      facing: 'upright',
      dur: DURATION,
      pos: [it.sx, it.sy, it.sz],
      size: (u: number) => it.w * (1 + 0.055 * flashOf(i, u)),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: fade,
      glow: 0.35,
      p: {
        lit: (u: number) => litOf(i, u),
        flash: (u: number) => flashOf(i, u),
        puff,
        salt: it.salt,
      },
    });
  }

  // 3. Expanding horizontal pulse ring around each platform top at the moment it ignites.
  for (const it of items) {
    const i = it.i;
    fx.shape(ring, {
      name: 'pulses',
      facing: 'floor',
      at: ignite(i) + 0.02,
      dur: 0.44,
      pos: [it.sx, it.sy + it.w * 0.06, it.sz],
      size: it.w * (1.15 + 0.3 * halo),
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      p: {
        radius: ramp(0.16, 0.86, ease.outCubic),
        width: keys([0, 0.18], [0.5, 0.11], [0.85, 0.04], [1, 0]),
        bloom: 1,
      },
    });
  }

  // 4. A little arc of light hops in 3D from each platform to the next just before it lights.
  for (let i = 0; i < n - 1; i += 1) {
    const a = items[i]!;
    const b = items[i + 1]!;
    const x0 = a.sx;
    const y0 = a.sy + a.w * 0.43;
    const z0 = a.sz;
    const x1 = b.sx;
    const y1 = b.sy + b.w * 0.43;
    const z1 = b.sz;
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5 + (0.34 + 0.16 * size) * k;
    const mz = (z0 + z1) * 0.5;
    const arcDur = gap + 0.08;
    const arcW = 0.26 * Math.sqrt(size) * k;
    fx.ribbon({
      name: 'arcs',
      at: ignite(i) + 0.02,
      dur: arcDur,
      path: (s: number): [number, number, number] => {
        const t = 1 - s;
        return [
          t * t * x0 + 2 * t * s * mx + s * s * x1,
          t * t * y0 + 2 * t * s * my + s * s * y1,
          t * t * z0 + 2 * t * s * mz + s * s * z1,
        ];
      },
      head: (u: number) => ease.outCubic(clamp01(u * 1.04)),
      tail: (u: number) => ease.in(clamp01((u - 0.34) / 0.66)),
      width: (u: number) => {
        const grow = ease.outCubic(clamp01(u / 0.16));
        const shrink = 1 - ease.in(clamp01((u - 0.72) / 0.28));
        return arcW * grow * shrink;
      },
      taper: (s: number) => 0.45 + 0.55 * Math.sin(Math.PI * s),
      color: ['accent', 'primary', 'core'],
      glow: 0.8,
      segments: 14,
    });
  }

  // 5. Sparkles lift off each platform top as it ignites, buoyant under real gravity.
  const sparkCount = Math.max(1, Math.round(sparks));
  for (const it of items) {
    const i = it.i;
    const top = it.w * 0.43;
    const halfLine = it.w * 0.52;
    fx.sprites({
      name: 'sparkles',
      sprite: 'flare',
      count: Math.round(sparkCount * fx.intensity),
      at: ignite(i) + 0.03,
      emit: Math.min(0.09, gap * 0.5),
      life: [0.34, 0.6],
      from: { shape: 'line', from: [it.sx - halfLine, it.sy + top], to: [it.sx + halfLine, it.sy + top] },
      flight: { from3d: { shape: 'sphere', at: [it.sx, it.sy + top, it.sz], r: halfLine * 0.72 } },
      dir: Math.PI * 0.5,
      spread: 1.5,
      speed: [0.55, 1.6],
      drag: 1.4,
      gravity: -0.85,
      size: [0.095 * k, 0.155 * k],
      aspect: pixel ? [1, 1.05] : [1, 1.25],
      sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.82], [1, 0]),
      spin: [-4, 4],
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.95 : 0.25,
    });
  }

  // 6. Short-lived point lights so hosts with lighting warm the sky as each platform comes on.
  for (const it of items) {
    const i = it.i;
    fx.light({
      name: 'glow',
      pos: [it.sx, it.sy],
      dur: DURATION,
      color: 'primary',
      radius: it.w * (2.2 + 0.8 * halo),
      intensity: (u: number) => fade(u) * (0.05 + 1.1 * litOf(i, u) + 0.5 * flashOf(i, u)),
    });
  }

  // 7. A rising chime for each platform, then a sparkle once the whole row is lit.
  for (let i = 0; i < n; i += 1) {
    fx.sound('chime', { at: ignite(i), pitch: 0.82 + 0.09 * i, volume: 0.34 });
  }
  fx.sound('sparkle', { at: ignite(n - 1) + 0.05, pitch: 1.08, volume: 0.4 });
}

export default defineEffect({
  id: 'weather.cloud-platform-sequence',
  title: 'Cloud platforms light up',
  category: 'weather',
  use: 'Place along a floating sky route when its cloud platforms should light up one by one, left to right, to reveal the path.',
  find: {
    en: [
      'cloud platforms light up sequentially',
      'cloud platform lights one by one',
      'floating cloud steps lighting up',
      'sky platforms glow in sequence',
      'cloud platforms reveal path',
    ],
    zh: ['云朵平台依次点亮', '云平台逐个发光', '云朵台阶依次亮起', '天空平台点亮提示'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 5,
  extentMax: 6.6,
  kind: 'lamprow',
  objects: ['platforms'],
  elemental: true,
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of cloud platforms in the row, rounded to a whole number.' },
    span: { default: 3.4, min: 2.6, max: 4.2, about: 'Half-distance from the centre of the row to the first and last cloud platform.' },
    climb: { default: 1.1, min: 0.2, max: 1.6, about: 'How far the row rises from the first platform on the left to the last on the right.' },
    size: { default: 0.84, min: 0.66, max: 1, about: 'Half-size of each cloud platform before its puffs and halo grow.' },
    step: { default: 0.22, min: 0.13, max: 0.26, about: 'Seconds between one platform lighting up and the next.' },
    hold: { default: 0.62, min: 0.2, max: 0.75, about: 'Seconds the fully lit row holds before it fades away.' },
    halo: { default: 1, min: 0.6, max: 1.4, about: 'Spread of the warm halo and pulse ring around each lit platform.' },
    sparks: { default: 5, min: 2, max: 9, about: 'Sparkles that pop off each platform as it lights, rounded to a whole number.' },
    puff: { default: 1, min: 0.65, max: 1.4, about: 'Height of the rounded cloud crests along the top of each platform.' },
  },
  variants: {
    sunrise: {
      about: 'Peach and gold platforms climb a tall gentle row with broad sunlit halos and slow even steps.',
      colors: ['#ff9441', '#7f3558', '#ffc46b', '#fff0c4'],
      params: { step: 0.26, hold: 0.75, halo: 1.25, climb: 1.4, sparks: 7, puff: 1.15 },
    },
    iceSteps: {
      about: 'Six small frost-cyan platforms race up a tight cold staircase with crisp thin halos.',
      colors: ['#7fe4ff', '#27508c', '#d6fbff', '#ffffff'],
      params: { count: 6, size: 0.74, step: 0.15, halo: 0.75, sparks: 4, puff: 0.8, climb: 1.1 },
    },
    stormRow: {
      about: 'Three broad violet storm clouds flare one after another with huge bright halos and heavy sparkle.',
      colors: ['#a77bff', '#3c2f6b', '#d9c2ff', '#f2e8ff'],
      params: { count: 3, span: 2.6, climb: 0.5, size: 0.98, step: 0.24, hold: 0.42, halo: 1.35, sparks: 9, puff: 1.3 },
    },
    quietPath: {
      about: 'A small mint row lights softly without sparkles, with a short hold and slim pale halos.',
      colors: ['#5fe8c0', '#2d6657', '#a8f7de', '#e8fff6'],
      params: { step: 0.18, hold: 0.3, halo: 0.7, sparks: 2, puff: 0.75, size: 0.78 },
      parts: { sparkles: { off: true } },
    },
    thermalUpdraft: {
      about: 'Warm amber light pools beneath each cloud and rises to light its underside as buoyant sparkles climb the steep row.',
      colors: ['#ffa63d', '#c94a1a', '#ffb347', '#ffe7a8'],
      gravity: 2.8,
      glow: 1,
      params: { climb: 1.6, span: 3, size: 0.96, step: 0.24, hold: 0.65, halo: 1.05, sparks: 9, puff: 1.1 },
      parts: {
        platforms: { colors: ['#3f4f96', '#ff7f24', '#ffcf66'] },
        glow: { offset: [0, -0.5] },
        pulses: { offset: [0, -0.38] },
        sparkles: { offset: [0, -0.6], size: 1.45 },
      },
    },
  },
  build(fx) {
    lightRow(fx);
  },
});
