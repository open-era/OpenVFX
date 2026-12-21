import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { furrowSoil, furrowWater } from '../../shapes/water-muddy-furrow-fill.ts';

type Param =
  | 'furrows'
  | 'fieldSize'
  | 'fill'
  | 'flowRate'
  | 'rise'
  | 'murk'
  | 'meander'
  | 'sheen'
  | 'spray'
  | 'ripples';

const D = 2.8;
const OPEN = 0.22;
const FILL_START = 0.15;
const FRONT_FROM = -1.12;
const FRONT_SPAN = 2.28;
const SHRINK_AT = D - 0.44;
const SHRINK_DUR = 0.4;
const RIPPLE_LIFE = 0.5;
const RIPPLE_START_MAX = SHRINK_AT - RIPPLE_LIFE - 0.02;

const fract = (v: number): number => v - Math.floor(v);

/** Inverse of smoothstep on 0..1. */
const inverseSmooth = (x: number): number => 0.5 - Math.sin(Math.asin(1 - 2 * clamp01(x)) / 3);

/** Same value-noise row hash the furrow shaders use, so ripples line up with the advancing water. */
function hash21(x: number, y: number): number {
  let px = fract(x * 123.34);
  let py = fract(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d;
  py += d;
  return fract(px * py);
}

/** The meander applied to the furrow rows in the shaders. */
function meanderOffset(xUv: number, meander: number, phase: number): number {
  return meander * (0.055 * Math.sin(xUv * 2.3 + phase * TAU) + 0.028 * Math.sin(xUv * 5.1 - phase * 2 * TAU));
}

function build(fx: Fx<Param>): void {
  const p = fx.p;
  const rows = Math.max(2, Math.min(7, Math.round(p.furrows)));
  const field = p.fieldSize;
  const fill = clamp01(p.fill);
  const flowRate = p.flowRate;
  const rise = p.rise;
  const murk = p.murk;
  const meander = p.meander;
  const sheen = clamp01(p.sheen);
  const sprayRate = p.spray;
  const rippleCount = Math.max(1, Math.round(p.ripples * Math.min(1.5, fx.intensity)));
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();

  const halfW = field;
  const halfH = field * 0.75;
  const quadHalfW = halfW / 0.94;
  const quadHalfH = halfH / 0.88;
  const P = 1.72 / rows;

  const fillDur = Math.max(0.9, Math.min(2, 1.95 / flowRate));
  const fillEnd = FILL_START + fillDur;
  const frontEnd = FRONT_FROM + FRONT_SPAN * fill;

  const open = (u: number): number => ease.outCubic(clamp01((u * D) / OPEN));
  const close = (u: number): number => 1 - ease.inOut(clamp01((u * D - SHRINK_AT) / SHRINK_DUR));
  const frame = (u: number): number => open(u) * close(u);
  const frontUV = (u: number): number => {
    const x = clamp01((u * D - FILL_START) / fillDur);
    return FRONT_FROM + FRONT_SPAN * fill * ease.smooth(x);
  };
  const levelAt = (u: number): number => rise * (0.55 + 0.45 * ease.smooth(clamp01((u * D) / (FILL_START + fillDur))));

  // 1. The tilled furrow field: soil ridges, trench shadows and wet darkening behind the front.
  fx.shape(furrowSoil, {
    name: 'furrows',
    space: 'ground',
    dur: D,
    size: [u => quadHalfW * frame(u), u => quadHalfH * frame(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.1 : 0,
    p: { rows, meander, front: frontUV, level: levelAt, phase },
  });

  // 2. Muddy water flooding the trenches, crest first, behind a staggered front.
  fx.shape(furrowWater, {
    name: 'water',
    space: 'ground',
    dur: D,
    size: [u => quadHalfW * frame(u), u => quadHalfH * frame(u)],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.3 : 0,
    p: { rows, meander, front: frontUV, level: levelAt, murk, flow: flowRate, glint: sheen, phase },
  });

  // 3. Mud clods kicked up along the advancing front, in three bands that start as the water reaches them.
  const uvToProgress = (uvX: number): number => {
    const need = (uvX - FRONT_FROM) / (FRONT_SPAN * fill);
    return inverseSmooth(need);
  };
  const bands: readonly (readonly [number, number])[] = [
    [-0.94, -0.32],
    [-0.32, 0.3],
    [0.3, 0.94],
  ];
  for (const [lo, hi] of bands) {
    const a = Math.max(lo, -0.94);
    const b = Math.min(hi, Math.min(0.94, frontEnd - 0.02));
    if (b - a >= 0.06) {
      const t0 = uvToProgress(a);
      const t1 = uvToProgress(b);
      const at = Math.max(0.05, FILL_START + t0 * fillDur);
      const emit = Math.max(0.16, (t1 - t0) * fillDur);
      const cx = ((a + b) / 2) * quadHalfW;
      const w = (b - a) * quadHalfW * 0.94;
      fx.sprites({
        name: 'spray',
        space: 'ground',
        sprite: 'mote',
        at,
        dur: emit,
        rate: sprayRate * fx.intensity,
        life: [0.36, 0.55],
        from: { shape: 'box', w, h: halfH * 2 * 0.8, at: [cx, 0] },
        dir: Math.PI / 2,
        spread: 1.15,
        speed: [1.0 * k, 2.7 * k],
        gravity: 7.6,
        drag: 0.35,
        size: [0.055 * k, 0.115 * k],
        aspect: [1, 1.5],
        sizeOver: keys([0, 0.5], [0.18, 1], [0.72, 0.82], [1, 0]),
        alphaOver: keys([0, 0.15], [0.12, 1], [0.68, 0.75], [1, 0]),
        color: ['primary', 'secondary', 'accent'],
        glow: soft ? 0.2 : 0,
      });
    }
  }

  // 4. Ripple rings spreading in each furrow as its muddy surface fills and then settles.
  const waterHalfUv = P * (0.10 + 0.30 * rise);
  const rxY = waterHalfUv * quadHalfH * 0.78;
  const rxX = rxY * 1.9;
  for (let i = 0; i < rippleCount; i++) {
    const row = Math.min(rows - 1, Math.floor(fx.rand.next() * rows));
    const fracX = 0.1 + 0.8 * fx.rand.next();
    const uvX = -0.86 + fracX * (Math.min(0.88, frontEnd - 0.05) + 0.86);
    const yTrough = (row + 0.5) * P - 0.86;
    const uvY = yTrough - meanderOffset(uvX, meander, phase);
    const rowOff = 0.11 * (hash21(row + 2, phase * 37) - 0.5) * 2;
    const need = (uvX - rowOff - 0.085 - FRONT_FROM) / (FRONT_SPAN * fill);
    const t = inverseSmooth(need);
    let at = FILL_START + t * fillDur + 0.04;
    if (i % 2 === 1) {
      at = Math.max(at, 0.8 + fx.rand.next() * Math.max(0, RIPPLE_START_MAX - 0.8));
    }
    at = Math.min(at, RIPPLE_START_MAX);
    fx.shape(ring, {
      name: 'ripples',
      space: 'ground',
      at,
      dur: RIPPLE_LIFE,
      pos: [uvX * quadHalfW, uvY * quadHalfH],
      size: [rxX * 1.35, rxY * 1.35],
      color: 'core',
      color2: 'primary',
      alpha: keys([0, 0], [0.08, 1], [0.68, 0.8], [1, 0]),
      glow: soft ? 0.7 : 0,
      p: { radius: ramp(0.104, 0.667, ease.outCubic), width: ramp(0.356, 0.052, ease.out), bloom: 0.5 },
    });
  }

  // 5. Bright sky glints twinkling on the filled muddy surface before it drains away.
  const glintAt = Math.max(0.2, Math.min(fillEnd - 0.08, D - 1.06));
  const glintFill = FRONT_FROM + FRONT_SPAN * fill * ease.smooth(clamp01((glintAt - FILL_START) / fillDur));
  const gLeft = -0.84;
  const gRight = Math.min(0.88, glintFill - 0.05);
  if (sheen > 0.02 && gRight > gLeft + 0.08) {
    fx.sprites({
      name: 'glints',
      space: 'ground',
      flat: true,
      sprite: 'flare',
      at: glintAt,
      count: sheen * 26 * fx.intensity,
      life: [0.34, 0.58],
      from: {
        shape: 'box',
        w: (gRight - gLeft) * quadHalfW,
        h: halfH * 2 * 0.76,
        at: [((gLeft + gRight) / 2) * quadHalfW, 0],
      },
      speed: 0,
      rot: [-0.15, 0.15],
      size: [0.06 * k, 0.13 * k],
      aspect: [1.6, 2.6],
      sizeOver: keys([0, 0], [0.25, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.2, 0.9], [0.65, 0.6], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.8 : 0,
    });
  }

  fx.sound('water', { volume: 0.55 });
  fx.sound('splash', { at: Math.max(FILL_START + fillDur * 0.35, 0.2), volume: 0.38, pitch: 0.82 });
  fx.feel({ shake: 0.05 });
}

export default defineEffect({
  id: 'water.muddy-furrow-fill',
  title: 'Muddy water filling furrows',
  category: 'water',
  use: 'Play on a tilled field patch when irrigation or a rain surge floods the furrows with muddy water.',
  find: {
    en: [
      'muddy water filling furrows',
      'irrigation flooding ploughed furrows',
      'muddy flood across tilled field',
      'silty water rising in furrow trenches',
    ],
    zh: ['泥水灌满田沟', '浑水漫过犁沟', '泥浆流入垄沟', '农田泥水灌溉'],
  },
  events: ['water.splash'],
  kind: 'liquid',
  objects: ['furrows'],
  timing: 'once',
  duration: D,
  elemental: true,
  extent: 1.95,
  extentMax: 2.35,
  params: {
    furrows: { default: 4, min: 2, max: 7, about: 'Number of furrow channels across the tilled patch.' },
    fieldSize: { default: 1.85, min: 1.45, max: 2.25, about: 'Half-width of the tilled furrow field in units.' },
    fill: { default: 0.92, min: 0.45, max: 1, about: 'Share of the furrow length the muddy water reaches.' },
    flowRate: { default: 1, min: 0.6, max: 1.4, about: 'How fast the muddy flood front advances along the furrows.' },
    rise: { default: 0.72, min: 0.35, max: 0.95, about: 'How high the muddy water stands in each trench.' },
    murk: { default: 0.6, min: 0, max: 1, about: 'How thick and silty the muddy water looks; 0 leaves clear water.' },
    meander: { default: 0.5, min: 0, max: 1, about: 'How much the furrow rows curve and wander.' },
    sheen: { default: 0.55, min: 0, max: 1, about: 'Brightness of glints on the water surface; 0 for none.' },
    spray: { default: 26, min: 8, max: 48, about: 'Mud clods kicked up each second along the advancing front.' },
    ripples: { default: 5, min: 2, max: 10, about: 'Number of ripple rings spreading in the furrows.' },
  },
  variants: {
    flashFlood: {
      about: 'A fast wide flood sweeps the whole field in one heavy surge with thick spray.',
      params: { flowRate: 1.4, fill: 1, rise: 0.92, spray: 44, ripples: 8, sheen: 0.75 },
    },
    muddyTrickle: {
      about: 'A thin slow trickle wets only the left half of three furrows and barely glistens.',
      params: { furrows: 3, fill: 0.5, flowRate: 0.6, rise: 0.36, spray: 8, sheen: 0.1, murk: 0.95 },
    },
    chocolateMud: {
      about: 'Thick dark chocolate mud fills many narrow furrows with a matte, dull surface.',
      colors: ['#7a4a22', '#3c2110', '#b07a3f', '#ffd9a8'],
      params: { furrows: 7, murk: 1, sheen: 0, rise: 0.86, ripples: 7, spray: 14, meander: 0.7 },
    },
    cleanCanal: {
      about: 'Bright turquoise canal water glides neatly along three wide-spaced straight furrows.',
      colors: ['#3cf0ff', '#0f5c9e', '#b6f7ff', '#ffffff'],
      params: { furrows: 3, meander: 0.15, rise: 0.56, sheen: 0.95, spray: 10, murk: 0.15 },
    },
  },
  build,
});
