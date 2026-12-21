import { clamp01, defineEffect, ease, keys, pulse } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { amberHalo, amberPool, amberRipple, clayMarble } from '../../shapes/clay-marble-pulse.ts';

type Params = 'size' | 'pulseRate' | 'pulseDepth' | 'glowReach' | 'ringReach' | 'fissures' | 'grit' | 'embers' | 'crumbs';

// 2 s cycle: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), and every pulse interval (1, 1/2 or 2/3 s) is a
// whole number of drawings in both stepped themes too.
const PERIOD = 2;
const RELEASE = 0.7;
const ATTACK = 0.25;

/**
 * Shared builder for the normal and reduced-motion plays. The marble sits on the effect origin at its foot, with the
 * pool of amber light and the expanding ripples lying on the ground around it, clay chips tumbling up off its surface
 * and loose motes lifting away in three dimensions.
 */
function paint(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const look = fx.look;
  const soft = look.edge > 0.2;
  const flat = look.solid > 0;
  // In flat themes gold and primary sit side by side on the palette, so the clay body takes primary (warm earth in
  // every flat theme) and leaves gold for the light; in soft themes gold reads as earthen amber in every theme.
  const clayRole: Role = flat ? 'primary' : 'gold';
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const rate = Math.max(1, Math.min(3, Math.round(p.pulseRate)));
  const pulseDur = PERIOD / rate;
  const pulseAt = pulseDur / 2;
  const wave = pulse(rate);
  const beat = pulse(1);
  const depth = clamp01(p.pulseDepth * (calm ? 0.62 : 1));
  // One 2 s cycle: peaks at (k + 0.5) / rate of the period, ebbing in between.
  const breath = (u: number): number => 1 - depth * (1 - wave(u));
  // A pulse-synced layer starts on a peak (u = 0) and ebbs to its dimmest at the middle of its life.
  const localHeat = (u: number): number => 1 - depth * beat(u);

  const R = p.size * k;
  const glowR = p.glowReach * k;
  const ringR = p.ringReach * k;
  const phase = fx.rand.range(0, 12);
  const closeShrink = keys([0, 1], [0.38, 1], [0.93, 0]);

  // 1. The pool of amber light on the ground under the marble, breathing with each pulse.
  const poolHalf = glowR * 1.06;
  fx.shape(amberPool, {
    name: 'groundGlow',
    space: 'ground',
    size: poolHalf,
    color: 'gold',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.75 : 0.2,
    alpha: 1,
    p: {
      radius: (u) => 0.88 + 0.06 * breath(u),
      power: 1.7,
      strength: (u) => 0.42 + 0.58 * breath(u),
      hot: breath,
    },
    close: { size: closeShrink },
  });

  // 2. Expanding ripples of amber light on the ground: one leaves the marble at every pulse peak.
  const ringHalf = ringR * 1.16;
  const reachFrac = ringR / ringHalf;
  const ringW = 0.19 * k;
  const ringLife = keys([0, 0.55], [0.1, 1], [0.42, 0.82], [0.8, 0.24], [0.94, 0], [1, 0]);
  const ringHot = keys([0, 1], [0.3, 0.9], [0.65, 0.45], [0.94, 0]);
  const ringClose = { size: closeShrink };
  fx.shape(amberRipple, {
    name: 'pulseRing',
    space: 'ground',
    at: pulseAt,
    dur: pulseDur,
    loop: true,
    size: ringHalf,
    color: 'gold',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.85 : 0.2,
    alpha: 1,
    p: {
      radius: (u) => (0.10 + 0.90 * ease.outCubic(u)) * reachFrac,
      width: (u) => (ringW * ringLife(u)) / ringHalf,
      bloom: 1,
      hot: ringHot,
    },
    close: ringClose,
  });
  if (!calm) {
    fx.shape(amberRipple, {
      name: 'pulseRing',
      space: 'ground',
      at: pulseAt,
      dur: pulseDur,
      loop: true,
      size: ringHalf,
      color: 'core',
      color2: 'gold',
      color3: 'core',
      glow: soft ? 0.9 : 0.25,
      alpha: 1,
      p: {
        radius: (u) => (0.08 + 0.78 * ease.outCubic(u)) * reachFrac,
        width: (u) => (ringW * 0.5 * ringLife(u)) / ringHalf,
        bloom: 0.9,
        hot: ringHot,
      },
      close: ringClose,
    });
  }

  // 3. The pulsing aura around the marble, swelling and dimming with each beat.
  fx.shape(amberHalo, {
    name: 'halo',
    pos: [0, R],
    size: (u) => R * (1.85 + 0.35 * breath(u)),
    color: 'gold',
    color2: 'core',
    glow: soft ? 0.8 : 0.15,
    alpha: 1,
    p: {
      radius: 0.92,
      power: 1.8,
      strength: (u) => 0.38 + 0.42 * breath(u),
      hot: breath,
    },
    close: { size: closeShrink },
  });

  // 4. The clay marble itself, resting on the ground at the origin, its fissures glowing with the pulse.
  fx.shape(clayMarble, {
    name: 'marble',
    pos: [0, R],
    size: R * 1.282,
    color: clayRole,
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.2 : 0.1,
    alpha: 1,
    p: {
      radius: 0.78,
      heat: (u) => 0.18 + 0.82 * breath(u),
      fissures: p.fissures,
      sheen: 0.55,
      grit: p.grit,
      warm: 0.65,
      phase,
    },
    close: { size: closeShrink },
  });

  // 5. Clay chips that leap off the marble with every pulse and tumble back down to the floor.
  if (p.crumbs > 0) {
    const chip = 0.068 * k;
    const chipLife = keys([0, 0.55], [0.14, 1], [0.78, 0.6], [0.95, 0]);
    fx.mesh({
      name: 'crumbs',
      geometry: 'chunks',
      count: Math.max(1, Math.round(p.crumbs * n)),
      at: pulseAt,
      dur: pulseDur,
      loop: true,
      size: (u) => chip * chipLife(u),
      radius: R * 0.74,
      pos: [0, 0, R * 1.02],
      speed: 0.62 * k,
      lift: 1.05 * k,
      gravity: 2.8,
      drag: 0.75,
      spin: 5,
      variation: 0.55,
      color: 'gold',
      color2: 'secondary',
      color3: 'core',
      rim: 0.4,
      emissive: 0.15,
      alpha: 1,
      close: { size: closeShrink },
      fallback: {
        shape: disc,
        spec: {
          at: pulseAt,
          dur: pulseDur,
          loop: true,
          size: (u) => chip * 1.5 * chipLife(u),
          color: 'gold',
          color2: 'secondary',
          glow: soft ? 0.3 : 0,
          p: { radius: 0.85, hole: -0.1, bloom: 0.2 },
          close: { size: closeShrink },
        },
      },
    });
  }

  // 6. Amber motes lifting off the marble in depth, buoyant and drifting with the game's wind and gravity.
  if (p.embers > 0) {
    fx.field({
      name: 'embers',
      sprite: 'mote',
      rate: p.embers * n,
      life: [0.5, 1],
      from3d: { shape: 'sphere', at: [0, R, 0], r: R * 0.88 },
      speed: [0.12 * k, 0.5 * k],
      gravity: -1.35 * k,
      drag: 1.15,
      flow: { strength: 0.2 * k, z: 0.25, scale: 0.55, scroll: 0.9 },
      size: [0.06 * k, 0.12 * k],
      sizeOver: keys([0, 0], [0.18, 1], [0.65, 0.7], [1, 0]),
      color: ['core', 'gold', 'secondary'],
      alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.8], [1, 0]),
      glow: soft ? 0.95 : 0.25,
      close: { size: keys([0, 1], [0.35, 1], [0.88, 0]) },
    });
  }

  // 7. A real point light for hosts that light the scene, breathing with the pulses.
  fx.light({
    name: 'halo',
    color: 'gold',
    radius: glowR * 2.1,
    intensity: (u) => (0.45 + 1.0 * breath(u)) * (0.75 + 0.35 * depth),
    pos: [0, R * 1.05],
    close: { alpha: keys([0, 1], [0.35, 1], [0.95, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.3, pitch: 0.82 });
  fx.sound('chime', { when: 'stop', volume: 0.22, pitch: 0.62 });
}

export default defineEffect({
  id: 'earth.clay-marble-pulse',
  title: 'Clay marble amber pulse',
  category: 'earth',
  use: 'Place on a clay marble or earthen relic resting on the ground to show it charged, pulsing warm amber light out across the floor.',
  find: {
    en: [
      'clay marble pulsing amber',
      'earthen marble glowing amber pulses',
      'amber clay orb heartbeat glow',
      'clay relic pulsing warm light',
      'glowing clay ball on the ground',
    ],
    zh: ['黏土弹珠琥珀脉冲', '陶土球发光脉动', '泥土弹珠琥珀光', '黏土丸脉冲发光'],
  },
  events: ['objective', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [0, 0.08],
  extent: 1.7,
  extentMax: 2.2,
  kind: 'glow',
  objects: ['marble'],
  params: {
    size: { default: 0.46, min: 0.32, max: 0.6, about: 'Radius of the clay marble in units.' },
    pulseRate: { default: 2, min: 1, max: 3, about: 'Amber pulses in one 2 s cycle; rounded to a whole number.' },
    pulseDepth: { default: 0.78, min: 0.35, max: 0.95, about: 'How far the amber dims between pulses; near 1 leaves a faint ember at the lowest ebb.' },
    glowReach: { default: 1.2, min: 0.7, max: 1.7, about: 'Radius of the pool of amber light on the ground.' },
    ringReach: { default: 1.45, min: 0.85, max: 1.9, about: 'How far each ground ripple travels before it dies.' },
    fissures: { default: 1, min: 0.35, max: 1.6, about: 'Width and fullness of the glowing fissures across the marble.' },
    grit: { default: 0.7, min: 0.1, max: 1.4, about: 'Coarseness of the mottling on the clay surface.' },
    embers: { default: 26, min: 0, max: 64, about: 'Amber motes rising off the marble each second; 0 for none.' },
    crumbs: { default: 7, min: 0, max: 14, about: 'Clay chips that leap off the marble with each pulse; 0 for none.' },
  },
  variants: {
    banked: {
      about: 'A dim, slow smoulder with deep ember light, a long pause between pulses and few sparks.',
      colors: ['#ff6a1a', '#4a1712', '#ffd27a'],
      params: { pulseDepth: 0.92, pulseRate: 1, embers: 12, crumbs: 4, fissures: 1.25, glowReach: 1.0 },
      speed: 0.75,
    },
    kiln: {
      about: 'A bright, fast-firing amber pulse with wide rings and a thick spray of sparks.',
      colors: ['#ffb52e', '#a84a12', '#fff4c8'],
      params: { pulseRate: 3, pulseDepth: 0.62, glowReach: 1.55, ringReach: 1.85, embers: 56, crumbs: 12, fissures: 1.35, size: 0.52 },
      speed: 1.15,
    },
    mini: {
      about: 'A small marble holding a tight, quick pulse close to the floor with only a few motes.',
      params: { size: 0.32, glowReach: 0.85, ringReach: 0.95, embers: 14, crumbs: 4, pulseRate: 3, pulseDepth: 0.7 },
    },
    bare: {
      about: 'Just the amber pulse, ground light and rising sparks, for a game that draws its own marble.',
      parts: { marble: { off: true }, crumbs: { off: true } },
      params: { glowReach: 1.35, embers: 30 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
