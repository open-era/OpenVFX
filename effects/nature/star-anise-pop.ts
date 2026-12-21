import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { starAniseSeeds } from '../../shapes/star-anise-seeds.ts';

type Params = 'size' | 'pop' | 'rock' | 'sparkles' | 'sparkSize' | 'burst' | 'burstSpeed' | 'ringRadius';

/** Eight narrow tapered boat carpels around the hub: radius 1 at the tips and 0.2 at the valleys. */
function starOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const half = Math.PI / 8;
  const prof: readonly (readonly [number, number])[] = [
    [-half, 0.2], [-0.2, 0.42], [-0.14, 0.66], [-0.075, 0.89], [0, 1], [0.075, 0.89], [0.14, 0.66], [0.2, 0.42],
  ];
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI * 2) / 8 - Math.PI / 2;
    for (const [da, r] of prof) pts.push([Math.cos(a + da) * r, Math.sin(a + da) * r]);
  }
  return pts;
}

/** Small eight-lobed seed knob at the hub, its lobes lining up with the carpels. */
function seedOutline(): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI * 2) / 16 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.24 : 0.11;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

const POD_GEOMETRY = { kind: 'extrude', outline: starOutline(), depth: 0.34, bevel: 0.035 } as const;
const SEED_GEOMETRY = { kind: 'extrude', outline: seedOutline(), depth: 0.46, bevel: 0.02 } as const;

function make(fx: Fx<Params>): void {
  const { size: podSize, pop, rock, sparkles, sparkSize, burst, burstSpeed, ringRadius } = fx.p;
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const s = podSize * k;
  const podAt = 0.02;
  const podDur = 1.42;

  // Pop-in scale: overshoot by `pop`, settle with a small bounce, hold, then shrink away cleanly.
  const grow = (u: number): number => {
    if (u <= 0) return 0;
    if (u >= 0.82) return 1 - ease.inCubic(clamp01((u - 0.82) / 0.18));
    if (u < 0.16) return (1 + pop) * ease.outCubic(u / 0.16);
    if (u < 0.24) return 1 + pop - (pop + 0.07) * ease.inOut((u - 0.16) / 0.08);
    if (u < 0.32) return 0.93 + (0.07 + pop * 0.3) * ease.outCubic((u - 0.24) / 0.08);
    if (u < 0.42) return 1 + pop * 0.3 - pop * 0.3 * ease.inOut((u - 0.32) / 0.1);
    return 1;
  };
  const born = (u: number): number => ease.outCubic(clamp01(u / 0.14));
  const endFade = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.82) / 0.18));
  const tiltAmp = calm ? 0 : rock;
  const tiltAt = (u: number): number => tiltAmp * Math.cos(clamp01(u / 0.7) * Math.PI * 2.4) * (1 - clamp01(u / 0.7));
  const swing = calm ? 0 : 1;
  const turnAt = (u: number): number => {
    const settle = 1 - ease.outCubic(clamp01(u / 0.42));
    const wobble = 0.12 * swing * Math.sin(clamp01((u - 0.42) / 0.5) * Math.PI);
    return -0.55 * settle + wobble;
  };
  const ringR = ringRadius * k;

  // 1. Contact marks on the floor: the shadow under the pod and a ring that expands with the pop.
  fx.shape(disc, {
    name: 'shadow', at: podAt, dur: podDur, space: 'ground',
    size: [u => s * 1.36 * born(u) * endFade(u), u => s * 0.68 * born(u) * endFade(u)],
    color: 'secondary', color2: 'ink', glow: 0, p: { radius: 0.84, hole: -0.1 },
  });
  fx.shape(ring, {
    name: 'ring', at: podAt, dur: 0.64, space: 'ground',
    size: u => ringR * (0.55 + 0.75 * ease.outCubic(u)),
    color: 'accent', color2: 'primary', glow: flat ? 0 : 0.65,
    p: { radius: u => 0.32 + 0.56 * ease.outCubic(u), width: u => 0.24 * Math.pow(1 - u, 1.2), bloom: 1 },
  });

  // 2. The star anise pod standing upright in space: an eight-carpel solid with a raised seed cluster.
  fx.mesh({
    name: 'pod', geometry: POD_GEOMETRY, size: u => s * grow(u), pos: [0, 0, s],
    count: 1, variation: 0, rot: turnAt, tilt: tiltAt,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.8, emissive: flat ? 0.16 : 0.4,
    fallback: 'none', at: podAt, dur: podDur,
  });
  fx.mesh({
    name: 'seeds', geometry: SEED_GEOMETRY, size: u => s * grow(u), pos: [0, 0, s],
    count: 1, variation: 0, rot: turnAt, tilt: tiltAt,
    color: 'secondary', color2: 'secondary', color3: 'primary',
    rim: 0.45, emissive: flat ? 0.12 : 0.22,
    fallback: 'none', at: podAt, dur: podDur,
  });
  fx.shape(starAniseSeeds, {
    name: 'seeds', at: podAt, dur: podDur,
    pos: [0, s, 0.26 * s],
    size: u => s * grow(u),
    color: 'accent', color2: 'primary', color3: 'core',
    glow: flat ? 0 : 0.2,
  });

  // 3. Sparkling glints twinkling in a shell around the pod, drifting gently upward.
  const sparkCount = Math.max(4, Math.round(sparkles * fx.intensity));
  fx.field({
    name: 'sparkles', sprite: 'flare', at: 0.04, count: sparkCount, emit: 0.66,
    life: [0.42, 0.86],
    from3d: { shape: 'sphere', at: [0, s, 0], r: s * 0.88 },
    from: { shape: 'disc', at: [0, s], r: s * 0.86 },
    speed: [0.12, 0.5], gravity: -0.16, drag: 0.9,
    size: [0.065 * sparkSize * k, 0.14 * sparkSize * k],
    aspect: [1, 1.5],
    rot: [0, TAU], spin: [-2.2, 2.2],
    sizeOver: keys([0, 0], [0.14, 1], [0.36, 0.35], [0.6, 1], [0.82, 0.55], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.36, 0.6], [0.6, 1], [0.82, 0.7], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.85,
  });

  // 4. A pop burst of sparks fountaining up and out from the pod under gravity.
  const burstCount = Math.max(4, Math.round(burst * fx.intensity));
  fx.field({
    name: 'burst', sprite: 'spark', at: 0.04, count: burstCount, emit: 0.16,
    life: [0.32, 0.64],
    from3d: { shape: 'cone', at: [0, s * 0.86, 0], r: s * 0.55, h: s * 0.5 },
    from: { shape: 'disc', at: [0, s], r: 0.06 },
    dir: Math.PI / 2, spread: 2.3,
    speed: [0.5 * burstSpeed * k, 1.15 * burstSpeed * k],
    gravity: 2.2, drag: 1.5,
    size: [0.042 * k, 0.085 * k],
    aspect: [1.6, 2.6], rot: 'velocity',
    sizeOver: keys([0, 0.35], [0.1, 1], [0.66, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.82], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.8,
  });

  fx.sound('pop', { at: 0.02, volume: 0.7, pitch: 1.06 });
  fx.sound('sparkle', { at: 0.07, volume: 0.58, pitch: 1.12 });
  fx.sound('chime', { at: 0.36, volume: 0.28, pitch: 1.2 });
  if (!calm) fx.feel({ at: 0.04, shake: 0.06 });
}

