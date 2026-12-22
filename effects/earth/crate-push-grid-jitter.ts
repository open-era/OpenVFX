import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { crateGridLines, crateGridNodes, cratePressure } from '../../shapes/crate-grid-jitter.ts';

/** Whole play, in seconds. */
const DURATION = 1.75;
/** Half-size of the floor grid patch at intensity 1, in units. */
const EXTENT = 2.8;
/** The shove starts and ends at these shares of the play. */
const PUSH_FROM = 0.055;
const PUSH_FOR = 0.58;
const STOP = PUSH_FROM + PUSH_FOR;
/** The crate and its floor marks shrink away over the last part of the play. */
const LEAVE_FROM = 0.78;
const LEAVE_SPAN = 0.2;

type P = 'travel' | 'cells' | 'weight' | 'amp' | 'reach' | 'trail' | 'shake' | 'dust' | 'size' | 'light';

// The crate is a chamfered wooden box with a vertical and a horizontal iron band, built from three extrusions.
// Local axes are right, away, up; the outline stands on the floor at up 0 so it rises from the ground in 3D and
// from the floor line in the flat projection.
const crateBody: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-1, 0], [1, 0], [1, 1.78], [0.78, 2], [-0.78, 2], [-1, 1.78]],
  depth: 1.8,
  bevel: 0.08,
};
const crateBandV: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.08, 0], [0.08, 0], [0.08, 2], [-0.08, 2]],
  depth: 1.94,
  bevel: 0.025,
};
const crateBandH: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-1.03, 0.9], [1.03, 0.9], [1.03, 1.1], [-1.03, 1.1]],
  depth: 1.94,
  bevel: 0.025,
};

