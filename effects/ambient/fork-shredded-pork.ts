import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { steamPlume } from '../../shapes/steam-plume.ts';

type Param =
  | 'roastSize' | 'pull' | 'grip' | 'forkLean' | 'strandCount'
  | 'rate' | 'rise' | 'spread' | 'curl' | 'growth' | 'lifetime' | 'opacity'
  | 'shreds' | 'juice';

/** Seconds the vignette plays; the forks pull between T_PULL0 and T_PULL1. */
const DURATION = 2.6;
const T_PULL0 = 0.3;
const T_PULL1 = 1.34;

/**
 * A fork cut from one flat outline in fork-length units: right and up, four tines at the bottom (height 0) and a
 * rounded handle end at 1. Its thickness is along the depth axis.
 */
const FORK_OUTLINE = [
  [-0.117, 0], [-0.117, 0.2], [-0.117, 0.245],
  [-0.158, 0.272], [-0.162, 0.33], [-0.152, 0.362],
  [-0.088, 0.4], [-0.062, 0.45],
  [-0.055, 0.6], [-0.052, 0.78], [-0.064, 0.86], [-0.074, 0.92], [-0.062, 0.975],
  [0, 1.0], [0.062, 0.975],
  [0.074, 0.92], [0.064, 0.86], [0.052, 0.78], [0.055, 0.6], [0.062, 0.45], [0.088, 0.4],
  [0.152, 0.362], [0.162, 0.33], [0.158, 0.272], [0.117, 0.245],
  [0.117, 0.2], [0.117, 0],
  [0.081, 0], [0.081, 0.125], [0.051, 0.125], [0.051, 0],
  [0.015, 0], [0.015, 0.125], [-0.015, 0.125], [-0.015, 0],
  [-0.051, 0], [-0.051, 0.125], [-0.081, 0.125], [-0.081, 0],
] as const;

/** Round chopping board: unit radius, 0.15 high, flat top. */
const BOARD_PROFILE = [[0.9, 0], [1, 0.03], [1, 0.12], [0.92, 0.15], [0, 0.15]] as const;

/** Hot pork roast: unit radius, 0.92 high, a wide base rounding over to a domed top. */
const ROAST_PROFILE = [
  [0.74, 0], [0.9, 0.09], [1.0, 0.3], [0.95, 0.52], [0.78, 0.7], [0.5, 0.84], [0.2, 0.9], [0, 0.92],
] as const;

/** A strand from the roast anchor (s = 0) to the fork tine (s = 1), bowed, curled and sagging. */
function strandPoint(anchor: Vec3, end: Vec3, s: number, phase: number, curl: number, wob: number, after: number): Vec3 {
  const dx = end[0] - anchor[0];
  const dy = end[1] - anchor[1];
  const dz = end[2] - anchor[2];
  const bow = Math.sin(Math.PI * s);
  const wave = Math.sin(phase + s * 4.5);
  const sag = (0.045 + 0.085 * curl) * (0.55 + 0.45 * wob);
  const x = anchor[0] + dx * s + bow * (0.07 * curl * Math.cos(phase * 0.7 + s * 3.1) + 0.018 * wave);
  const y = anchor[1] + dy * s - bow * (sag + (after > 0 ? 0.05 * curl : 0)) + bow * 0.028 * curl * wave;
  const z = anchor[2] + dz * s + bow * (0.1 * curl * Math.sin(phase * 1.3 + s * 4.2));
  return [x, y, z];
}

