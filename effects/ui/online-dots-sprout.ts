import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { avatarBadge, sproutDot } from '../../shapes/online-avatar-sprout.ts';

type Params = 'count' | 'badge' | 'reach' | 'dotSize' | 'wave' | 'pop' | 'curl' | 'motes';

// One slow wave around the ring. 2 s is a whole number of drawings in the stepped themes and the longest mote life divides it.
const PERIOD = 2;
const RELEASE = 0.5;

/** Shared builder for the normal and the calm reduced-motion version, so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, badge, reach, dotSize, wave, pop, curl, motes } = fx.p as Record<Params, number>;
  const n = Math.max(1, Math.round(count));
  const R = badge;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  // Everything closes before the end of the release, in soft and flat themes alike.
  const shut = keys([0, 1], [0.5, 0]);
  const shutMarks = keys([0, 1], [0.4, 0]);

  const stemHalf = reach * 0.62;
  const stemMid = R + reach * 0.5;
  // The sprout quad holds the stem from the rim out to the dot, with room for its pop and soft halo.
  const quadHalf = Math.max(stemHalf, reach * 0.5 + dotSize * 1.85);
  const pulseReach = R + reach + dotSize * 1.5 + 0.14;

  // Seeded starting angle, spacing jitter, size jitter and bow per sprout.
  const baseAngle = fx.rand.range(0, TAU);
  const spokes: { angle: number; sizeK: number; side: number; bowK: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    spokes.push({
      angle: baseAngle + (i / n) * TAU + fx.rand.range(-0.16, 0.16) * (TAU / n),
      sizeK: fx.rand.range(0.84, 1.15),
      side: i % 2 === 0 ? 1 : -1,
      bowK: fx.rand.range(0.75, 1.15),
    });
  }

  const retract = Math.min(0.6, pop * 0.78);
  const startOf = (i: number): number => (n > 1 && !calm ? (i / n) * wave : 0);
  const phaseOf = (i: number, u: number): number => {
    const p = u - startOf(i);
    return p - Math.floor(p);
  };
  // How far out the dot and its stem have grown this cycle (0 at the rim, 1 at full reach).
  const travelOf = (i: number, u: number): number => {
    if (calm) return 1;
    const ph = phaseOf(i, u);
    const up = clamp01(ph / pop);
    const down = clamp01((1 - ph) / retract);
    return ease.outCubic(up) * ease.in(down);
  };
  // Dot size over the cycle: it pops out with a small overshoot, holds with a gentle wobble, then shrinks back in.
  const morphOf = (i: number, u: number): number => {
    if (calm) return 1 + 0.06 * Math.sin(TAU * u + i * 0.5);
    const ph = phaseOf(i, u);
    const up = clamp01(ph / pop);
    const down = clamp01((1 - ph) / retract);
    return ease.outBack(up) * ease.in(down) * (1 + 0.06 * Math.sin(TAU * 2 * ph));
  };

  // ---- 1. Halo: a soft glow pool behind the badge in soft styles; a thin accent ring around it in flat styles.
  if (soft) {
    fx.shape(glow, {
      name: 'halo', pos: [0, 0, -0.22], facing: 'upright', size: R + 0.34,
      color: 'primary', color2: 'accent', glow: 1,
      alpha: (u) => 0.2 + 0.06 * Math.sin(TAU * u),
      p: { radius: 1, power: 2.1 },
      close: { size: shut },
    });
  } else {
    const haloSize = R + 0.26;
    fx.shape(solidRing, {
      name: 'halo', pos: [0, 0, -0.22], facing: 'upright', size: haloSize,
      color: 'primary', color2: 'accent', glow: 0,
      p: { radius: (R + 0.1) / haloSize, width: 0.05 / haloSize },
      close: { size: shut },
    });
  }

  // ---- 2. Presence pulse: a ring swells out from the avatar rim once a loop (a calm still ring in reduced motion).
  const startR = (R + 0.05) / pulseReach;
  const ringRad = (u: number): number => startR + (0.86 - startR) * ease.outCubic(clamp01((u - 0.03) / 0.82));
  const ringZ = (u: number): number => (calm ? 0.08 : -0.08 + 0.36 * ease.outCubic(clamp01((u - 0.03) / 0.82)));
  const ringEnv = (u: number): number => {
    const x = (u - 0.03) / 0.86;
    if (x <= 0 || x >= 1) return 0;
    return Math.sin(Math.PI * x);
  };
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulse', pos: (u) => [0, 0, ringZ(u)], facing: 'upright', size: pulseReach,
      color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: calm ? (R + reach * 0.5) / pulseReach : ringRad,
        width: (u) => (0.075 / pulseReach) * (calm ? 1 : ringEnv(u)),
      },
      close: { size: shut },
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', pos: (u) => [0, 0, ringZ(u)], facing: 'upright', size: pulseReach,
      color: 'accent', color2: 'core', glow: 0.8,
      alpha: calm ? 0.45 : (u) => 0.85 * ringEnv(u),
      p: { radius: calm ? (R + reach * 0.5) / pulseReach : ringRad, width: 0.045, bloom: 0.8 },
      close: { size: shut },
    });
  }

  // ---- 3. The avatar badge: the object the dots sprout around.
  fx.shape(avatarBadge, {
    name: 'avatar', pos: [0, 0, 0.02], facing: 'upright', size: R / 0.92,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.25,
    p: { rim: 0.16, head: 0.25 },
    close: { size: shut },
  });

  // ---- 4. Dots: one bowed sprout stem, two leaves and one online dot for each place around the ring.
  const thickUv = (dotSize * 0.25) / stemHalf;
  for (let i = 0; i < spokes.length; i += 1) {
    const s = spokes[i] as { angle: number; sizeK: number; side: number; bowK: number };
    const ca = Math.cos(s.angle);
    const sa = Math.sin(s.angle);
    const zBase = s.side * (0.04 + 0.03 * (i % 2));
    fx.shape(sproutDot, {
      name: 'dots',
      facing: 'upright',
      pos: (u) => [ca * stemMid, sa * stemMid, zBase + (calm ? 0.02 : 0.04 * travelOf(i, u))],
      size: [quadHalf, quadHalf],
      rot: s.angle - Math.PI / 2,
      color: 'good', color2: 'core', glow: 0.6,
      p: {
        grow: (u) => travelOf(i, u),
        curl: curl * s.side * s.bowK,
        thick: thickUv,
        leaf: 1,
        dotR: (u) => dotSize * s.sizeK * morphOf(i, u),
        center: (u) => R + reach * travelOf(i, u),
        half: quadHalf,
        mid: stemMid,
        stemHalf,
        stemMid,
      },
      close: { size: shut, p: { grow: shut } },
    });
  }

  // ---- 5. Seed motes drifting off the ring.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: motes * fx.intensity * (calm ? 0.35 : 1),
    life: [0.5, 1],
    from: { shape: 'ring', r: R + reach * 0.94 },
    speed: [0.14, 0.42],
    gravity: -0.35,
    drag: 0.8,
    size: [0.055, 0.1],
    sizeOver: keys([0, 0.22], [0.2, 1], [1, 0.18]),
    color: ['core', 'good', 'accent'],
    alphaOver: fade(0.16, 0.5),
    glow: soft ? 0.85 : 0,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * (0.35 + 0.65 * p.u),
    close: { size: shutMarks },
  });

  fx.sound('pop', { at: 0.05, volume: 0.22, pitch: 1.32 });
}

export default defineEffect({
  id: 'ui.online-dots-sprout',
  title: 'Online dots sprouting around an avatar',
  category: 'ui',
  use: "Centre on a player's avatar or profile badge while they are online: a ring of green presence dots sprouts out from the rim in a travelling wave, sheds drifting seed motes, and closes in when stopped.",
  find: {
    en: [
      'online dots sprout around avatar',
      'sprouting online status dots',
      'avatar online indicator',
      'presence dots around avatar',
      'online status ring avatar',
      'green dots around profile badge',
    ],
    zh: ['头像周围冒出在线圆点', '在线状态圆点', '头像在线提示', '在线小点环绕头像', '头像旁萌发圆点'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 1.9,
  // The widest badge, longest reach, biggest dots and most motes together.
  extentMax: 2.4,
  kind: 'glints',
  objects: ['avatar'],
  params: {
    count: { default: 8, min: 4, max: 12, about: 'Number of online dots around the avatar, rounded to a whole number.' },
    badge: { default: 0.78, min: 0.55, max: 0.95, about: 'Radius of the avatar badge at the centre, in units.' },
    reach: { default: 0.42, min: 0.22, max: 0.72, about: 'How far each dot sprouts out from the badge rim, in units.' },
    dotSize: { default: 0.155, min: 0.1, max: 0.22, about: 'Radius of each online dot, in units.' },
    wave: { default: 0.7, min: 0.15, max: 1, about: 'Share of the loop the sprouting wave takes to travel around the ring.' },
    pop: { default: 0.2, min: 0.1, max: 0.32, about: 'Share of each dot cycle it takes to unfurl from the rim.' },
    curl: { default: 0.45, min: 0, max: 1, about: 'How much each sprout stem bows sideways; 0 keeps the stems straight.' },
    motes: { default: 8, min: 2, max: 18, about: 'Seed motes drifting off the ring per second.' },
  },
  variants: {
    available: {
      about: 'A fresh mint-green presence ring with bigger dots, a fuller wave and a slower friendly unfurl.',
      colors: ['#3fe08f', '#0f7d58', '#e2fff0'],
      params: { dotSize: 0.185, wave: 0.85, pop: 0.24, curl: 0.65 },
    },
    busy: {
      about: 'A busy coral-red ring with more dots sprinting round the avatar and shedding extra seed motes.',
      colors: ['#ff5a4a', '#7c1d2e', '#ffe3c8'],
      speed: 1.35,
      params: { count: 12, wave: 0.95, pop: 0.13, motes: 16 },
    },
    away: {
      about: 'An amber away ring with few dots, a sleepy wave and no drifting seed motes.',
      colors: ['#ffb43c', '#7a4a12', '#fff0c9'],
      speed: 0.7,
      params: { count: 5, wave: 0.45, pop: 0.3 },
      parts: { motes: { off: true } },
    },
    mini: {
      about: 'A compact small badge with five squat dots for a tight friend list or tiny portrait.',
      scale: 0.62,
      params: { count: 5, badge: 0.62, reach: 0.3, dotSize: 0.14, motes: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
