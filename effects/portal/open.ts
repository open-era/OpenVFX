import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { lampPool } from '../../shapes/lamp.ts';
import { core } from '../../shapes/matter.ts';
import { portalGlow, portalWell } from '../../shapes/portal.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'gateRadius'
  | 'armCount'
  | 'swirlTurns'
  | 'twistAmount'
  | 'arcCount'
  | 'moteCount'
  | 'rimThickness'
  | 'floorGlow';

const DURATION = 1.15;
const DISC = 0.8;
const POOL_R = 0.78;

/** Portal opening size curve over u in 0..1: snaps open with a burst, holds briefly at full ring, then zips cleanly to 0. */
function gateEnvelope(calm: boolean): (u: number) => number {
  return (u) => {
    if (u < 0.26) {
      const t = u / 0.26;
      return 0.1 + 0.9 * (calm ? ease.outCubic(t) : ease.outBack(t));
    }
    if (u < 0.62) {
      const t = (u - 0.26) / 0.36;
      return 1 - 0.06 * t;
    }
    if (u >= 0.94) return 0;
    const t = clamp01((u - 0.62) / 0.32);
    return 0.94 * (1 - t * t);
  };
}

/** Shared builder for full and reduced-motion (`calm`) versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    gateRadius: R,
    armCount,
    swirlTurns,
    twistAmount,
    arcCount,
    moteCount,
    rimThickness,
    floorGlow,
  } = fx.p as Record<Params, number>;

  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const calmK = calm ? 0.55 : 1;

  const arms = Math.max(2, Math.round(armCount));
  const phase = fx.rand.next();
  const baseAngle = phase * TAU;
  // Stand the circular portal cleanly above the floor (y = 0) so in 3D it hovers right over its floor contact glow.
  const liftY = R * 1.02;
  const quad = R / DISC;
  const env = gateEnvelope(calm);
  const spinAmount = calm ? 0.18 * swirlTurns : swirlTurns;
  const twist = -twistAmount;
  const turnCurve = (u: number): number => spinAmount * ease.out(u);

  const spiral = {
    radius: DISC,
    hole: 0.24,
    arms,
    twist,
    spin: 0,
    turn: turnCurve,
    phase,
  };

  // ---- 1. Ground contact glow & expanding floor shockwave directly beneath the opening portal (space: 'ground').
  // Elliptical floor glow along the doorway width reads naturally in 3D and as a crisp ground reflection in 2D.
  if (floorGlow > 0.02) {
    const poolR = R * 1.08 * floorGlow;
    const poolQuad = poolR / POOL_R;
    const floorEnv = keys([0, 0.16], [0.2, 1], [0.64, 0.88], [0.93, 0]);

    fx.shape(lampPool, {
      name: 'floor',
      space: 'ground',
      at: 0.01,
      dur: 1.04,
      size: [(u) => poolQuad * floorEnv(u), (u) => poolQuad * 0.44 * floorEnv(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: flat ? 0 : 0.74,
      alpha: flat ? 1 : keys([0, 0.28], [0.2, 0.92], [0.68, 0.72], [0.95, 0]),
      p: {
        radius: POOL_R,
        level: keys([0, 0.55], [0.22, 1], [0.72, 0.65], [1, 0.1]),
        caustic: 0.72,
        shimmer: calm ? 0.2 : 0.9,
        phase,
      },
    });

    const waveSize = R * 1.38 * floorGlow;
    if (flat) {
      fx.shape(solidRing, {
        name: 'floor',
        space: 'ground',
        at: 0.02,
        dur: 0.6,
        size: [waveSize, waveSize * 0.58],
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.14, 0.92, ease.outCubic),
          width: keys([0, 0.16 * rimThickness], [0.24, 0.12 * rimThickness], [0.9, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'floor',
        space: 'ground',
        at: 0.02,
        dur: 0.6,
        size: waveSize,
        color: 'accent',
        color2: 'core',
        glow: 0.92,
        alpha: fall(0.2, ease.out),
        p: {
          radius: ramp(0.14, 0.92, ease.outCubic),
          width: ramp(0.14 * rimThickness, 0.02, ease.out),
        },
      });
    }
  }

  // ---- 2. Tearing & swirling portal vortex core (facing upright in 3D).
  fx.shape(portalWell, {
    name: 'vortex',
    facing: 'upright',
    at: 0.01,
    dur: 1.07,
    pos: [0, liftY, -0.02],
    size: (u) => quad * env(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'secondary',
    glow: flat ? 0 : 0.14,
    alpha: flat ? 1 : keys([0, 0.25], [0.15, 0.98], [0.74, 0.94], [0.95, 0]),
    p: spiral,
  });

  fx.shape(portalGlow, {
    name: 'vortex',
    facing: 'upright',
    at: 0.01,
    dur: 1.07,
    pos: [0, liftY, 0.03],
    size: (u) => quad * env(u),
    color: 'primary',
    color2: 'core',
    glow: flat ? 0 : 0.9,
    alpha: flat ? 1 : keys([0, 0.22], [0.15, 1], [0.76, 0.9], [0.95, 0]),
    p: { ...spiral, band: 0, crest: 1.08, ring: 1 },
  });

  // ---- 3. Expanding 3D luminous portal ring gate (3D torus mesh + upright glowing rim + opening shockwave).
  fx.mesh({
    name: 'ring',
    geometry: 'ring3',
    space: 'view',
    at: 0.01,
    dur: 1.05,
    pos: [0, liftY, 0],
    size: (u) => R * 1.02 * env(u),
    rot: (u) => baseAngle + u * TAU * 0.45 * calmK,
    tilt: (u) => (calm ? 0.04 : 0.12) * Math.sin(u * Math.PI),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    emissive: flat ? 0.28 : 0.78,
    rim: 0.88,
    erode: keys([0, 0], [0.68, 0.14], [0.96, 1]),
    alpha: flat ? 1 : keys([0, 0.32], [0.16, 0.96], [0.76, 0.88], [0.96, 0]),
    fallback: 'none',
  });

  fx.shape(portalGlow, {
    name: 'ring',
    facing: 'upright',
    at: 0.01,
    dur: 1.07,
    pos: [0, liftY, 0.05],
    size: (u) => quad * env(u),
    color: 'accent',
    color2: 'core',
    glow: flat ? 0 : 0.92,
    alpha: flat ? 1 : keys([0, 0.28], [0.15, 1], [0.78, 0.9], [0.95, 0]),
    p: { ...spiral, rim: 0.052 * rimThickness, crest: 0, ring: 0, band: 1 },
  });

  // Crisp expanding upright shockwave ring thrown off as the gate bursts open.
  const burstRingSize = R * 1.52;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring',
      facing: 'upright',
      at: 0,
      dur: 0.42,
      pos: [0, liftY, 0.07],
      size: burstRingSize,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.12, 0.92, ease.outCubic),
        width: keys([0, 0.16 * rimThickness], [0.22, 0.13 * rimThickness], [0.92, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring',
      facing: 'upright',
      at: 0,
      dur: 0.42,
      pos: [0, liftY, 0.07],
      size: burstRingSize,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: fall(0.15, ease.out),
      p: {
        radius: ramp(0.12, 0.92, ease.outCubic),
        width: ramp(0.15 * rimThickness, 0.03, ease.out),
      },
    });
  }

  // ---- 4. Dramatic sweeping 3D helical energy ribbons whipping in and out through the opening gate plane.
  const nArcs = Math.round(arcCount);
  if (nArcs > 0) {
    const arcW = (flat ? 0.12 : 0.165) * Math.sqrt(R / 1.25) * (0.72 + 0.28 * rimThickness);
    for (let i = 0; i < nArcs; i += 1) {
      const a0 = baseAngle + (i * TAU) / nArcs + fx.rand.range(-0.22, 0.22);
      const startAt = 0.01 + (i / Math.max(nArcs, 1)) * 0.14;
      const dur = 0.68 + fx.rand.range(-0.05, 0.07);
      const dirSign = i % 2 === 0 ? 1 : -1;
      const zReach = R * (0.72 + 0.32 * fx.rand.next()) * dirSign;
      const sweep = (1.85 + 0.6 * swirlTurns) * calmK;

      fx.ribbon({
        name: 'arcs',
        at: startAt,
        dur,
        segments: 20,
        path: (s, u) => {
          const ang = a0 + s * sweep + u * 2.2 * calmK;
          // Spirals from a wide outer shell inward past the ring rim and back out in z through the gate plane.
          const rad = R * (1.46 - 0.72 * Math.sin(s * Math.PI * 0.85)) * (0.48 + 0.6 * ease.outCubic(u));
          const z = zReach * Math.cos(s * Math.PI + u * 1.65);
          return [Math.cos(ang) * rad, liftY + Math.sin(ang) * rad, z];
        },
        head: ramp(0.24, 1, ease.outCubic),
        tail: ramp(0, 0.94, ease.inOut),
        width: (u) => arcW * bump(0.42)(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['core', 'accent', 'primary'],
        alpha: flat ? 1 : 0.92,
        glow: flat ? 0 : 0.98,
      });
    }
  }

  // ---- 5. Inward/outward 3D energy motes & bursting sparks (from3d field + flight.from3d sprites).
  const totalMotes = Math.max(6, Math.round(moteCount * fx.intensity));
  const burstSparks = Math.max(3, Math.round(totalMotes * 0.5));
  const swirlMotes = Math.max(3, totalMotes - burstSparks);
  const particleSizeOver = pix
    ? keys([0, 0.52], [0.16, 1], [0.78, 0.85], [1, 0])
    : keys([0, 0.34], [0.16, 1], [0.8, 0.78], [1, 0]);
  const particleAlphaOver = pix ? undefined : fade(0.06, 0.28);

  // Outward opening burst sparks leaving from the ring in 3D space, arcing gently under real gravity.
  fx.sprites({
    name: 'motes',
    sprite: 'spark',
    at: 0.01,
    emit: 0.1,
    count: burstSparks,
    life: [0.34, 0.62],
    from: { shape: 'ring', r: R * 0.74, at: [0, liftY] },
    flight: {
      from3d: { shape: 'sphere', at: [0, liftY, 0], r: R * 0.6 },
      tilt: 0.38,
      dragZ: 2.1,
      flowZ: calm ? 0.1 : 0.36,
    },
    depthOffset: (p) => (p.r[3] - 0.5) * R * 1.75 * ease.out(p.u),
    speed: [2.0 * R * calmK, 3.9 * R * calmK],
    gravity: 2.8,
    drag: 2.5,
    rot: 'velocity',
    size: [0.058 * k, 0.105 * k],
    aspect: [1.65, 3.1],
    sizeOver: particleSizeOver,
    alphaOver: particleAlphaOver,
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.96,
  });

  // 3D volumetric swirling energy motes drawn inward through the opening portal field (buoyant negative gravity).
  fx.field({
    name: 'motes',
    sprite: 'mote',
    at: 0.05,
    emit: 0.24,
    count: swirlMotes,
    life: [0.46, 0.76],
    from3d: { shape: 'sphere', r: R * 0.98, at: [0, liftY, 0] },
    speed: [0.38 * R * calmK, 1.0 * R * calmK],
    orbit: calm ? 0 : [1.9 * swirlTurns, 3.3 * swirlTurns],
    pull: { to: [0, liftY], over: (u) => 0.72 * ease.in(u) },
    gravity: -0.9,
    drag: 1.4,
    dragZ: 1.6,
    flow: { strength: calm ? 0.08 : 0.3, scale: 0.75, z: calm ? 0.1 : 0.42 },
    size: [0.062 * k, 0.115 * k],
    sizeOver: particleSizeOver,
    alphaOver: particleAlphaOver,
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0 : 0.94,
  });

  // ---- 6. Crisp opening flash at the tear point + dynamic scene light.
  const flashSize = (u: number): number => R * 0.98 * keys([0, 0.42], [0.2, 1], [0.8, 0.22], [1, 0])(u);
  fx.shape(core, {
    name: 'flash',
    at: 0,
    dur: 0.32,
    pos: [0, liftY, 0.08],
    size: flashSize,
    rot: baseAngle,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.98,
    alpha: flat ? 1 : ramp(0.96, 0, ease.out),
    p: {
      radius: keys([0, 0.44], [0.24, 0.6], [1, 0.05]),
      corona: ramp(0.95, 0.1),
      speed: calm ? 0.3 : 1.4,
    },
  });

  fx.light({
    name: 'flash',
    at: 0,
    dur: 0.92,
    pos: [0, liftY, 0],
    color: 'primary',
    intensity: (u) => (u < 0.2 ? 2.2 * ease.out(u / 0.2) : 2.2 * (1 - (u - 0.2) / 0.8) ** 2) * fx.intensity,
    radius: R * 3.6,
  });

  // ---- Feel & audio: crisp portal tear, energy whoosh and shimmering arrival.
  fx.feel({ at: 0.03, shake: 0.16, zoom: 0.03 });
  fx.sound('portal', { at: 0, volume: 0.76, pitch: 1.06 });
  fx.sound('whoosh', { at: 0.04, volume: 0.62, pitch: 1.15 });
  fx.sound('shimmer', { at: 0.16, volume: 0.46, pitch: 1.12 });
}

export default defineEffect({
  id: 'portal.open',
  title: 'Portal open',
  category: 'portal',
  kind: 'vortex',
  objects: [],
  use: 'A one-shot portal opening burst: a tearing swirl expands into a luminous ring gate with inward and outward energy arcs, a floor glow and an opening flash.',
  find: {
    en: ['portal open', 'open portal', 'portal burst', 'portal spawn', 'portal appear', 'warp open', 'rift burst'],
    zh: ['传送门开启', '打开传送门', '传送门爆发', '空间门展开'],
  },
  events: ['spawn', 'teleport.in'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  center: [0, 0.95],
  extentMax: 5.8,
  elemental: true,
  params: {
    gateRadius: { default: 1.25, min: 0.6, max: 2.1, about: 'Peak radius of the opening portal ring gate, in units.' },
    armCount: { default: 4, min: 2, max: 7, about: 'Number of swirling spiral arms inside the tearing portal; rounded to a whole number.' },
    swirlTurns: { default: 1.3, min: 0.4, max: 2.6, about: 'How fast the vortex arms spin as the portal bursts open.' },
    twistAmount: { default: 5.5, min: 1.5, max: 10, about: 'How tightly the spiral arms coil inward around the core.' },
    arcCount: { default: 4, min: 0, max: 7, about: 'Sweeping 3D energy ribbons whipping around the opening ring; 0 for none. Rounded to a whole number.' },
    moteCount: { default: 30, min: 6, max: 64, about: 'Energy motes and sparks bursting outward in 3D space when the gate tears open.' },
    rimThickness: { default: 1.0, min: 0.45, max: 1.8, about: 'Thickness of the luminous portal ring frame and shockwave.' },
    floorGlow: { default: 1.0, min: 0, max: 1.5, about: 'Reach of the cast light pool and ground shockwave beneath the portal; 0 for none.' },
  },
  variants: {
    arcane: {
      about: 'A vibrant violet-cyan arcane gateway with five tight spiral arms, dense sweeping ribbons and shimmering motes.',
      colors: ['#b54dff', '#3c0b8c', '#73f0ff'],
      params: { armCount: 5, twistAmount: 8, arcCount: 6, moteCount: 44 },
    },
    infernal: {
      about: 'A blazing crimson-gold hellgate rip: wide thick ring, fast violent swirl, dense sparks and strong shake.',
      colors: ['#ff5e1a', '#8c0f00', '#ffe04a'],
      params: { gateRadius: 1.65, rimThickness: 1.55, swirlTurns: 2.1, moteCount: 52 },
      shake: 1.8,
    },
    mini: {
      about: 'A compact quick-spawn pocket rift: small gate, few arcs, brisk opening burst and light floor contact.',
      params: { gateRadius: 0.7, armCount: 3, arcCount: 2, moteCount: 14, floorGlow: 0.6 },
      speed: 1.3,
    },
    void: {
      about: 'A dark abyssal tear: deep violet-indigo vortex with tightly coiled arms, slow ominous swirl and no floor glow.',
      colors: ['#7c4dff', '#1a073d', '#d1b3ff'],
      params: { armCount: 3, swirlTurns: 0.65, twistAmount: 9, floorGlow: 0 },
      parts: { floor: { off: true } },
      speed: 0.78,
    },
    celestial: {
      about: 'A radiant golden sanctuary doorway with six open spiral arms, thick luminous rim and wide floor radiance.',
      colors: ['#ffd859', '#99600e', '#fffbe0'],
      params: { gateRadius: 1.55, armCount: 6, twistAmount: 3, floorGlow: 1.4, rimThickness: 1.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