function build(fx: Fx<P>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = EXTENT * k;
  const crateSize = p.size * k;
  const travel = clamp01(p.travel);
  const cells = Math.max(2, Math.round(p.cells));
  const seedShift = fx.rand.range(-0.055, 0.055) * R;
  const rockPhase = fx.rand.angle();
  const rockTurn = fx.rand.range(0.75, 1.35);
  const startX = -travel * R + seedShift;
  const endX = travel * R + seedShift;
  const light = p.light;

  // A shoved crate leaves quickly and is slowed by friction: fast out of the hands, then settling to a stop.
  const slide = (u: number): number => {
    const q = clamp01((u - PUSH_FROM) / PUSH_FOR);
    return calm ? ease.inOut(q) : 1 - (1 - q) ** 2.1;
  };
  const xAt = (u: number): number => startX + (endX - startX) * slide(u);
  const appear = (u: number): number => ease.out(clamp01(u / 0.06));
  const leave = (u: number): number => 1 - ease.inCubic(clamp01((u - LEAVE_FROM) / LEAVE_SPAN));
  const env = (u: number): number => appear(u) * leave(u);
  // The floor shudders while the crate slides, then dies down over the settle.
  const shakeEnv = (u: number): number => {
    const ramp = clamp01((u - PUSH_FROM + 0.025) / 0.045);
    const settle = 1 - ease.smooth(clamp01((u - (STOP - 0.02)) / 0.2));
    return Math.min(ramp, settle) * (calm ? 0.24 : 1);
  };
  const wave = (u: number): number => 0.12 + 0.88 * clamp01((u - PUSH_FROM) / (PUSH_FOR * 1.18));
  const rate = calm ? p.shake * 0.35 : p.shake;

  const lineW = 0.016 * (1 + 0.3 * Math.max(0, fx.look.chunk - 1)) * p.weight;
  const nodeR = 0.03 * (1 + 0.25 * Math.max(0, fx.look.chunk - 1));
  const floor = {
    cells,
    front: (u: number): number => xAt(u) / R,
    wave,
    amp: p.amp / EXTENT,
    shake: shakeEnv,
    reach: p.reach / EXTENT,
    trail: p.trail / EXTENT,
    power: light,
    on: env,
    rate,
    bloom: calm ? 0.7 : 1,
  };

  // 1. The floor grid: lines bend and light up around the crate and keep a lit skid trail behind it.
  fx.shape(crateGridLines, {
    name: 'grid', space: 'ground', dur: DURATION, size: R, alpha: env,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.4,
    p: { ...floor, width: lineW },
  });
  // 2. The grid crossings twitch with the lines and flare in the hot zones.
  fx.shape(crateGridNodes, {
    name: 'nodes', space: 'ground', dur: DURATION, size: R, alpha: env,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.55,
    p: { ...floor, node: nodeR, spark: calm ? 0.18 : 0.6 },
  });
  // 3. Contact shadow on the floor under the crate.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION, alpha: (u: number): number => 0.55 * env(u),
    pos: (u: number): Vec3 => [xAt(u) - crateSize * 0.06, 0, 0.01],
    size: [(u: number): number => crateSize * 1.32 * env(u), (u: number): number => crateSize * 1.18 * env(u)],
    color: 'secondary', color2: 'secondary', glow: 0,
    p: { radius: 0.84, hole: -1, bloom: 0 },
  });
  // 4. Pressure pool and ripple rings on the floor around the crate.
  const ripplePhase = (u: number): number => 2.5 * clamp01((u - 0.03) / 0.78);
  fx.shape(cratePressure, {
    name: 'pool', space: 'ground', dur: DURATION, alpha: env,
    pos: (u: number): Vec3 => [xAt(u) + crateSize * 0.05, 0, 0.016],
    size: [(u: number): number => crateSize * 2.05 * env(u), (u: number): number => crateSize * 1.72 * env(u)],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.35,
    p: {
      pool: 0.44, ringW: 0.08, phase: ripplePhase, on: env,
      heat: (u: number): number => light * (0.72 + 0.28 * shakeEnv(u)), bloom: calm ? 0.7 : 1,
    },
  });

  // 5. The crate itself: a solid box with two strapped bands, sliding along the floor.
  const cratePos = (u: number): Vec3 => [xAt(u), 0, 0];
  const rock = (u: number): number => {
    const t = u * DURATION;
    const settle = clamp01((u - STOP) / 0.2);
    const wobble = Math.sin(t * (calm ? 5 : 31) * rockTurn + rockPhase) * shakeEnv(u)
      + Math.sin(settle * Math.PI * 2.2) * Math.exp(-settle * 4) * (1 - settle) * (calm ? 0.25 : 1);
    return (calm ? 0.014 : 0.05) * wobble;
  };
  const pitch = (u: number): number => (calm ? 0.01 : 0.028) * shakeEnv(u) * Math.cos(u * DURATION * 17 * rockTurn + rockPhase);
  const solids = { dur: DURATION, size: (u: number): number => crateSize * env(u), pos: cratePos, rot: rock, tilt: pitch,
    count: 1, variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0, fallback: 'none' as const };
  fx.mesh({ ...solids, name: 'crate', geometry: crateBody, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.08 });
  fx.mesh({ ...solids, name: 'crate', geometry: crateBandV, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.1 });
  fx.mesh({ ...solids, name: 'crate', geometry: crateBandH, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.1 });

  // 6. Dust and grit kicked up at the crate's base along the push.
  const bursts = 4;
  for (let i = 0; i < bursts; i++) {
    const ti = PUSH_FROM + PUSH_FOR * (i + 0.3) / bursts;
    const cx = xAt(ti);
    const side = i % 2 === 0 ? 1 : -1;
    const at = ti * DURATION;
    fx.sprites({
      name: 'dust', sprite: 'puff', at,
      count: Math.max(1, p.dust * fx.intensity / bursts), emit: 0.12, life: [0.36, 0.62],
      from: { shape: 'box', at: [cx, crateSize * 0.12], w: crateSize * 1.5, h: crateSize * 0.22 },
      flight: { from3d: { shape: 'sphere', at: [cx, crateSize * 0.14, 0], r: crateSize * 0.5 }, tilt: 0.3, dragZ: 2.6, flowZ: 0.03 },
      dir: Math.PI * 0.5 + side * 0.55, spread: 1.05,
      speed: [0.6 * k, 1.7 * k], gravity: 0.5 * k, drag: 2.1,
      size: [crateSize * 0.26, crateSize * 0.6], aspect: [1, 1.32], rot: [-0.4, 0.4], spin: [-0.8, 0.8],
      sizeOver: keys([0, 0.45], [0.16, 1.02], [0.58, 0.82], [1, 0]),
      alphaOver: keys([0, 0.2], [0.12, 0.82], [0.62, 0.55], [1, 0]),
      depthOffset: (q) => (q.r[3] - 0.5) * crateSize * 1.2 * q.u,
      color: ['core', 'primary', 'secondary'], glow: 0.06,
    });
    fx.sprites({
      name: 'grit', sprite: 'shard', at: at + 0.02,
      count: Math.max(1, p.dust * fx.intensity * 0.45 / bursts), emit: 0.08, life: [0.2, 0.34],
      from: { shape: 'box', at: [cx, crateSize * 0.08], w: crateSize * 1.3, h: crateSize * 0.16 },
      flight: { from3d: { shape: 'sphere', at: [cx, crateSize * 0.1, 0], r: crateSize * 0.55 }, tilt: 0.35, dragZ: 1.6 },
      dir: Math.PI * 0.5 + side * 0.45, spread: 0.8,
      speed: [1.6 * k, 3.2 * k], gravity: 4.6 * k, drag: 1.2,
      size: [0.022 * k, 0.048 * k], aspect: [1, 1.9], spin: [-9, 9],
      sizeOver: keys([0, 0.9], [0.25, 1], [1, 0.1]),
      alphaOver: keys([0, 1], [0.55, 1], [1, 0]),
      depthOffset: (q) => (q.r[3] - 0.5) * crateSize * 1.1 * q.u,
      color: ['core', 'accent', 'primary'], glow: 0.45,
    });
  }

  fx.feel({ at: PUSH_FROM * DURATION, shake: calm ? 0.05 : 0.16 });
  fx.feel({ at: STOP * DURATION, shake: calm ? 0.03 : 0.1 });
  fx.sound('whoosh', { at: PUSH_FROM * DURATION, pitch: 0.78, volume: 0.5 });
  fx.sound('hit', { at: STOP * DURATION, pitch: 0.58, volume: 0.3 });
}

