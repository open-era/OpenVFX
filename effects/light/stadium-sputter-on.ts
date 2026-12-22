import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { stadiumSputterGlare, stadiumSputterPool } from '../../shapes/light-stadium-sputter-on.ts';

type Param =
  | 'count' | 'spacing' | 'height' | 'warmup' | 'stagger' | 'sputter'
  | 'glowSize' | 'beamWidth' | 'spread' | 'poolSize' | 'sparks' | 'dust';

type Key = readonly [number, number];

/** Sustained period in seconds: a whole number of drawings in the stepped themes (multiple of 1/3 s). */
const DURATION = 3;
/** Seconds kept after the last lamp latches for the glow to settle before the steady layers take over. */
const SETTLE_TAIL = 0.3;
/** World depth of the gantry behind the origin in the floor view (away from the viewer). */
const AWAY = 0.35;
/** Depth of the extruded floodlight rack along the away axis. */
const RACK_DEPTH = 0.16;
/** Half-height of one floodlight head in local world units. */
const HEAD_HALF_H = 0.17;
/** Close curves shared by the shape and ribbon layers: shrink through the release, drop alpha at the very end. */
const CLOSE_ALPHA = (e: number): number => (e < 0.86 ? 1 : Math.max(0, 1 - (e - 0.86) / 0.08));
/** World z of the light pools on the pitch and of the beam feet. */
const FOOT_Z = 0.10;
/** Ground-space away coordinate of the pool quad: world z = -away. */
const POOL_AWAY = -FOOT_Z;

/** Linear interpolation through a piecewise-linear key list; clamped at both ends. */
function sampleKeys(list: readonly Key[], x: number): number {
  const first = list[0] as Key;
  if (x <= first[0]) return first[1];
  for (let i = 1; i < list.length; i += 1) {
    const hi = list[i] as Key;
    if (x <= hi[0]) {
      const lo = list[i - 1] as Key;
      const f = (x - lo[0]) / Math.max(1e-6, hi[0] - lo[0]);
      return lo[1] + (hi[1] - lo[1]) * f;
    }
  }
  return (list[list.length - 1] as Key)[1];
}

const smooth = (x: number): number => ease.smooth(Math.max(0, Math.min(1, x)));

/** Extruded outline of the floodlight gantry: a central mast, a cross rack and one head per lamp. */
function gantryOutline(n: number, spacing: number, height: number): Key[] {
  const headHW = Math.max(0.18, Math.min(0.3, spacing * 0.25));
  const topHW = headHW * 0.84;
  const outer = ((n - 1) / 2) * spacing;
  const halfW = outer + headHW + 0.06;
  const mastHW = 0.055;
  const beamTop = height - HEAD_HALF_H;
  const beamBot = beamTop - 0.16;
  const headTop = height + HEAD_HALF_H;
  const pts: Key[] = [[-mastHW, 0], [-mastHW, beamBot], [-halfW, beamBot], [-halfW, beamTop]];
  for (let i = 0; i < n; i += 1) {
    const cx = (i - (n - 1) / 2) * spacing;
    pts.push([cx - headHW, beamTop], [cx - topHW, headTop], [cx + topHW, headTop], [cx + headHW, beamTop]);
  }
  pts.push([halfW, beamTop], [halfW, beamBot], [mastHW, beamBot], [mastHW, 0]);
  return pts;
}

interface Lamp {
  x: number;
  latch: number;
  p1: number;
  keys: readonly Key[];
}

/** Power of lamp `lamp` at effect seconds `t`: cold ember, crackling false starts, then latched at 1. */
function lampPower(lamp: Lamp, t: number, calm: boolean): number {
  if (t >= lamp.latch) return 1;
  const p = Math.max(0, t / Math.max(0.05, lamp.latch));
  if (calm) return 0.09 + 0.91 * smooth(p);
  return sampleKeys(lamp.keys, p);
}

