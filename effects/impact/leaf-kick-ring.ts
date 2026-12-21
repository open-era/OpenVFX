import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Params = 'leaves' | 'loose' | 'radius' | 'leafSize' | 'spin' | 'blast' | 'kick' | 'tilt' | 'dust';

/** Total length in seconds. The blast lands in the first third, the ring settles and fades in the rest. */
const DUR = 1.25;
/** The leaf ring itself ends a touch before the effect, once its curves have already reached zero. */
const BODY = 1.15;
/** Gentle diagonal cant of the kicked ring, in radians. */
const BANK = -0.16;
const BANK_COS = Math.cos(BANK);
const BANK_SIN = Math.sin(BANK);

/** Project a point on the canted ring (angle theta, radius r) into 2D view coordinates. */
function ringPoint(theta: number, r: number, tilt: number): Vec2 {
  const bx = Math.cos(theta) * r;
  const by = Math.sin(theta) * r * tilt;
  return [bx * BANK_COS - by * BANK_SIN, bx * BANK_SIN + by * BANK_COS];
}

/** Shared builder for the normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { leaves, loose, radius, leafSize, spin, blast, kick, tilt, dust } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = radius;
  const spinDir = fx.rand.sign();
  const crown = fx.rand.angle();
  const seedShift = fx.rand.int(4);

  // ---- 1. The kick itself: a local flash, an impact burst and a fast crescent sweeping along +x.

  fx.shape(burst, {
    name: 'kick',
    dur: 0.24,
    pos: [0, 0],
    size: (0.72 + 0.34 * kick) * k,
    rot: fx.rand.angle(),
    color: 'core',
    color2: 'primary',
    alpha: flat ? 1 : keys([0, 1], [0.4, 0.85], [1, 0]),
    glow: soft ? 0.9 : 0.15,
    p: { radius: ramp(0.36, 0.96, ease.outCubic), spikes: 9, sharp: 1.5, inner: 0.24, jitter: 0.55 },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'kick',
      dur: 0.3,
      pos: [0, 0],
      size: [(1.7 + 0.4 * kick) * k, (1.35 + 0.3 * kick) * k],
      color: 'accent',
      color2: 'core',
      alpha: (u) => 0.85 * (1 - u) ** 2,
      glow: 1,
    });
  }

  const arcRadius = (0.72 + 0.32 * kick) * k;
  fx.ribbon({
    name: 'kick',
    dur: 0.28,
    segments: 20,
    path: (s) => {
      const a = -1.28 + s * 2.56;
      return [Math.cos(a) * arcRadius, Math.sin(a) * arcRadius];
    },
    head: keys([0, 0.38], [0.4, 1], [1, 1]),
    tail: keys([0, 0], [0.3, 0], [0.82, 0.88], [1, 1]),
    width: (u) => 0.42 * kick * k * Math.sin(Math.PI * clamp01(u)) ** 0.42,
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.75,
    color: ['secondary', 'accent', 'core'],
    alpha: flat ? 1 : 0.96,
    glow: soft ? 0.92 : 0.14,
  });

  fx.light({
    name: 'kick',
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => 1.9 * (1 - u) ** 2,
    radius: R * 1.9 + 1.3,
  });

  // ---- 2. Ground shockwave: the blast front that sweeps past the leaf ring, plus a faint echo.

  const shockReach = R * 1.12 + 0.32 * blast;
  const shockSize = shockReach / 0.88;
  const shockDur = 0.46;
  const shockW = 0.082 + 0.028 * blast;
  const shockRadius = (u: number) => 0.13 + 0.75 * ease.outCubic(clamp01(u));
  const shockWidth = (u: number) => {
    const w = shockW * (1 - 0.86 * ease.out(clamp01(u)));
    return u > 0.86 ? w * (1 - (u - 0.86) / 0.14) : w;
  };
  const echoRadius = (u: number) => 0.1 + 0.66 * ease.outCubic(clamp01(u));
  const echoWidth = (u: number) => {
    const w = shockW * 0.52 * (1 - 0.8 * ease.out(clamp01(u)));
    return u > 0.8 ? w * (1 - (u - 0.8) / 0.2) : w;
  };

  fx.shape(ring, {
    name: 'shock',
    dur: shockDur,
    pos: [0, 0],
    size: [shockSize, shockSize * tilt],
    rot: BANK,
    color: 'primary',
    color2: 'core',
    alpha: flat ? 1 : keys([0, 0.9], [0.45, 0.78], [1, 0]),
    glow: soft ? 0.85 : 0.14,
    p: { radius: shockRadius, width: shockWidth, bloom: 0.9 },
  });

  fx.shape(ring, {
    name: 'shock',
    at: 0.08,
    dur: shockDur * 0.86,
    pos: [0, 0],
    size: [shockSize * 0.82, shockSize * 0.82 * tilt],
    rot: BANK,
    color: 'accent',
    color2: 'core',
    alpha: flat ? 1 : keys([0, 0.85], [0.5, 0.65], [1, 0]),
    glow: soft ? 0.75 : 0.12,
    p: { radius: echoRadius, width: echoWidth, bloom: 0.7 },
  });

  // ---- 3. The ring of leaves: a tight kicked heap that flies outward and locks into a canted ring.

  const palettes = [
    ['secondary', 'primary', 'accent'],
    ['primary', 'accent', 'core'],
    ['accent', 'primary', 'secondary'],
    ['primary', 'secondary', 'accent'],
  ] as const;
  const leafTotal = Math.max(4, Math.round(leaves * n * (calm ? 0.74 : 1)));
  const leafLen = leafSize * k * (soft ? 0.62 : 0.46);
  const openCurve = (u: number, delay: number) => ease.outCubic(clamp01((u - delay) / 0.5));
  const leafEnv = keys([0, 0.5], [0.07, 1], [0.78, 1], [1, 0]);
  // Fast swirl off the kick, then a steady drift through the rest of the life.
  const spinCurve = (u: number) => 0.42 * ease.outCubic(clamp01(u / 0.5)) + 0.58 * u;
  const swirl = (calm ? 0.4 : 1) * spin;

  for (let i = 0; i < leafTotal; i += 1) {
    const phase = crown + TAU * (i + fx.rand.range(-0.34, 0.34)) / leafTotal;
    const rScale = fx.rand.range(0.9, 1.08);
    const delay = fx.rand.range(0, 0.055);
    const flip = fx.rand.angle();
    const rolls = calm ? 1 : 2 + fx.rand.int(3);
    const len = leafLen * fx.rand.range(0.8, 1.15);
    const pal = palettes[(i + seedShift) % palettes.length] ?? palettes[0];
    fx.ribbon({
      name: 'leaves',
      dur: BODY,
      segments: 4,
      path: (s, u) => {
        const open = openCurve(u, delay);
        const r = R * rScale * (0.15 + 0.85 * open + 0.05 * clamp01((u - 0.55) / 0.45));
        const angle = phase + spinDir * TAU * swirl * spinCurve(u);
        const pos = ringPoint(angle, r, tilt);
        const turn = flip + TAU * rolls * u;
        const yaw = angle + 0.55 * Math.sin(turn) + 0.7 * (1 - open);
        const dx = Math.cos(yaw);
        const dy = Math.sin(yaw);
        const along = (s - 0.5) * len;
        const bend = len * s * (1 - s) * 0.44 * Math.cos(turn);
        return [pos[0] + dx * along - dy * bend, pos[1] + dy * along + dx * bend];
      },
      width: (u) => {
        const turn = flip + TAU * rolls * u;
        const roll = calm ? 0.46 : flat ? 0.17 + 0.26 * Math.abs(Math.cos(turn)) : 0.22 + 0.34 * Math.abs(Math.cos(turn));
        return len * roll * leafEnv(u);
      },
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.72,
      color: pal,
      alpha: keys([0, soft ? 0.96 : 1], [0.78, soft ? 0.96 : 1], [1, 0]),
      glow: soft ? 0.82 : 0.14,
    });
  }

  // A thin ring of light the leaves snap onto as they arrive, then release.
  const lineSize = R * 1.1;
  const lineW = 0.048;
  fx.shape(ring, {
    name: 'leaves',
    dur: BODY,
    pos: [0, 0],
    size: [lineSize, lineSize * tilt],
    rot: BANK,
    color: 'accent',
    color2: 'core',
    alpha: keys([0, 0], [0.16, 0.95], [0.62, 0.85], [0.95, 0]),
    glow: soft ? 0.85 : 0.12,
    p: {
      radius: (u) => (0.9 / 1.1) * (0.28 + 0.72 * ease.outCubic(clamp01(u / 0.54))),
      width: (u) => lineW * keys([0, 0], [0.18, 1], [0.64, 1], [1, 0])(u),
      bloom: 0.7,
    },
  });

  // ---- 4. Loose leaves kicked clear of the ring, tumbling hot and cooling as they fly.

  const looseCount = Math.max(1, Math.round(loose * n));
  fx.sprites({
    name: 'loose',
    sprite: 'petal',
    count: looseCount,
    emit: 0.05,
    life: [0.55, 0.95],
    from: { shape: 'disc', r: 0.24 * k * (0.8 + 0.3 * leafSize) },
    speed: [2.8 * blast * k, 5.2 * blast * k],
    drag: 2.9,
    gravity: 1.5,
    size: [leafLen * 0.3, leafLen * 0.42],
    aspect: [1.4, 1.95],
    rot: [0, TAU],
    spin: calm ? [-2.2, 2.2] : [-11, 11],
    sizeOver: keys([0, 0.12], [0.18, 1], [0.74, 0.92], [1, 0]),
    alphaOver: fade(0.04, 0.3),
    wobble: calm ? undefined : { amp: 0.12, freq: 3.2 },
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.8 : 0.14,
  });

  // ---- 5. Dust kicked up under the blast.

  const dustCount = Math.max(1, Math.round(dust * n));
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    count: dustCount,
    at: 0.03,
    emit: 0.08,
    life: [0.5, 0.85],
    from: { shape: 'disc', r: 0.22 * k },
    speed: [1.8 * blast * k, 3.4 * blast * k],
    drag: 2.4,
    gravity: 0.6,
    size: [0.11 * k, 0.22 * k],
    sizeOver: keys([0, 0.16], [0.22, 1], [0.7, 1.14], [1, 0]),
    alphaOver: fade(0.1, 0.4),
    color: ['secondary', 'primary', 'accent'],
    glow: 0,
  });

  // ---- 6. Bright motes thrown off by the impact.

  const moteCount = Math.max(2, Math.round(leaves * 0.6 * n));
  fx.sprites({
    name: 'motes',
    sprite: 'spark',
    count: moteCount,
    emit: 0.04,
    life: [0.26, 0.52],
    from: { shape: 'disc', r: 0.18 * k },
    speed: [3.6 * blast * k, 7.4 * blast * k],
    drag: 4.2,
    gravity: 1.1,
    size: [0.055 * k, 0.095 * k],
    aspect: [2.2, 3.6],
    rot: 'velocity',
    velocityStretch: calm ? undefined : { amount: 0.35, max: 3.5 },
    sizeOver: ramp(1, 0, ease.out),
    alphaOver: fade(0.03, 0.35),
    color: ['core', 'accent', 'primary'],
    glow: 0.95,
  });

  // ---- Sound and camera feel

  fx.sound('whoosh', { volume: 0.55, pitch: 0.95 });
  fx.sound('heavy', { at: 0.01, volume: 0.4, pitch: 0.85 });
  fx.sound('wind', { at: 0.08, volume: 0.48, pitch: 1.18 });
  fx.sound('sparkle', { at: 0.3, volume: 0.28, pitch: 1.22 });
  fx.feel({ shake: 0.15, hitstop: 24, zoom: 0.02 });
}

export default defineEffect({
  id: 'impact.leaf-kick-ring',
  title: 'Kicked leaf ring',
  category: 'impact',
  use: 'Play where a kick lands on a heap of leaves: a shockwave drives the leaves outward from a tight cluster into a canted ring that swirls and settles.',
  find: {
    en: ['kick blasts leaves into ring', 'kick leaves', 'leaf ring kick', 'kicked leaves', 'leaf blast ring', 'leaf shockwave', 'gust kick leaves'],
    zh: ['踢出叶环', '踢散落叶', '落叶环形爆开', '踢击叶环', '叶片冲击环'],
  },
  events: ['attack.melee', 'hit.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 2.75,
  extentMax: 4.15,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    leaves: { default: 26, min: 10, max: 48, about: 'Number of leaves that fly out and form the ring.' },
    loose: { default: 14, min: 4, max: 28, about: 'Loose leaves kicked clear of the ring.' },
    radius: { default: 1.9, min: 1.1, max: 2.7, about: 'Radius of the ring the leaves settle into, in units.' },
    leafSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the ring leaves and loose leaves.' },
    spin: { default: 0.6, min: 0, max: 1.6, about: 'Turns the ring swirls through as the leaves fly out; 0 keeps them radial.' },
    blast: { default: 1, min: 0.6, max: 1.8, about: 'Force of the kick: how far the shockwave reaches and how hard the loose leaves fly.' },
    kick: { default: 1, min: 0.4, max: 1.8, about: 'Size of the kicking crescent, impact burst and flare at the origin.' },
    tilt: { default: 0.58, min: 0.3, max: 0.95, about: 'Perspective tilt of the ring: 0.3 is steep and edge-on, 0.95 nearly round.' },
    dust: { default: 10, min: 3, max: 20, about: 'Dust puffs kicked up under the blast.' },
  },
  variants: {
    autumn: {
      about: 'A warm harvest kick: russet, amber and gold leaves in a wider ring with more loose leaves tumbling out.',
      colors: ['#ff8a1f', '#9c2f0b', '#ffd95a'],
      params: { leaves: 34, loose: 20, radius: 2.15, leafSize: 1.15 },
    },
    gale: {
      about: 'A whipping green gale: fast swirling leaves in a wide ring with a stronger shockwave and a rounder view.',
      colors: ['#49e07a', '#0f6b3a', '#e6ff9b'],
      params: { spin: 1.5, blast: 1.55, radius: 2.3, leaves: 40, tilt: 0.78 },
      speed: 0.9,
    },
    blossom: {
      about: 'A light cherry-blossom puff: pink petals, a gentler kick and no dust around the ring.',
      colors: ['#ff8ec4', '#d9488b', '#fff0f7'],
      params: { leaves: 24, radius: 1.75, blast: 0.8, loose: 16, dust: 4 },
      parts: { dust: { off: true } },
    },
    heavy: {
      about: 'A heavy stomp kick: a huge slow shockwave, thick dust and a big ring of leaves.',
      params: { blast: 1.7, kick: 1.6, dust: 18, radius: 2.2, leafSize: 1.3, leaves: 30 },
      scale: 1.12,
      speed: 0.85,
      shake: 1.7,
    },
    mini: {
      about: 'A tiny quick kick for small spots: a tight ring of a few leaves with few loose petals.',
      scale: 0.68,
      params: { leaves: 14, loose: 6, dust: 4, radius: 1.25, blast: 0.8 },
      speed: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
