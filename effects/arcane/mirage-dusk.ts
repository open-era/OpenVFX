import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { duskVeil, mirageFigure } from '../../shapes/mirage-dusk.ts';

type Params = 'height' | 'width' | 'shimmer' | 'waves' | 'grit' | 'grain' | 'flakes' | 'scatter' | 'dusk' | 'sweep';

const DURATION = 2.35;

const smooth01 = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Half-width of the cloak silhouette at height fraction ny (0 hem, 1 hood), in uv units. */
function cloakHalf(ny: number): number {
  const y = ny * 2 - 1;
  return 0.215
    + 0.16 * (1 - smooth01((y - 0.36) / (0.50 - 0.36)))
    + 0.04 * (1 - smooth01((y + 0.25) / (0.10 + 0.25)))
    + 0.23 * (1 - smooth01((y + 0.87) / (-0.15 + 0.87)));
}

/** Shared builder for the full and reduced-motion versions so both stay in step. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, width, shimmer, waves, grit, grain, flakes, scatter, dusk, sweep } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.32 : 1;
  const phase = fx.rand.angle();
  const h = height * k;
  const quadW = width * 1.57 * k;
  const centerY = h * 0.5;

  // 1. The grainy dusk bank behind the figure: blooms as the mirage breaks up, then erodes to grain.
  const duskIn = (u: number) => 0.22 + 0.78 * ease.outCubic(clamp01((u - 0.05) / 0.5));
  const duskTaper = (u: number) => 1 - ease.inCubic(clamp01((u - 0.88) / 0.12));
  const duskEnv = (u: number) => duskIn(u) * duskTaper(u);
  fx.shape(duskVeil, {
    name: 'dusk', dur: DURATION, pos: [0, h * 0.30],
    size: [u => 1.55 * dusk * k * duskEnv(u), u => 1.05 * dusk * k * duskEnv(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
    p: { erode: keys([0, 0], [0.62, 0], [0.94, 1], [1, 1]), grain: Math.round(grit), phase },
  });

  // 2. The mirage figure: a wavering hooded traveler that sheds itself grain by grain from hem to hood.
  fx.shape(mirageFigure, {
    name: 'figure', dur: sweep, pos: [0, centerY], size: [quadW, h * 0.5],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.3,
    p: {
      front: u => clamp01(u),
      shimmer: shimmer * 0.14 * motion,
      waves: Math.round(waves),
      grit: Math.round(grit),
      phase,
    },
  });

  // 3. Mirage shimmer: three wavy refraction bands crossing the figure and drifting past its edges.
  const rows = 3;
  const waveK = 3.4 / Math.max(0.35, width);
  for (let i = 0; i < rows; i++) {
    const y0 = h * (0.24 + 0.26 * i);
    const half = width * k * (1.35 + 0.22 * i);
    const amp = shimmer * 0.4 * width * motion;
    const ph = fx.rand.range(0, TAU);
    const thick = (0.11 + 0.02 * i) * (0.85 + 0.15 * k);
    const durR = sweep + 0.2;
    fx.ribbon({
      name: 'shimmer', dur: durR, segments: 18, color: ['secondary', 'primary', 'core'], glow: 0.58,
      path: (s, u) => {
        const x = (s - 0.5) * 2 * half;
        const pin = Math.sin(Math.PI * s);
        const wave = amp * pin * Math.sin(x * waveK + u * durR * 2.6 + ph);
        return [x, y0 + wave + h * 0.05 * u];
      },
      width: u => {
        const enter = clamp01(u / 0.08);
        const leave = 1 - ease.inCubic(clamp01((u - 0.62) / 0.38));
        const pulse = 0.62 + 0.38 * Math.cos(u * 11 + ph);
        return thick * enter * leave * pulse;
      },
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.65),
    });
  }

  // 4. Fine dusk grain: sheds off the whole figure while it dissolves, drifts up and curls in the dusk air.
  const totalGrain = Math.max(1, Math.round(grain * fx.intensity));
  const emitWin = Math.max(0.2, sweep * 0.68);
  const latest = 0.03 + emitWin;
  const lifeMax = Math.min(1.05, DURATION - 0.12 - latest);
  const lifeMin = Math.min(0.55, lifeMax * 0.62);
  fx.field({
    name: 'grain', sprite: 'mote', count: totalGrain, at: 0.03, emit: emitWin,
    from: { shape: 'box', at: [0, h * 0.47], w: quadW * 1.12, h: h * 0.86 },
    life: [lifeMin, lifeMax],
    speed: [(0.12 + 0.32 * scatter) * motion, (0.38 + 0.8 * scatter) * motion],
    gravity: -0.18, drag: 1.1,
    size: [0.026, 0.05],
    sizeOver: keys([0, 0.3], [0.12, 1], [0.72, 0.82], [1, 0]),
    alphaOver: fade(0.08, 0.3),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.75,
    flow: { strength: 0.18 + 0.22 * scatter, scale: 0.8, scroll: 0.65 },
  });

  // 5. Tumbling dusk flakes: peel off the dissolving front band by band as it climbs the body.
  const totalFlakes = Math.max(1, Math.round(flakes * fx.intensity));
  const bands = 8;
  for (let i = 0; i < bands; i++) {
    const ny = 0.09 + ((i + 0.5) / bands) * 0.8;
    const at = Math.max(0, (sweep * ny) / 1.24 - 0.03);
    const count = Math.round((i + 1) * totalFlakes / bands) - Math.round(i * totalFlakes / bands);
    if (count > 0) {
      const halfW = Math.max(cloakHalf(ny) + 0.04, 0.6) * quadW;
      fx.sprites({
        name: 'flakes', sprite: 'shard', at, emit: Math.max(0.05, sweep * 0.13), count,
        from: { shape: 'box', at: [0, h * ny], w: halfW * 2, h: 0.15 },
        life: [0.5, 0.82],
        speed: [(0.14 + 0.36 * scatter) * motion, (0.42 + 0.95 * scatter) * motion],
        gravity: 1.5, drag: 1.0,
        size: [0.048 * k, 0.095 * k], aspect: [0.75, 1.6], rot: [0, TAU], spin: [-4.5 * motion, 4.5 * motion],
        sizeOver: keys([0, 0.28], [0.12, 1], [0.62, 0.85], [1, 0]), alphaOver: fade(0.05, 0.3),
        color: ['accent', 'primary', 'secondary'], glow: 0.7,
        wobble: { amp: 0.04 * motion, freq: 2.2 },
      });
    }
  }

  // 6. Sound: a soft mirage shimmer, the dry sweep of the dissolve, and a scatter of dusk glints.
  fx.sound('shimmer', { volume: 0.48, pitch: 0.92 });
  fx.sound('sweep', { at: 0.04, volume: 0.3, pitch: 1.15 });
  fx.sound('sparkle', { at: sweep * 0.5, volume: 0.26, pitch: 0.85 });
}

export default defineEffect({
  id: 'arcane.mirage-dusk',
  title: 'Mirage dissolving into grainy dusk',
  category: 'arcane',
  use: 'Place at a character to let a heat-mirage of them waver, dissolve into dusk-colored grain and fade into a grainy dusk glow.',
  find: {
    en: ['mirage dissolves into grainy dusk', 'mirage breaks into dusk grain', 'shimmering figure dissolves', 'dusk grain dissolve', 'heat mirage crumbles to dust'],
    zh: ['海市蜃楼化作暮色颗粒', '幻影溶解成黄昏尘粒', '热浪幻象消散', '暮色沙粒消散'],
  },
  events: ['spell.cast', 'death.enemy', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  extentMax: 3.3,
  center: [0, 1.3],
  kind: 'grains',
  objects: ['figure'],
  elemental: true,
  params: {
    height: { default: 2.35, min: 1.2, max: 3.2, about: 'Height of the standing mirage figure in units, from hem to hood.' },
    width: { default: 0.95, min: 0.55, max: 1.35, about: 'Half-width of the figure at the cloak hem in units.' },
    shimmer: { default: 0.42, min: 0, max: 1, about: 'Strength of the heat-shimmer waver in the outline and bands, 0 for a still mirage.' },
    waves: { default: 5, min: 2, max: 9, about: 'Number of refraction bands rippling up through the mirage.' },
    grit: { default: 16, min: 9, max: 28, about: 'Size of the grain specks the mirage and dusk break into, in cells per unit.' },
    grain: { default: 170, min: 40, max: 320, about: 'Total fine dusk grains shed from the dissolving figure.' },
    flakes: { default: 44, min: 12, max: 96, about: 'Total tumbling dusk flakes peeled off the dissolving front.' },
    scatter: { default: 0.75, min: 0, max: 1.6, about: 'Outward speed of the shed grains and flakes in units per second, 0 for a slow seep.' },
    dusk: { default: 1, min: 0.45, max: 1.5, about: 'Size and reach of the low grainy dusk bank blooming behind the figure.' },
    sweep: { default: 1.35, min: 0.6, max: 1.7, about: 'Seconds the grainy dissolve takes to climb from hem to hood.' },
  },
  variants: {
    twilight: {
      about: 'A deep violet twilight with fine slow dust and only a few larger flakes.',
      colors: ['#b07cff', '#2a1c5e', '#ff9ac6', '#f6e6ff'], speed: 0.82,
      params: { sweep: 1.35, dusk: 1.15, grain: 250, flakes: 24, shimmer: 0.8, scatter: 0.5 },
    },
    goldenDust: {
      about: 'A dry golden dusk: a wide warm glow, a tall broad figure and a thick sand-like scatter of grain.',
      colors: ['#ffb84d', '#7a3b2e', '#ff6a3d', '#fff2c4'], speed: 1.1,
      params: { height: 2.8, width: 1.15, dusk: 1.35, grain: 300, flakes: 78, scatter: 1.35, shimmer: 0.85 },
    },
    quickVanish: {
      about: 'A fast vanish: the mirage peels away in a breath with a thin shimmer and a few flakes.',
      params: { sweep: 0.65, height: 1.9, width: 0.78, dusk: 0.6, grain: 88, flakes: 18, shimmer: 0.3 }, speed: 1.2,
    },
    sandGust: {
      about: 'A tall shivering sand mirage flung wide by a strong gust of dusk grain and flakes.',
      colors: ['#ffd27a', '#8a5a3c', '#ffa25c', '#fff7d6'],
      params: { height: 3.05, width: 1.28, shimmer: 1, waves: 8, grit: 11, grain: 230, flakes: 90, scatter: 1.5, dusk: 0.85, sweep: 1.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
