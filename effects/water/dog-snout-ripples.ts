import { clamp01, defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { dogSnout, pondWater, rockingBoat, snoutRipple } from '../../shapes/dog-snout-ripples.ts';

type Params = 'reach' | 'rings' | 'thickness' | 'gap' | 'rock' | 'bob' | 'snoutSize' | 'boatSize' | 'drops' | 'glints';

const TOUCH = 0.30;
const DRIP_AT = 0.95;
const SPACING = 0.13;
const RING_LIFE = 1.30;
/** The whole scene fades together near its end; every layer is gone before the duration runs out. */
const SHOW = keys([0, 0], [0.045, 1], [0.74, 1], [0.93, 0]);
const RING_ENV = keys([0, 0], [0.06, 1], [0.84, 1], [1, 0]);
const RING_GROW = (u: number): number => ease.outCubic(clamp01(u));

function stage(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const K = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const dur = fx.duration;
  const rings = Math.max(2, Math.min(6, Math.round(p.rings)));
  const reach = p.reach * K;
  const gap = p.gap * K;
  const thickness = p.thickness * K;
  const S = 1.15 * p.snoutSize * K;
  const B = 1.20 * p.boatSize * K;
  const waterY = 0.04 * K;
  const calmK = calm ? 0.42 : 1;
  const rock = p.rock * calmK;
  const bob = p.bob * calmK * K;
  // The play's seed bends the water, the ripples and the boat's idle sway.
  const phase = fx.rand.angle();
  const seedA = fx.rand.angle();
  const spacing = SPACING * (0.9 + 0.2 * fx.rand.next());
  const wobbles: number[] = [];
  for (let i = 0; i < rings; i += 1) wobbles.push(0.016 + 0.012 * fx.rand.next());
  const ringStart = (i: number): number => TOUCH + i * spacing;
  const R0 = 0.11 * K;
  const Sring = reach * 1.26;
  const sigma = 0.30 * K;

  // The waves the snout sends out. Each ring's radius and envelope are the same for drawing and for rocking the boat.
  const ringRadius = (i: number, u: number): number => R0 + (reach - R0) * RING_GROW(u);
  const waveAt = (t: number): { lift: number; slope: number } => {
    let lift = 0;
    let slope = 0;
    for (let i = 0; i < rings; i += 1) {
      const age = (t - ringStart(i)) / RING_LIFE;
      if (age > 0 && age < 1) {
        const amp = RING_ENV(age);
        const r = R0 + (reach - R0) * RING_GROW(age);
        const d = (r - gap) / sigma;
        const g = Math.exp(-d * d);
        lift += amp * g;
        slope += (amp * d * g) / 0.429;
      }
    }
    return { lift, slope };
  };
  // The play's clock in seconds for a layer whose u spans the whole effect.
  const boatLift = (u: number): number => waveAt(u * dur).lift;
  const boatSlope = (u: number): number => waveAt(u * dur).slope;

  // --- the pond ---------------------------------------------------------------
  const left = -reach * 1.03;
  const right = gap + 0.9 * B;
  const cxW = (left + right) / 2;
  const W = ((right - left) / 2) * 1.04;
  // The water lens just holds the widest ripple arc and the boat's waterline.
  const troughWorld = 0.225 * reach + 0.03 * K;
  const botWorld = -(0.225 * reach + 0.075 * K);
  const H = (troughWorld - botWorld) / 1.52;
  const cyW = troughWorld - 0.66 * H;
  fx.shape(pondWater, {
    name: 'water', space: 'ground', size: [W, H], pos: [cxW, cyW],
    color: 'secondary', color2: 'primary', color3: 'core', alpha: SHOW, glow: 0.1,
    p: { wave: 0.11, phase: (u) => phase + u * 0.8, shine: 1 },
  });

  // --- the rings the nose sends out ------------------------------------------
  for (let i = 0; i < rings; i += 1) {
    const at = ringStart(i);
    const wobble = wobbles[i] ?? 0.02;
    fx.shape(snoutRipple, {
      name: 'ripples', space: 'ground', at, dur: RING_LIFE, pos: [0, 0, 0.018 * K], size: Sring,
      color: 'accent', color2: 'core', alpha: RING_ENV, glow: 0.35,
      p: {
        radius: (u) => ringRadius(i, u) / Sring,
        width: (u) => Math.max((thickness * (1.05 - 0.4 * u)) / Sring, 0.012),
        depth: 0.22, wobble, phase: phase + i * 1.7, trough: 1, glint: 1,
      },
    });
  }

  // --- the little boat that rides the waves -----------------------------------
  const idle = 0.06 * rock;
  fx.shape(rockingBoat, {
    name: 'boat', dur, size: B, facing: 'upright',
    pos: (u) => [gap, waterY + bob * boatLift(u) + 0.012 * K * calmK * Math.sin(u * dur * 2.3 + seedA), 0.04 * K],
    rot: (u) => rock * boatSlope(u) + idle * Math.sin(u * dur * 1.9 + seedA),
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: SHOW, glow: 0.12,
    p: { flutter: (u) => phase + u * dur * 5, seam: 0.4 },
  });

  // --- the dog's snout coming down for a boop ---------------------------------
  const snoutXCurve = keys([0, -0.22], [0.1, -0.03], [0.12, 0], [0.24, 0.01], [0.5, 0.09], [0.8, 0.2], [1, 0.24]);
  const snoutYCurve = keys(
    [0, 0.98], [0.055, 0.58], [0.095, 0.22], [0.12, -0.02], [0.15, -0.095], [0.19, -0.06],
    [0.27, 0.16], [0.37, 0.58], [0.44, 0.52], [0.6, 0.56], [0.76, 0.55], [1, 0.68],
  );
  const snoutRotCurve = keys(
    [0, -0.34], [0.06, -0.22], [0.1, -0.06], [0.12, 0.02], [0.15, 0.09], [0.2, 0.05],
    [0.27, -0.02], [0.37, -0.08], [0.45, 0.05], [0.6, 0.01], [0.78, 0.05], [1, 0],
  );
  const blinkCurve = keys([0, 0], [0.57, 0], [0.6, 1], [0.65, 1], [0.69, 0], [1, 0]);
  const snoutX = (u: number): number => K * snoutXCurve(u);
  const snoutY = (u: number): number => K * (snoutYCurve(u) + (u > 0.44 ? 0.02 * Math.sin((u - 0.44) * 14 + seedA) : 0));
  const snoutRot = (u: number): number => snoutRotCurve(u) * (calm ? 0.6 : 1) + (u > 0.44 ? 0.015 * Math.sin((u - 0.44) * 11 + seedA) : 0);
  fx.shape(dogSnout, {
    name: 'snout', size: S, facing: 'upright',
    pos: (u) => [snoutX(u), snoutY(u), 0],
    rot: snoutRot,
    color: 'primary', color2: 'accent', color3: 'core', alpha: SHOW, glow: 0.08,
    p: { blink: blinkCurve },
  });

  // --- splash at the touch and drops shaken off the raised nose ---------------
  const drops = Math.round(p.drops);
  if (drops > 0) {
    fx.sprites({
      name: 'splash', sprite: 'mote', at: TOUCH, count: Math.round(drops * n), life: [0.36, 0.68],
      from: { shape: 'point', at: [0, waterY] },
      dir: Math.PI / 2, spread: 1.3, speed: [1.9 * K, 4.2 * K], gravity: 13, drag: 0.5,
      depthOffset: p => (p.r[3] - 0.5) * (0.3 + 0.62 * p.u) * K,
      size: [0.055 * K, 0.115 * K], sizeOver: keys([0, 0.25], [0.35, 1], [1, 0.3]),
      color: ['core', 'accent', 'primary'], alphaOver: fade(0.08, 0.45), glow: 0.8,
    });
    const dripU = DRIP_AT / dur;
    fx.sprites({
      name: 'splash', sprite: 'mote', at: DRIP_AT, count: Math.max(1, Math.round(drops * 0.4 * n)), life: [0.26, 0.38],
      from: { shape: 'point', at: [snoutX(dripU), snoutY(dripU) - 0.04 * K] },
      dir: -Math.PI / 2, spread: 0.6, speed: [0.05 * K, 0.5 * K], gravity: 10, drag: 0.1,
      depthOffset: p => (p.r[3] - 0.5) * (0.16 + 0.24 * p.u) * K,
      size: [0.04 * K, 0.075 * K], sizeOver: keys([0, 0.2], [0.3, 1], [1, 0.35]),
      color: ['core', 'primary', 'accent'], alphaOver: fade(0.08, 0.45), glow: 0.7,
    });
  }

  // --- glints twinkling on the water ------------------------------------------
  const glints = Math.round(p.glints);
  if (glints > 0) {
    fx.sprites({
      name: 'glints', sprite: 'mote', space: 'ground', flat: true, at: 0.16, emit: 1.15, count: Math.round(glints * n), life: [0.28, 0.6],
      from: { shape: 'box', w: (right - left) * 0.82, h: 0.42 * K, at: [cxW, waterY + 0.06 * K] },
      dir: Math.PI / 2, spread: 6.28, speed: [0.02, 0.12], drag: 0.4,
      depthOffset: p => (0.03 + 0.035 * p.r[3]) * K,
      size: [0.05 * K, 0.105 * K], sizeOver: keys([0, 0.35], [0.4, 1], [1, 0.4]),
      rot: [0, 6.28], spin: [-1.2, 1.2],
      color: ['core', 'accent', 'primary'], alphaOver: fade(0.25, 0.5), glow: 0.9,
    });
  }

  fx.feel({ at: TOUCH, shake: 0.05 });
  fx.sound('splash', { at: TOUCH, volume: 0.5, pitch: 0.92 });
  fx.sound('pop', { at: TOUCH, volume: 0.28, pitch: 0.7 });
  fx.sound('drip', { at: DRIP_AT, volume: 0.22, pitch: 1.05 });
}

export default defineEffect({
  id: 'water.dog-snout-ripples',
  title: 'Dog snout ripples rock boat',
  category: 'water',
  use: 'Play at the spot on the water where a curious dog boops its nose, sending ripples across the pond that set a little sailboat rocking.',
  find: {
    en: ['dog snout ripples rock boat', 'dog nose touches water', 'dog boops water', 'ripples rock a boat', 'snout in pond', 'waves rock sailboat'],
    zh: ['狗鼻子点水', '狗鼻触水泛涟漪', '涟漪摇晃小船', '小狗鼻子碰水', '水波摇晃小船'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.5,
  extent: 2.35,
  extentMax: 4,
  center: [0.45, 0.75],
  kind: 'rings',
  objects: ['snout', 'boat'],
  elemental: true,
  params: {
    reach: { default: 1.75, min: 1.35, max: 2.25, about: 'How far the ripples spread out from the nose.' },
    rings: { default: 4, min: 2, max: 6, about: 'Number of ripple crests sent out, rounded to a whole number.' },
    thickness: { default: 0.16, min: 0.1, max: 0.22, about: 'Thickness of each ripple crest.' },
    gap: { default: 1.65, min: 1.25, max: 2.2, about: 'Distance from the nose to the boat.' },
    rock: { default: 0.3, min: 0.08, max: 0.52, about: 'How strongly each wave rolls the boat, in radians.' },
    bob: { default: 0.15, min: 0.05, max: 0.26, about: 'How high the boat rides on a crest.' },
    snoutSize: { default: 1, min: 0.78, max: 1.25, about: 'Size of the dog snout.' },
    boatSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the sailboat.' },
    drops: { default: 16, min: 0, max: 28, about: 'Droplets thrown up at the touch and shaken off the nose; 0 for none.' },
    glints: { default: 7, min: 0, max: 14, about: 'Sparkling glints on the water; 0 for none.' },
  },
  variants: {
    calmPond: {
      about: 'A still garden pond: the nose dips softly and the toy boat only sways.',
      speed: 0.85,
      params: { reach: 1.42, rings: 2, gap: 1.32, rock: 0.1, bob: 0.06, drops: 4, glints: 4, thickness: 0.12 },
    },
    choppy: {
      about: 'Big playful waves toss the boat high with many ripples and splashes.',
      params: { reach: 2.22, rings: 6, gap: 1.85, rock: 0.52, bob: 0.26, drops: 28, glints: 13, thickness: 0.21, boatSize: 1.05 },
    },
    toyBoat: {
      about: 'A tiny toy boat bobs far out on the pond while the big waves roll toward it.',
      params: { gap: 2.15, boatSize: 0.76, snoutSize: 0.85, rock: 0.42, bob: 0.22, reach: 2.2, rings: 5, drops: 20 },
    },
    rippleOnly: {
      about: 'Open water ripples, splash and glints only, with no dog snout or boat in the scene.',
      parts: { snout: { off: true }, boat: { off: true } },
      params: { rings: 5, reach: 1.95, drops: 20, glints: 10 },
    },
    goldenDusk: {
      about: 'Warm golden-hour light turns the pond bronze and the sail amber.',
      colors: ['#ffb347', '#c25a2a', '#ffd27a', '#fff3c4'],
      params: { rock: 0.22, reach: 1.95, glints: 11 },
    },
  },
  build(fx) { stage(fx, false); },
  reduced(fx) { stage(fx, true); },
});
