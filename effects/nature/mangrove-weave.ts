import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';

/** Whole play in seconds: 54 drawings in toon, 43 in pixel. */
const DUR = 3.6;
/** Share of the play at which the flood surge strikes the woven roots. */
const IMPACT = 0.56;
/** Share of the play at which the roots start sinking back into the mud; they are gone by 0.93. */
const RETRACT = 0.82;
/** Angle the breaking wave curl sweeps through. */
const CURL = 0.62 * Math.PI;

export default defineEffect({
  id: 'nature.mangrove-weave',
  title: 'Mangrove roots woven flood barrier',
  category: 'nature',
  use: 'Place at the mud line of a shore or dyke when a living fence of mangrove roots weaves itself up and a flood surge breaks against it.',
  find: {
    en: ['mangrove roots weave flood barrier', 'woven mangrove root fence', 'interlacing prop roots blocking a wave', 'living root flood barrier', 'mangrove roots holding back water', 'woven root barricade'],
    zh: ['红树林根系编织防洪屏障', '红树根交织成堤', '编织根系挡潮水', '根墙挡浪', '红树林防洪'],
  },
  events: ['spawn', 'water.splash'],
  timing: 'once',
  duration: DUR,
  center: [0, 1.2],
  extent: 2.45,
  extentMax: 2.85,
  kind: 'growth',
  objects: [],
  params: {
    span: { default: 1.85, min: 1.3, max: 2.25, about: 'Half the width of the woven fence along the shore.' },
    height: { default: 2.55, min: 1.9, max: 3.1, about: 'Height of the upright prop roots above the mud.' },
    stakes: { default: 5, min: 3, max: 6, about: 'Number of upright prop roots in the fence.' },
    rows: { default: 3, min: 2, max: 4, about: 'Number of horizontal weaver roots crossing the uprights.' },
    thick: { default: 1, min: 0.7, max: 1.5, about: 'Thickness of every root in the weave.' },
    swell: { default: 1, min: 0.6, max: 1.4, about: 'Size of the flood surge, its curl, pool and wash.' },
    spray: { default: 130, min: 40, max: 190, about: 'Number of spray droplets thrown off the barrier.' },
    grow: { default: 0.46, min: 0.32, max: 0.56, about: 'Share of the play spent weaving the roots up before the surge breaks.' },
  },
  variants: {
    springTide: { about: 'A gentle tide: a low, open fence of pale roots weaves up while a small swell laps at its feet.',
      colors: ['#7fc9a8', '#24594f', '#d5f6df', '#f2fff8'],
      params: { span: 1.55, height: 2.05, stakes: 4, rows: 2, thick: 0.8, swell: 0.68, spray: 55, grow: 0.38 } },
    stormSurge: { about: 'A storm surge: a tall, thick wall of dark roots takes the full force of a towering wave and a burst of spray.',
      colors: ['#8a6a3c', '#2e2a22', '#7fd8e8', '#f5fdff'],
      params: { span: 2.05, height: 2.95, stakes: 6, rows: 4, thick: 1.35, swell: 1.35, spray: 180, grow: 0.42 }, speed: 0.96 },
    quickKnot: { about: 'A quick, tight weave of narrow roots that snaps up just before a modest wave strikes.',
      params: { span: 1.35, height: 2.2, stakes: 6, rows: 4, thick: 0.85, swell: 0.82, spray: 80, grow: 0.32 }, speed: 1.12 },
  },
  build(fx) {
    const { span, height, stakes, rows, thick, swell, spray, grow } = fx.p as Record<
      'span' | 'height' | 'stakes' | 'rows' | 'thick' | 'swell' | 'spray' | 'grow', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(stakes));
    const nr = Math.max(2, Math.round(rows));
    const still = fx.reduced;
    const spacing = (2 * span) / (n - 1);
    const girth = thick * k;
    // Over-under depth of the weavers in the ground/view plane, so the 45 degree view reads the weave.
    const zAmp = 0.20 + 0.10 * thick;
    const zArc = (x: number): number => 0.22 * (1 - (x / span) ** 2) - 0.11;
    const retract = (u: number): number => 1 - ease.smooth(clamp01((u - RETRACT) / 0.11));
    const pressure = (u: number): number => ease.smooth(clamp01((u - 0.23) / 0.33)) * (1 - ease.smooth(clamp01((u - 0.60) / 0.24)));
    const shiver = (u: number): number => {
      if (still) return 0;
      const win = ease.smooth(clamp01((u - 0.53) / 0.035)) * (1 - ease.smooth(clamp01((u - 0.64) / 0.16)));
      return 0.022 * Math.sin(TAU * 9 * (u - IMPACT)) * win;
    };

    // ---- tidal mud under the fence, a contact mark that shrinks back with the roots
    const bed = (u: number): number => ease.smooth(clamp01(u / 0.11)) * retract(u);
    fx.shape(disc, {
      name: 'mud', space: 'ground', pos: [0, 0.04], size: [u => (span * 1.04 + 0.12) * bed(u), u => 0.30 * bed(u)],
      color: 'secondary', color2: 'secondary', glow: 0, alpha: 0.85, p: { radius: 0.93, hole: -0.1, bloom: 0.25 },
    });

    // ---- upright prop roots: each arches out of the mud, bows outward and thins toward its tip
    for (let i = 0; i < n; i++) {
      const side = n > 1 ? (i * 2) / (n - 1) - 1 : 0;
      const xi = -span + spacing * i;
      const h = height * (1 - 0.12 * side * side) * fx.rand.range(0.88, 1.06);
      const baseDx = ((side < 0 ? -1 : 1) * 0.16 + fx.rand.range(-0.05, 0.05)) * (0.6 + 0.4 * girth);
      const bendPhase = fx.rand.range(0, TAU);
      const zOff = ((i % 2 === 0 ? 1 : -1) * 0.055) * (0.6 + 0.4 * girth);
      const delay = grow * (0.02 + 0.05 * fx.rand.range(0, 1));
      const spanGrow = grow * (0.42 + 0.08 * fx.rand.range(0, 1));
      const head = (u: number): number => ease.outCubic(clamp01((u - delay) / spanGrow)) * retract(u);
      const path = (s: number, u: number): Vec3 => {
        const bend = pressure(u) * 0.065 + shiver(u) * Math.sin(5 * s + bendPhase);
        const x = xi + baseDx * (1 - 1.6 * s + 0.5 * Math.sin(Math.PI * s))
          + side * 0.10 * s * s + 0.065 * Math.sin(4.2 * s + bendPhase) * (1 - 0.4 * s) + bend * s * s;
        const y = h * s ** 0.94;
        const z = zArc(xi) + zOff + 0.16 * (1 - s) + 0.05 * Math.sin(4.4 * s + bendPhase + 1.3) * (1 - 0.5 * s);
        return [x, y, z];
      };
      const w0 = girth * fx.rand.range(0.38, 0.46);
      fx.ribbon({
        name: 'stakes', segments: 14, head, path,
        width: (u) => w0 * (0.55 + 0.45 * retract(u)),
        taper: (s) => (1 - 0.66 * s) * (1 + 0.10 * Math.sin(11 * s + bendPhase))
          * (1 + 0.18 * Math.exp(-(((s - 0.25) / 0.055) ** 2))),
        color: ['secondary', 'primary'], glow: 0.12,
      });
    }

    // ---- horizontal weavers: each row passes in front of one upright and behind the next, growing across
    for (let r = 0; r < nr; r++) {
      const lane = nr > 1 ? r / (nr - 1) : 0.5;
      const y0 = height * (0.25 + 0.50 * lane);
      const wPhase = fx.rand.range(0, TAU);
      const zig = (r % 2) * Math.PI;
      const delay = grow * (0.30 + 0.16 * lane);
      const spanGrow = grow * 0.52;
      const head = (u: number): number => ease.out(clamp01((u - delay) / spanGrow)) * retract(u);
      const knot = (s: number): number => {
        let b = 0;
        for (let i = 0; i < n; i++) {
          const sk = (spacing * i + 0.12) / (2 * span + 0.24);
          b += Math.exp(-(((s - sk) / 0.038) ** 2));
        }
        return 1 + 0.26 * b;
      };
      const path = (s: number, u: number): Vec3 => {
        const x = -span - 0.12 + (2 * span + 0.24) * s + pressure(u) * 0.045 * s;
        const y = y0 - 0.035 * Math.sin(Math.PI * s)
          + 0.05 * Math.sin(TAU * 1.5 * s + wPhase) * (1 - 0.4 * pressure(u))
          + pressure(u) * 0.04 * Math.sin(TAU * 2.2 * s + wPhase - 9 * u)
          + shiver(u) * 0.6 * Math.sin(TAU * s + wPhase);
        const z = zArc(x) + zAmp * Math.cos((Math.PI * (x + span)) / spacing + zig) + 0.035 * Math.sin(TAU * s + wPhase);
        return [x, y, z];
      };
      fx.ribbon({
        name: 'weave', segments: 34, head, path,
        width: (u) => girth * 0.30 * (0.55 + 0.45 * retract(u)),
        taper: (s) => (0.50 + 0.55 * Math.sin(Math.PI * (0.05 + 0.9 * s))) * knot(s) * (1 + 0.05 * Math.sin(18 * s + wPhase)),
        color: ['secondary', 'primary'], glow: 0.12,
      });
    }

    // ---- the flood surge: a breaking curl that swells from the left, slams into the weave and drains
    const xHit = -span * 0.12;
    const reach = 1.10 + 0.50 * swell;
    const crest = (0.62 * height + 0.35) * swell;
    const rise = (u: number): number => ease.smooth(clamp01((u - 0.25) / (IMPACT - 0.25)));
    const broke = (u: number): number => ease.smooth(clamp01((u - IMPACT) / 0.14));
    const drain = (u: number): number => 1 - ease.smooth(clamp01((u - 0.66) / 0.20));
    const waveH = (u: number): number => crest * (0.16 + 0.84 * rise(u)) * (1 - 0.70 * broke(u)) * drain(u);
    const waveX0 = (u: number): number => xHit - reach - 0.18 * swell * (1 - rise(u)) + 0.22 * swell * broke(u);
    const surgeHead = (u: number): number => rise(u) * (1 - ease.smooth(clamp01((u - 0.73) / 0.13)));
    const wavePath = (s: number, u: number): Vec3 => {
      const th = CURL * s;
      const x = waveX0(u) + reach * (Math.sin(th) / Math.sin(CURL)) + 0.025 * Math.sin(9 * s + 6 * u) * rise(u);
      const y = waveH(u) * (1 - Math.cos(th)) / (1 - Math.cos(CURL));
      const z = 0.06 + 0.55 * swell * (1 - 0.58 * s) + 0.03 * Math.sin(5 * s + 4 * u);
      return [x, y, z];
    };
    const bodyW = (u: number): number => (0.62 + 0.38 * swell) * k * rise(u) * (1 - 0.82 * broke(u)) * drain(u);
    fx.ribbon({
      name: 'surge', segments: 22, head: surgeHead, path: wavePath, width: bodyW,
      taper: (s) => 0.50 + 0.60 * Math.sin(Math.PI * (0.10 + 0.78 * s)),
      color: ['secondary', 'accent', 'core'], glow: 0.3,
    });
    const foamPath = (s: number, u: number): Vec3 => {
      const q = 0.58 + 0.42 * s;
      const th = CURL * q;
      const x = waveX0(u) + reach * (Math.sin(th) / Math.sin(CURL)) + 0.025 * Math.sin(9 * q + 6 * u) * rise(u)
        - 0.045 * swell * (1 - 0.5 * s) + 0.16 * swell * broke(u) * s;
      const y = waveH(u) * (1 - Math.cos(th)) / (1 - Math.cos(CURL))
        + 0.07 * swell * (1 - 0.35 * s) * rise(u) + 0.13 * swell * broke(u) * s;
      const z = 0.03 + 0.55 * swell * (1 - 0.58 * q);
      return [x, y, z];
    };
    const foamW = (u: number): number => (0.17 + 0.12 * swell) * k * rise(u) * (1 - 0.5 * broke(u)) * drain(u);
    fx.ribbon({
      name: 'surge', segments: 16, head: surgeHead, path: foamPath, width: foamW,
      taper: (s) => 0.34 + 0.66 * Math.sin(Math.PI * s) ** 0.6,
      color: ['accent', 'core'], glow: 0.55,
    });

    // ---- flood water pooling on the floor, and the wash ring where the surge breaks on the mud
    const poolEnv = (u: number): number => ease.smooth(clamp01((u - 0.24) / 0.32)) * (1 - ease.smooth(clamp01((u - 0.64) / 0.24)));
    fx.shape(disc, {
      name: 'flood', space: 'ground', pos: [0, 0.05],
      size: [u => (span * 0.95 + 0.28 * swell) * poolEnv(u), u => (0.14 + 0.26 * swell) * poolEnv(u)],
      color: 'accent', color2: 'secondary', glow: 0.2, alpha: 0.65,
      p: { radius: 0.9, hole: -0.1, bloom: 0.35 },
    });
    const ripP = (u: number): number => clamp01((u - (IMPACT - 0.02)) / 0.29);
    const ripA = (u: number): number => {
      const p = ripP(u);
      return p <= 0 || p >= 1 ? 0 : 0.9 * Math.min(1, p * 10) * (1 - p) ** 1.4;
    };
    fx.shape(ring, {
      name: 'flood', space: 'ground', pos: [xHit * 0.5, 0.12],
      size: u => 0.34 + 1.10 * swell * ripP(u),
      color: 'accent', color2: 'core', glow: 0.35, alpha: ripA,
      p: { radius: 0.74, width: u => 0.16 * (1 - 0.45 * ripP(u)), bloom: 0.8 },
    });

    // ---- spray flung off the roots as the surge breaks, spread through the depth of the weave
    fx.field({
      name: 'spray', sprite: 'drop', count: Math.max(1, Math.round(spray * fx.intensity)),
      at: 0.49 * DUR, emit: 0.78, life: [0.32, 0.70],
      from3d: { shape: 'box', at: [-span * 0.15, height * 0.55, 0.22], w: span * 1.45, h: height * 0.55, d: 0.5 },
      speed: still ? [0.5, 1.6] : [0.85, 2.5], gravity: 7, drag: 1.15, dragZ: 1.25,
      size: [0.045, 0.095], aspect: [1, 1.9], spin: [-4, 4],
      sizeOver: (u) => 1 - ease.smooth(clamp01((u - 0.35) / 0.65)),
      color: ['core', 'accent', 'primary'], glow: 0.55,
    });

    fx.feel({ at: IMPACT * DUR, shake: 0.22, zoom: 0.08 });
    fx.sound('rise', { volume: 0.32 });
    fx.sound('splash', { at: IMPACT * DUR, volume: 0.5, pitch: 0.86 });
  },
});
