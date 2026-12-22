import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { silkCocoon } from '../../shapes/breathing-cocoon.ts';

type Params = 'cocoonSize' | 'swell' | 'hang' | 'turns' | 'pulses' | 'motes' | 'pool' | 'glowPower';

/** Two seconds per breath: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), a whole number in every theme. */
const PERIOD = 2;
const RELEASE = 0.55;
/** World height where the silk suspension thread holds the top of the cocoon. */
const TOP_Y = 2.35;
const TURNS_REF = 2.2;

/** Normalised shell radius at height t (0 bottom .. 1 top), matching the lathe profile sampled below. */
function shellRadius(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  return 0.62 * Math.pow(Math.sin(Math.PI * t), 0.72) * (1 + 0.5 * (0.45 - t));
}
const HEIGHT_STEPS = [0, 0.06, 0.17, 0.3, 0.43, 0.56, 0.69, 0.8, 0.89, 0.95, 1] as const;
const SILK_PROFILE = HEIGHT_STEPS.map((t) => [shellRadius(t), t * 2 - 1] as const);
const SILK_SHELL = { kind: 'lathe', profile: SILK_PROFILE, segments: 18 } as const;

function make(fx: Fx<Params>, calm: boolean): void {
  const { cocoonSize, swell, hang, turns, pulses, motes, pool, glowPower } = fx.p;
  const beats = Math.max(1, Math.round(pulses));
  const glide = calm ? 0.28 : 1;
  const swellAmt = swell * glide;
  const phase = fx.rand.next() * TAU;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const sizeMul = 0.7 + 0.3 * Math.min(1.6, Math.sqrt(fx.intensity));

  // One smooth breath per cycle: 0 at the loop seam, 1 at full expansion.
  const breath = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * beats * u);
  const scaleAt = (u: number): number => cocoonSize * (1 + swellAmt * (2 * breath(u) - 1));
  const centreAt = (u: number): number => TOP_Y - scaleAt(u);
  const anchorY = TOP_Y + hang;
  const midCy = TOP_Y - cocoonSize;

  const shrink = (e: number): number => {
    if (e >= 0.8) return 0;
    const s = 1 - ease.in(e / 0.8);
    return flat && s < 0.24 ? 0 : s;
  };
  const fadeOut = keys([0, 0.86], [0.5, 0]);
  const closeAny = flat ? { size: shrink, alpha: fadeOut } : { alpha: fadeOut };

  // 1. Light pool and breathing contact ring on the floor under the hanging cocoon.
  const ringQuad = pool * 1.35;
  fx.shape(ring, {
    name: 'pool', space: 'ground', pos: [0, 0, 0.02],
    size: ringQuad,
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: flat ? 1 : 0.9,
    glow: soft ? 0.75 : 0.1,
    p: {
      radius: (u) => 0.44 + 0.1 * (2 * breath(u) - 1),
      width: (u) => 0.05 + 0.014 * breath(u),
      bloom: 0.55,
    },
    close: closeAny,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'pool', space: 'ground', pos: [0, 0, 0.012],
      size: (u) => pool * (0.72 + 0.14 * breath(u)),
      color: 'secondary', color2: 'primary',
      alpha: (u) => glowPower * (0.16 + 0.14 * breath(u)),
      glow: 0.9, p: { radius: 0.92, power: 1.8 },
      close: closeAny,
    });
  } else {
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: [0, 0, 0.014],
      size: (u) => pool * (0.2 + 0.03 * breath(u)),
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: 1, glow: 0.2, p: { radius: 0.86, hole: -0.1, bloom: 0.4 },
      close: closeAny,
    });
  }

  // 2. Suspension thread from an overhead anchor and two loose silk strands (object parts).
  fx.ribbon({
    name: 'thread', segments: 18,
    width: (u) => (0.038 + 0.012 * breath(u)) * (0.75 + 0.4 * cocoonSize / 0.62),
    taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
    path: (s, u): Vec3 => {
      const bow = Math.sin(Math.PI * s);
      return [
        0.05 * Math.sin(TAU * u + phase) * bow,
        anchorY + (TOP_Y - anchorY) * s,
        (0.07 + 0.04 * Math.cos(TAU * u + phase)) * bow,
      ];
    },
    color: ['primary', 'accent', 'primary'],
    glow: soft ? 0.35 : 0.1,
    close: closeAny,
  });
  const strands = [
    { side: -1, drop: 0.55, back: -0.34, bow: 0.16, ph: 0.3 },
    { side: 1, drop: 0.78, back: 0.26, bow: -0.14, ph: 1.4 },
  ] as const;
  for (const st of strands) {
    fx.ribbon({
      name: 'thread', segments: 16,
      width: (u) => 0.05 * (0.8 + 0.2 * breath(u)),
      taper: (s) => 0.1 + 0.9 * Math.sin(Math.PI * s),
      path: (s, u): Vec3 => {
        const bow = Math.sin(Math.PI * s);
        const endX = st.side * (0.56 + 0.1 * Math.sin(TAU * u + phase + st.ph));
        const endY = st.drop + 0.05 * Math.cos(TAU * u + phase + st.ph);
        return [
          endX * s + st.bow * bow * st.side,
          anchorY + (endY - anchorY) * s,
          st.back * s + 0.05 * bow * Math.sin(TAU * u + phase),
        ];
      },
      color: ['secondary', 'primary', 'secondary'],
      glow: soft ? 0.45 : 0.05,
      close: closeAny,
    });
  }

  // 3. Inner light spilling out around the silk body: a pulsing halo breathing outward with the shell.
  if (soft) {
    fx.shape(glow, {
      name: 'glow',
      pos: (u): Vec3 => [0, centreAt(u), -0.25 * scaleAt(u)],
      facing: 'camera',
      size: (u) => scaleAt(u) * (1.25 + 0.18 * breath(u)),
      color: 'accent', color2: 'primary',
      alpha: (u) => glowPower * (0.28 + 0.24 * breath(u)),
      glow: 0.85, p: { radius: 0.9, power: 2 },
      close: closeAny,
    });
  } else {
    fx.shape(ring, {
      name: 'glow',
      pos: (u): Vec3 => [0, centreAt(u), -0.05 * scaleAt(u)],
      facing: 'camera',
      size: (u) => scaleAt(u) * (1.16 + 0.14 * breath(u)),
      color: 'accent', color2: 'primary',
      glow: 0.2,
      p: { radius: 0.72, width: 0.075, bloom: 0 },
      close: closeAny,
    });
  }

  // 4. Solid silk shell: a turned cocoon body that swells and contracts as it breathes.
  fx.mesh({
    name: 'shell',
    geometry: SILK_SHELL,
    pos: (u): Vec3 => [0, 0, centreAt(u)],
    size: scaleAt,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: 1,
    emissive: clamp01(glowPower * 0.34),
    rim: 0.5,
    variation: 0,
    close: closeAny,
    fallback: {
      shape: silkCocoon,
      spec: {
        name: 'shell',
        pos: (u): Vec3 => [0, centreAt(u), 0],
        size: scaleAt,
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: soft ? 0.25 : 0.1,
        p: {
          turns,
          heat: (u) => glowPower * (0.35 + 0.6 * breath(u)),
          twist: (u) => 0.5 * Math.sin(TAU * u + phase) + 0.4 * (2 * breath(u) - 1),
        },
        close: closeAny,
      },
    },
  });

  // 5. Glowing silk seams spiralling round the shell in space, riding the swell.
  const seamStrands = [
    { off: 0, dir: 1 },
    { off: Math.PI, dir: -1 },
  ] as const;
  for (const st of seamStrands) {
    fx.ribbon({
      name: 'seams', segments: 26,
      width: (u) => (0.048 + 0.022 * breath(u)) * (0.7 + 0.45 * cocoonSize / 0.62) * (0.7 + 0.3 * glowPower),
      taper: (s) => 0.25 + 0.75 * Math.pow(Math.sin(Math.PI * s), 0.55),
      path: (s, u): Vec3 => {
        const sc = scaleAt(u);
        const t = s;
        const y = TOP_Y - sc + (t * 2 - 1) * sc;
        const r = shellRadius(t) * sc * 1.045;
        const th = st.off + st.dir * (turns / TURNS_REF) * TURNS_REF * TAU * t + 0.3 * Math.sin(TAU * u + phase + st.off);
        return [r * Math.cos(th), y, r * Math.sin(th)];
      },
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'],
      glow: soft ? 0.8 : 0.25,
      close: closeAny,
    });
  }

  // 6. Luminous motes leaking out through the silk and drifting upward.
  if (motes > 0) {
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: motes * fx.intensity,
      life: [0.8, 1.0],
      from3d: { shape: 'sphere', at: [0, midCy + 0.04, 0], r: cocoonSize * 0.8 },
      speed: [0.16, 0.56 * (0.7 + 0.3 * glowPower)],
      gravity: -0.18,
      drag: 0.8,
      size: [0.042 * sizeMul, 0.085 * sizeMul],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.72, 0.78], [1, 0]),
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0.14], [0, 1], [0.7, 0.75], [1, 0]),
      glow: 0.9,
      flow: { strength: 0.12, scale: 0.65, scroll: 0.7, z: 0.1 },
      close: closeAny,
    });
  }

  // 7. Breathing light cast from the hanging cocoon.
  fx.light({
    name: 'glow',
    pos: [0, midCy + 0.1, 0.15],
    color: 'primary',
    radius: pool * 1.5 + cocoonSize,
    intensity: (u) => glowPower * (0.35 + 0.75 * breath(u)),
    close: closeAny,
  });

  fx.sound('hum', { loop: true, pitch: 0.78, volume: 0.2 });
}

