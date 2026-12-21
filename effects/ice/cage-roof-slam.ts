import { clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { shockfront } from '../../shapes/matter.ts';
import { iceCageWalls, iceRoofSlab } from '../../shapes/ice-cage-roof.ts';

type Params =
  | 'width'
  | 'height'
  | 'roofThick'
  | 'dropGap'
  | 'fallTime'
  | 'hold'
  | 'impact'
  | 'shards'
  | 'frost';

/** Total play duration in seconds (once). */
const DUR = 1.45;
/** Seconds the solid cage and roof take to shrink away once they shatter. */
const FADE = 0.16;

/**
 * Shared builder for normal and reduced-motion (`calm = true`) versions: the calm version lowers the roof from a
 * shorter gap more slowly, drops the jolt and shock, and lets the frost settle gently. Particle counts are thinned
 * by the core, not here.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, height, roofThick, dropGap, fallTime, hold, impact, shards, frost } = fx.p;
  const power = fx.intensity;
  const k = Math.sqrt(power);
  const flat = fx.look.solid > 0;

  const W = width;
  const H = height;
  const T = roofThick;
  const gap = calm ? dropGap * 0.35 : dropGap;
  const tHit = Math.max(0.02, calm ? fallTime * 1.35 : fallTime);
  const tRelease = tHit + Math.max(0.1, hold);
  const roofDur = tRelease + FADE;

  // Roof quad half-size and resting centre (its body bottom sits on the cage top at y = H; teeth bite below it).
  const roofHh = T / 1.24;
  const roofHw = (W + 0.20) / 0.90;
  const roofRestY = H + 0.46 * roofHh;

  // Cage quad spans y -0.10 .. H + 0.04, x -(W + 0.13) .. W + 0.13.
  const cageCw = W + 0.13;
  const cageCh = (H + 0.14) / 2;
  const cageCy = (H - 0.06) / 2;
  const px = W / cageCh;
  const pillarHalf = 0.105 * W;
  const barHalf = pillarHalf / cageCh;

  // A tiny seeded tilt keeps two plays from drawing identical ice, and the cracks open just before the burst.
  const tilt = fx.rand.range(-0.016, 0.016);
  const crackStart = Math.max(tHit, tRelease - 0.20);
  const crackAt = (t: number): number => clamp01((t - crackStart) / Math.max(0.03, tRelease - crackStart));

  const dropAt = (t: number): number => {
    if (t < tHit) return gap * (1 - ease.inCubic(clamp01(t / tHit)));
    if (calm) return 0;
    const dt = t - tHit;
    return -0.045 * T * Math.exp(-dt * 16) * Math.cos(dt * 36);
  };
  const squashAt = (t: number): number => {
    if (calm || t < tHit) return 1;
    const dt = t - tHit;
    return 1 - 0.085 * Math.exp(-dt * 18) * Math.cos(dt * 34);
  };
  // In flat themes a shape whose alpha curve drops below its peak is shrunk to a mini copy floating at its
  // centre; instead the cracked cage and roof vanish on the release frame as the shard burst hides it, while
  // soft themes fade them out smoothly through the same burst.
  const solidAlpha = (t: number): number => {
    if (t < tRelease) return 1;
    if (flat) return 0;
    return Math.max(0, 1 - (t - tRelease) / FADE);
  };
  const sealAt = (t: number): number => {
    if (t < tHit) return 0;
    return Math.exp(-(t - tHit) * 14);
  };

  // ---- 1. Overhead ice roof: hangs high, drops in a fast accelerating fall, slams down and seals, then shatters ----
  fx.shape(iceRoofSlab, {
    name: 'roof',
    at: 0,
    dur: roofDur,
    pos: u => [0, roofRestY + dropAt(u * roofDur)],
    size: [roofHw, u => roofHh * squashAt(u * roofDur)],
    rot: tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: u => solidAlpha(u * roofDur),
    glow: calm ? 0.10 : 0.20,
    p: {
      crack: u => crackAt(u * roofDur),
      seal: u => sealAt(u * roofDur),
      teeth: 5,
    },
  });

  // ---- 2. Ice cage: thick pillars, thin inner bars and a frozen base, cracked as it gives way ----
  fx.shape(iceCageWalls, {
    name: 'cage',
    at: 0,
    dur: roofDur,
    pos: [0, cageCy],
    size: [cageCw, cageCh],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: u => solidAlpha(u * roofDur),
    glow: calm ? 0.08 : 0.16,
    p: {
      px,
      barHalf,
      crack: u => crackAt(u * roofDur),
    },
  });

  // ---- 3. Slam flash: a spiky cold burst along the seam and a short local light ----
  fx.shape(burst, {
    name: 'flash',
    at: tHit,
    dur: calm ? 0.14 : 0.20,
    pos: [0, H],
    size: [(W + 0.46) * (0.78 + 0.22 * impact), 0.5 * impact * k],
    color: 'core',
    color2: 'accent',
    alpha: fall(0.42, ease.out),
    glow: calm ? 0.3 : 0.7,
    p: {
      radius: ramp(0.28, 0.92, ease.outCubic),
      spikes: 10,
      sharp: 1.35,
      inner: 0.16,
      jitter: 0.55,
    },
  });
  fx.light({
    name: 'flash',
    at: tHit,
    dur: 0.22,
    pos: [0, H],
    color: 'core',
    radius: 3.2 * impact,
    intensity: u => (calm ? 1.1 : 2.2) * impact * (1 - u) * (1 - u),
  });

  // ---- 4. Ground shock: a flattened pressure ring spreading out from the cage foot ----
  const shockR = 1.72 * impact;
  fx.shape(shockfront, {
    name: 'shock',
    at: tHit,
    dur: calm ? 0.34 : 0.42,
    space: 'ground',
    pos: [0, 0],
    size: [shockR, shockR * 0.42],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: fall(0.35, ease.out),
    glow: 0.35,
    p: {
      radius: ramp(0.18, 0.88, ease.outCubic),
      width: ramp(0.085, 0.015, ease.out),
      breakup: ramp(0.05, 0.85),
    },
  });

  // ---- 5. Ice shards: tumbling wedges off the seam at the slam, then the whole cage bursts apart at release ----
  fx.mesh({
    name: 'shards',
    geometry: 'shards',
    at: tHit,
    dur: 0.55,
    count: Math.round(shards * 0.65 * power),
    pos: [0, 0, H],
    radius: W * 0.45,
    size: u => (0.085 + 0.05 * impact) * k * (1 - u ** 3),
    speed: (calm ? 0.9 : 1.7) * impact,
    lift: (calm ? 0.5 : 1.1) * k,
    gravity: 8,
    drag: 1.6,
    spin: calm ? 4 : 8,
    variation: 0.5,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.85,
    emissive: 0.14,
    fallback: 'none',
  });
  fx.mesh({
    name: 'shards',
    geometry: 'shards',
    at: tRelease,
    dur: 0.55,
    count: Math.round(shards * 0.9 * power),
    pos: [0, 0, H * 0.52],
    radius: W * 0.45,
    size: u => (0.09 + 0.05 * impact) * k * (1 - u ** 3),
    speed: (calm ? 0.9 : 1.6) * impact,
    lift: (calm ? 0.5 : 1.2) * k,
    gravity: 8,
    drag: 1.6,
    spin: calm ? 4 : 9,
    variation: 0.5,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.85,
    emissive: 0.14,
    fallback: 'none',
  });

  const chipCount = Math.round(shards * 1.2 * power);
  fx.sprites({
    name: 'shards',
    sprite: 'shard',
    at: tHit,
    emit: 0.06,
    count: chipCount,
    from: { shape: 'box', w: W * 1.5, h: 0.12, at: [0, H] },
    dir: Math.PI / 2,
    spread: 2.2,
    speed: [1.2 * impact, 2.6 * impact],
    life: [0.3, 0.48],
    gravity: 8,
    drag: 2.2,
    size: [0.04 * k, 0.085 * k],
    aspect: [1.5, 2.6],
    rot: [-3, 3],
    spin: [-10, 10],
    sizeOver: fall(0.5),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.16,
  });
  fx.sprites({
    name: 'shards',
    sprite: 'shard',
    at: tRelease,
    emit: 0.07,
    count: Math.round(chipCount * 0.85),
    from: { shape: 'box', w: W * 1.4, h: H * 0.55, at: [0, H * 0.55] },
    dir: Math.PI / 2,
    spread: 1.9,
    speed: [1.2 * impact, 2.6 * impact],
    life: [0.3, 0.48],
    gravity: 7.5,
    drag: 2.4,
    size: [0.04 * k, 0.09 * k],
    aspect: [1.5, 2.6],
    rot: [-3, 3],
    spin: [-10, 10],
    sizeOver: fall(0.5),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.16,
  });

  // ---- 6. Frost: cold mist puffs rolling off the base, then glitter motes at the slam and off the burst ----
  fx.sprites({
    name: 'frost',
    sprite: 'puff',
    space: 'ground',
    at: tHit,
    emit: 0.07,
    count: Math.round(frost * 0.42 * power),
    from: { shape: 'ring', r: W * 0.5 },
    speed: [0.45 * impact, 1.1 * impact],
    life: [0.3, 0.55],
    gravity: 1.8,
    drag: 2.6,
    size: [0.06 * k, 0.125 * k],
    sizeOver: ramp(0.6, 1.25),
    alphaOver: fall(0.35, ease.out),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.12,
  });
  fx.sprites({
    name: 'frost',
    sprite: 'mote',
    at: tHit,
    emit: 0.10,
    count: frost,
    from: { shape: 'box', w: W * 1.6, h: 0.8, at: [0, H * 0.6] },
    dir: Math.PI / 2,
    spread: 2.4,
    speed: [0.7 * impact, 1.8 * impact],
    life: [0.35, 0.65],
    gravity: 3.5,
    drag: 2.4,
    size: [0.03 * k, 0.07 * k],
    sizeOver: fall(0.35),
    alphaOver: fall(0.45, ease.out),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.65,
  });
  fx.sprites({
    name: 'frost',
    sprite: 'mote',
    at: tRelease,
    emit: 0.10,
    count: Math.round(frost * 0.7 * power),
    from: { shape: 'box', w: W * 1.5, h: H * 0.6, at: [0, H * 0.6] },
    dir: Math.PI / 2,
    spread: 2.6,
    speed: [0.8 * impact, 2.0 * impact],
    life: [0.35, 0.62],
    gravity: 3.5,
    drag: 2.4,
    size: [0.03 * k, 0.075 * k],
    sizeOver: fall(0.35),
    alphaOver: fall(0.45, ease.out),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.65,
  });

  // ---- Sound and feel ----
  fx.sound('heavy', { at: tHit, volume: calm ? 0.75 : 0.95, pitch: calm ? 0.9 : 1 });
  fx.sound('hiss', { at: tHit, volume: 0.4 });
  fx.sound('sparkle', { at: tRelease, volume: 0.4 });
  if (!calm) fx.feel({ at: tHit, shake: 0.2 * impact, hitstop: Math.min(70, 42 * impact) });
}

export default defineEffect({
  id: 'ice.cage-roof-slam',
  title: 'Ice cage roof slam',
  category: 'ice',
  use: 'Play over a trapped target when a thick slab of ice drops from above and slams the top of its ice cage shut.',
  find: {
    en: ['ice cage roof slams shut', 'ice cage trap', 'overhead ice panel slams shut', 'frozen cage sealing', 'ice roof drops shut', 'ice slab trap slam'],
    zh: ['冰笼顶盖砸落', '冰笼合拢', '冰顶盖落下封住', '寒冰牢笼关闭', '冰块顶盖拍下'],
  },
  events: ['hit.heavy', 'spell.cast'],
  elemental: true,
  timing: 'once',
  duration: DUR,
  extent: 2.15,
  extentMax: 2.6,
  center: [0, 1.2],
  kind: 'debris',
  objects: ['roof', 'cage'],
  params: {
    width: { default: 1.0, min: 0.72, max: 1.3, about: 'Half-width of the ice cage and the roof slab that covers it.' },
    height: { default: 1.55, min: 1.15, max: 1.85, about: 'Height of the ice pillars where the roof seals shut.' },
    roofThick: { default: 0.42, min: 0.28, max: 0.6, about: 'Thickness of the overhead ice slab.' },
    dropGap: { default: 0.55, min: 0.3, max: 0.8, about: 'How far above the cage the roof starts before it drops.' },
    fallTime: { default: 0.18, min: 0.08, max: 0.3, about: 'Seconds the roof takes to drop and slam shut.' },
    hold: { default: 0.34, min: 0.12, max: 0.6, about: 'Seconds the cage stays sealed before it shatters.' },
    impact: { default: 1.0, min: 0.6, max: 1.5, about: 'Force of the slam: flash size, shock ring reach and shake.' },
    shards: { default: 16, min: 6, max: 28, about: 'Number of tumbling ice shards thrown by the slam and burst.' },
    frost: { default: 30, min: 10, max: 60, about: 'Number of frost motes and cold mist puffs.' },
  },
  variants: {
    quickSnap: {
      about: 'A shallow, fast bite that slams shut in a blink and shatters almost at once.',
      params: { dropGap: 0.3, fallTime: 0.08, hold: 0.12, impact: 0.72, shards: 10, frost: 16 },
      speed: 1.15,
    },
    deepFreeze: {
      about: 'A tall, thick-roofed cage stays sealed for a long beat before bursting apart.',
      params: { height: 1.85, roofThick: 0.58, hold: 0.6, dropGap: 0.75, impact: 1.2, shards: 26, frost: 48 },
      speed: 0.85,
    },
    frostBurst: {
      about: 'A wide, bright shock blast throws glittering frost across a broader cage.',
      params: { width: 1.18, impact: 1.42, frost: 60, shards: 22, hold: 0.22 },
      speed: 1.08,
    },
    bareBurst: {
      about: 'Only the cold slam burst, shock and flying ice, for use over a cage the game draws itself.',
      parts: { roof: { off: true }, cage: { off: true } },
      params: { impact: 1.1, frost: 42 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