function compose(fx: Fx<Param>, calm: boolean): void {
  const {
    count, spacing, height, warmup, stagger, sputter, glowSize, beamWidth, spread, poolSize, sparks, dust,
  } = fx.p as Readonly<Record<Param, number>>;
  const n = Math.max(2, Math.min(4, Math.round(count)));
  const k = Math.sqrt(fx.intensity);
  const H = height * k;
  const sp = spacing * k;
  const gl = glowSize;
  const beamW = beamWidth * k;
  const poolW = 0.58 * gl * k * Math.sqrt(poolSize);
  const poolH = 0.42 * gl * k * Math.sqrt(poolSize);
  const settle = warmup + stagger + SETTLE_TAIL;
  const lastLatch = warmup + stagger;

  // Lamps ignite outward in a seeded direction with seeded false starts.
  const forward = fx.rand.sign() > 0;
  const lamps: Lamp[] = [];
  for (let i = 0; i < n; i += 1) {
    const rank = forward ? i : n - 1 - i;
    const order = n > 1 ? rank / (n - 1) : 0;
    const latch = warmup + stagger * order;
    const p1 = fx.rand.range(0.24, 0.40);
    const p2 = fx.rand.range(0.60, 0.74);
    const ember = fx.rand.range(0.07, 0.12);
    const peak1 = Math.min(1, 0.38 + 0.54 * sputter);
    const peak2 = Math.min(1, 0.46 + 0.52 * sputter);
    const low = 0.30 - 0.20 * sputter;
    const list: Key[] = [
      [0, ember],
      [p1 - 0.07, ember + 0.02],
      [p1, peak1],
      [p1 + 0.085, low],
      [p2 - 0.065, low + 0.025],
      [p2, peak2],
      [p2 + 0.095, low * 0.8 + 0.02],
      [0.86, low * 0.55 + 0.04],
      [0.94, Math.min(1, 0.22 + 0.22 * sputter)],
      [1, 1],
    ];
    lamps.push({ x: (i - (n - 1) / 2) * sp, latch, p1, keys: list });
  }
  const powerAt = (i: number, t: number): number => {
    const lamp = lamps[Math.max(0, Math.min(n - 1, i))] as Lamp;
    return lampPower(lamp, t, calm);
  };
  const avgPower = (t: number): number => {
    let sum = 0;
    for (let i = 0; i < n; i += 1) sum += powerAt(i, t);
    return sum / n;
  };

  // Shared spatial layout: the gantry stands at world z = -AWAY; its lens face is a little in front of the rack.
  const headHW = Math.max(0.18, Math.min(0.3, sp * 0.25));
  const outer = ((n - 1) / 2) * sp;
  const bankHalf = outer + headHW + 0.06;
  const zRack = -AWAY;
  const zLens = zRack + RACK_DEPTH * 0.5 + 0.02;
  const lensR = 0.12 * gl * k;
  const pad = 0.62 * gl * k + 0.12;
  const halfGlareW = bankHalf + pad;
  const halfGlareH = pad + 0.08;
  const poolHalfW = outer * (1 + spread) + poolW + 0.12;
  const poolHalfH = poolH + 0.25;

  // ---- The floodlight gantry itself: one beveled extruded solid in the floor view, its front silhouette in 2D.
  const outline = gantryOutline(n, sp, H);
  fx.mesh({
    name: 'floodlights',
    geometry: { kind: 'extrude', outline, depth: RACK_DEPTH },
    size: 1,
    pos: [0, AWAY, 0],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.14,
    fallback: 'none',
    close: { size: (e: number) => 1 - smooth((e - 0.25) / 0.75) },
  });

  const openFrame = { at: 0, dur: settle, loop: false };
  const steadyFrame = { at: settle };

  // ---- Lenses and glare: one upright quad on the lens face, one per lamp sputtering in step with the beams.
  const eParam = (index: number, onOpen: boolean): Curve => {
    if (!onOpen) return index < n ? 1 : 0;
    return index < n ? (u: number) => powerAt(index, u * settle) : 0;
  };
  const glareBase: Record<string, Curve> = {
    halfW: halfGlareW, halfH: halfGlareH, cols: n, pitch: sp, lensR, flare: gl,
  };
  const closePower = { p: { power: (e: number) => 1 - smooth(e) }, alpha: CLOSE_ALPHA };
  for (const steady of [false, true]) {
    const p: Record<string, Curve> = {
      ...glareBase,
      power: 1,
      e0: eParam(0, !steady), e1: eParam(1, !steady), e2: eParam(2, !steady), e3: eParam(3, !steady),
    };
    fx.shape(stadiumSputterGlare, {
      ...(steady ? steadyFrame : openFrame),
      name: 'lenses',
      pos: [0, H, zLens],
      facing: 'upright',
      size: [halfGlareW, halfGlareH],
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      glow: 0.8,
      close: closePower,
      p,
    });
  }

  // ---- Floor light pools: a ground-space quad on the pitch, each elliptical pool swelling with its lamp.
  const poolPitch = sp * (1 + spread);
  const poolBase: Record<string, Curve> = {
    halfW: poolHalfW, halfH: poolHalfH, cols: n, pitch: poolPitch, poolW, poolH,
  };
  for (const steady of [false, true]) {
    const p: Record<string, Curve> = {
      ...poolBase,
      power: 1,
      e0: eParam(0, !steady), e1: eParam(1, !steady), e2: eParam(2, !steady), e3: eParam(3, !steady),
    };
    fx.shape(stadiumSputterPool, {
      ...(steady ? steadyFrame : openFrame),
      name: 'pools',
      space: 'ground',
      pos: [0, POOL_AWAY],
      size: [poolHalfW, poolHalfH],
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: 0.35,
      close: closePower,
      p,
    });
  }

  // ---- Beams: one spatial ribbon per lamp, from the lens down to its pool on the pitch, sputtering then steady.
  const beamAlpha = fx.look.edge > 0.2 ? 0.62 : 1;
  const beamTaper = (s: number): number => (0.18 + 0.82 * Math.pow(s, 0.8)) * Math.min(1, s / 0.05);
  for (let i = 0; i < n; i += 1) {
    const cx = lamps[i]!.x;
    const footX = cx * (1 + spread);
    const path = (s: number): [number, number, number] => {
      const w = Math.pow(s, 0.96);
      return [cx + (footX - cx) * s, H + (0.03 - H) * w, zLens + (FOOT_Z - zLens) * s];
    };
    fx.ribbon({
      ...openFrame,
      name: 'beams',
      segments: 16,
      path,
      taper: beamTaper,
      width: (u: number) => beamW * (0.08 + 0.92 * powerAt(i, u * settle)),
      color: ['core', 'primary', 'secondary'],
      alpha: beamAlpha,
      glow: 0.8,
      close: { size: (e: number) => 1 - smooth(e), alpha: CLOSE_ALPHA },
    });
    fx.ribbon({
      ...steadyFrame,
      name: 'beams',
      segments: 16,
      path,
      taper: beamTaper,
      width: beamW,
      color: ['core', 'primary', 'secondary'],
      alpha: beamAlpha,
      glow: 0.8,
      close: { size: (e: number) => 1 - smooth(e), alpha: CLOSE_ALPHA },
    });
  }

  // ---- Starter sparks: a 3D cloud of sparks spat along the rack during the cold start, falling under gravity.
  fx.field({
    name: 'sparks',
    sprite: 'spark',
    at: 0,
    dur: settle + 0.55,
    loop: false,
    count: Math.ceil(sparks * fx.intensity),
    emit: Math.min(settle * 0.75, 1.5),
    from3d: { shape: 'box', at: [0, H, zRack + 0.08], w: bankHalf * 2, h: 0.16, d: RACK_DEPTH + 0.1 },
    speed: [0.3 * k, 1.5 * k],
    drag: 2.0,
    gravity: 3.4,
    gravityZ: 0.6,
    life: [0.22, 0.52],
    size: [0.035 * k, 0.085 * k],
    sizeOver: fall(0.25, ease.in),
    alphaOver: fade(0.06, 0.3),
    color: ['core', 'accent', 'primary'],
    glow: 0.95,
    close: { size: (e: number) => 1 - smooth(e) },
  });

  // ---- Lit dust motes: a slow 3D volume drifting through the beams and the pool glow while the rig holds.
  fx.field({
    name: 'dust',
    sprite: 'mote',
    at: 0,
    rate: dust * fx.intensity / 2.2,
    life: [1.5, 3.0],
    from3d: { shape: 'box', at: [0, H * 0.58, 0.12], w: bankHalf * 2 + 0.4, h: H * 0.92 + 0.3, d: 1.05 },
    speed: [0.03 * k, 0.14 * k],
    drag: 0.5,
    gravity: -0.06,
    flow: { strength: 0.10 * k, scale: 0.55, scroll: 0.5 },
    size: [0.02 * k, 0.055 * k],
    sizeOver: keys([0, 0.5], [0.25, 1], [0.75, 0.85], [1, 0.25]),
    alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
    close: { size: (e: number) => 1 - smooth(e) },
  });

  // ---- Scene light: warm on the lamps sputtering, full when they hold, closing cleanly when stopped.
  const lightRadius = Math.max(1.7, poolHalfW * 1.15);
  fx.light({
    ...openFrame,
    name: 'pools',
    color: 'primary',
    radius: lightRadius,
    pos: [0, H * 0.55, 0.1],
    intensity: (u: number) => (0.16 + 1.15 * avgPower(u * settle)) * k,
    close: { alpha: (e: number) => 1 - smooth(e) },
  });
  fx.light({
    ...steadyFrame,
    name: 'pools',
    color: 'primary',
    radius: lightRadius,
    pos: [0, H * 0.55, 0.1],
    intensity: 1.25 * k,
    close: { alpha: (e: number) => 1 - smooth(e) },
  });

  // ---- Sounds: breaker click, starter ticks, each lamp latching, and the settled hum.
  fx.sound('click', { at: 0.02, pitch: 0.78, volume: 0.36 });
  for (let i = 0; i < n; i += 1) {
    const lamp = lamps[i] as Lamp;
    const t = n > 1 ? i / (n - 1) : 0;
    fx.sound('tick', { at: lamp.latch * lamp.p1, pitch: 1.35 - 0.3 * t, volume: 0.16 });
    fx.sound('hit', { at: lamp.latch, pitch: 0.98 + 0.16 * t, volume: 0.22 });
  }
  fx.sound('hum', { at: lastLatch, pitch: 0.62, volume: 0.3 });
  fx.signal('steady', settle);
}

