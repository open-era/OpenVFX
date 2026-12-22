import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { basketCast, basketPool } from '../../shapes/swaying-basket-handle.ts';

type Params = 'sway' | 'cycles' | 'height' | 'bulk' | 'lampHeight' | 'softness' | 'weave' | 'motes';

/** Four seconds: 60 drawings at 15 fps (toon) and 48 at 12 fps (pixel), so the stepped themes loop cleanly. */
const PERIOD = 4;
/** Seconds the ending takes after stop(); every part is gone before this ends. */
const RELEASE = 0.65;
/** Distance from the hanging hook down to the basket base, per unit of basket scale. */
const ARM = 1.75;
/** Height of the handle feet on the basket side, in basket units. */
const HANDLE_FEET = 0.49;
/** Height of the handle apex above the basket base: feet plus half of the arch. */
const HANDLE_RISE = 0.99;

type Profile = readonly (readonly [number, number])[];

/** Turned woven body of the hanging basket: foot, rounded belly, flared rim. */
const BASKET_PROFILE: Profile = [
  [0.24, 0], [0.32, 0.05], [0.41, 0.16], [0.46, 0.29], [0.47, 0.4], [0.45, 0.5], [0.47, 0.56],
];
const BASKET_SOLID = { kind: 'lathe' as const, profile: BASKET_PROFILE, segments: 16 };
/** Woven collar around the rim, turning the bowl into a basket. */
const RIM_PROFILE: Profile = [[0.42, 0], [0.485, 0.025], [0.485, 0.065], [0.44, 0.09]];
const RIM_SOLID = { kind: 'lathe' as const, profile: RIM_PROFILE, segments: 16 };

/** A simple closed arch band: outer arc over the top, inner arc back, two flat feet. */
function archOutline(): Profile {
  const steps = 10;
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI;
    pts.push([0.43 * Math.cos(a), 0.5 * Math.sin(a)]);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const a = (i / steps) * Math.PI;
    pts.push([0.33 * Math.cos(a), 0.41 * Math.sin(a)]);
  }
  return pts;
}
const HANDLE_SOLID = { kind: 'extrude' as const, outline: archOutline(), depth: 0.085, bevel: 0.016 };

const CORD_SOLID = { kind: 'lathe' as const, profile: [[0.02, 0], [0.02, 1]] as Profile, segments: 6 };

