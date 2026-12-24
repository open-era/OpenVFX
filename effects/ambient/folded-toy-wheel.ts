import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { foldedHub, foldedPool, foldedRays, foldedVanes } from '../../shapes/folded-toy-wheel.ts';

type WheelParam = 'wheelSize' | 'vanes' | 'turns' | 'spinUp' | 'fold' | 'halo' | 'motes' | 'swirl';

/** Seconds the play lasts. */
const D = 2.6;
/** Height of the axle above the floor, in effect units. */
const HUB_Y = 1.06;
/** The painted vane shape draws the wheel radius 1 as this share of its quad half-size (the rest is ink margin). */
const WHEEL_FRAC = 0.9;
/** As WHEEL_FRAC, for the hub's painted shape. */
const HUB_FRAC = 0.78;
/** Hub button radius in wheel radii; also matches the hub solid. */
const HUB_R = 0.2;

/** The little turned stick the wheel is pinned to: a flared foot, a slender shaft and a collar at the axle. */
const STICK_SOLID = {
  kind: 'lathe' as const,
  segments: 14,
  profile: [
    [0, 0], [0.085, 0.015], [0.085, 0.055], [0.052, 0.12], [0.042, 0.55], [0.04, 0.92],
    [0.07, 0.96], [0.07, 0.995], [0, 1],
  ] as readonly (readonly [number, number])[],
};

/** Local wheel axes: right, away, up. Hub at the origin, the wheel radius 1 in the right-up plane; the fold
 *  pushes each ridge toward the viewer (negative away) and lets the rim corners trail behind it. Each vane is two
 *  facets folded along the ridge from the hub corner to the ridge tip, exactly the outline the painted shape draws. */
function vanesSolid(vanes: number, fold: number, parity: 0 | 1): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const step = TAU / vanes;
  const at = (r: number, a: number, away: number): number => {
    const i = positions.length / 3;
    positions.push(Math.cos(a) * r, away, Math.sin(a) * r);
    return i;
  };
  for (let v = parity; v < vanes; v += 2) {
    const a0 = v * step;
    const hub = at(0.17, a0 + 0.02 * step, -0.16 * fold);
    const corner = at(0.94, a0 + 0.16 * step, 0.42 * fold);
    const ridge = at(1.0, a0 + 0.6 * step, -fold);
    const tail = at(0.72, a0 + 0.98 * step, 0.16 * fold);
    indices.push(hub, corner, ridge, hub, ridge, tail);
  }
  return { kind: 'custom', positions, indices };
}

/** The round hub button and its pin, turned about the axle (local away axis). */
function hubSolid(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const n = 10;
  const positions: number[] = [];
  const indices: number[] = [];
  const backY = 0.06;
  const frontY = -0.14;
  const apexY = -0.2;
  const backCentre = positions.length / 3;
  positions.push(0, backY, 0);
  const backRing: number[] = [];
  const frontRing: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    backRing.push(positions.length / 3);
    positions.push(HUB_R * c, backY, HUB_R * s);
    frontRing.push(positions.length / 3);
    positions.push(0.155 * c, frontY, 0.155 * s);
  }
  const apex = positions.length / 3;
  positions.push(0, apexY, 0);
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(backCentre, backRing[i]!, backRing[j]!);
    indices.push(backRing[i]!, frontRing[i]!, frontRing[j]!, backRing[i]!, frontRing[j]!, backRing[j]!);
    indices.push(apex, frontRing[i]!, frontRing[j]!);
  }
  return { kind: 'custom', positions, indices };
}

