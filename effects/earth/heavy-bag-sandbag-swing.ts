import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hangingChain, heavySandbag, rafterMount } from '../../shapes/earth-heavy-bag-sandbag-swing.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'pushForce'
  | 'arcLength'
  | 'bagSize'
  | 'dustAmount'
  | 'smearWidth'
  | 'damping'
  | 'chainLinks'
  | 'impactBurst';

const DURATION = 1.8;
const PUSH_AT = 0.08;

/**
 * Damped pendulum angle (radians) at normalised play time u in 0..1.
 * Positive angle swings the hanging bag out to +x and lifts it up along its circular arc.
 */
function swingAngle(u: number, maxAngle: number, damping: number): number {
  const pushU = PUSH_AT / DURATION;
  if (u <= pushU) return 0;
  const tau = (u - pushU) / (1 - pushU);
  const omega = Math.PI * 2.0;
  // Exact peak time of sin(omega * t) * exp(-damping * t) so maxAngle is always reached accurately on the first swing.
  const tPeak = Math.atan2(omega, damping) / omega;
  const peakVal = Math.sin(omega * tPeak) * Math.exp(-damping * tPeak);
  const norm = peakVal > 1e-4 ? 1 / peakVal : 1;
  return maxAngle * norm * Math.sin(omega * tau) * Math.exp(-damping * tau);
}