export default defineEffect({
  id: 'nature.star-anise-pop',
  title: 'Sparkling star anise pop',
  category: 'nature',
  use: 'Play where a star anise pod pops up out of the ground as a spice pickup or reward, sparkling with golden glints.',
  find: {
    en: ['sparkling star anise pops up', 'star anise pod pop up', 'sparkling star anise', 'star anise reveal', 'glittering star anise spice pop'],
    zh: ['八角闪烁弹出', '闪亮八角冒出', '星光八角弹出', '香料八角闪烁', '八角星爆出'],
  },
  events: ['pickup.item', 'spawn'],
  timing: 'once',
  duration: 1.8,
  extent: 1.7,
  extentMax: 2.3,
  center: [0, 0.75],
  kind: 'glints',
  objects: ['pod', 'seeds'],
  params: {
    size: { default: 0.6, min: 0.46, max: 0.78, about: 'Half-width of the star anise pod.' },
    pop: { default: 0.15, min: 0.05, max: 0.32, about: 'How far the pod overshoots as it pops up.' },
    rock: { default: 0.12, min: 0, max: 0.45, about: 'Tilt of the settling wobble; 0 for a steady rise.' },
    sparkles: { default: 52, min: 16, max: 90, about: 'Number of twinkling glints around the pod.' },
    sparkSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each sparkling glint.' },
    burst: { default: 44, min: 12, max: 72, about: 'Number of sparks in the pop burst.' },
    burstSpeed: { default: 2.4, min: 1.2, max: 3.6, about: 'Launch speed of the pop sparks.' },
    ringRadius: { default: 0.9, min: 0.5, max: 1.35, about: 'Reach of the ground ring under the pop.' },
  },
  variants: {
    starBurst: {
      about: 'A big celebratory pop with a fuller pod, brighter glints and a wide fast spray of sparks.',
      colors: ['#ffd45c', '#ff7a1a', '#fff4c8'],
      params: { size: 0.72, pop: 0.28, sparkles: 78, sparkSize: 1.35, burst: 62, burstSpeed: 3.3, ringRadius: 1.25 },
    },
    gentle: {
      about: 'A soft, slow little pop with few glints for calm menus and small rewards.',
      colors: ['#ffd9a8', '#c26a34', '#fff1dc'],
      speed: 0.8,
      params: { size: 0.5, pop: 0.08, rock: 0.06, sparkles: 22, sparkSize: 0.75, burst: 16, burstSpeed: 1.5, ringRadius: 0.65 },
    },
    mini: {
      about: 'A tiny compact pop for small pickups or crowded scenes.',
      params: { size: 0.46, pop: 0.18, sparkles: 26, sparkSize: 0.7, burst: 18, burstSpeed: 1.7, ringRadius: 0.55 },
    },
    emberSpice: {
      about: 'A warm red-orange spice pop with a big ground ring and a thick spray of sparks.',
      colors: ['#ff7a4a', '#a8281c', '#ffe0b8'],
      params: { size: 0.68, pop: 0.24, ringRadius: 1.25, sparkles: 58, burst: 50, burstSpeed: 2.9 },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
