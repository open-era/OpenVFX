import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, ShapeDef, ShapeSpec } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { silkMoth } from '../../shapes/silk-moth.ts';

const DURATION = 2;
const RELEASE = 0.55;
const BEAT = 1; // one heartbeat a second, two in a loop
const H = 1; // chest height above the floor origin, in units
const FLAT = Math.sqrt(3) / 2; // a vertical hoop in the 2D view is 0.866 as tall as it is wide
const Y = FLAT * H; // where the chest projects in the flat view

type Param = 'radius' | 'bellSize' | 'tubeReach' | 'gap' | 'mothLift' | 'spread' | 'swarm' | 'halo';

/** A gaussian bump on a unit ring, so one-second curves close cleanly across the loop boundary. */
const pulseAt = (u: number, c: number, w: number): number => {
  const d = u - c - Math.round(u - c);
  return Math.exp(-(d * d) / (w * w));
};

/** The lub-dub swell of one heartbeat: a strong first ring and a softer second one `gap` after it. */
const thumpOf = (gap: number) => (u: number): number => 0.95 * pulseAt(u, 0.1, 0.075) + 0.62 * pulseAt(u, 0.1 + gap, 0.06);

function buildHeart(fx: Fx<Param>, calm: boolean): void {
  const { radius, bellSize, tubeReach, gap, mothLift, spread, swarm, halo } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = radius * k;
  const bR = bellSize * k;
  const thump = thumpOf(gap);
  const closeShape = { size: (u: number): number => Math.max(0, 1 - u * 1.3) ** 2 };
  const closeSoft = { size: (u: number): number => Math.max(0, 1 - u * 1.25) ** 2 };

  // ---- 1. The floor the character stands on: a warm pool and a small ripple under each beat (contact marks).
  if (soft) {
    fx.shape(glow, {
      name: 'floorMark', space: 'ground', at: 0, dur: BEAT, loop: true, close: closeSoft,
      size: (u) => R * 0.5 * halo * (0.72 + 0.28 * thump(u)),
      color: 'gold', color2: 'secondary', alpha: 0.46, glow: 0.55,
      p: { radius: 1, power: 2.2 },
    });
  } else {
    fx.shape(disc, {
      name: 'floorMark', space: 'ground', at: 0, dur: BEAT, loop: true, close: closeSoft,
      size: (u) => R * 0.36 * halo * (0.72 + 0.28 * thump(u)),
      color: 'gold', color2: 'secondary', glow: 0.3,
      p: { radius: 0.9, hole: -0.1, bloom: 0.3 },
    });
  }
  fx.shape(ring, {
    name: 'floorMark', space: 'ground', at: 0, dur: BEAT, loop: true, close: closeSoft,
    size: R * 0.62,
    color: 'core', color2: 'gold', glow: 0.55,
    alpha: keys([0, 0], [0.07, 1], [0.55, 0.85], [0.92, 0], [1, 0]),
    p: {
      radius: (u) => 0.04 + 0.72 * ease.outCubic(u),
      width: keys([0, 0], [0.07, 0.095], [0.5, 0.06], [0.92, 0], [1, 0]),
      bloom: 0.8,
    },
  });

  // ---- 2. The warm halo at the chest, pulsing with every heartbeat (soft themes only; flat themes have the bell).
  if (soft) {
    fx.shape(glow, {
      name: 'glow', at: 0, dur: BEAT, loop: true, pos: [0, Y], close: closeSoft,
      size: (u) => bR * halo * (1.35 + 0.8 * thump(u)),
      color: 'core', color2: 'gold', alpha: 0.4, glow: 0.9,
      p: { radius: 1, power: 2.1 },
    });
  }
  fx.light({ name: 'glow', at: 0, dur: BEAT, loop: true, pos: [0, Y], color: 'gold',
    intensity: (u) => halo * (0.18 + 0.75 * thump(u)), radius: 2.3 * R + bR,
    close: { alpha: (u) => Math.max(0, 1 - u * 1.4) ** 2 } });

  // ---- 3. Golden heartbeat rings standing upright in space around the chestpiece: real tori (ring3),
  //         triggered as a lub-dub pair every second and dissolving outward as they widen.
  const ringErode = keys([0, 0], [0.42, 0.02], [0.76, 0.46], [0.95, 1], [1, 1]);
  const ringFallback = (at: number, reach: number): { shape: ShapeDef; spec: ShapeSpec } => ({
    shape: ring,
    spec: {
      at, dur: BEAT, loop: true, close: closeShape,
      size: reach,
      color: 'gold', color2: 'core', glow: 0.55,
      alpha: keys([0, 0], [0.06, 1], [0.55, 0.9], [0.92, 0], [1, 0]),
      p: {
        radius: (u: number) => 0.04 + 0.72 * ease.outCubic(u),
        width: (u: number) => 0.14 * (1 - 0.6 * u),
        bloom: 0.5,
      },
    },
  });
  const addRing = (at: number, reach: number, erode: (u: number) => number, c2: Role): void => {
    fx.mesh({
      name: 'rings', geometry: 'ring3', count: 1, variation: 0, at, dur: BEAT, loop: true,
      pos: [0, 0, H], rot: Math.PI / 2, tilt: Math.PI / 2,
      size: (u) => reach * ease.outCubic(u),
      erode,
      close: closeShape,
      color: 'gold', color2: c2, color3: 'core',
      rim: 0.7, emissive: soft ? 0.55 : 0.35,
      fallback: ringFallback(at, reach),
    });
  };
  addRing(0, R, ringErode, 'secondary');
  addRing(gap, R * 0.76, keys([0, 0], [0.36, 0.02], [0.66, 0.46], [0.9, 1], [1, 1]), 'accent');

  // ---- 4. The stethoscope head on the chest: a solid brass chestpiece (dome, rim and stem lug), body upright.
  const closeBell = { size: (u: number): number => Math.max(0, 1 - u * 1.25) ** 2 };
  fx.mesh({
    name: 'bell', geometry: 'dome', count: 1, variation: 0,
    size: bR, pos: [0, -0.02, H], rot: -Math.PI / 2, tilt: Math.PI / 2,
    color: 'gold', color2: 'secondary', color3: 'core',
    rim: 0.85, emissive: soft ? 0.32 : 0.22,
    close: closeBell,
    fallback: {
      shape: disc,
      spec: {
        pos: [0, Y], size: bR, color: 'gold', color2: 'secondary', glow: 0.4, close: closeBell,
        p: { radius: 0.78, hole: -0.1, bloom: 0.3 },
      },
    },
  });
  fx.mesh({
    name: 'bell', geometry: 'ring3', count: 1, variation: 0,
    size: bR * 1.03, pos: [0, -0.03, H], rot: Math.PI / 2, tilt: Math.PI / 2,
    color: 'gold', color2: 'secondary', color3: 'accent',
    rim: 0.85, emissive: soft ? 0.42 : 0.28,
    close: closeBell,
    fallback: {
      shape: ring,
      spec: {
        pos: [0, Y], size: bR * 1.03, color: 'gold', color2: 'accent', glow: 0.45, close: closeBell,
        p: { radius: 0.78, width: 0.13, bloom: 0.4 },
      },
    },
  });
  const stemAng = 0.62; // radians below the rightward horizontal
  const dirX = Math.cos(stemAng);
  const dirY = -Math.sin(stemAng);
  const stemLen = bR * 0.5;
  fx.mesh({
    name: 'bell', geometry: 'column', count: 1, variation: 0,
    size: stemLen,
    pos: [dirX * bR * 0.64, -0.04, H + dirY * bR * 0.64],
    rot: 0, tilt: Math.PI / 2 + stemAng,
    color: 'gold', color2: 'secondary', color3: 'core',
    rim: 0.75, emissive: soft ? 0.32 : 0.24,
    close: closeBell,
    fallback: {
      shape: disc,
      spec: {
        pos: [dirX * (bR * 0.64 + stemLen * 0.5), Y + dirY * (bR * 0.64 + stemLen * 0.5)],
        size: Math.max(0.035, stemLen * 0.42), color: 'secondary', color2: 'gold', close: closeBell,
        p: { radius: 0.78, hole: -0.1, bloom: 0.2 },
      },
    },
  });

  // ---- 5. The flexible stethoscope tube sweeping off the stem lug and down to the side.
  const tubeLen = tubeReach * k;
  const tubeX0 = dirX * (bR * 0.64 + stemLen);
  const tubeY0 = Y + dirY * (bR * 0.64 + stemLen);
  const tubePoint = (s: number, u: number): [number, number] => {
    const inv = 1 - s;
    const b1 = 3 * inv * inv * s;
    const b2 = 3 * inv * s * s;
    const b3 = s * s * s;
    const sway = calm ? 0 : Math.sin(TAU * u + s * 2.4) * 0.018 * k * s;
    return [tubeX0 + (0.52 * b1 + 1.05 * b2 + 1.32 * b3) * tubeLen + sway,
      tubeY0 + (0.22 * b1 - 0.18 * b2 - 0.95 * b3) * tubeLen + sway * 0.4];
  };
  fx.ribbon({
    name: 'tube', at: 0, dur: DURATION, loop: true,
    head: 1, tail: 0,
    width: (0.1 + 0.24 * bR) * k,
    taper: (s) => 0.86 + 0.14 * s,
    path: tubePoint,
    color: ['gold', 'secondary', 'accent'],
    alpha: 1, glow: 0.35, segments: 22,
    close: { alpha: (u: number): number => Math.max(0, 1 - u * 1.6) },
  });

  // ---- 6. Moths fluttering out of the chest (drawn wings, one pair per side each beat).
  const opening = keys([0, 0], [0.12, 1], [0.68, 0.96], [0.88, 0.46], [1, 0]);
  const baseSpan = 0.42 * k;
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    const phase = fx.rand.range(0, TAU);
    const span = baseSpan * (row ? 0.85 : 1) * fx.rand.range(0.92, 1.08);
    const lift = mothLift * k * (row ? 0.76 : 1) * fx.rand.range(0.92, 1.06);
    const reach = spread * k * (row ? 0.95 : 0.62) * (i === 0 ? 0.8 : 1);
    const flutter = calm ? 0.25 : 1;
    const bank = (u: number): number => phase + TAU * (calm ? 0.5 : 1.15) * u;
    fx.shape(silkMoth, {
      name: 'moths', at: 0.02 + i * 0.05, dur: BEAT, loop: true, close: closeShape,
      pos: (u) => [
        side * (0.1 * k + reach * ease.outCubic(u)) + 0.07 * k * flutter * Math.sin(bank(u)) * Math.sin(Math.PI * u),
        Y + 0.09 * k + lift * (u + 0.42 * u * (1 - u)) + 0.06 * k * flutter * Math.sin(phase + TAU * 1.5 * u) * opening(u),
      ],
      rot: (u) => -side * 0.52 * (1 - 0.55 * u) - 0.2 * flutter * Math.cos(bank(u)),
      size: (u) => span * opening(u),
      color: 'core', color2: 'accent', color3: 'secondary',
      glow: 0.4,
      p: { fold: (u) => 0.82 + 0.16 * flutter * Math.sin(phase + TAU * 2.3 * u), bloom: soft ? 0.35 : 0 },
    });
  }

  // ---- 7. Golden wing scales shaken loose from the chest, spread through space (3D flight).
  const swarmCount = Math.max(1, Math.round(swarm * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'moths', sprite: 'mote',
    at: 0, dur: BEAT, loop: true, close: { size: (u: number): number => Math.max(0, 1 - u * 2.6) },
    count: swarmCount, emit: 0.18,
    life: [0.55, 0.8],
    from: { shape: 'disc', r: 0.16 * k, at: [0, Y + 0.02] },
    flight: { from3d: { shape: 'sphere', at: [0, H, 0.02], r: 0.16 * k }, tilt: 0.18, dragZ: 1.3, flowZ: 0.05 },
    speed: [0.35 * k, 0.95 * k], drag: 1.5,
    gravity: -0.5,
    wobble: { amp: 0.05 * k, freq: 5 },
    spin: [-6, 6],
    size: [0.032 * k, 0.062 * k],
    sizeOver: keys([0, 0], [0.15, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'gold', 'accent'],
    alphaOver: keys([0, 1], [0.72, 0.95], [1, 0]),
    glow: 0.85,
  });

  // ---- 8. Heartbeat sounds: a low monitor hum with a lub and dub tick each second.
  fx.sound('hum', { loop: true, volume: 0.12, pitch: 0.86 });
  for (const cycle of [0, 1]) {
    fx.sound('tick', { at: 0.1 + cycle, pitch: 0.62, volume: 0.24 });
    fx.sound('tick', { at: 0.1 + gap + cycle, pitch: 0.74, volume: 0.15 });
  }
}