export default defineEffect({
  id: 'nature.breathing-cocoon',
  title: 'Breathing silk cocoon',
  category: 'nature',
  use: 'Place on a hanging pod or chrysalis to show a silk cocoon glowing from within as it swells and contracts in a slow breathing rhythm.',
  find: {
    en: [
      'glowing cocoon expands and contracts',
      'breathing silk cocoon',
      'pulsing glowing cocoon',
      'swelling chrysalis glow',
      'cocoon that breathes light',
      'heartbeat cocoon',
    ],
    zh: ['发光虫茧伸缩', '呼吸的发光茧', '脉动膨胀的丝茧', '一张一缩的发光虫蛹'],
  },
  events: ['ambient.fireflies', 'charge.gather'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.1,
  extentMax: 2.45,
  center: [0, 1],
  elemental: true,
  kind: 'deform',
  objects: ['shell', 'thread'],
  params: {
    cocoonSize: { default: 0.62, min: 0.45, max: 0.8, about: 'Half-height of the silk cocoon in units at rest.' },
    swell: { default: 0.3, min: 0.08, max: 0.42, about: 'How far each breath expands and contracts the cocoon, as a fraction of its size.' },
    hang: { default: 0.65, min: 0.25, max: 1.05, about: 'Length of the silk suspension thread above the cocoon, in units.' },
    turns: { default: 2.2, min: 0.8, max: 4, about: 'Number of winding turns of the glowing silk seams around the shell.' },
    pulses: { default: 1, min: 1, max: 3, about: 'Breaths per two-second loop, rounded to a whole number.' },
    motes: { default: 22, min: 0, max: 50, about: 'Glowing motes leaking from the silk per second; 0 for none.' },
    pool: { default: 1, min: 0.55, max: 1.5, about: 'Radius of the light pool and breathing ring on the floor, in units.' },
    glowPower: { default: 0.78, min: 0.3, max: 1.2, about: 'Brightness of the inner light, the silk glow and the floor light.' },
  },
  variants: {
    awakening: {
      about: 'A restless warm pupa breathing fast and hard, swelling wide with bright motes.',
      colors: ['#ffd27a', '#b1581c', '#ff9a3a', '#fff6dc'],
      speed: 1.5,
      params: { swell: 0.4, pulses: 2, glowPower: 1.05, motes: 38, cocoonSize: 0.66 },
    },
    dormant: {
      about: 'A cool, still cocoon breathing slowly and gently with a quiet floor ring and no motes.',
      colors: ['#9fd4ff', '#2d4a7c', '#6fb4ff', '#e9f6ff'],
      speed: 0.65,
      params: { swell: 0.1, pulses: 1, glowPower: 0.55, motes: 6, pool: 0.85 },
      parts: { motes: { off: true } },
    },
    hatchling: {
      about: 'A small quick cocoon hanging low on a short thread over a tight glowing floor pool.',
      colors: ['#b8f08c', '#3a6a2c', '#7de05a', '#f4ffe0'],
      scale: 0.72,
      speed: 1.25,
      params: { cocoonSize: 0.48, hang: 0.4, pool: 0.75, swell: 0.34, pulses: 2, motes: 30 },
    },
    elder: {
      about: 'A huge ancient cocoon on a long thread, surging slowly with deep golden light.',
      colors: ['#ffcf6b', '#8a4a12', '#ff8c2e', '#fff2c8'],
      scale: 1.18,
      speed: 0.85,
      params: { cocoonSize: 0.78, swell: 0.42, hang: 1.05, pool: 1.35, glowPower: 1.1, motes: 44, turns: 3.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
