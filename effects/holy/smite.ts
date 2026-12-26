import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { holyBlade, holyRays, holyStar } from '../../shapes/smite.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'size' | 'rayCount' | 'bladeLength' | 'bladeWidth' | 'guard' | 'ringRadius' | 'feathers' | 'motes';

const UP = Math.PI / 2;
const DURATION = 1.25;
// Timing milestones in seconds, matching the brief:
// sky glint (0..0.11s) -> 0.12 s plunge (0.05..0.17s) -> impact at 0.17s -> blade dissolves upward by 1.2s.
const PLUNGE_AT = 0.05;
const PLUNGE_DUR = 0.12;
const HIT_AT = PLUNGE_AT + PLUNGE_DUR; // 0.17 s
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * Shared builder for normal and reduced-motion smites.
 * `calm` keeps the sacred blade descending gently without violent snap, omits camera shake/zoom and
 * tones down the impact flash while keeping the full divine silhouette, ring, rays, feathers and audio.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.size;
  const k = fx.intensity;
  const kRoot = Math.sqrt(k);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0.3;

  const len = fx.p.bladeLength * S;
  const bw = fx.p.bladeWidth * S;
  const guard = fx.p.guard;
  const ringR = fx.p.ringRadius * S;
  const rayCount = Math.round(fx.p.rayCount);

  // Default holy palette stays golden; when the effect or a part is recoloured, map across primary, secondary and core
  // so every colour in a game's list shows on a real share of the strike over both dark and light backdrops.
  const defaultHot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';
  const main = (part: string): Role => (fx.recoloured(part) ? 'primary' : 'gold');
  const sec = (part: string): Role => (fx.recoloured(part) ? 'secondary' : 'gold');
  const hot = (part: string): Role => (fx.recoloured(part) ? 'core' : defaultHot);
  const grad = (part: string): readonly Role[] => [hot(part), main(part), sec(part)];

  // ---- 1. Four-point glint high in the sky above the target, vanishing cleanly as the blade drops out of it ----
  const dropDist = calm ? len * 0.28 : len * 0.46;
  const skyY = dropDist + len * 0.62;
  fx.shape(holyStar, {
    name: 'glint',
    at: 0,
    dur: 0.11,
    pos: [0, skyY, 0.12 * S],
    size: (0.9 + 0.25 * guard) * S,
    color: main('glint'),
    color2: hot('glint'),
    color3: sec('glint'),
    glow: soft ? 1 : 0.45,
    p: {
      horiz: keys([0, 0.35], [0.42, 0.9], [0.78, 0.65], [1, 0]),
      vert: keys([0, 0.35], [0.42, 0.9], [0.78, 0.65], [1, 0]),
      thick: keys([0, 0.08], [0.42, 0.18], [0.8, 0.08], [1, 0]),
      diag: keys([0, 0.06], [0.42, 0.28], [1, 0]),
      core: keys([0, 0.06], [0.42, 0.16], [0.82, 0.06], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 2. Floor ring & upward-fanning rays (drawn BEHIND the blade so the sacred sword stays crisp in front) ----
  const ringQuad = ringR * 1.18;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring',
      space: 'ground',
      at: HIT_AT,
      dur: 0.48,
      size: ringQuad,
      color: sec('ring'),
      color2: hot('ring'),
      glow: 0.45,
      p: {
        radius: ramp(0.14, 0.86, ease.outCubic),
        width: keys([0, 0.16], [0.22, 0.12], [0.84, 0.025], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring',
      space: 'ground',
      at: HIT_AT,
      dur: 0.5,
      size: ringQuad,
      color: sec('ring'),
      color2: hot('ring'),
      alpha: keys([0, 0], [0.1, 0.96], [0.65, 0.58], [1, 0]),
      glow: 0.85,
      p: {
        radius: ramp(0.12, 0.85, ease.outCubic),
        width: ramp(0.17, 0.024, ease.out),
        bloom: 0.8,
      },
    });
  }

  const raySize = (2.15 + 0.24 * len / Math.max(S, 0.4)) * S;
  fx.shape(holyRays, {
    name: 'rays',
    at: HIT_AT,
    dur: 0.62,
    facing: 'upright',
    pos: [0, raySize * 0.82, -0.24 * S],
    size: [raySize * 1.08, raySize],
    color: main('rays'),
    color2: hot('rays'),
    color3: sec('rays'),
    glow: soft ? 0.85 : 0.35,
    p: {
      rays: rayCount,
      fan: ramp(0.88, 1.15, ease.outCubic),
      reach: keys([0, 0.18], [0.22, 0.94], [0.84, 0.96], [1, 0]),
      width: keys([0, 0.26], [0.18, calm ? 0.4 : 0.54], [0.76, 0.28], [1, 0]),
      bloom: soft ? 0.88 : 0,
    },
  });

  // ---- 3. Huge sword or spear of holy light plunging straight down in 0.12 s, then dissolving upward ----
  const bladeDur = 1.12; // 0.05 -> 1.17 s (cleanly dissolved before 1.20 s)
  const pad = Math.max(0.45 * S, bw * 0.9);
  const hw = Math.max(bw * (0.9 + 1.48 * Math.max(guard, 0.45)) + 0.45 * S, 1.08 * S);
  const hh = len * 0.56 + pad;
  const plungeEndU = PLUNGE_DUR / bladeDur;
  const bladePos = (u: number): readonly [number, number, number] => {
    const t = Math.min(1, u / plungeEndU);
    const tipY = (1 - ease.inCubic(t)) * dropDist - 0.05 * S;
    return [0, tipY + hh - pad, 0];
  };
  const dissolveStartU = 0.24; // begins dissolving ~0.32 s after start, gone by 1.15 s
  fx.shape(holyBlade, {
    name: 'blade',
    at: PLUNGE_AT,
    dur: bladeDur,
    facing: 'upright',
    pos: bladePos,
    size: [hw, hh],
    color: main('blade'),
    color2: hot('blade'),
    color3: sec('blade'),
    glow: soft ? 0.92 : 0.3,
    p: {
      hw,
      hh,
      pad,
      len,
      bw,
      guard,
      dissolve: (u) => (u <= dissolveStartU ? 0 : ease.inOut((u - dissolveStartU) / (1 - dissolveStartU))),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 4. Four-point impact flash & sparks bursting at the origin on landing (0.17 s) ----
  const flashSize = (1.65 + 0.4 * ringR / Math.max(S, 0.4)) * S;
  fx.shape(holyStar, {
    name: 'impactFlash',
    at: HIT_AT,
    dur: calm ? 0.26 : 0.24,
    pos: [0, 0.06 * S, 0.2 * S],
    size: flashSize,
    color: main('impactFlash'),
    color2: hot('impactFlash'),
    color3: sec('impactFlash'),
    glow: soft ? 1 : 0.45,
    p: {
      horiz: keys([0, 0.3], [0.2, 0.92], [0.72, 0.85], [1, 0]),
      vert: keys([0, 0.3], [0.2, 0.78], [0.72, 0.68], [1, 0]),
      thick: calm
        ? keys([0, 0.06], [0.25, 0.14], [0.75, 0.07], [1, 0])
        : keys([0, 0.12], [0.18, 0.2], [0.72, 0.08], [1, 0]),
      diag: keys([0, 0.08], [0.22, 0.34], [0.75, 0.16], [1, 0]),
      core: keys([0, 0.1], [0.2, 0.22], [0.75, 0.08], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'impactFlash',
      at: HIT_AT,
      dur: 0.32,
      pos: [0, 0.1 * S],
      size: ramp(0.95 * S, 1.65 * S, ease.outCubic),
      color: sec('impactFlash'),
      color2: hot('impactFlash'),
      alpha: keys([0, 0], [0.12, calm ? 0.48 : 0.7], [1, 0]),
      glow: 0.95,
      p: { radius: 0.9, power: 1.85 },
    });
  }

  // Crisp sparks spraying outward in 3D and arcing back to the floor under real gravity.
  fx.sprites({
    name: 'impactFlash',
    sprite: 'spark',
    at: HIT_AT,
    count: (calm ? 8 : 18) * k,
    emit: 0.03,
    life: [0.22, 0.48],
    from: { shape: 'disc', r: 0.25 * S, at: [0, 0.06 * S] },
    depthOffset: (p) => (p.r[3] - 0.5) * 2.2 * S * (0.2 + 0.8 * p.u),
    dir: UP,
    spread: 2.6,
    speed: calm ? [1.8 * S, 3.6 * S] : [3.2 * S, 7.2 * S],
    drag: 3.4,
    gravity: 11.5 * S,
    size: [0.055 * Math.sqrt(S), 0.095 * Math.sqrt(S)],
    aspect: [2.4, 4.2],
    sizeOver: fall(0.35),
    alphaOver: fade(0.05, 0.35),
    color: grad('impactFlash'),
    glow: 0.95,
  });

  // ---- 5. Feathers of light drifting gently down in 3D around the smite ----
  if (fx.p.feathers >= 1) {
    fx.sprites({
      name: 'feathers',
      sprite: 'petal',
      at: HIT_AT + 0.02,
      count: fx.p.feathers * k,
      emit: 0.24,
      life: [0.6, 0.8],
      from: { shape: 'box', w: (2.3 + 0.4 * guard) * S, h: len * 0.72, at: [0, len * 0.64] },
      depthOffset: (p) => (p.r[3] - 0.5) * (2.2 + 0.4 * guard) * S,
      dir: UP,
      spread: 2.2,
      speed: [0.22 * S, 0.8 * S],
      drag: 1.9,
      // Gentle real downward gravity so feathers float down like real plumage and respond to gravity: 0.
      gravity: 1.85 * S,
      size: [0.115 * Math.sqrt(S), 0.19 * Math.sqrt(S)],
      aspect: [2.2, 3.2],
      sizeOver: keys([0, 0.25], [0.16, 1], [0.76, 0.92], [1, 0.06]),
      rot: [-0.85, 0.85],
      spin: calm ? [-0.7, 0.7] : [-1.5, 1.5],
      wobble: { amp: 0.22 * S, freq: 2.4 },
      color: grad('feathers'),
      alphaOver: fade(0.12, 0.28),
      glow: soft ? 0.82 : 0.25,
    });
  }

  // ---- 6. Dissolving motes & glints rising upward in 3D off the blade as it vanishes by 1.2 s ----
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: HIT_AT + 0.08,
    count: fx.p.motes * 0.78 * k,
    emit: 0.44,
    life: [0.36, 0.56],
    from: { shape: 'box', w: Math.max(bw * 1.4, 0.55 * S), h: len * 0.82, at: [0, len * 0.48] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * S,
    dir: UP,
    spread: 0.55,
    speed: [0.45 * S, 1.35 * S],
    drag: 0.65,
    // Buoyant negative gravity lifts the dissolving light motes skyward.
    gravity: -2.4 * S,
    size: [0.068 * Math.sqrt(S), 0.13 * Math.sqrt(S)],
    sizeOver: keys([0, 0.25], [0.18, 1], [0.75, 0.85], [1, 0.06]),
    alphaOver: fade(0.1, 0.3),
    wobble: { amp: 0.08 * S, freq: 2.2 },
    color: grad('motes'),
    glow: 0.95,
  });

  fx.sprites({
    name: 'motes',
    sprite: 'flare',
    at: HIT_AT + 0.14,
    count: Math.max(4, fx.p.motes * 0.28) * k,
    emit: 0.4,
    life: [0.28, 0.48],
    from: { shape: 'box', w: Math.max(bw * 1.6, 0.7 * S), h: len * 0.78, at: [0, len * 0.52] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.7 * S,
    dir: UP,
    spread: 0.7,
    speed: [0.35 * S, 1.0 * S],
    drag: 0.8,
    gravity: -1.8 * S,
    size: [0.085 * Math.sqrt(S), 0.15 * Math.sqrt(S)],
    sizeOver: bump(0.32),
    rot: 0,
    alphaOver: fade(0.12, 0.35),
    color: [hot('motes'), hot('motes'), main('motes')],
    glow: 1,
  });

  // ---- 7. Lighting, camera feel & timed audio ----
  fx.light({
    name: 'light',
    at: HIT_AT,
    dur: 0.75,
    pos: [0, 0.8 * S],
    color: main('light'),
    intensity: keys([0, 0], [0.08, calm ? 1.5 : 2.8], [0.35, 1.4], [1, 0]),
    radius: (3.2 + ringR) * 1.35,
  });

  if (!calm) {
    fx.feel({ at: HIT_AT, shake: 0.48 * kRoot, hitstop: 55, zoom: 0.04 });
  } else {
    fx.feel({ at: HIT_AT, hitstop: 35 });
  }

  // Same sound names in normal and reduced motion.
  fx.sound('sparkle', { at: 0, pitch: 1.35, volume: 0.65 });
  fx.sound('whoosh', { at: PLUNGE_AT, pitch: 1.25, volume: 0.72 });
  fx.sound('heavy', { at: HIT_AT, pitch: 0.92, volume: 0.95 });
  fx.sound('thunder', { at: HIT_AT + 0.02, pitch: 1.15, volume: 0.72 });
  fx.sound('heal', { at: HIT_AT + 0.16, pitch: 1.18, volume: 0.48 });
}

export default defineEffect({
  id: 'holy.smite',
  title: 'Smite',
  category: 'holy',
  kind: 'glints',
  objects: ['blade'],
  use: 'A blade of holy light drops from the sky onto a foe, bursts in a four-point flash, floor ring and upward rays, then dissolves into rising motes; place at the target on the ground.',
  find: {
    en: ['holy smite', 'smite', 'holy smite beam', 'smite beam', 'divine strike', 'divine beam strike', 'heavenly sword', 'light blade', 'paladin smite', 'judgment', 'holy spear', 'sacred strike'],
    zh: ['圣光惩戒', '惩戒', '天罚之剑', '神圣打击', '光之剑', '圣枪'],
  },
  events: ['spell.cast', 'strike.lightning'],
  timing: 'once',
  duration: DURATION,
  extent: 3.8,
  center: [0, 1.8],
  // At size 1.65, bladeLength 4.0, guard 1.7 and ringRadius 3.0.
  extentMax: 9.2,
  params: {
    size: { default: 1.0, min: 0.5, max: 1.65, about: 'Overall scale of the holy blade, impact burst, rays and floor ring; 1 suits a character-sized target.' },
    rayCount: { default: 7, min: 3, max: 12, about: 'Number of upward shafts of light fanning out from the impact point; rounded to a whole number.' },
    bladeLength: { default: 3.1, min: 1.8, max: 4.0, about: 'Length of the plunging blade of light in units at size 1.' },
    bladeWidth: { default: 0.52, min: 0.24, max: 0.85, about: 'Width of the blade in units at size 1; narrow reads as a spear, wide as a greatsword.' },
    guard: { default: 1.0, min: 0.0, max: 1.7, about: 'Width of the winged crossguard on the hilt; 0 makes a sleek spear, 1.7 a grand greatsword.' },
    ringRadius: { default: 1.9, min: 0.9, max: 3.0, about: 'Radius of the glowing ring of light bursting along the floor at size 1, in units.' },
    feathers: { default: 16, min: 0, max: 36, about: 'Number of feathers of light drifting gently downward around the strike; 0 for none.' },
    motes: { default: 28, min: 6, max: 60, about: 'Number of bright motes and glints rising skyward as the blade dissolves.' },
  },
  variants: {
    lance: {
      about: 'A slender silver-blue celestial spear plunging fast with no crossguard, five tight rays and crisp sparks.',
      colors: ['#7ce8ff', '#2b78ff', '#ffffff'],
      params: { guard: 0, bladeWidth: 0.28, bladeLength: 3.9, rayCount: 5, ringRadius: 1.4, feathers: 8 },
      speed: 1.2,
    },
    seraph: {
      about: 'A grand angelic greatsword smite with a wide crossguard, twelve radiant rays and a rich shower of golden feathers.',
      colors: ['#ffe066', '#ff9e2c', '#fffbe6'],
      params: { size: 1.35, guard: 1.65, bladeWidth: 0.72, rayCount: 12, ringRadius: 2.7, feathers: 34, motes: 48 },
      shake: 1.5,
    },
    eclipse: {
      about: 'A violet astral judgment blade plunging without feathers, leaving a wide twilight ring and rising starlight.',
      colors: ['#b46bff', '#4b1f8c', '#f0d9ff'],
      params: { guard: 1.2, bladeWidth: 0.56, rayCount: 6, feathers: 0, motes: 44, ringRadius: 2.4 },
      parts: { feathers: { off: true } },
    },
    judgment: {
      about: 'A fiery crimson-gold execution blade hitting hard with roaring rays, wide greatsword guard and heavy shake.',
      colors: ['#ff5e3a', '#b81d24', '#ffe17a'],
      params: { size: 1.25, guard: 1.4, bladeWidth: 0.78, rayCount: 9, ringRadius: 2.6, feathers: 10 },
      shake: 1.6,
      sounds: { heavy: 'explosion' },
    },
    quick: {
      about: 'A compact, snappy light strike for fast melee procs: small blade, three rays, no floor ring and sparse motes.',
      scale: 0.65,
      speed: 1.35,
      params: { rayCount: 3, feathers: 6, motes: 12 },
      parts: { ring: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
