import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { clayHandSnap } from '../../shapes/earth-clay-hand-snap.ts';

type Param =
  | 'handSize'
  | 'handTilt'
  | 'snapForce'
  | 'dustRingSize'
  | 'dustRingCount'
  | 'dustFall'
  | 'dustPuffs'
  | 'crumbs'
  | 'puffSize';

const TOTAL = 1.25;
const SNAP_AT = 0.16;

function buildSnap(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const H = fx.p.handSize;
  const tilt = fx.p.handTilt;
  const force = fx.p.snapForce;
  const puffS = fx.p.puffSize;
  const flat = fx.look.solid > 0;
  const puffScale = puffS * (flat ? 0.74 : 1.0);
  const rawScale = 1.44 * H;
  const handScale = rawScale * 1.24;
  const handY = -0.14;

  // Locate the fingertip pinch point in world units so the burst, shock ring and dust erupt right from the snap.
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const lx = -0.06 * rawScale;
  const ly = 0.48 * rawScale;
  const snapX = lx * cosT - ly * sinT;
  const snapY = handY + lx * sinT + ly * cosT;

  // 1. Sculpted clay hand: appears swiftly in pinched pose, snaps crisply at SNAP_AT, then shrinks away cleanly.
  const handDur = 0.96;
  const snapU = SNAP_AT / handDur;
  fx.shape(clayHandSnap, {
    name: 'clayHand',
    dur: handDur,
    pos: [0, handY],
    rot: tilt,
    size: keys(
      [0, handScale * 0.88],
      [0.06, handScale],
      [snapU - 0.01, handScale * 1.03],
      [snapU + 0.06, handScale * 0.96],
      [0.72, handScale],
      [0.94, 0],
      [1, 0],
    ),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat
      ? keys([0, 1], [0.84, 1], [0.94, 0], [1, 0])
      : keys([0, 0.85], [0.05, 1], [0.76, 1], [0.95, 0], [1, 0]),
    glow: 0.2,
    p: {
      snap: calm
        ? keys([0, 0], [snapU, 0.25], [snapU + 0.14, 1], [1, 1])
        : keys([0, 0], [snapU - 0.02, 0.06], [snapU + 0.07, 1], [1, 1]),
      recoil: calm
        ? 0
        : keys([0, 0], [snapU - 0.02, -0.35], [snapU + 0.06, 0.95], [snapU + 0.24, 0.2], [1, 0.08]),
      crack: keys([0, 0.35], [snapU, 0.5], [snapU + 0.1, 1.05], [1, 1.2]),
      dust: keys([0, 0.45], [snapU, 1.0], [0.78, 0.55], [1, 0.2]),
    },
  });

  // 2. Crisp snap starburst pop right at the snapping fingertips.
  fx.shape(burst, {
    name: 'snapBurst',
    at: SNAP_AT - 0.01,
    dur: 0.22,
    pos: [snapX, snapY],
    size: ramp(0.28 * force * k, 0.88 * force * k, ease.outExpo),
    rot: fx.rand.angle(),
    color: 'accent',
    color2: 'core',
    alpha: flat ? keys([0, 1], [0.55, 1], [0.92, 0], [1, 0]) : fall(0.28, ease.out),
    glow: 0.85,
    p: { spikes: 7, sharp: 2.3, inner: ramp(0.34, 0.1), jitter: 0.48 },
  });

  // 3. Acoustic shock ring expanding from the fingertip snap.
  fx.shape(ring, {
    name: 'shockRing',
    at: SNAP_AT,
    dur: 0.34,
    pos: [snapX, snapY],
    size: 1.12 * force * k,
    color: 'accent',
    color2: 'primary',
    alpha: flat ? keys([0, 1], [0.62, 1], [0.94, 0], [1, 0]) : fall(0.18, ease.out),
    glow: 0.65,
    p: {
      radius: ramp(0.22, 0.92, ease.outCubic),
      width: ramp(0.16, 0.025, ease.out),
      bloom: 0.65,
    },
  });

  // 4. Falling ring of clay dust: cohesive ring of dry clay puffs + fine grains that falls downward under gravity.
  const ringCount = fx.p.dustRingCount * fx.intensity;
  const ringR = fx.p.dustRingSize;
  const ringGrav = fx.p.dustFall;
  fx.sprites({
    name: 'dustRing',
    at: SNAP_AT - 0.01,
    sprite: 'puff',
    count: ringCount,
    emit: 0.03,
    life: calm ? [0.62, 0.78] : [0.76, 0.94],
    from: { shape: 'ring', r: ringR, at: [snapX, snapY] },
    speed: calm ? [0.22, 0.45] : [0.55, 1.05],
    gravity: calm ? ringGrav * 0.45 : ringGrav,
    drag: 0.6,
    size: [0.12 * puffScale, 0.21 * puffScale],
    sizeOver: keys([0, 0.48], [0.16, 1.08], [0.72, 0.94], [1, 0]),
    rot: [0, TAU],
    spin: calm ? [-0.6, 0.6] : [-2.2, 2.2],
    alpha: 0.92,
    alphaOver: flat ? undefined : keys([0, 0.25], [0.1, 0.96], [0.68, 0.8], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.22,
  });

  fx.sprites({
    name: 'dustRing',
    at: SNAP_AT,
    sprite: 'mote',
    count: Math.max(5, Math.round(ringCount * 0.6)),
    emit: 0.04,
    life: [0.6, 0.86],
    from: { shape: 'ring', r: ringR * 0.94, at: [snapX, snapY] },
    speed: calm ? [0.18, 0.38] : [0.4, 0.82],
    gravity: calm ? ringGrav * 0.5 : ringGrav * 1.06,
    drag: 0.52,
    size: [0.058 * puffScale, 0.095 * puffScale],
    sizeOver: keys([0, 0.5], [0.22, 1], [0.78, 0.72], [1, 0]),
    alphaOver: flat ? undefined : fade(0.08, 0.34),
    color: ['secondary', 'accent', 'primary'],
    glow: 0.26,
  });

  // 5. Loose dry clay dust puffs billowing outward from the snapping fingers so the hand stays readable.
  if (fx.p.dustPuffs >= 1) {
    fx.sprites({
      name: 'dustCloud',
      at: SNAP_AT + 0.01,
      sprite: 'puff',
      count: fx.p.dustPuffs * fx.intensity,
      emit: 0.08,
      life: [0.5, 0.82],
      from: { shape: 'ring', r: 0.32 * H, at: [snapX, snapY] },
      speed: calm ? [0.55, 1.25] : [1.15 * force, 2.65 * force],
      gravity: calm ? ringGrav * 0.35 : ringGrav * 0.65,
      drag: 1.85,
      size: [0.12 * puffScale, 0.22 * puffScale],
      sizeOver: keys([0, 0.5], [0.28, 1.12], [0.74, 0.92], [1, 0]),
      rot: [0, TAU],
      spin: calm ? [-0.5, 0.5] : [-2.4, 2.4],
      alpha: 0.88,
      alphaOver: flat ? undefined : bump(0.24),
      color: ['primary', 'accent', 'secondary'],
      glow: 0.2,
    });
  }

  // 6. Crisp dry clay crumbs flaking off the hand and tumbling downward under gravity.
  if (fx.p.crumbs >= 1) {
    fx.sprites({
      name: 'clayCrumbs',
      at: SNAP_AT,
      sprite: 'shard',
      count: fx.p.crumbs * fx.intensity,
      emit: 0.05,
      life: [0.44, 0.74],
      from: { shape: 'disc', r: 0.35 * H, at: [snapX * 0.5, snapY * 0.7] },
      dir: Math.PI * 0.48,
      spread: 2.3,
      speed: calm ? [0.8, 1.7] : [1.3 * force, 3.4 * force],
      gravity: calm ? 4.2 : 8.2,
      drag: 1.0,
      size: [0.065, 0.125],
      aspect: [1.1, 1.8],
      sizeOver: fall(0.36),
      rot: [0, TAU],
      spin: calm ? [-1.5, 1.5] : [-7, 7],
      alphaOver: flat ? undefined : fade(0.06, 0.3),
      color: ['secondary', 'primary', 'accent'],
      glow: 0.18,
    });
  }

  fx.light({ name: 'snapLight', at: SNAP_AT, dur: 0.24, pos: [snapX, snapY], color: 'accent', intensity: fall(0), radius: 2.8 });
  fx.feel(calm ? {} : { at: SNAP_AT, shake: 0.12 * force, hitstop: 28 });
  fx.sound('pop', { at: SNAP_AT, volume: 0.75, pitch: 1.1 });
  fx.sound('hit', { at: SNAP_AT + 0.02, volume: 0.45, pitch: 0.75 });
}

export default defineEffect({
  id: 'earth.clay-hand-snap',
  title: 'Clay hand snap',
  category: 'earth',
  kind: 'vapour',
  objects: ['clayHand'],
  use: 'A sculpted clay hand snaps its fingers, releasing a dry shock pop, tumbling clay crumbs and a falling ring of clay dust. Place it where a golem, caster or clay idol snaps to trigger a spell or crumble.',
  find: {
    en: ['clay hand snap', 'finger snap dust', 'clay dust', 'terracotta snap', 'falling clay dust ring', 'golem snap', 'dry clay crumbs'],
    zh: ['黏土响指', '陶土响指扬尘', '下落黏土尘环', '泥塑打响指', '干土碎屑'],
  },
  events: ['spell.cast', 'break.stone', 'charge.release'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.5,
  extentMax: 4.5,
  center: [0, -0.25],
  elemental: true,
  params: {
    handSize: { default: 1, min: 0.65, max: 1.35, about: 'Size of the sculpted clay hand in units.' },
    handTilt: { default: 0, min: -0.5, max: 0.5, about: 'Tilt angle of the clay hand in radians.' },
    snapForce: { default: 1, min: 0.5, max: 1.55, about: 'Strength of the snap: widens the shock ring, brightens the burst and flings clay crumbs faster.' },
    dustRingSize: { default: 0.72, min: 0.35, max: 1.2, about: 'Radius of the falling ring of clay dust in units.' },
    dustRingCount: { default: 22, min: 8, max: 36, about: 'How many puffs form the falling clay dust ring.' },
    dustFall: { default: 5.2, min: 2, max: 9.2, about: 'Downward gravity pulling the clay dust ring and cloud as they fall.' },
    dustPuffs: { default: 14, min: 0, max: 28, about: 'How many loose clay dust puffs billow from the snap; 0 for none.' },
    crumbs: { default: 12, min: 0, max: 24, about: 'How many dry clay crumbs flake off and tumble downward; 0 for none.' },
    puffSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the clay dust puffs in the falling ring and cloud.' },
  },
  variants: {
    fallingDustRing: {
      about: 'A ring of terracotta clay dust falling downward through the air without the hand, trailing fine clay grains.',
      colors: ['#c97b4b', '#874826', '#e8ba90', '#fbe4c8'],
      params: { dustRingSize: 1.1, dustRingCount: 36, dustFall: 8.8, dustPuffs: 0, crumbs: 0, puffSize: 1.45, snapForce: 0.7 },
      parts: {
        clayHand: { off: true },
        snapBurst: { off: true },
        shockRing: { off: true },
        dustRing: { offset: [0.08, 0.55], stretch: [1.2, 0.72] },
      },
    },
    terracottaHeavy: {
      about: 'A heavy terracotta clay hand snapping hard, throwing dense chunky crumbs and a wide dusty shock ring.',
      colors: ['#c8643c', '#7a3319', '#f0a868', '#fff0d6'],
      params: { handSize: 1.3, snapForce: 1.5, dustRingSize: 0.95, dustRingCount: 28, dustFall: 7.2, dustPuffs: 24, crumbs: 22, puffSize: 1.3 },
      shake: 1.6,
    },
    stonewareSnap: {
      about: 'A crisp blue-grey stoneware clay snap with a tight, fast shockwave, fine chalky dust and no heavy crumbs.',
      colors: ['#5f84b0', '#2b4366', '#a8c6e8', '#eef6ff'],
      params: { handSize: 0.9, handTilt: -0.25, snapForce: 1.35, dustRingSize: 0.5, dustRingCount: 14, dustFall: 3.0, dustPuffs: 18, crumbs: 0, puffSize: 0.78 },
      speed: 1.25,
    },
    kilnAsh: {
      about: 'A charred kiln-baked clay hand snapping into slow, wide clouds of glowing ember dust.',
      colors: ['#d97838', '#5e3b2e', '#ffb84d', '#fff3c4'],
      params: { handSize: 1.1, handTilt: 0.22, snapForce: 0.85, dustRingSize: 1.0, dustRingCount: 26, dustFall: 2.5, dustPuffs: 26, crumbs: 16, puffSize: 1.4 },
      speed: 0.82,
      glow: 1.7,
    },
    incenseAshSnap: {
      about: 'Incense ash snaps loose at a dim ember and falls in pale crumbs with a trace of powder.',
      colors: ['#b2aaa1', '#68635f', '#e4dfd5', '#fff1cf'],
      speed: 0.88,
      scale: 1.65,
      glow: 0.42,
      shake: 0,
      params: { handSize: 0.65, snapForce: 0.55, dustRingSize: 0.35, dustRingCount: 18, dustFall: 4.8, dustPuffs: 6, crumbs: 15, puffSize: 0.77 },
      parts: {
        clayHand: { off: true },
        shockRing: { off: true },
        snapLight: { off: true },
        snapBurst: { size: 0.62, colors: ['#a94a2e', '#e16a36', '#ff873e', '#ffd391'] },
        dustRing: { stretch: [0.21, 0.88] },
        dustCloud: { stretch: [0.4, 0.8], size: 0.52 },
        clayCrumbs: { stretch: [0.74, 1], size: 1.85 },
      },
    },
    statueTwitchRipple: {
      about: 'A grey stone statue hand twitches slightly and sends out one tight, slow stone ripple with a whisper of pale dust.',
      colors: ['#9aa3ab', '#4d565e', '#cbd4dc', '#f2f6fa'],
      speed: 0.82,
      glow: 0.3,
      shake: 0.25,
      params: { handSize: 0.88, handTilt: 0.12, snapForce: 0.62, dustRingSize: 0.5, dustRingCount: 12, dustFall: 2.4, dustPuffs: 8, crumbs: 0, puffSize: 0.78 },
      parts: {
        shockRing: { size: 1.6, glow: 1.6, colors: ['#d5dee6', '#eef4fa', '#c2ccd6', '#ffffff'] },
        snapBurst: { size: 0.42, opacity: 0.28, glow: 0.4 },
        dustRing: { density: 0.85, stretch: [0.85, 0.62] },
        dustCloud: { opacity: 0.6 },
      },
    },
  },
  build(fx) {
    buildSnap(fx, false);
  },
  reduced(fx) {
    buildSnap(fx, true);
  },
});