export default defineEffect({
  id: 'earth.crate-push-grid-jitter',
  title: 'Crate pushed over a jittering floor grid',
  category: 'earth',
  use: 'Place on a gridded floor where a heavy crate is shoved across it: the floor lines shudder and light up under the crate, a pressure ring runs outward and a low dust trail follows it.',
  find: {
    en: ['crate push floor grid jitter', 'pushing a crate across a grid floor', 'floor lines shudder under a sliding crate', 'heavy crate drag floor ripple', 'grid floor tremor crate push'],
    zh: ['推箱子地面网格抖动', '木箱推过网格地面', '地面线条震动', '箱子拖行地板波纹'],
  },
  events: ['dash'],
  timing: 'once', duration: DURATION, extent: EXTENT, extentMax: 3.4,
  kind: 'wave', objects: ['crate'], elemental: true,
  params: {
    travel: { default: 0.52, min: 0.26, max: 0.68, about: 'How far the crate is pushed across the floor, as a share of the floor half-width.' },
    cells: { default: 8, min: 5, max: 14, about: 'Grid cells across the floor patch, rounded to a whole number.' },
    weight: { default: 1, min: 0.55, max: 2.2, about: 'Weight of the floor lines relative to the usual.' },
    amp: { default: 0.15, min: 0.04, max: 0.28, about: 'How far the floor lines bend and twitch around the crate, in units.' },
    reach: { default: 1.15, min: 0.6, max: 1.85, about: 'Radius around the crate where the floor lines shudder, in units.' },
    trail: { default: 1.5, min: 0.55, max: 2.4, about: 'Length of the glowing skid the crate leaves behind, in units.' },
    shake: { default: 1, min: 0.45, max: 2, about: 'Speed of the shudder, as a multiple of the usual.' },
    dust: { default: 72, min: 16, max: 120, about: 'Loose dust puffs and chips kicked up along the push.' },
    size: { default: 0.46, min: 0.32, max: 0.58, about: 'Half-width of the crate in units.' },
    light: { default: 1, min: 0.45, max: 1.9, about: 'Brightness of the lines and floor glow, as a multiple of the usual.' },
  },
  variants: {
    heavy: {
      about: 'A broad, slow crate drags across the floor with a long lit skid and thick dust.',
      colors: ['#d39352', '#5e3414', '#ffd27a', '#fff4dd'],
      speed: 0.84,
      params: { size: 0.56, travel: 0.44, cells: 6, weight: 1.35, amp: 0.21, reach: 1.45, trail: 2.15, shake: 0.8, dust: 104, light: 0.9 },
    },
    quick: {
      about: 'A small crate is shoved briskly and the fine grid snaps and twitches behind it.',
      colors: ['#42d7ff', '#175c91', '#b6ff7c', '#ffffff'],
      speed: 1.22,
      params: { size: 0.35, travel: 0.62, cells: 12, weight: 0.78, amp: 0.08, reach: 0.82, trail: 0.85, shake: 1.65, dust: 30, light: 1.25 },
    },
    overload: {
      about: 'A wide, violent shudder floods the grid with hot lines and flaring crossings.',
      colors: ['#ff45d3', '#521275', '#ffd447', '#fff3c8'],
      speed: 1.08,
      params: { size: 0.48, travel: 0.54, cells: 10, weight: 1.25, amp: 0.26, reach: 1.7, trail: 2.35, shake: 1.45, dust: 56, light: 1.8 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