export default defineEffect({
  id: 'energy.golden-heartbeat-rings',
  title: 'Golden heartbeat rings',
  category: 'energy',
  use: 'Place at a character\'s feet: golden heartbeat rings pulse outward from a stethoscope chestpiece on the sternum while golden moths flutter out of the chest.',
  find: {
    en: ['golden heartbeat rings from chest', 'heartbeat rings', 'stethoscope heartbeat glow', 'chest pulse rings',
      'golden heart monitor aura', 'moths from the chest heartbeat'],
    zh: ['胸口金色心跳光环', '心跳金环', '听诊器心跳光环', '胸口脉动金环', '胸口飞出飞蛾心跳'],
  },
  events: ['buff.regen', 'heal', 'ui.target'],
  elemental: true,
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  center: [0.1, 0.7],
  extent: 1.7,
  extentMax: 2.3,
  kind: 'rings',
  objects: ['bell', 'tube'],
  params: {
    radius: { default: 1.5, min: 1.1, max: 1.95, about: 'Reach of the widest golden heartbeat ring in units.' },
    bellSize: { default: 0.34, min: 0.24, max: 0.46, about: 'Radius of the stethoscope chestpiece on the chest.' },
    tubeReach: { default: 1, min: 0.55, max: 1.4, about: 'How far the stethoscope tube sweeps away from the chestpiece.' },
    gap: { default: 0.24, min: 0.12, max: 0.45, about: 'Seconds between the strong and the softer ring of one heartbeat.' },
    mothLift: { default: 1.05, min: 0.6, max: 1.5, about: 'How high the moths climb above the chest.' },
    spread: { default: 0.55, min: 0.3, max: 0.85, about: 'How far the moths fan out to either side of the chest.' },
    swarm: { default: 12, min: 4, max: 24, about: 'Number of golden wing scales shaken out of the chest each heartbeat.' },
    halo: { default: 1, min: 0.4, max: 1.6, about: 'Size and brightness of the warm halo at the chest and on the floor.' },
  },
  variants: {
    calmRest: {
      about: 'A slow resting heartbeat with a long pause between the beats, wide soft rings and only a few drowsy moths.',
      colors: ['#ffbe63', '#7d3b2e', '#ffd9a6', '#fff5e4'],
      speed: 0.78,
      params: { gap: 0.42, radius: 1.7, mothLift: 1.25, swarm: 6, halo: 1.25, tubeReach: 1.15, spread: 0.65 },
    },
    racingPulse: {
      about: 'A racing pulse: tight bright rings whip out fast with a dense cloud of golden wing scales and double beats.',
      colors: ['#ffe066', '#a83a1c', '#ff9a3c', '#fffbe0'],
      speed: 1.35,
      params: { gap: 0.12, radius: 1.35, swarm: 22, mothLift: 1.2, halo: 1.3 },
    },
    bareMonitor: {
      about: 'Only the golden heartbeat rings, chest glow and moths, with the stethoscope head and tube switched off.',
      colors: ['#7fe9ff', '#245a8a', '#c9fbff', '#ffffff'],
      params: { radius: 1.6, gap: 0.18, swarm: 14, halo: 1.15 },
      parts: { bell: { off: true }, tube: { off: true } },
    },
    grandBell: {
      about: 'A big brass chestpiece on a long curving tube, sending broad golden rings and a rich swarm of scales.',
      colors: ['#ffd24a', '#6b3d10', '#ffe9a8', '#fffbe8'],
      scale: 1.05,
      params: { bellSize: 0.46, tubeReach: 1.3, radius: 1.85, halo: 1.35, swarm: 16, gap: 0.3 },
    },
  },
  build(fx) {
    buildHeart(fx, false);
  },
  reduced(fx) {
    buildHeart(fx, true);
  },
});
