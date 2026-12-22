import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { castFace, castSurface } from '../../shapes/rebar-concrete-fill.ts';

const LIFT = 1.86;
const AWAY = (2 - Math.sqrt(3)) * LIFT;
const FOOT_Y = -0.845;
const CAP_Y = 0.72;
const LIFTS = 8;

function rectOutline(hw: number, y0: number, y1: number): readonly Vec2[] {
  return [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]];
}

function hash21(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export default defineEffect({
  id: 'liquid.rebar-concrete-fill',
  title: 'Concrete rising around rebar',
  category: 'liquid',
  kind: 'liquid',
  objects: ['cage'],
  use: 'Centre on a construction bay as a bottom-up concrete pour buries the steel cage and levels off at the cap.',
  find: {
    en: ['rising concrete covers rebar cage', 'wet cement filling steel lattice', 'cast reinforced concrete column', 'pour around reinforcing bars', 'concrete encases steel mesh'],
    zh: ['混凝土上升淹没钢筋笼', '水泥浇筑', '钢筋混凝土柱', '湿混凝土包裹钢筋网', '从底部灌浆'],
  },
  events: ['level.complete'],
  timing: 'once', duration: 2.8, center: [0, LIFT], extent: 2.2, extentMax: 2.85,
  params: {
    radius: { default: 2.2, min: 1.45, max: 2.85, about: 'Half-size of the casting area in world units.' },
    span: { default: 0.56, min: 0.35, max: 0.77, about: 'Half-width of the front face relative to the casting area.' },
    bars: { default: 5, min: 3, max: 7, about: 'Number of ribbed uprights across each face of the cage.' },
    ties: { default: 6, min: 3, max: 8, about: 'Number of horizontal hoops binding the two faces.' },
    gauge: { default: 0.025, min: 0.017, max: 0.034, about: 'Radius of the front steel bars relative to the casting area.' },
    pour: { default: 1.72, min: 1.15, max: 2, about: 'Seconds for the mix to climb from the footing to the cap.' },
    swell: { default: 0.043, min: 0.012, max: 0.082, about: 'Height of the uneven advancing slurry edge.' },
    grain: { default: 19, min: 10, max: 30, about: 'Aggregate cells per radius of the exposed concrete face.' },
  },
  variants: {
    bridgePier: { about: 'A broad, densely tied bridge pier fills slowly with coarse grey concrete.',
      colors: ['#9ca6ad', '#354458', '#dee1d9', '#f2f7ff'], params: { span: 0.76, bars: 7, ties: 8, grain: 12, pour: 2 } },
    fencePost: { about: 'A narrow post with three heavy rods fills quickly with sandy mortar.',
      colors: ['#c99d71', '#633f32', '#ffe6b9'], params: { span: 0.36, bars: 3, gauge: 0.033, ties: 4, pour: 1.2 }, scale: 0.83 },
    selfLevelling: { about: 'Fine grout settles into a smooth, nearly flat cap around thin steel.',
      colors: ['#95b8bb', '#475766', '#e3f5f3'], params: { swell: 0.012, grain: 30, gauge: 0.017, ties: 3, pour: 1.46 } },
  },
  build(fx) {
    const { radius, span, bars, ties, gauge, pour, swell, grain } = fx.p as Record<
      'radius' | 'span' | 'bars' | 'ties' | 'gauge' | 'pour' | 'swell' | 'grain', number>;
    const phase = fx.rand.angle();
    const seed = fx.rand.range(1, 26);
    const barCount = Math.round(bars);
    const tieCount = Math.round(ties);
    const fullScale = radius * Math.sqrt(fx.intensity);
    const progressAt = (t: number) => clamp01((t - 0.22) / pour);
    const levelAt = (t: number) => -0.77 + 1.54 * (0.66 * progressAt(t) + 0.34 * ease.smooth(progressAt(t)));
    const phaseAt = (t: number) => phase + progressAt(t) * (fx.reduced ? 1 : 12);
    const waveAt = (t: number) => swell * (fx.reduced ? 0.15 : 1) * Math.sin(Math.PI * progressAt(t));
    const introAt = (t: number) => 0.25 + 0.75 * ease.outCubic(clamp01(t / 0.2));
    const outroAt = (t: number) => 1 - ease.smooth(clamp01((t - 2.38) / 0.35));
    const sizeAt = (t: number) => fullScale * introAt(t) * outroAt(t);
    const time = (u: number) => u * fx.duration;
    const size = (u: number) => sizeAt(time(u));
    const crestAt = (x: number, t: number) => {
      const ph = phaseAt(t), wv = waveAt(t);
      return levelAt(t) - 0.075 + wv * (Math.sin(x * 8 + ph) + 0.46 * Math.sin(16 * x - ph * 1.3));
    };
    const timeForLevel = (target: number) => {
      let lo = 0.22, hi = 0.22 + pour;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) * 0.5;
        if (levelAt(mid) - 0.075 < target) lo = mid; else hi = mid;
      }
      return hi;
    };

    const planeZ = -AWAY;
    const halfZ = Math.min(0.46, span * 0.72);
    const cageHalfZ = Math.max(0.12, halfZ - 0.065);
    const halfSpan = span - 0.084;
    const pitch = (2 * halfSpan) / (barCount - 1);
    const stepY = 1.19 / (tieCount - 1);
    const rodW = (t: number) => gauge * 2.08 * sizeAt(t);
    const wireW = (t: number) => gauge * 1.56 * sizeAt(t);
    const rearW = (t: number) => gauge * 1.62 * sizeAt(t);
    const facePos = (u: number): Vec3 => [0, LIFT, planeZ + (halfZ + 0.008) * size(u)];
    const shared = {
      span, seed, oblique: 0,
      level: (u: number) => levelAt(time(u)),
      phase: (u: number) => phaseAt(time(u)),
      wave: (u: number) => waveAt(time(u)),
    };
    const concreteFallback = {
      shape: castFace,
      spec: {
        size, dur: fx.duration, glow: 0, color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
        p: { ...shared, grain, mineral: fx.recoloured('concrete') ? 0 : 0.78 },
      },
    };

    // 1. Rear steel rods, back horizontal ties, and side connecting ties (batched into one ribbon item).
    const cageEnd = 0.22 + pour;
    for (let i = 0; i < barCount; i++) {
      const x = -halfSpan + i * pitch;
      const topY = 0.59 + 0.038 * hash21(i + seed, 0.84);
      fx.ribbon({
        name: 'cage', dur: cageEnd, segments: 1,
        path: (s, u) => {
          const t = u * cageEnd, sc = sizeAt(t);
          const yBot = Math.max(-0.82, crestAt(x, t) - 0.02);
          const y = Math.min(topY, yBot) + (topY - Math.min(topY, yBot)) * s;
          return [x * sc, LIFT + y * sc, planeZ - cageHalfZ * sc];
        },
        width: u => rearW(u * cageEnd),
        taper: () => 1,
        color: 'secondary', glow: 0,
        alpha: u => {
          const t = u * cageEnd;
          const yBot = crestAt(x, t) - 0.02;
          return 0.72 * clamp01((topY - yBot) / 0.04) * outroAt(t);
        },
      });
    }
    for (let j = 0; j < tieCount; j++) {
      const tieY = -0.7 + j * stepY;
      // Back tie
      fx.ribbon({
        name: 'cage', dur: cageEnd, segments: 1,
        path: (s, u) => {
          const sc = sizeAt(u * cageEnd);
          const x = (-halfSpan - gauge) + 2 * (halfSpan + gauge) * s;
          return [x * sc, LIFT + tieY * sc, planeZ - cageHalfZ * sc];
        },
        width: u => wireW(u * cageEnd) * 0.84,
        taper: () => 1,
        color: 'secondary', glow: 0,
        alpha: u => {
          const t = u * cageEnd;
          return 0.8 * clamp01((tieY - (levelAt(t) - 0.12)) / 0.05) * outroAt(t);
        },
      });
      // Left and right depth ties connecting rear face to front face in 3D.
      for (const side of [-1, 1]) {
        const sx = side * (halfSpan + gauge * 0.4);
        fx.ribbon({
          name: 'cage', dur: cageEnd, segments: 1,
          path: (s, u) => {
            const sc = sizeAt(u * cageEnd);
            const z = -cageHalfZ + 2 * cageHalfZ * s;
            return [sx * sc, LIFT + tieY * sc, planeZ + z * sc];
          },
          width: u => wireW(u * cageEnd) * 0.86,
          taper: () => 1,
          color: 'secondary', glow: 0,
          alpha: u => {
            const t = u * cageEnd;
            return 0.85 * clamp01((tieY - (levelAt(t) - 0.12)) / 0.05) * outroAt(t);
          },
        });
      }
    }

    // 2. Solid 3D concrete column built from rising lift slabs, handing off to one full-height block at cap.
    const slabStep = (CAP_Y - FOOT_Y) / LIFTS;
    const hw = span * 0.985;
    for (let k = 0; k < LIFTS; k++) {
      const y0 = FOOT_Y + k * slabStep - (k === 0 ? 0 : 0.012);
      const y1 = FOOT_Y + (k + 1) * slabStep + (k === LIFTS - 1 ? 0 : 0.012);
      const midY = (y0 + y1) * 0.5;
      const halfH = (y1 - y0) * 0.5;
      const gl2Top = 0.866 * y1;
      const trig = Math.min(CAP_Y - 0.02, Math.max(y1, gl2Top) + swell * 0.5 + 0.02);
      const at = Math.min(cageEnd - 0.05, timeForLevel(trig));
      const dur = Math.max(0.05, cageEnd - at);
      fx.mesh({
        name: 'concrete', at, dur,
        geometry: { kind: 'extrude' as const, depth: 2 * halfZ, bevel: 0.008, outline: rectOutline(hw, -halfH, halfH) },
        pos: [0, AWAY, LIFT + midY * fullScale],
        size: u => sizeAt(at + u * dur),
        variation: 0, rot: 0, color: 'primary', color2: 'secondary', color3: 'accent',
        emissive: 0, rim: 0.16,
        fallback: concreteFallback,
      });
    }
    const fullDur = Math.max(0.1, fx.duration - cageEnd);
    fx.mesh({
      name: 'concrete', at: cageEnd, dur: fullDur,
      geometry: { kind: 'extrude' as const, depth: 2 * halfZ, bevel: 0.008, outline: rectOutline(hw, FOOT_Y, CAP_Y) },
      pos: [0, AWAY, LIFT],
      size: u => sizeAt(cageEnd + u * fullDur),
      variation: 0, rot: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      emissive: 0, rim: 0.16,
      fallback: concreteFallback,
    });

    // 3. Opaque aggregate front concrete face covering the front face cleanly (glow: 0 prevents bleed-through).
    const layer = { pos: facePos, facing: 'upright' as const, size, dur: fx.duration, glow: 0 };
    fx.shape(castFace, {
      ...layer, name: 'concrete', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...shared, grain, mineral: fx.recoloured('concrete') ? 0 : 0.78 },
    });

    // 4. Shimmering wet slurry streaks across the depth of the rising pour top (tucked inside castSurface in 2D).
    for (const frac of [-0.45, 0, 0.45]) {
      fx.ribbon({
        name: 'slurry', dur: fx.duration, segments: 12,
        path: (s, u) => {
          const t = time(u), sc = sizeAt(t);
          const x = (-span * 0.92) + 2 * (span * 0.92) * s;
          return [x * sc, LIFT + (crestAt(x, t) + 0.022) * sc, planeZ + frac * halfZ * 0.9 * sc];
        },
        width: u => (0.042 + 0.02 * Math.sin(u * Math.PI)) * size(u),
        taper: s => Math.sin(s * Math.PI) * 0.7 + 0.3,
        color: 'core', glow: 0,
        alpha: u => {
          const t = time(u);
          return (frac === 0 ? 0.52 : 0.32) * clamp01((levelAt(t) + 0.76) / 0.08) * outroAt(t);
        },
      });
    }
    fx.shape(castSurface, {
      ...layer, name: 'slurry', color: 'accent', color2: 'primary', color3: 'core',
      p: { ...shared, mineral: fx.recoloured('slurry') ? 0 : 0.58 },
    });

    // 5. Front steel rods and horizontal ties, clipped cleanly where the rising concrete buries them.
    for (let i = 0; i < barCount; i++) {
      const x = -halfSpan + i * pitch;
      const topY = 0.59 + 0.038 * hash21(i + seed, 0.16);
      fx.ribbon({
        name: 'cage', dur: cageEnd, segments: 1,
        path: (s, u) => {
          const t = u * cageEnd, sc = sizeAt(t);
          const yBot = Math.max(-0.82, crestAt(x, t) - 0.015);
          const y = Math.min(topY, yBot) + (topY - Math.min(topY, yBot)) * s;
          return [x * sc, LIFT + y * sc, planeZ + cageHalfZ * sc];
        },
        width: u => rodW(u * cageEnd),
        taper: () => 1,
        color: 'secondary', glow: 0,
        alpha: u => {
          const t = u * cageEnd;
          const yBot = crestAt(x, t) - 0.015;
          return clamp01((topY - yBot) / 0.04) * outroAt(t);
        },
      });
    }
    for (let j = 0; j < tieCount; j++) {
      const tieY = -0.7 + j * stepY;
      fx.ribbon({
        name: 'cage', dur: cageEnd, segments: 1,
        path: (s, u) => {
          const sc = sizeAt(u * cageEnd);
          const x = (-halfSpan - gauge) + 2 * (halfSpan + gauge) * s;
          return [x * sc, LIFT + tieY * sc, planeZ + cageHalfZ * sc];
        },
        width: u => wireW(u * cageEnd),
        taper: () => 1,
        color: 'secondary', glow: 0,
        alpha: u => {
          const t = u * cageEnd;
          return clamp01((tieY - (levelAt(t) - 0.1)) / 0.05) * outroAt(t);
        },
      });
    }
    fx.sound('whoosh', { at: 0.22, pitch: 0.52, volume: 0.32 });
    fx.sound('hit', { at: 0.22 + pour, pitch: 0.58, volume: 0.16 });
    fx.signal('filled', 0.22 + pour);
  },
});