function stage(fx: Fx<Params>, calm: boolean): void {
  const { sway, cycles, height, bulk, lampHeight, softness, weave, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S = bulk * k;
  const turns = calm ? 1 : Math.max(1, Math.round(cycles));
  const phase = fx.rand.range(0, TAU);
  const yaw = fx.rand.range(-0.24, 0.24);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const motion = calm ? 0.18 : 1;
  const swing = sway * motion;
  const arm = ARM * S;
  const pivot = height + arm;
  const cord = Math.max(0.14, arm - HANDLE_RISE * S);

  const ang = (u: number): number => swing * (
    Math.sin(TAU * turns * u + phase) + 0.06 * Math.sin(2 * (TAU * turns * u + phase) + 0.7)
  );
  // A point `dist` below the hanging hook along the tilted basket axis, in ground axes (right, away, height).
  const at = (dist: number, u: number): Vec3 => {
    const a = ang(u);
    const run = dist * Math.sin(a);
    return [run * cy, run * sy, pivot - dist * Math.cos(a)];
  };

  // ---- Lamp and floor projection: the basket hangs between a lamp above and the floor, and its shadow on
  // the floor is the projection of the swung basket from the lamp. The handle loop and cord trail stretch away
  // from the lamp footprint as the pendulum swings.
  const lampR = -0.5 * S;
  const lampD = 0.32 * S;
  const lampH = pivot + lampHeight;
  const midL = Math.max(0.12, arm - 0.45 * S);
  const shadow = (u: number) => {
    const B = at(midL, u);
    const t = Math.min(2.0, Math.max(1.06, lampH / Math.max(lampH - B[2], 0.12)));
    const dx = B[0] - lampR;
    const dz = B[1] - lampD;
    const n = Math.hypot(dx, dz) || 1;
    return {
      x: lampR + t * dx,
      y: lampD + t * dz,
      dx: dx / n,
      dy: dz / n,
      w: 0.92 * S * (0.55 + 0.45 * t),
    };
  };
  const closeSize = (u: number): number => Math.max(0, 1 - u / 0.86) ** 1.5;

  // ---- 1. Warm pool of lamplight on the floor (`lampPool`), in ground space under the basket.
  fx.shape(basketPool, {
    name: 'lampPool',
    space: 'ground',
    pos: [0.34 * S, -0.16 * S],
    size: 1.72 * S,
    color: 'secondary',
    color2: 'primary',
    glow: 0.5,
    p: { radius: 0.95, power: 1.9 },
    close: { size: (u: number) => Math.max(0, 1 - u / 0.85) ** 1.5 },
  });

  // ---- 2. Cast shadow (`shadow`): the woven body oval, the braided handle loop and the cord trail, all lying
  // on the floor in ground space and swinging, shearing and stretching with the pendulum.
  fx.shape(basketCast, {
    name: 'shadow',
    space: 'ground',
    pos: (u: number): [number, number] => {
      const s = shadow(u);
      return [s.x + 0.36 * s.w * s.dx, s.y + 0.36 * s.w * s.dy];
    },
    size: [(u: number) => shadow(u).w, (u: number) => 0.95 * shadow(u).w],
    rot: (u: number) => {
      const s = shadow(u);
      return Math.atan2(s.dy, s.dx);
    },
    color: (fx.recoloured('shadow') ? 'secondary' : 'dark') as Role,
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: {
      soft: softness,
      weave,
      dense: (u: number) => 0.72 + 0.1 * Math.cos(TAU * turns * u + phase),
      skew: (u: number) => Math.max(-0.55, Math.min(0.55, ang(u) * 1.3)),
    },
    close: { size: (u: number) => Math.max(0, 1 - u / 0.85) ** 1.4 },
  });

  // ---- 3. The hanging basket itself (`basket`, `handle`, `cord`): a turned woven body, an arched handle and
  // the rope to the hook, all solid lathe/extrude meshes swaying rigidly about the hook above the floor.
  const tilt = (u: number): number => -ang(u);
  fx.mesh({
    name: 'basket',
    geometry: BASKET_SOLID,
    size: S,
    pos: (u: number): Vec3 => at(arm, u),
    rot: yaw,
    tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.05,
    variation: 0,
    fallback: 'none',
    close: { size: closeSize },
  });
  fx.mesh({
    name: 'basket',
    geometry: RIM_SOLID,
    size: S,
    pos: (u: number): Vec3 => at(arm - 0.455 * S, u),
    rot: yaw,
    tilt,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.6,
    emissive: 0.06,
    variation: 0,
    fallback: 'none',
    close: { size: closeSize },
  });
  fx.mesh({
    name: 'handle',
    geometry: HANDLE_SOLID,
    size: S,
    pos: (u: number): Vec3 => at(arm - HANDLE_FEET * S, u),
    rot: yaw,
    tilt,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    rim: 0.62,
    emissive: 0.07,
    variation: 0,
    fallback: 'none',
    close: { size: closeSize },
  });
  fx.mesh({
    name: 'cord',
    geometry: CORD_SOLID,
    size: cord,
    pos: (u: number): Vec3 => at(cord, u),
    rot: yaw,
    tilt,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.45,
    emissive: 0.04,
    variation: 0,
    fallback: 'none',
    close: { size: closeSize },
  });

  // ---- 4. Dust motes (`motes`) drifting in the lamplight around the basket, spread through a volume in
  // three dimensions.
  const count = Math.round(motes * fx.intensity);
  if (count > 0) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      count,
      emit: 2,
      life: [1, 2],
      from3d: { shape: 'sphere', at: [0.05 * S, Math.max(0.7, height * 0.72), 0.0], r: 0.85 * S },
      speed: [0.04, 0.2],
      gravity: -0.22,
      drag: 0.95,
      gravityZ: 0,
      flow: { strength: 0.16, scale: 0.6, scroll: 0.7, z: 0.1 },
      size: [0.05, 0.085],
      sizeOver: fade(0.22, 0.4),
      alphaOver: fade(0.18, 0.4),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: { size: keys([0, 0.6], [0.32, 0]) },
    });
  }

  // ---- 5. The lamp itself: a short warm light over the pool for hosts that light their scene.
  fx.light({
    name: 'lampPool',
    pos: [lampR * 0.6, height + 0.7 * S, 0.2 * S],
    color: 'accent',
    intensity: 0.55,
    radius: 3.4 * S,
    close: { alpha: keys([0, 0.5], [1, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.1, pitch: 0.72 });
}

export default defineEffect({
  id: 'shadow.swaying-basket-handle',
  title: 'Swaying basket handle shadow',
  category: 'shadow',
  use: 'Centre on the floor under a hanging woven basket in lamplight to swing its arched handle shadow across the ground.',
  find: {
    en: ['swaying basket handle shadow', 'hanging basket casts shadow', 'swinging wicker handle silhouette', 'lamplit basket shadow sways'],
    zh: ['摇晃的篮子提手影子', '挂篮投影', '藤篮手柄影子', '灯下摆动篮子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0.85, 0.35],
  extent: 2.45,
  extentMax: 3.7,
  kind: 'shadow',
  objects: ['basket', 'handle', 'cord'],
  params: {
    sway: { default: 0.26, min: 0.08, max: 0.4, about: 'Peak pendulum angle of the hanging basket in radians.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Complete swings of the basket in one loop.' },
    height: { default: 1.28, min: 0.85, max: 1.55, about: 'Height of the basket base above the floor at rest.' },
    bulk: { default: 1, min: 0.72, max: 1.22, about: 'Scale of the woven basket and its cast shadow.' },
    lampHeight: { default: 1.05, min: 0.5, max: 1.75, about: 'Height of the lamp above the hanging hook; lower stretches the shadow.' },
    softness: { default: 0.45, min: 0.12, max: 0.95, about: 'Spread of the soft penumbra around the handle shadow.' },
    weave: { default: 0.75, min: 0, max: 1, about: 'Strength of the wicker weave lines in the shadow; 0 for a smooth shadow.' },
    motes: { default: 16, min: 0, max: 28, about: 'Dust motes drifting in the lamplight; 0 for none.' },
  },
  variants: {
    gale: {
      about: 'A strong draught whips the basket wide and fast, stretching its handle shadow across the floor.',
      params: { sway: 0.39, cycles: 3, softness: 0.28, weave: 0.9 },
      colors: ['#9fe7ff', '#3654c8', '#ffd166'],
    },
    moonlit: {
      about: 'A high cool lamp throws a long soft shadow with slow, gentle swings.',
      speed: 0.7,
      params: { sway: 0.16, cycles: 1, softness: 0.88, lampHeight: 0.62, weave: 0.45 },
      colors: ['#a8c8ff', '#34406b', '#e8f0ff'],
    },
    stout: {
      about: 'A broad, heavy wicker basket hangs low with a crisp dark woven shadow.',
      params: { bulk: 1.2, height: 0.92, sway: 0.2, weave: 1, softness: 0.24, lampHeight: 1.5 },
      colors: ['#ffcf7a', '#7a4a2c', '#fff3c4'],
    },
    bare: {
      about: 'Only the woven handle shadow and lamplight remain, with the basket hidden and dust cleared.',
      parts: { basket: { off: true }, handle: { off: true }, cord: { off: true }, motes: { off: true } },
      params: { weave: 1, softness: 0.4 },
    },
  },
  build(fx) {
    stage(fx, false);
  },
  reduced(fx) {
    stage(fx, true);
  },
});
