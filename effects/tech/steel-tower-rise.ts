import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, ShapeSpec } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { steelBase, steelHoop, steelSpire, steelTier } from '../../shapes/steel-tower-rise.ts';

type Params = 'floors' | 'height' | 'base' | 'taper' | 'spire' | 'rise' | 'sparks' | 'dust';

// Total run in seconds: the frame climbs, holds while the crown locks, then dissolves cleanly to nothing.
const D = 3.4;
const FIRST = 0.14;
const SLOT = 0.56;
const SPIRE_RISE = 0.3;
const FADE = 0.62;
const FADE_AT = D - FADE;
// Flat projection of a mesh height on screen (0.866 in the 2D floor view, about 0.904 in the 3D camera):
// camera-facing accents sit at this share of the solid height so they meet the tips on screen.
const VIEW_K = 0.885;

const smooth = (x: number): number => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};

interface TierGeo {
  midY: number; halfW: number; halfH: number; px: number[]; py: number[]; bw: number; bh: number;
}

/** Shared builder for the full and reduced-motion builds, so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { floors, height, base, taper, spire, rise, sparks, dust } = fx.p;
  const soft = fx.look.edge > 0.2;
  const n = Math.min(3, Math.max(2, Math.round(floors)));
  const H = height;
  const SP = spire;
  const towersTop = n * H;
  const topWorld = towersTop + SP;
  const R0 = base;
  const rc = 0.22 * H;
  const padR = R0 + rc + 0.05;
  // A small seeded turn changes the corner legs relative to the viewer; the flat fallback follows it.
  const turn = Math.PI / 4 + fx.rand.range(-0.12, 0.12);

  const grow = (t: number, at: number, span: number): number => {
    const x = clamp01((t - at) / Math.max(0.05, span));
    const g = ease.outCubic(x);
    return calm ? g : g * (1 + 0.05 * Math.sin(Math.PI * clamp01((x - 0.5) / 0.5)));
  };
  // Ending: once the frame has locked and held, the storeys fold back down from the top, cleanly to nothing.
  const RETRACT = 0.24;
  const retractAt = (i: number): number => FADE_AT + 0.08 + (n - 1 - i) * 0.13;
  const shrink = (t: number, at: number, dur: number): number => 1 - smooth((t - at) / dur);

  const floorAt = (i: number): number => FIRST + i * SLOT;
  const lockAt = (i: number): number => floorAt(i) + rise * 0.78;
  const spireAt = floorAt(n - 1) + rise + 0.03;
  const buildEnd = spireAt + SPIRE_RISE;
  const legR = (i: number): number => R0 * (1 - taper * Math.min(i, 2));

  const pulseAt = (t: number): number => {
    let p = 0;
    for (let i = 0; i < n; i++) {
      const dt = t - lockAt(i);
      if (dt >= 0 && dt < 0.6) p = Math.max(p, Math.exp(-dt * 7));
    }
    const dc = t - buildEnd;
    if (dc >= 0 && dc < 0.8) p = Math.max(p, Math.exp(-dc * 5.5));
    return clamp01(calm ? p * 0.75 : p);
  };
  const lockProgress = (t: number): number => {
    let c = 0;
    for (let i = 0; i < n; i++) if (t >= lockAt(i)) c += 1;
    return clamp01(c / n);
  };

  // ---- 1. Ground base plate: snaps open on the floor, sockets light up as storeys lock, fades with the frame.
  fx.shape(steelBase, {
    name: 'base', space: 'ground', at: 0, dur: D,
    size: (u) => {
      const t = u * D;
      const open = ease.outCubic(clamp01(t / 0.26));
      const lift = calm ? 1 : 1 + 0.03 * Math.sin(Math.PI * clamp01((t - 0.16) / 0.2));
      const close = 1 - smooth((t - (D - 0.42)) / 0.34);
      return (padR / 0.9) * (0.3 + 0.7 * open) * lift * close;
    },
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.35 : 0.04,
    alpha: (u) => {
      const t = u * D;
      return t < FADE_AT ? 1 : 1 - ease.in(clamp01((t - FADE_AT) / 0.46));
    },
    p: {
      spin: turn - Math.PI / 4,
      pulse: (u) => pulseAt(u * D),
      lock: (u) => lockProgress(u * D),
    },
  });

  // ---- 2. Completion shock ring on the floor, sent out when the crown locks.
  fx.shape(ring, {
    name: 'flash', space: 'ground', at: buildEnd, dur: 0.62,
    size: (u) => padR * (0.85 + 1.1 * ease.outCubic(u)),
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.6 : 0.2,
    alpha: (u) => (soft ? keys([0, 0], [0.12, 1], [1, 0])(u) : keys([0, 0.2], [0.12, 1], [0.85, 0.5], [1, 0])(u)),
    p: { radius: 0.66, width: (u) => 0.14 * (1 - u) + 0.004, bloom: soft ? 0.9 : 0.15 },
  });

  // ---- 3. Dust kicked out around the base as the storeys land.
  const dustCount = Math.round(dust * fx.intensity);
  if (dustCount >= 1) {
    const puff = (soft ? 0.21 : 0.16) * Math.max(0.8, padR / 0.69);
    fx.field({
      name: 'dust', sprite: 'puff', space: 'ground', at: 0.06, emit: Math.max(0.1, buildEnd - 0.06),
      count: dustCount, life: [0.42, 0.86],
      from: { shape: 'ring', r: padR * 0.92 },
      speed: [0.45, 1.2], drag: 2.6,
      size: [puff * 0.62, puff],
      sizeOver: keys([0, 0.42], [0.3, 1], [1, 0]),
      alpha: soft ? 0.8 : 1,
      alphaOver: soft ? keys([0, 0], [0.1, 0.85], [1, 0]) : 1,
      color: ['secondary', 'primary'],
      glow: soft ? 0.12 : 0.02,
    });
  }

  // ---- 4. Storeys: four legs climb from the floor, then the round girder hoop snaps onto their tops.
  for (let i = 0; i < n; i++) {
    const at = floorAt(i);
    const dur = D - at;
    const R = legR(i);
    const baseZ = i * H;
    const tOf = (u: number): number => at + u * dur;
    const rAt = retractAt(i);
    const colH = (t: number): number => H * grow(t, at, rise) * shrink(t, rAt, RETRACT);
    const geo = (t: number): TierGeo => {
      const h = colH(t);
      if (h < 0.0015) return { midY: 0, halfW: 0, halfH: 0, px: [0, 0, 0, 0], py: [0, 0, 0, 0], bw: 0.02, bh: 0.02 };
      const hh = h;
      const xs: number[] = [0, 0, 0, 0];
      const yOffs: number[] = [0, 0, 0, 0];
      for (let j = 0; j < 4; j++) {
        const ang = turn + j * TAU / 4;
        xs[j] = R * Math.cos(ang);
        yOffs[j] = 0.5 * R * Math.sin(ang);
      }
      const colHW = 0.22 * hh;
      const maxX = Math.max(Math.abs(xs[0] ?? 0), Math.abs(xs[1] ?? 0), Math.abs(xs[2] ?? 0), Math.abs(xs[3] ?? 0));
      const minY = Math.min(yOffs[0] ?? 0, yOffs[1] ?? 0, yOffs[2] ?? 0, yOffs[3] ?? 0);
      const maxY = Math.max(yOffs[0] ?? 0, yOffs[1] ?? 0, yOffs[2] ?? 0, yOffs[3] ?? 0);
      const midY = 0.866 * (baseZ + hh / 2) + (minY + maxY) / 2;
      const halfH = Math.max(0.03, (0.866 * hh / 2 + (maxY - minY) / 2) * 1.1);
      const halfW = Math.max(0.03, (maxX + colHW) * 1.12);
      const bh = Math.max(0.02, Math.min(0.96, (0.866 * hh / 2) / halfH * 0.9));
      const bw = Math.max(0.02, Math.min(0.9, colHW / halfW * 0.84));
      const px: number[] = [0, 0, 0, 0];
      const py: number[] = [0, 0, 0, 0];
      for (let j = 0; j < 4; j++) {
        px[j] = (xs[j] ?? 0) / halfW;
        py[j] = (0.866 * (baseZ + hh / 2) + (yOffs[j] ?? 0) - midY) / halfH;
      }
      return { midY, halfW, halfH, px, py, bw, bh };
    };
    const fallbackSpec: ShapeSpec = {
      pos: (u) => [0, geo(tOf(u)).midY] as const,
      size: [(u) => geo(tOf(u)).halfW, (u) => geo(tOf(u)).halfH] as const,
      color: 'primary', color2: 'secondary', color3: 'core',
      glow: soft ? 0.08 : 0.02,
      alpha: 1,
      p: {
        x0: (u) => geo(tOf(u)).px[0] ?? 0, y0: (u) => geo(tOf(u)).py[0] ?? 0,
        x1: (u) => geo(tOf(u)).px[1] ?? 0, y1: (u) => geo(tOf(u)).py[1] ?? 0,
        x2: (u) => geo(tOf(u)).px[2] ?? 0, y2: (u) => geo(tOf(u)).py[2] ?? 0,
        x3: (u) => geo(tOf(u)).px[3] ?? 0, y3: (u) => geo(tOf(u)).py[3] ?? 0,
        bw: (u) => geo(tOf(u)).bw, bh: (u) => geo(tOf(u)).bh,
      },
    };
    fx.mesh({
      name: 'columns', geometry: 'column', at, dur,
      count: 4, radius: R, rot: turn, variation: 0,
      pos: [0, 0, baseZ],
      size: (u) => colH(tOf(u)),
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.55, emissive: 0.06,
      fallback: { shape: steelTier, spec: fallbackSpec },
    });

    const gAt = lockAt(i);
    const gDur = D - gAt;
    const gT = (u: number): number => gAt + u * gDur;
    const hoop = (R + 1.15 * rc) / 0.92;
    const pop = (u: number): number => grow(gT(u), gAt, 0.2);
    // The girder hoop collapses just ahead of its legs, so it never hangs in the air as the storey folds down.
    const hoopSize = (u: number): number => hoop * pop(u) * shrink(gT(u), rAt - 0.1, 0.18);
    fx.mesh({
      name: 'girders', geometry: 'ring3', at: gAt, dur: gDur,
      pos: [0, 0, (i + 1) * H],
      size: hoopSize,
      color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.7, emissive: 0.14,
      fallback: {
        shape: steelHoop,
        spec: {
          pos: [0, 0.866 * (i + 1) * H] as const,
          size: [(u) => hoopSize(u) / 0.94, (u) => (0.5 * hoopSize(u)) / 0.94] as const,
          color: 'accent', color2: 'secondary', color3: 'core',
          glow: soft ? 0.18 : 0.04,
          alpha: 1,
          p: { radius: 0.86, width: 0.16, bolts: 16 },
        },
      },
    });
  }

  // ---- 5. Crown mast: a tapered spike climbs out of the top storey, with a hot beacon tip.
  const sDur = D - spireAt;
  const tS = (u: number): number => spireAt + u * sDur;
  const spSize = (u: number): number => SP * grow(tS(u), spireAt, SPIRE_RISE) * shrink(tS(u), FADE_AT, 0.2);
  fx.mesh({
    name: 'spire', geometry: 'spikes', at: spireAt, dur: sDur, count: 1,
    pos: [0, 0, towersTop],
    size: spSize,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.85, emissive: 0.38,
    fallback: {
      shape: steelSpire,
      spec: {
        pos: (u) => [0, 0.866 * towersTop + 0.378 * spSize(u)] as const,
        size: [(u) => 0.275 * spSize(u), (u) => 0.512 * spSize(u)] as const,
        color: 'accent', color2: 'primary', color3: 'core',
        glow: soft ? 0.25 : 0.05,
        alpha: 1,
        p: { baseW: 0.78, tipY: 0.93, ring1: -0.4, ring2: 0.12 },
      },
    },
  });

  // ---- 6. Weld sparks: a crown of sparks bursts out from each girder hoop as its storey locks, in the air.
  const sparkCount = Math.round(sparks * fx.intensity);
  if (sparkCount >= 1) {
    const per = Math.max(1, Math.round(sparkCount / n));
    for (let i = 0; i < n; i++) {
      const R = legR(i);
      fx.field({
        name: 'sparks', sprite: 'spark', at: lockAt(i),
        count: per, life: [0.26, 0.56],
        from3d: { shape: 'cone', at: [0, (i + 1) * H - 0.08, 0], r: R + 0.36, h: 0.34 },
        speed: [0.75, 2.1], gravity: 3.2, drag: 0.8,
        size: [0.04, 0.078], aspect: [2.2, 4.2], rot: 'velocity',
        sizeOver: (u) => 1 - u * u,
        alphaOver: soft ? keys([0, 0], [0.05, 1], [0.5, 0.9], [1, 0]) : 1,
        color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.55,
      });
    }
  }

  // ---- 7. Crown burst and glow when the mast locks into place.
  const crownS = Math.max(0.42, SP * 0.95);
  const crownY = VIEW_K * topWorld + 0.02;
  const flare = keys([0, 0.25], [0.16, 1], [1, 0]);
  fx.shape(glow, {
    name: 'flash', at: buildEnd, dur: 0.55, pos: [0, crownY],
    size: (u) => crownS * 1.12 * flare(u),
    color: 'primary', color2: 'core',
    glow: soft ? 1 : 0.35,
    alpha: soft ? keys([0, 0], [0.1, 1], [1, 0]) : 1,
    p: { radius: 0.95, power: 2.2 },
  });
  fx.shape(burst, {
    name: 'flash', at: buildEnd, dur: 0.44, pos: [0, crownY],
    size: [crownS, crownS],
    color: 'accent', color2: 'core',
    glow: soft ? 0.9 : 0.3,
    alpha: keys([0, 0], [0.08, 1], [0.62, 0.85], [1, 0]),
    p: { radius: (u) => 0.24 + 0.72 * ease.outCubic(u), spikes: 8, sharp: 1.45, inner: 0.14, jitter: 0.4 },
  });

  // ---- 8. Lighting, camera feel and the sound of steel locking together.
  fx.light({
    name: 'flash', at: buildEnd, dur: 0.6, pos: [0, crownY * 0.82],
    color: 'accent', intensity: (u) => (calm ? 1.1 : 1.9) * keys([0, 0], [0.12, 1], [1, 0])(u),
    radius: Math.max(1.6, topWorld * 1.25),
  });
  for (let i = 0; i < n; i++) fx.feel({ at: lockAt(i), shake: 0.04 + 0.014 * i });
  fx.feel({ at: buildEnd, shake: calm ? 0.05 : 0.16, zoom: calm ? 0 : 0.025 });

  fx.sound('click', { at: 0.02, volume: 0.5, pitch: 0.82 });
  for (let i = 0; i < n; i++) fx.sound('tick', { at: lockAt(i), volume: 0.42, pitch: 0.86 + 0.16 * i });
  fx.sound('rise', { at: spireAt, volume: 0.4, pitch: 1.0 });
  fx.sound('heavy', { at: buildEnd, volume: 0.62, pitch: 1.08 });
  fx.sound('sparkle', { at: buildEnd + 0.02, volume: 0.32, pitch: 1.22 });
  fx.sound('sweep', { at: FADE_AT, volume: 0.3, pitch: 0.8 });
}

export default defineEffect({
  id: 'tech.steel-tower-rise',
  title: 'Self-building steel tower',
  category: 'tech',
  use: 'Play at a build site on the floor when a steel tower assembles itself, storey by storey, into a finished frame.',
  find: {
    en: ['steel tower builds itself', 'self-building tower', 'rising steel tower', 'steel beams assemble', 'lattice tower rise', 'tower construction', 'scaffold tower grow'],
    zh: ['钢塔自建', '钢铁高塔升起', '钢梁自行组装', '铁塔自动搭建', '塔楼逐层升起'],
  },
  events: ['spawn'],
  timing: 'once', duration: D,
  extent: 2.42, center: [0, 1.35], extentMax: 2.8,
  elemental: true,
  kind: 'growth',
  objects: ['columns', 'girders', 'spire'],
  params: {
    floors: { default: 3, min: 2, max: 3, about: 'Number of storeys in the tower frame; each climbs into place in turn.' },
    height: { default: 0.82, min: 0.6, max: 0.92, about: 'Height of each storey in units.' },
    base: { default: 0.46, min: 0.38, max: 0.56, about: 'Half-width of the tower footprint in units.' },
    taper: { default: 0.05, min: 0, max: 0.08, about: 'How much narrower each upper storey is; 0 for straight sides.' },
    spire: { default: 0.58, min: 0.24, max: 0.85, about: 'Height of the crown mast above the top storey in units.' },
    rise: { default: 0.42, min: 0.28, max: 0.55, about: 'Seconds each storey takes to climb into place.' },
    sparks: { default: 30, min: 0, max: 48, about: 'Welding sparks thrown off at each locked girder; 0 for none.' },
    dust: { default: 10, min: 0, max: 18, about: 'Dust puffs kicked out around the base; 0 for none.' },
  },
  variants: {
    amberFoundry: {
      about: 'A low, broad gantry built fast in amber and furnace gold, showered with extra weld sparks.',
      colors: ['#ffb32b', '#8f3508', '#ff6a1f', '#fff3c4'],
      params: { height: 0.7, base: 0.52, taper: 0.02, spire: 0.36, rise: 0.33, sparks: 36, dust: 14 },
    },
    needleSpire: {
      about: 'A tall slender observation mast in ice blue with a high crown needle and only a few sparks.',
      colors: ['#4aa8ff', '#1b3f7a', '#9be8ff', '#f4fdff'],
      params: { height: 0.9, base: 0.4, taper: 0.08, spire: 0.82, rise: 0.48, sparks: 16, dust: 6 },
    },
    quickScaffold: {
      about: 'A short two-storey scaffold thrown up quickly in plain steel grey with no welding sparks.',
      colors: ['#9aa6b5', '#4a5563', '#7fd6ff', '#ffffff'],
      speed: 1.3,
      params: { floors: 2, height: 0.74, base: 0.5, taper: 0, spire: 0.3, rise: 0.3, sparks: 0, dust: 6 },
    },
    nightBeacon: {
      about: 'A dark violet and magenta signal tower raised slowly so its crown flare reads as the star.',
      colors: ['#a15cff', '#2f1466', '#ff4fd8', '#ffe6ff'],
      params: { height: 0.86, base: 0.44, taper: 0.06, spire: 0.72, rise: 0.52, sparks: 28, dust: 8 },
      parts: { base: { colors: '#6a32e0' } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