export default defineEffect({
  id: 'light.stadium-sputter-on',
  title: 'Stadium floodlights sputter on',
  category: 'light',
  use: 'Place at the centre of a stadium or arena pitch when the floodlights are switched on from cold and sputter up to full power.',
  find: {
    en: [
      'stadium lights sputter on',
      'floodlights cold start',
      'arena lights flicker on',
      'stadium floodlights warming up',
      'pitch lights switch on with flicker',
      'cold start stadium lighting',
    ],
    zh: ['体育场灯光闪烁亮起', '泛光灯冷启动', '球场灯光忽闪后全亮', '体育场泛光灯通电', '灯光预热闪烁', '夜场灯光开启'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: DURATION,
  attack: 0.06,
  release: 0.42,
  extent: 2.2,
  extentMax: 3.55,
  center: [0, 0.75],
  kind: 'lamprow',
  objects: ['floodlights'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of floodlight pods on the gantry.' },
    spacing: { default: 1.08, min: 0.82, max: 1.2, about: 'Distance between neighbouring lamp heads on the rack.' },
    height: { default: 1.55, min: 1.2, max: 1.95, about: 'Height of the floodlight heads above the pitch.' },
    warmup: { default: 1.15, min: 0.8, max: 1.6, about: 'Seconds from switch-on until the first lamp latches.' },
    stagger: { default: 0.42, min: 0.05, max: 0.7, about: 'Extra seconds before the last lamp catches.' },
    sputter: { default: 0.8, min: 0.25, max: 1, about: 'Strength of the cold-start flickers before the lamps hold.' },
    glowSize: { default: 1, min: 0.6, max: 1.35, about: 'Size of each lens flare, halo and floor pool.' },
    beamWidth: { default: 0.5, min: 0.3, max: 0.75, about: 'Width of each beam where it meets the pitch.' },
    spread: { default: 0.22, min: 0, max: 0.35, about: 'How far the beams splay outward from the rack; 0 for straight down.' },
    poolSize: { default: 1, min: 0.65, max: 1.35, about: 'Extra size of the light pools on the pitch.' },
    sparks: { default: 14, min: 0, max: 26, about: 'Starter sparks spat from the rack during the cold start; 0 for none.' },
    dust: { default: 14, min: 0, max: 28, about: 'Lit dust motes drifting through the beams; 0 for none.' },
  },
  variants: {
    floodlitNight: {
      about: 'A cool blue-white four-lamp gantry snaps on fast over a night match pitch.',
      colors: ['#8fd8ff', '#274c96', '#c8acff', '#ffffff'],
      params: { count: 4, spacing: 1, warmup: 0.95, stagger: 0.22, sputter: 0.9, glowSize: 1.15 },
    },
    sodiumWarmup: {
      about: 'Two warm amber sodium lamps struggle and flicker slowly to life over a training pitch.',
      colors: ['#ffb03a', '#8a3f12', '#ffe27a', '#fff6d8'],
      params: { count: 2, spacing: 0.95, warmup: 1.4, stagger: 0.18, sputter: 1, glowSize: 0.85 },
      speed: 0.9,
    },
    cleanStart: {
      about: 'Three lamps catch almost smoothly with gentle glow and no sparks or dust.',
      parts: { sparks: { off: true }, dust: { off: true } },
      params: { sputter: 0.25, warmup: 0.9, stagger: 0.12, glowSize: 0.85 },
    },
    grandFinal: {
      about: 'A wide four-lamp bank with oversized glaring flares and broad pools for a grand opening.',
      params: { count: 4, spacing: 1.2, height: 1.85, glowSize: 1.35, beamWidth: 0.75, spread: 0.35, poolSize: 1.3, warmup: 1.25, stagger: 0.6 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