/** Shared builder for the normal and reduced-motion plays: calm turns the wheel slowly and softly. */
function make(fx: Fx<WheelParam>, calm: boolean): void {
  const { wheelSize, vanes, turns, spinUp, fold, halo, motes, swirl } = fx.p as Record<WheelParam, number>;
  const k = Math.sqrt(fx.intensity);
  const R = wheelSize * k;
  const n = Math.max(3, Math.round(vanes));
  const soft = fx.look.solid <= 0;
  const phase = fx.rand.range(0, TAU);
  const foldK = fold * fx.rand.range(0.92, 1.08);
  const turnsEff = turns * (calm ? 0.18 : 1);
  const spinFrac = Math.max(0.08, Math.min(0.85, spinUp / D));
  // Integral of a smooth spin-up: speed eases from rest to full over spinFrac, then holds.
  const gEnd = 0.5 + (1 - spinFrac) / spinFrac;
  const prog = (u: number): number => {
    const x = clamp01(u);
    return x < spinFrac
      ? (x ** 3) / (spinFrac ** 3) - 0.5 * (x ** 4) / (spinFrac ** 4)
      : 0.5 + (x - spinFrac) / spinFrac;
  };
  const angleAt = (u: number): number => phase + (TAU * turnsEff * prog(u)) / gEnd;
  // The glow kindles after the wheel starts, flares once at its height, then everything shrinks away cleanly.
  const openAt = (u: number): number => ease.outCubic(clamp01((u - 0.1) / 0.46));
  const closeAt = (u: number): number => 1 - ease.smooth(clamp01((u - 0.84) / 0.125));
  const glowAt = (u: number): number => openAt(u) * closeAt(u);
  const vanishAt = (u: number): number => 1 - ease.smooth(clamp01((u - 0.83) / 0.14));
  const flareAt = keys([0, 0], [0.56, 0], [0.7, 1], [0.86, 0], [1, 0]);
  const haloR = R * halo;
  const poolR = haloR * 0.9;
  const ringR = haloR * 1.0;
  const raysR = haloR * 1.08;
  const hubMesh: Vec3 = [0, 0, HUB_Y];
  const hubView: Vec3 = [0, HUB_Y, 0];

  // ---- 1. The pool of light the wheel throws on the floor, with folded wedges that turn with it.
  fx.shape(foldedPool, {
    name: 'pool', space: 'ground', pos: [0, 0],
    size: (u) => poolR * openAt(u) * (1 + 0.08 * flareAt(u)) * vanishAt(u),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.5,
    p: { rays: n, angle: angleAt, glow: glowAt, spread: 0.94 },
  });
  // Two soft ripples of coloured light running out across the floor as the wheel spins up.
  for (const wave of [0.3, 0.78]) {
    fx.shape(ring, {
      name: 'pool', space: 'ground', pos: [0, 0], at: wave, dur: 1.35,
      size: ringR,
      color: 'core', color2: 'accent', glow: 0.55,
      p: {
        radius: rampOut(0.14, 0.86),
        width: keys([0, 0.16], [0.45, 0.12], [0.88, 0.02], [1, 0]),
        bloom: 1,
      },
    });
  }

  // ---- 2. Soft halo behind the wheel (soft looks only; flat looks draw the rays and pool instead of a haze).
  if (soft) {
    fx.shape(glow, {
      name: 'glow', pos: [0, HUB_Y, -0.35 * R],
      size: (u) => haloR * 0.98 * (0.3 + 0.7 * openAt(u)) * (1 + 0.1 * flareAt(u)) * vanishAt(u),
      color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => 0.55 * glowAt(u),
      p: { radius: 0.94, power: 2 },
    });
  }
  // The rays spring from the fold ridges, one per blade, turning with the wheel.
  fx.shape(foldedRays, {
    name: 'glow', pos: [0, HUB_Y, -0.12 * R], facing: [0, 0, 1],
    size: (u) => raysR * openAt(u) * (1 + 0.22 * flareAt(u)) * vanishAt(u),
    color: 'core', color2: 'accent', color3: 'primary', glow: 1,
    p: { rays: n, angle: angleAt, inner: 0.17, reach: 0.96, glow: glowAt },
  });

  // ---- 3. The folded toy wheel itself: a small stick on the floor, two sets of folded vanes and its hub pin.
  const sizeAt = (u: number): number => R * vanishAt(u);
  fx.mesh({
    name: 'wheel', geometry: STICK_SOLID, pos: [0, 0, 0], size: (u) => HUB_Y * vanishAt(u),
    color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.4, emissive: 0.1, fallback: 'none',
  });
  const vaneFallback = (parity: 0 | 1) => ({
    shape: foldedVanes,
    spec: {
      pos: [0, HUB_Y, 0] as Vec3, facing: [0, 0, 1] as Vec3,
      size: (u: number) => sizeAt(u) / WHEEL_FRAC,
      color: (parity === 0 ? 'primary' : 'accent') as 'primary' | 'accent',
      color2: 'secondary' as const, color3: 'core' as const, glow: 0,
      p: { vanes: n, fold: foldK, angle: angleAt, parity, glow: glowAt, wheel: WHEEL_FRAC },
    },
  });
  const vaneBase = { name: 'wheel', pos: hubMesh, size: sizeAt, tilt: angleAt, variation: 0, rim: 0.7, emissive: 0.5 };
  fx.mesh({
    ...vaneBase, geometry: vanesSolid(n, foldK, 0),
    color: 'primary', color2: 'secondary', color3: 'core', fallback: vaneFallback(0),
  });
  fx.mesh({
    ...vaneBase, geometry: vanesSolid(n, foldK, 1),
    color: 'accent', color2: 'secondary', color3: 'core', fallback: vaneFallback(1),
  });
  fx.mesh({
    name: 'wheel', geometry: hubSolid(), pos: hubMesh, size: sizeAt, tilt: angleAt, variation: 0,
    color: 'core', color2: 'secondary', color3: 'accent', rim: 0.85, emissive: 0.72,
    fallback: {
      shape: foldedHub,
      spec: {
        pos: hubView, facing: [0, 0, 1] as Vec3,
        size: (u: number) => (HUB_R * R * vanishAt(u)) / HUB_FRAC,
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
        p: { glow: glowAt, hub: HUB_FRAC },
      },
    },
  });

  // ---- 4. Glowing motes shed in space from the turning rim, spiralling out and lifting off the wheel.
  fx.sprites({
    name: 'motes', sprite: 'mote',
    count: Math.round(motes * fx.intensity * (calm ? 0.6 : 1)),
    at: 0.4, emit: 1.24, life: [0.4, 0.78],
    from: { shape: 'ring', r: R * 0.92, at: [0, HUB_Y] },
    flight: { from3d: { shape: 'sphere', at: hubView, r: R * 0.9 }, tilt: 0.18, dragZ: 1.1 },
    speed: [0.18 * k * swirl, 0.72 * k * swirl],
    gravity: -0.5, drag: 1.3,
    size: [0.04 * k, 0.09 * k],
    sizeOver: keys([0, 0.18], [0.16, 1], [0.66, 0.84], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.95,
    wobble: { amp: 0.05 * k, freq: 4.5 },
  });

  fx.sound('sweep', { at: 0.1, pitch: 1.35, volume: 0.32 });
  fx.sound('sparkle', { at: D * 0.62, pitch: 1.15, volume: 0.42 });
}

/** A ring expanding out across the floor on a fast-then-slow curve. */
function rampOut(a: number, b: number): (u: number) => number {
  return (u: number) => a + (b - a) * ease.outCubic(clamp01(u));
}

export default defineEffect({
  id: 'ambient.folded-toy-wheel',
  title: 'Folded toy wheel turning glowing',
  category: 'ambient',
  use: 'Play at a toy stand, gift or reward point when a folded paper wheel spins up and lights from within; place the origin on the floor at the foot of its stick.',
  find: {
    en: ['folded toy wheel turns glowing', 'folded paper pinwheel glowing', 'paper whirligig spinning and glowing', 'glowing origami wheel', 'toy windmill lighting up', 'folded wheel spins to light'],
    zh: ['折叠玩具轮转动发光', '折纸风车发光转动', '发光纸风车', '折纸转轮亮起', '纸风车旋转发光'],
  },
  events: ['spawn', 'pickup.item'],
  timing: 'once',
  duration: D,
  center: [0, 0.78],
  extent: 1.65,
  extentMax: 2.1,
  kind: 'orbit',
  objects: ['wheel'],
  params: {
    wheelSize: { default: 0.78, min: 0.5, max: 1.02, about: 'Radius of the folded paper wheel in effect units.' },
    vanes: { default: 5, min: 3, max: 7, about: 'Number of folded paper vanes round the wheel.' },
    turns: { default: 1.9, min: 0.7, max: 2.6, about: 'Whole turns the wheel makes over the play.' },
    spinUp: { default: 0.85, min: 0.35, max: 1.6, about: 'Seconds the wheel takes to spin up to full speed.' },
    fold: { default: 0.26, min: 0.1, max: 0.46, about: 'Depth of the fold in each paper vane, in wheel radii.' },
    halo: { default: 1, min: 0.62, max: 1.35, about: 'Size of the glow round the wheel and the pool it throws on the floor.' },
    motes: { default: 26, min: 8, max: 52, about: 'How many glowing motes lift off the turning rim.' },
    swirl: { default: 1, min: 0.5, max: 1.6, about: 'How far the motes spiral out from the rim.' },
  },
  variants: {
    sparkler: {
      about: 'A small wheel spinning fast and throwing a wide shower of bright motes.',
      params: { wheelSize: 0.62, turns: 2.4, spinUp: 0.4, motes: 46, swirl: 1.35, halo: 0.86 },
    },
    lantern: {
      about: 'A big wheel turning slowly with a broad warm amber halo and few motes.',
      colors: ['#ffb347', '#b0551e', '#ffd98a', '#fff3d6'],
      params: { wheelSize: 0.94, turns: 1.05, spinUp: 1.4, halo: 1.3, motes: 12, fold: 0.32 },
    },
    origami: {
      about: 'Seven deep-folded blue vanes with the light rays switched off, like a paper ornament.',
      colors: ['#3f6fd8', '#1f2f6b', '#8fb6ff', '#eaf2ff'],
      params: { vanes: 7, fold: 0.44, wheelSize: 0.88, turns: 1.3, halo: 0.9, motes: 14, swirl: 0.8 },
      parts: { glow: { off: true } },
    },
    spirit: {
      about: 'The paper wheel has burned away to a swirl of glowing motes and light on the floor.',
      params: { motes: 46, swirl: 1.5, halo: 1.25, turns: 2.2 },
      parts: { wheel: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
