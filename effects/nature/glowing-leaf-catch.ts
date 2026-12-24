import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { lureBug, trapLeaf } from '../../shapes/glowing-leaf-catch.ts';

const DURATION = 2.6;
// The trap stands on its hinge at the top of the stalk. In space its two extruded lobes rotate about a horizontal
// hinge turned slightly toward the viewer; in the flat projection that same rotation is the lobe turning in plane.
const HINGE = 1.04;
const LOBE_LEN = 0.86;
const LEAN = 0.95;
const YAW = -0.32;
const TOOTH = 0.26;

type Params = 'size' | 'gape' | 'catchAt' | 'lure' | 'spores' | 'reach' | 'stalk' | 'teeth' | 'halo';

/** Outline of one lobe in its own plane: hinge edge from [0,0] to [1,0], toothed dome above (or below for side -1). */
function lobeOutline(teeth: number, side: number): [number, number][] {
  const pts: [number, number][] = [];
  const n = Math.round(teeth);
  const count = n > 0 ? 4 * n + 12 : 14;
  for (let i = 0; i <= count; i++) {
    const s = i / count;
    let z = 0.52 * Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.62) * (1 - 0.18 * s);
    if (n > 0) {
      const f = s * n - Math.floor(s * n);
      z *= 1 - TOOTH * (1 - Math.abs(2 * f - 1));
    }
    pts.push([s, side * z]);
  }
  return pts;
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const { size, gape, catchAt, lure, spores, reach, stalk, teeth, halo } = fx.p;
  const D = DURATION;
  const k = size * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const snapT = catchAt;
  const leafY = HINGE * k * stalk;
  const L = LOBE_LEN * k;
  const toothN = Math.round(teeth);
  const phase = fx.rand.range(0, 6.283);
  const dx = Math.cos(YAW) * Math.cos(LEAN);
  const dy = Math.sin(LEAN);
  const dz = -Math.sin(YAW) * Math.cos(LEAN);

  // The gape opens after the start, holds while the lure drifts, then snaps shut with a small rattle.
  const gapeAt = (T: number): number => {
    if (T < snapT) {
      const grow = calm ? ease.inOut(clamp01(T / 0.8)) : ease.outCubic(clamp01(T / 0.58));
      return gape * (0.28 + 0.72 * grow);
    }
    const dt = T - snapT;
    if (calm) return gape * (1 - ease.inOut(clamp01(dt / 0.4)));
    const close = ease.outCubic(clamp01(dt / 0.12));
    const since = dt - 0.13;
    const rattle = since > 0 ? 0.075 * Math.sin(since * 20) * Math.exp(-since * 8) * clamp01(since / 0.04) : 0;
    return gape * Math.max(0, (1 - close) + rattle);
  };
  const swayAt = (T: number): number => 0.045 * Math.sin(T * 3.3 + phase) * (1 - 0.6 * clamp01((T - snapT) / 0.5));
  const phiUpper = (T: number): number => LEAN + gapeAt(T) + swayAt(T);
  const phiLower = (T: number): number => LEAN - gapeAt(T) + swayAt(T);

  const leafAlpha = keys([0, 1], [0.87, 1], [0.985, 0], [1, 0]);

  const lumeAt = (T: number): number => {
    const open = clamp01(gapeAt(T) / Math.max(gape, 0.01));
    const flare = 0.85 * Math.exp(-Math.pow((T - snapT) / 0.16, 2));
    const post = 0.8 * Math.exp(-Math.max(0, T - snapT) / 0.55);
    const pre = 0.45 + 0.35 * open;
    const out = 1 - ease.inOut(clamp01((T - (D - 0.7)) / 0.5));
    return (T < snapT ? pre : post + flare) * out;
  };
  const envAt = (T: number): number => {
    const rise = ease.outCubic(clamp01(T / 0.55));
    const flare = 0.5 * Math.exp(-Math.pow((T - snapT) / 0.17, 2));
    const base = T < snapT ? rise * (0.82 + 0.18 * Math.sin(T * 4.6 + phase)) : 0.58 + 0.42 * Math.exp(-Math.max(0, T - snapT) / 0.45);
    const out = 1 - ease.inOut(clamp01((T - (D - 0.72)) / 0.52));
    return clamp01((base + flare) * out);
  };

  // The bug flies along a spatial arc to the open mouth, hovers in front of the lure and dives in at the snap.
  const bugStart = 0.16;
  const flyEnd = Math.max(bugStart + 0.5, snapT - 0.55);
  const diveStart = Math.max(flyEnd + 0.05, snapT - 0.2);
  const mouthAt = (r: number): Vec3 => [dx * r, leafY + dy * r, dz * r];
  const startPos: Vec3 = [1.28 * k, leafY + 0.78 * k, 0.55 * k];
  const hoverCentre = mouthAt(0.44 * k);
  const hoverAt = (T: number): Vec3 => {
    const w = T * 3.3 + phase;
    return [
      hoverCentre[0] + 0.09 * k * Math.cos(w),
      hoverCentre[1] + 0.07 * k * Math.sin(w * 1.32),
      hoverCentre[2] + 0.07 * k + 0.05 * k * Math.sin(w),
    ];
  };
  const catchPoint = mouthAt(0.24 * k);
  const bugAt = (T: number): Vec3 => {
    if (T <= bugStart) return startPos;
    if (T < flyEnd) {
      const q = ease.inOut(clamp01((T - bugStart) / (flyEnd - bugStart)));
      const h = hoverAt(flyEnd);
      return [
        startPos[0] + (h[0] - startPos[0]) * q,
        startPos[1] + (h[1] - startPos[1]) * q + 0.12 * k * Math.sin(Math.PI * q),
        startPos[2] + (h[2] - startPos[2]) * q,
      ];
    }
    if (T < diveStart) return hoverAt(T);
    const a = hoverAt(diveStart);
    const q = ease.inOut(clamp01((T - diveStart) / Math.max(0.07, snapT - diveStart)));
    return [a[0] + (catchPoint[0] - a[0]) * q, a[1] + (catchPoint[1] - a[1]) * q, a[2] + (catchPoint[2] - a[2]) * q];
  };
  const bugSize = (T: number): number => {
    if (T <= bugStart) return 0;
    const grow = ease.outCubic(clamp01((T - bugStart) / 0.16));
    const eaten = 1 - ease.outCubic(clamp01((T - (snapT - 0.12)) / 0.12));
    return 0.32 * k * grow * eaten;
  };
  const bugAlpha = (T: number): number => {
    if (T <= bugStart) return 0;
    return clamp01((T - bugStart) / 0.12) * (1 - clamp01((T - (snapT - 0.1)) / 0.1));
  };

  // 1. Pool of leaf light on the floor around the plant: soft light where the style allows it, a clean floor ring
  //    in the flat styles so it never paints a solid patch under the stalk.
  const poolGrow = (u: number) => {
    const T = u * D;
    return (0.46 + 0.54 * ease.outCubic(clamp01(T / 0.85))) * (0.78 + 0.22 * envAt(T));
  };
  if (flat) {
    fx.shape(ring, {
      name: 'glow', space: 'ground', pos: [0.12 * k, 0, 0.01],
      size: (u) => reach * k * 0.86 * poolGrow(u),
      color: 'primary', color2: 'core', color3: 'secondary',
      alpha: (u) => clamp01(envAt(u * D)),
      glow: 0.15,
      p: { radius: 0.84, width: 0.15, bloom: 0.35 },
    });
  } else {
    fx.shape(glow, {
      name: 'glow', space: 'ground', pos: [0.12 * k, 0, 0.01],
      size: (u) => reach * k * 0.9 * poolGrow(u),
      color: 'primary', color2: 'core',
      alpha: (u) => clamp01(envAt(u * D)),
      glow: 0.7,
      p: { radius: 0.95, power: 1.9 },
    });
  }

  // 2. Soft halo around the glowing mouth, behind the leaf (soft styles only; flat styles keep the leaf clean).
  const haloPos = mouthAt(0.38 * k);
  if (!flat) {
    fx.shape(glow, {
      name: 'glow', pos: [haloPos[0], haloPos[1], 0.02 * k],
      size: (u) => halo * k * 0.8 * (0.78 + 0.22 * envAt(u * D)),
      color: 'primary', color2: 'core',
      alpha: (u) => clamp01(envAt(u * D) * 0.62),
      glow: 0.7,
      p: { radius: 0.92, power: 2.1 },
    });
  }

  // 3. The stalk: a slim lathe from the ground up into the hinge.
  const stemProfile: [number, number][] = [
    [0.085, 0], [0.064, 0.12], [0.052, 0.34], [0.05, 0.62], [0.082, 0.78], [0.03, 0.84],
  ];
  fx.mesh({
    name: 'leaf', geometry: { kind: 'lathe', segments: 14, profile: stemProfile },
    pos: [0, 0, 0] as Vec3, size: (leafY + 0.04 * k) / 0.84, variation: 0,
    alpha: leafAlpha, rim: 0.42, emissive: 0.22,
    color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none',
  });

  // 4. The two hinged lobes: solid extruded leaves swinging about the hinge, with a matching 2D shape for flat hosts.
  for (const s of [1, -1] as const) {
    const phi = s === 1 ? phiUpper : phiLower;
    fx.mesh({
      name: 'leaf', geometry: { kind: 'extrude', outline: lobeOutline(toothN, s), depth: 0.14, bevel: 0.012 },
      pos: [0, 0, leafY] as Vec3, size: L, variation: 0,
      rot: YAW, tilt: (u) => -phi(u * D),
      alpha: leafAlpha, rim: 0.55, emissive: 0.2,
      color: 'primary', color2: 'secondary', color3: 'accent',
      fallback: {
        shape: trapLeaf,
        spec: {
          name: 'leaf', pos: [0, leafY], size: L, rot: (u) => phi(u * D), alpha: leafAlpha,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.28 : 0,
          p: { teeth: toothN, tooth: TOOTH, side: s, lume: (u) => lumeAt(u * D) },
        },
      },
    });
  }

  // 5. Bright core of the lure at the open mouth, in front of the leaf: a small glowing lure dot.
  const corePos = mouthAt(0.4 * k);
  fx.shape(flat ? disc : glow, {
    name: 'glow', pos: [corePos[0], corePos[1], corePos[2] + 0.06 * k],
    size: (u) => k * (flat ? 0.17 * (0.85 + 0.25 * envAt(u * D)) : 0.26 + 0.1 * envAt(u * D)),
    color: 'accent', color2: 'core',
    alpha: (u) => clamp01(envAt(u * D) * 0.95),
    glow: soft ? 0.85 : 0.2,
    p: flat ? { radius: 0.82, hole: -0.1, bloom: 0.4 } : { radius: 0.9, power: 2.2 },
  });

  // 6. The bug's flight streak, arcing in space toward the mouth (part of the same bug).
  const trailAt = bugStart;
  const trailDur = snapT - bugStart + 0.42;
  const uSnap = (snapT - trailAt) / trailDur;
  const uEnd = Math.min(1, uSnap + 0.34 / trailDur);
  fx.ribbon({
    name: 'bug', at: trailAt, dur: trailDur, segments: 22,
    path: (s, u) => bugAt(Math.min(trailAt + u * trailDur, snapT) - (1 - s) * 0.52),
    width: (u) => 0.085 * k * (1 - ease.inOut(clamp01((u - uSnap) / Math.max(0.001, 1 - uSnap)))),
    taper: (s) => Math.pow(s, 0.88),
    color: ['primary', 'accent', 'core'],
    alpha: keys([0, 1], [uSnap, 1], [uEnd, 0], [1, 0]),
    glow: soft ? 0.85 : 0.12,
  });

  // 7. The bug itself: a glowing winged speck riding its own path.
  fx.shape(lureBug, {
    name: 'bug', pos: (u) => bugAt(u * D), facing: 'camera',
    size: (u) => bugSize(u * D), color: 'accent', color2: 'core', color3: 'primary',
    alpha: (u) => bugAlpha(u * D), glow: soft ? 0.6 : 0.14,
    p: { flap: (u) => 0.5 + 0.5 * Math.sin(u * D * 33 + phase), glow: soft ? 0.9 : 0.45 },
  });

  // 8. Lure motes drifting out of the leaf in three dimensions.
  const lureAt = mouthAt(0.32 * k);
  fx.field({
    name: 'lureMotes', sprite: 'mote', count: Math.round(lure * fx.intensity * (calm ? 0.65 : 1)),
    at: 0.07, emit: Math.max(0.15, snapT - 0.2), life: [0.45, 0.78],
    from: { shape: 'disc', r: 0.16 * k, at: [lureAt[0], lureAt[1]] },
    from3d: { shape: 'sphere', r: 0.17 * k, at: [lureAt[0], lureAt[1], lureAt[2] + 0.04 * k] },
    speed: [0.2 * k, 0.75 * k], gravity: -0.28, gravityZ: -0.06, drag: 1.2, dragZ: 1.2,
    flow: { strength: 0.22 * k, scale: 0.55 * k, scroll: 1.1, z: 0.16 },
    size: [0.052 * k, 0.1 * k], sizeOver: keys([0, 0.35], [0.18, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0.22, spin: [-1.5, 1.5],
  });

  // 9. Spores thrown out from the closing mouth, bursting in all directions.
  const sporeAt = mouthAt(0.3 * k);
  fx.field({
    name: 'spores', sprite: 'mote', count: Math.round(spores * fx.intensity * (calm ? 0.6 : 1)),
    at: snapT, emit: 0.07, life: [0.42, 0.78],
    from: { shape: 'disc', r: 0.2 * k, at: [sporeAt[0], sporeAt[1]] },
    from3d: { shape: 'sphere', r: 0.2 * k, at: [sporeAt[0], sporeAt[1], sporeAt[2] + 0.04 * k] },
    speed: [0.45 * k, 1.45 * k], gravity: -0.3, gravityZ: -0.2, drag: 1.7, dragZ: 1.8,
    flow: { strength: 0.3 * k, scale: 0.45 * k, scroll: 1.4, z: 0.25 },
    size: [0.048 * k, 0.098 * k], sizeOver: keys([0, 0.55], [0.12, 1], [0.7, 0.72], [1, 0]),
    alphaOver: keys([0, 0], [0.07, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0.22, spin: [-3, 3],
  });

  // 10. Snap: a ring on the floor and a spiky flash at the mouth.
  fx.shape(ring, {
    name: 'snap', space: 'ground', at: snapT, dur: 0.62, pos: [0.14 * k, 0, 0.02],
    size: (u) => reach * k * (0.4 + 0.44 * ease.outCubic(u)),
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: fall(0.05, ease.out),
    glow: soft ? 0.85 : 0.12,
    p: { radius: ramp(0.16, 0.86, ease.outCubic), width: ramp(0.26, 0.03, ease.out), bloom: soft ? 1 : 0.3 },
  });
  const burstPos = mouthAt(0.32 * k);
  fx.shape(burst, {
    name: 'snap', at: snapT, dur: 0.34, pos: (): Vec3 => [burstPos[0], burstPos[1], burstPos[2] + 0.06 * k],
    facing: 'camera',
    size: (u) => 0.56 * k * (0.62 + 0.5 * ease.outCubic(u)),
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: fall(0.05, ease.out),
    glow: soft ? 0.75 : 0.12,
    p: { radius: ramp(0.46, 0.98, ease.outCubic), spikes: 9, sharp: 1.5, inner: 0.1, jitter: 0.4 },
  });

  // 11. Host light pulsing with the lure and the snap.
  fx.light({
    name: 'glow', color: 'primary',
    pos: [haloPos[0], haloPos[1], 0.06 * k],
    radius: 2.3 * k * halo,
    intensity: (u) => envAt(u * D) * 1.5 * k,
  });

  fx.sound('chime', { at: 0.1, volume: 0.26, pitch: 1.3 });
  fx.sound('pop', { at: snapT, volume: 0.55, pitch: 1.4 });
  fx.sound('sparkle', { at: snapT + 0.06, volume: 0.3, pitch: 1.15 });
  fx.feel({ at: snapT, shake: 0.1, hitstop: 26, zoom: 0.025 });
  fx.signal('catch', snapT);
}

export default defineEffect({
  id: 'nature.glowing-leaf-catch',
  title: 'Glowing leaf catches bug',
  category: 'nature',
  use: 'Place on the ground where a glowing trap leaf should lure a passing bug and snap shut around it.',
  find: {
    en: ['glowing leaf catches bug', 'lure leaf trap snaps shut', 'glowing trap leaf catches a fly', 'bioluminescent plant snare', 'carnivorous leaf snap'],
    zh: ['发光叶片捕虫', '发光捕虫叶合拢', '叶片诱捕小虫', '食虫叶发光诱捕', '捕虫叶夹住虫子'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 2.45,
  center: [0.22, 0.62],
  kind: 'peel',
  objects: ['leaf', 'bug'],
  elemental: true,
  params: {
    size: { default: 1, min: 0.85, max: 1.12, about: 'Overall size of the trap leaf, its stalk and the bug.' },
    gape: { default: 0.62, min: 0.35, max: 0.82, about: 'How far the two lobes open apart before the snap, in radians.' },
    catchAt: { default: 1.32, min: 0.95, max: 1.7, about: 'Seconds from the start until the leaf snaps shut.' },
    lure: { default: 24, min: 8, max: 44, about: 'How many glowing lure motes drift out from the leaf.' },
    spores: { default: 36, min: 14, max: 72, about: 'How many luminous spores burst out when the trap closes.' },
    reach: { default: 1.05, min: 0.75, max: 1.28, about: 'Radius of the ground light pool and the snap ring.' },
    stalk: { default: 1, min: 0.8, max: 1.12, about: 'Height of the stalk holding the trap leaf.' },
    teeth: { default: 4, min: 0, max: 6, about: 'Number of marginal teeth on each leaf lobe; 0 for a smooth rim.' },
    halo: { default: 1, min: 0.7, max: 1.1, about: 'Radius of the soft glow around the leaf.' },
  },
  variants: {
    snapTrap: {
      about: 'A big, toothy orange trap that clamps shut fast with a dense cloud of spores.',
      colors: ['#ff8a3c', '#7c2618', '#ffe066', '#fff6cc'],
      speed: 1.15,
      params: { gape: 0.82, catchAt: 1.05, teeth: 6, spores: 64, lure: 16, size: 1.08 },
    },
    moonGlow: {
      about: 'A calm pale-blue trap that lures with many slow motes before closing gently.',
      colors: ['#7cc8ff', '#2a3f8f', '#b69cff', '#eaffff'],
      speed: 0.82,
      params: { catchAt: 1.62, gape: 0.48, teeth: 2, lure: 42, halo: 1.08 },
    },
    tinyBud: {
      about: 'A small smooth-edged leaf on a short stalk for a modest catch.',
      colors: ['#7fe07f', '#1e6a4a', '#f4ff9c', '#ffffe2'],
      scale: 0.78,
      params: { size: 0.88, stalk: 0.82, teeth: 0, spores: 20, reach: 0.82, halo: 0.78 },
    },
    wideJaws: {
      about: 'A wide-gaping purple trap with a broad ring and heavy spore burst for a big lunge.',
      colors: ['#c77dff', '#4a1e8a', '#5ff0e0', '#fff0ff'],
      speed: 0.95,
      params: { gape: 0.82, reach: 1.28, halo: 1.08, spores: 68, catchAt: 1.2, size: 1.05 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