/**
 * Shared builder for normal and reduced-motion plays. In `calm` mode the bag rocks gently with a quarter of the
 * swing amplitude, dust falls quietly with reduced launch velocity, and camera feel is omitted.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const pushForce = fx.p.pushForce;
  const bagScale = fx.p.bagSize;
  const damping = fx.p.damping;
  const dustCount = fx.p.dustAmount * fx.intensity;
  const smearWidth = fx.p.smearWidth;
  const links = Math.round(fx.p.chainLinks);
  const impactBurst = fx.p.impactBurst;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Peak swing angle in radians: gentle nudge (~24 deg) up to a heavy full lift (~64 deg).
  const maxAngle = (calm ? 0.28 : 1) * Math.min(1.12, 0.74 * pushForce);

  // Geometry along the hanging axis from ceiling pivot (0, pivotY) down to bag centre (0, 0) at rest.
  // Guarantee enough chain clearance above even a max-size heavyweight bag.
  const bagQuad = 0.96 * bagScale;
  const bagTopOffset = 0.7 * bagScale;
  const L = Math.max(fx.p.arcLength, bagTopOffset + 0.48);
  const chainLength = L - bagTopOffset;

  const bagCenter = (u: number): Vec2 => {
    const a = swingAngle(u, maxAngle, damping);
    return [L * Math.sin(a), L - L * Math.cos(a)];
  };

  const chainCenter = (u: number): Vec2 => {
    const a = swingAngle(u, maxAngle, damping);
    const midR = chainLength * 0.5;
    return [midR * Math.sin(a), L - midR * Math.cos(a)];
  };

  // Smooth exit well before DURATION so stepped themes (12/15 fps) end completely empty with zero stray specks.
  const bodyDur = 1.64;
  const flatReveal = keys([0, 1], [0.76, 1], [0.87, 0], [1, 0]);
  const softAlpha = keys([0, 0.9], [0.05, 1], [0.78, 1], [0.95, 0], [1, 0]);

  // 1. Curved dust smear ribbon hanging along the wide pendulum arc behind the swinging bag, dissolving cleanly before return.
  const smearAt = PUSH_AT + 0.02;
  const smearDur = 0.96;
  const smearEndAngle = maxAngle * 1.02;
  const ribbonW = (0.52 * smearWidth * bagScale * Math.sqrt(chunk)) * (calm ? 0.6 : 1);
  fx.ribbon({
    name: 'dustSmear',
    at: smearAt,
    dur: smearDur,
    segments: 36,
    path: (s, u) => {
      // Gently drifts downward as the chalk & canvas dust smear settles in the dim hall air.
      const a = -0.1 * maxAngle + (smearEndAngle + 0.1 * maxAngle) * s;
      const drop = 0.16 * u * u;
      return [L * Math.sin(a), L - L * Math.cos(a) - drop];
    },
    head: (u) => ease.outCubic(Math.min(1, u / 0.4)),
    tail: (u) => ease.inOut(Math.max(0, (u - 0.28) / 0.72)),
    width: (u) => ribbonW * keys([0, 0.25], [0.16, 1], [0.54, 0.72], [0.88, 0], [1, 0])(u),
    taper: (s) => 0.22 + 0.78 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.86], [0.56, 0.54], [1, 0]),
    glow: 0.5,
  });

  // 2. Stationary level ceiling rafter bracket and taut swinging steel chain links sharing the `chain` part.
  const chainHalfH = chainLength * 0.66;
  const chainHalfW = Math.max(0.38 * bagScale, 0.34);
  fx.shape(hangingChain, {
    name: 'chain',
    dur: bodyDur,
    pos: (u) => chainCenter(u * (bodyDur / DURATION)),
    rot: (u) => swingAngle(u * (bodyDur / DURATION), maxAngle, damping),
    size: [chainHalfW, chainHalfH],
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: 0.32,
    alpha: flat ? 1 : softAlpha,
    p: {
      links,
      thickness: Math.max(0.18 * Math.sqrt(chunk), pix ? 0.21 : 0),
      span: 0.76,
      reveal: flat ? flatReveal : 1,
    },
  });
  fx.shape(rafterMount, {
    name: 'chain',
    dur: bodyDur,
    pos: [0, L],
    size: 0.26 * Math.sqrt(bagScale * chunk),
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: 0.3,
    alpha: flat ? 1 : softAlpha,
    p: {
      reveal: flat ? flatReveal : 1,
    },
  });

  // 3. The heavy canvas sandbag swinging on its pendulum arc.
  fx.shape(heavySandbag, {
    name: 'heavyBag',
    dur: bodyDur,
    pos: (u) => bagCenter(u * (bodyDur / DURATION)),
    rot: (u) => swingAngle(u * (bodyDur / DURATION), maxAngle, damping),
    size: bagQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.36,
    alpha: flat ? 1 : softAlpha,
    p: {
      width: 0.48,
      height: 0.79,
      band: 0.26,
      bulge: 0.09,
      reveal: flat ? flatReveal : 1,
    },
  });

  // 4. Side-push impact ring where the hand shoves the bag from the left (-x face). Omitted when impactBurst is 0.
  if (impactBurst > 0.01) {
    const burstScale = impactBurst * (0.72 + 0.32 * pushForce) * Math.sqrt(bagScale);
    const pushPos: Vec2 = [-0.28 * bagScale, -0.02 * bagScale];
    if (flat) {
      fx.shape(solidRing, {
        name: 'pushImpact',
        at: PUSH_AT,
        dur: 0.28,
        pos: pushPos,
        size: 0.68 * burstScale * k,
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        glow: 0,
        p: {
          radius: ramp(0.22, 0.88, ease.outCubic),
          width: keys([0, 0.16 * Math.sqrt(chunk)], [0.25, 0.15 * Math.sqrt(chunk)], [0.88, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'pushImpact',
        at: PUSH_AT,
        dur: 0.3,
        pos: pushPos,
        size: 0.78 * burstScale * k,
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        glow: 0.8,
        alpha: keys([0, 0], [0.14, 0.92], [0.58, 0.42], [1, 0]),
        p: {
          radius: ramp(0.2, 0.85, ease.outCubic),
          width: ramp(0.15, 0.04, ease.out),
          bloom: 0.78,
        },
      });
    }
  }

  // 5. Fine canvas & chalk dust shaken loose along the first push and swing arc, drifting downward under real gravity.
  const dustLaunch = (calm ? 0.45 : 1) * (0.8 + 0.55 * pushForce);
  const swingEnd: Vec2 = [L * Math.sin(maxAngle * 0.92), L - L * Math.cos(maxAngle * 0.92)];
  fx.sprites({
    name: 'sandDust',
    sprite: 'puff',
    at: PUSH_AT,
    emit: 0.46,
    count: Math.max(4, Math.round(dustCount * 0.68)),
    life: [0.55, 1.05],
    from: { shape: 'line', from: [-0.25 * bagScale, -0.08 * bagScale], to: swingEnd },
    dir: 0.32,
    spread: 1.25,
    speed: [0.75 * dustLaunch, 1.85 * dustLaunch],
    gravity: 1.8,
    drag: 1.75,
    size: [0.095, 0.175],
    sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.72, 0.82], [1, 0]) : keys([0, 0.35], [0.22, 1], [0.75, 0.8], [1, 0.18]),
    alphaOver: pix ? undefined : fade(0.12, 0.34),
    wobble: calm ? undefined : { amp: 0.09, freq: 1.4 },
    color: ['core', 'primary', 'secondary'],
    glow: 0.45,
  });

  // 6. Heavier sand grit knocked off the bag seams on impact and swing lift, falling briskly under real gravity.
  fx.sprites({
    name: 'sandGrit',
    sprite: 'shard',
    at: PUSH_AT,
    emit: 0.34,
    count: Math.max(4, Math.round(dustCount * 0.46)),
    life: [0.42, 0.84],
    from: { shape: 'line', from: [-0.28 * bagScale, -0.18 * bagScale], to: [swingEnd[0] * 0.78, swingEnd[1] - 0.15 * bagScale] },
    dir: 0.42,
    spread: 1.4,
    speed: [0.95 * dustLaunch, 2.2 * dustLaunch],
    gravity: 5.6,
    drag: 0.9,
    size: [0.06, 0.1],
    aspect: [1.15, 1.9],
    rot: 'velocity',
    spin: calm ? 0 : [-5, 5],
    sizeOver: pix ? keys([0, 0.6], [0.15, 1], [0.75, 0.82], [1, 0]) : keys([0, 0.5], [0.16, 1], [0.76, 0.72], [1, 0.15]),
    alphaOver: pix ? undefined : fade(0.08, 0.28),
    color: ['accent', 'accent', 'secondary'],
    glow: 0.36,
  });

  // Dim training-hall work-lamp light pulsing gently as the bag swings through the beam.
  fx.light({
    name: 'hallLight',
    dur: 1.55,
    pos: [0.35, L * 0.55],
    color: 'primary',
    intensity: keys([0, 0.3], [0.22, 1.15], [0.7, 0.6], [1, 0]),
    radius: L * 2.2,
  });

  if (!calm) {
    fx.feel({ at: PUSH_AT, shake: Math.min(0.25, 0.11 * pushForce), zoom: 0.02 });
  }
  fx.sound('heavy', { at: PUSH_AT, volume: 0.55, pitch: 0.85 });
  fx.sound('whoosh', { at: PUSH_AT + 0.08, volume: 0.42, pitch: 0.8 });
  fx.sound('sweep', { at: 0.55, volume: 0.26, pitch: 1.2 });
}

export default defineEffect({
  id: 'earth.heavy-bag-sandbag-swing',
  title: 'Heavy Bag Sandbag Swing',
  category: 'earth',
  kind: 'jolt',
  objects: ['chain', 'heavyBag'],
  use: 'A hanging canvas sandbag takes a side push, lifts on its steel chain through a wide pendulum arc and leaves a faint smear of dust and falling grit. Place it at the resting centre of the bag.',
  find: {
    en: ['heavy bag', 'sandbag swing', 'punching bag', 'pendulum bag', 'training hall bag', 'canvas sandbag', 'bag push dust'],
    zh: ['重沙袋', '沙袋摆动', '拳击沙包', '训练馆沙袋', '沙尘拖尾'],
  },
  events: ['hit.heavy', 'land.heavy', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  center: [0.35, 0.3],
  // At arcLength 2.25, pushForce 1.75, bagSize 1.45, smearWidth 1.9 and impactBurst 1.8, apex + dust reach ~3.55 from centre.
  extentMax: 3.7,
  elemental: true,
  source: 'heavy-bag-sandbag-swing/heavy-bag-first-push',
  params: {
    pushForce: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Strength of the side push: controls how high the heavy bag swings on its chain and how briskly dust breaks loose.',
    },
    arcLength: {
      default: 1.75,
      min: 1.15,
      max: 2.25,
      about: 'Length of the hanging chain from ceiling hook to bag centre, in units; longer chains sweep a wider arc.',
    },
    bagSize: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Scale of the canvas heavy bag cylinder: 0.65 is a compact sandbag, 1.45 a massive heavyweight bag.',
    },
    dustAmount: {
      default: 30,
      min: 8,
      max: 60,
      about: 'How many fine dust motes and sand grains shake free along the bag swing path.',
    },
    smearWidth: {
      default: 1,
      min: 0.45,
      max: 1.9,
      about: 'Thickness of the curved dust smear ribbon trailing behind the swinging bag.',
    },
    damping: {
      default: 1.75,
      min: 1.1,
      max: 3.2,
      about: 'How quickly the pendulum swing loses momentum: 1.1 swings broadly back and forth, 3.2 settles heavily.',
    },
    chainLinks: {
      default: 7,
      min: 4,
      max: 12,
      about: 'Number of steel links visible along the hanging chain; rounded to a whole number.',
    },
    impactBurst: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Size of the side-push shock ring where the hand strikes the bag; 0 for none.',
    },
  },
  variants: {
    boxingLeather: {
      about: 'An oxblood leather heavyweight bag with a brass target band: wide forceful swing, thick dust cloud and strong impact.',
      colors: ['#b83b2d', '#4a2c2a', '#e8b95b'],
      params: { bagSize: 1.3, pushForce: 1.4, damping: 1.35, dustAmount: 48, impactBurst: 1.5 },
      shake: 1.6,
    },
    canvasDojo: {
      about: 'A warm hemp-canvas sandbag on a long steel chain: broad billowing dust smear and ten visible links.',
      colors: ['#e6d3a7', '#7b8fa1', '#d97a45'],
      params: { arcLength: 2.15, smearWidth: 1.65, dustAmount: 42, chainLinks: 10 },
    },
    speedBag: {
      about: 'A compact cyan-and-gold practice bag on a short chain: brisk tap, fast damping and no falling grit.',
      colors: ['#4fd1ff', '#255c8a', '#ffd24c'],
      params: { bagSize: 0.72, arcLength: 1.25, pushForce: 0.85, damping: 2.7, impactBurst: 0.7 },
      parts: { sandGrit: { off: true } },
    },
    quietShove: {
      about: 'A subdued nudge in a dim training hall: short gentle sway, light dust smear and no impact ring.',
      params: { pushForce: 0.55, dustAmount: 14, smearWidth: 0.6, impactBurst: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