export default defineEffect({
  id: 'ambient.fork-shredded-pork',
  title: 'Forks shredding steaming pork',
  category: 'ambient',
  use: 'Play on a board of hot roast pork when two forks pull it apart into shreds while steam rises off the meat.',
  find: {
    en: ['forks shredding hot pork', 'pulled pork shredding', 'two forks pulling roast pork', 'steaming pork shoulder', 'shredding meat with forks'],
    zh: ['叉子撕碎热猪肉', '手撕猪肉', '冒热气的猪肉', '两把叉子撕肉', '肉丝蒸汽'],
  },
  events: ['ui.confirm', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.3,
  extentMax: 1.8,
  center: [0, 0.92],
  kind: 'vapour',
  objects: ['board', 'roast', 'forks'],
  params: {
    roastSize: { default: 0.58, min: 0.44, max: 0.72, about: 'Half-width of the pork roast and the board it sits on.' },
    pull: { default: 0.66, min: 0.4, max: 0.92, about: 'How far apart the two forks pull the strands.' },
    grip: { default: 0.16, min: 0.06, max: 0.3, about: 'Distance between the fork tines where they dig into the roast.' },
    forkLean: { default: 0.38, min: 0.12, max: 0.62, about: 'Outward lean of each fork once it has pulled, in radians.' },
    strandCount: { default: 4, min: 2, max: 6, about: 'Long meat strands stretched between the roast and the forks.' },
    rate: { default: 28, min: 12, max: 44, about: 'Steam puffs released per second from the top of the roast.' },
    rise: { default: 1, min: 0.55, max: 1.3, about: 'Buoyant rise speed and height of the steam.' },
    spread: { default: 0.42, min: 0.16, max: 0.85, about: 'Sideways fan of the rising steam plume.' },
    curl: { default: 0.55, min: 0.1, max: 1, about: 'Curl and wobble of the steam and the hanging strands.' },
    growth: { default: 1.7, min: 1.2, max: 2.2, about: 'How many times larger a steam puff grows over its life.' },
    lifetime: { default: 1.15, min: 0.75, max: 1.35, about: 'Life of one steam puff in seconds.' },
    opacity: { default: 0.82, min: 0.4, max: 1, about: 'Opacity of the steam column and its puffs.' },
    shreds: { default: 22, min: 10, max: 38, about: 'Loose shreds flung off as the forks pull the meat apart.' },
    juice: { default: 10, min: 4, max: 18, about: 'Hot juice droplets squeezed out of the pork.' },
  },
  variants: {
    quickShred: {
      about: 'A quick compact pull of two strands with a thin fast puff of steam.',
      scale: 0.92, speed: 1.3,
      params: { pull: 0.5, forkLean: 0.24, grip: 0.12, strandCount: 2, rate: 14, lifetime: 0.85, rise: 1.2, shreds: 12, juice: 6 },
    },
    feast: {
      about: 'A huge roast torn wide open inside a thick slow cloud of steam.',
      scale: 1.06, speed: 0.86,
      params: { roastSize: 0.7, pull: 0.88, forkLean: 0.55, strandCount: 6, rate: 38, lifetime: 1.32, growth: 2.15, opacity: 0.95, shreds: 36, juice: 16 },
    },
    shredStorm: {
      about: 'A wide twisting pull that throws many shreds and droplets with only a thin wisp of steam.',
      speed: 0.94,
      params: { pull: 0.9, forkLean: 0.6, strandCount: 5, rate: 12, opacity: 0.5, rise: 0.8, curl: 0.95, shreds: 38, juice: 18 },
    },
    gentle: {
      about: 'A slow small pull from a cooler plate: just a few strands and a quiet wisp of steam.',
      speed: 0.72,
      params: { pull: 0.48, forkLean: 0.28, strandCount: 3, rate: 16, lifetime: 0.95, rise: 0.72, growth: 1.5, opacity: 0.6, shreds: 14, juice: 6 },
    },
  },
  build(fx) {
    const { roastSize, pull, grip, forkLean, strandCount, rate, rise, spread, curl, growth, lifetime, opacity, shreds, juice } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const D = fx.duration;
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const onBoard = !fx.partOff('board');
    const forksOn = !fx.partOff('forks');

    // ---- proportions in effect units
    const boardR = (0.78 + 0.42 * roastSize) * k;
    const boardH = onBoard ? 0.15 * boardR : 0;
    const roastR = roastSize * k;
    const roastH = 0.92 * roastR;
    const forkLen = (0.86 + 0.3 * roastSize) * k;
    const insertH = boardH + roastH * 0.58;
    const roastBase = boardH;
    const steamBase = roastBase + roastH * 0.84;
    const heatR = (0.72 + 0.7 * roastSize) * k;
    const heatY = insertH + 0.34 * k;

    // The vignette grows in, holds, and shrinks away before the end.
    const appear = keys([0, 0], [0.045, 1.06], [0.09, 1], [0.87, 1], [0.95, 0]);

    // ---- the pull: the forks dig in, then draw apart and twist round the roast
    const pullTo = forksOn ? pull : grip + (pull - grip) * 0.35;
    const pullAt = (t: number): number => ease.outCubic(clamp01((t - T_PULL0) / (T_PULL1 - T_PULL0)));
    const span = (t: number): number => (grip + (pullTo - grip) * pullAt(t) * (calm ? 0.62 : 1)) * k;
    const twist = (t: number): number => (calm ? 0.06 : 0.28) * pullAt(t);
    const lean = (t: number): number => 0.08 + (forkLean - 0.08) * pullAt(t);
    // A point on the fork at fraction f of its length: 0 at the tines, 1 at the handle end.
    const forkPoint = (side: number, t: number, f: number): Vec3 => {
      const r = span(t);
      const th = twist(t);
      const ln = lean(t);
      const out = r + f * forkLen * Math.sin(ln);
      return [side * Math.cos(th) * out, insertH + f * forkLen * Math.cos(ln), -side * Math.sin(th) * out];
    };

    // ---- warm halo behind the roast (soft light in soft themes, a solid warm ring in flat ones), and a warm light in lit 3D hosts
    const heatPos = (u: number): Vec3 => [0, heatY + 0.05 * ease.out(u), -0.34];
    const heatSize = (u: number): number => heatR * keys([0, 0], [0.14, 1], [0.7, 0.9], [0.96, 0])(u);
    const heatAlpha = keys([0, 0], [0.12, 0.62], [0.55, 0.52], [0.84, 0.3], [0.97, 0]);
    if (soft) {
      fx.shape(glow, {
        name: 'heat', at: 0.06, dur: D - 0.2, pos: heatPos, size: heatSize,
        color: 'secondary', color2: 'accent', alpha: heatAlpha, glow: 0.75,
        p: { radius: 0.92, power: 2 },
      });
    } else {
      fx.shape(ring, {
        name: 'heat', at: 0.06, dur: D - 0.2, pos: heatPos, size: heatSize,
        color: 'secondary', color2: 'accent', alpha: heatAlpha, glow: 0.2,
        p: { radius: 0.48, width: 0.09, bloom: 0.4 },
      });
    }
    fx.light({
      name: 'heat', at: 0.1, dur: D - 0.36, color: 'accent',
      intensity: keys([0, 0], [0.16, 1.1], [0.55, 0.8], [1, 0]),
      radius: 2.3, pos: [0, heatY],
    });

    // ---- round chopping board on the floor (solid lathe)
    fx.mesh({
      name: 'board', geometry: { kind: 'lathe', profile: BOARD_PROFILE, segments: 20 },
      size: u => boardR * appear(u), pos: [0, 0, 0], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.02, alpha: 1,
      fallback: 'none',
    });

    // ---- the hot roast standing on the board (solid lathe)
    fx.mesh({
      name: 'roast', geometry: { kind: 'lathe', profile: ROAST_PROFILE, segments: 18 },
      size: u => roastR * appear(u), pos: [0, 0, roastBase], variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.52, emissive: 0.07, alpha: 1,
      fallback: 'none',
    });

    // ---- two forks cut from the fork outline: tines in the roast, leaning outward as they pull
    fx.mesh({
      name: 'forks', geometry: { kind: 'extrude', outline: FORK_OUTLINE, depth: 0.05, bevel: 0.008 },
      count: 2, variation: 0, pos: [0, 0, insertH],
      size: u => forkLen * appear(u),
      radius: u => span(u * D),
      rot: u => twist(u * D),
      tilt: u => lean(u * D),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.62, emissive: 0.05, alpha: 1,
      fallback: 'none',
    });

    // ---- long strands stretched from the roast to the fork tines, torn free and left hanging
    const strandWidth = 0.115 * k;
    const fallLimit = roastBase + 0.05;
    for (let i = 0; i < Math.round(strandCount); i += 1) {
      const side = i % 2 === 0 ? 1 : -1;
      const az = side * fx.rand.range(0.08, 0.85);
      const rad = roastR * fx.rand.range(0.72, 0.95);
      const rH = fx.rand.range(0.34, 0.62);
      const anchor: Vec3 = [Math.cos(az) * rad, roastBase + roastH * rH, -side * Math.sin(az) * rad];
      const phase = fx.rand.angle();
      const wob = fx.rand.range(0.75, 1.25);
      const at0 = 0.26 + i * 0.03;
      const dur0 = 1.95 - i * 0.02;
      const tearT = 1.0 + 0.08 * i + fx.rand.range(-0.04, 0.04);
      const tearU = clamp01((tearT - at0) / dur0);
      const w0 = strandWidth * fx.rand.range(0.72, 1.15);
      const drop = fx.rand.range(0.75, 1.2);
      fx.ribbon({
        name: 'strands', at: at0, dur: dur0, segments: 14,
        head: u => ease.out(clamp01(u / 0.12)),
        width: u => {
          const growIn = ease.out(clamp01(u / 0.1));
          const thin = 1 - 0.26 * ease.out(clamp01((u - 0.14) / 0.34));
          const torn = u <= tearU ? 1 : Math.pow(clamp01((1 - u) / (1 - tearU)), 1.1);
          return w0 * growIn * thin * torn;
        },
        taper: q => 0.32 + 0.68 * Math.pow(Math.sin(Math.PI * clamp01(q)), 0.55),
        color: ['secondary', 'primary', 'accent', 'core'],
        glow: 0.12,
        path: (s, u): Vec3 => {
          const t = at0 + u * dur0;
          const grip3 = forkPoint(side, t, 0.32);
          const dtRaw = t - tearT;
          if (dtRaw <= 0) return strandPoint(anchor, grip3, s, phase + u * 5.2, curl, wob, 0);
          const dt = Math.min(dtRaw, dur0 * (1 - tearU));
          const ex = grip3[0] + side * (0.1 * dt + 0.06 * Math.sin(phase + dt * 6) * dt);
          const ey = Math.max(fallLimit, grip3[1] - (0.45 * dt + 2.2 * dt * dt) * drop);
          const ez = grip3[2] - side * 0.1 * dt + Math.sin(phase * 1.3 + dt * 5) * 0.18 * dt;
          return strandPoint(anchor, [ex, ey, ez], s, phase + u * 5.2, curl, wob, dt);
        },
      });
    }

    // ---- loose shreds flung off the meat in every direction as the forks pull
    fx.field({
      name: 'strands', sprite: 'shard', at: 0.22, emit: 0.95,
      count: Math.max(2, Math.round(shreds * fx.intensity)),
      life: [0.32, 0.58],
      from3d: { shape: 'cone', at: [0, roastBase + roastH * 0.66, 0], r: roastR * 0.72, h: roastR * 0.62 },
      speed: [0.45 * k, 1.35 * k], gravity: 3, drag: 1.1,
      size: [0.046 * k, 0.09 * k], aspect: [1.5, 2.7],
      rot: [0, TAU], spin: [-11, 11],
      sizeOver: u => 1 - 0.18 * u,
      alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.9], [1, 0]),
      color: ['primary', 'accent', 'core'], glow: 0.28,
    });

    // ---- hot juice droplets squeezed out and falling onto the board
    fx.field({
      name: 'juice', sprite: 'drop', at: 0.32, emit: 0.85,
      count: Math.max(2, Math.round(juice * fx.intensity)),
      life: [0.28, 0.5],
      from3d: { shape: 'cone', at: [0, roastBase + roastH * 0.72, 0], r: roastR * 0.55, h: roastR * 0.5 },
      speed: [0.55 * k, 1.5 * k], gravity: 3.4, drag: 0.85,
      size: [0.042 * k, 0.072 * k], aspect: [1.3, 2.4], rot: 'velocity',
      sizeOver: u => 1 - 0.25 * u,
      alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.88], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.55,
    });

    // ---- the steam column: a tall ray-marched volume in 3D, a billowing cloud fallback in 2D
    const volW = (0.24 + 0.4 * spread) * k * (flat ? 0.72 : 1);
    const volH = (0.4 + 0.3 * rise) * k * (flat ? 0.72 : 1);
    fx.volume({
      name: 'steam', at: 0.08, dur: D - 0.16, fallback: steamPlume,
      material: 'steam', color: 'secondary', color2: 'primary', color3: 'core',
      pos: (u): Vec3 => [0, steamBase + (0.68 * rise + 0.06) * k * ease.out(u), 0],
      size: [(u): number => volW * (0.5 + 0.6 * ease.out(u)), (u): number => volH * (0.45 + 0.66 * ease.out(u))],
      alpha: u => opacity * keys([0, 0], [0.12, 1], [0.5, 0.88], [0.86, 0.4], [0.96, 0])(u),
      density: 1.6 + 0.5 * opacity,
      turbulence: 0.45 + 0.4 * curl,
      flow: 0.45 * (0.6 + 0.5 * rise),
      thickness: 0.9,
      glow: soft ? 0.14 : 0.04,
      p: { age: u => u, relief: 0.8 + 0.4 * curl, sway: 0.2 + 0.45 * curl },
    });

    // ---- curling steam puffs rising off the top of the roast in 3D
    const puffEmit = Math.max(0.3, D - 0.36 - lifetime);
    fx.field({
      name: 'steam', sprite: 'puff', at: 0.1, emit: puffEmit,
      count: Math.max(3, Math.round(rate * puffEmit * fx.intensity)),
      life: [lifetime * 0.55, lifetime],
      from3d: { shape: 'cone', at: [0, steamBase, 0], r: 0.42 * spread * k, h: 0.42 * k },
      speed: [0.25 * rise * k, 0.78 * rise * k], gravity: -0.85 * rise * k, drag: 0.85,
      flow: { strength: 0.2 * curl * k, scale: 0.5 * k, scroll: 0.8, z: 0.2 * curl * k },
      size: [0.11 * k, 0.19 * k],
      sizeOver: u => 1 + (growth - 1) * ease.out(u),
      alphaOver: keys([0, 0], [0.14, 1], [0.52, 0.8], [1, 0]),
      alpha: opacity,
      color: ['secondary', 'primary', 'accent', 'core'], material: 'steam',
      glow: 0.2,
    });

    fx.sound('hiss', { at: 0.1, volume: 0.42 });
    fx.sound('slash', { at: 1.02, volume: 0.28, pitch: 1.18 });
  },
});
