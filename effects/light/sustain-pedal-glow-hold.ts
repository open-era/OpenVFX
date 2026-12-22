import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { lyrePedalHinge, sustainLampPool } from '../../shapes/light-sustain-pedal-glow-hold.ts';

type Params =
  | 'hingeStiffness'
  | 'lampWarmth'
  | 'leverTravel'
  | 'pedalSize'
  | 'poolRadius'
  | 'stringHeight'
  | 'motes'
  | 'sparks';

// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel) for seamless stepped looping.
const PERIOD = 2;
// Crisp mechanical foot-lever press and lamp swell.
const OPEN = 0.36;
// Smooth lever rise and lamp dimming once the sustain pedal is released on stop().
const RELEASE = 0.56;
// Extra quad padding for soft glow rings so halos never touch the quad border.
const ROOM = 1.32;

const CLOSE_SOFT_SIZE = keys([0, 1], [0.18, 1.03], [0.76, 0]);
const CLOSE_SOFT_ALPHA = keys([0, 1], [0.16, 0.92], [0.74, 0]);
const CLOSE_FLAT_SIZE = keys([0, 1], [0.12, 1.03], [0.46, 0.52], [0.56, 0]);
const CLOSE_BAND_FLAT = keys([0, 1], [0.1, 1.02], [0.34, 0.55], [0.42, 0]);
const CLOSE_PARTICLES = keys([0, 1], [0.35, 0]);

/** Shared builder for full and reduced-motion versions (`calm` steadies the string shimmer and lamp pulse). */
function make(fx: Fx<Params>, calm: boolean): void {
  const stiff = fx.p.hingeStiffness;
  const warmth = fx.p.lampWarmth;
  const travel = fx.p.leverTravel;
  const P = fx.p.pedalSize;
  const poolR = fx.p.poolRadius;
  const strH = fx.p.stringHeight;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const chunk = fx.look.chunk;

  const seedPhase = fx.rand.next() * TAU;

  // Pedal centre slightly low so the rising lumen-lyre strings and lamp aura blossom cleanly above the hinge.
  const pedalPos: Vec2 = [0, -0.26];
  // World position of the glowing glass lamp inside `lyrePedalHinge` (local [0.28, 0.16] scaled by half-extent P).
  const lampPos: Vec2 = [pedalPos[0] + 0.28 * P, pedalPos[1] + 0.16 * P];
  const pivotPos: Vec2 = [pedalPos[0] + 0.24 * P, pedalPos[1] - 0.1 * P];

  // Mechanical click-down curve shaped by hingeStiffness (high = brisk snap, low = cushioned press).
  const pressCurve = (u: number): number => {
    const snap = Math.min(1, u * (0.8 + 0.6 * stiff));
    return stiff > 1.1 ? ease.outCubic(snap) : ease.inOut(snap);
  };

  // Gentle harmonic sustain throb synchronized with PERIOD.
  const throb = pulse(1);
  const heldWarm = (u: number): number => warmth * (0.86 + 0.16 * (calm ? 0.5 : throb(u)));

  // Flat themes keep alpha 1 while shrinking and drop cleanly to 0 where size hits 0 (zero ghosts!).
  const closePool = flat
    ? { size: CLOSE_FLAT_SIZE, alpha: (e: number): number => (e < 0.56 ? 1 : 0) }
    : { size: CLOSE_SOFT_SIZE, alpha: CLOSE_SOFT_ALPHA };
  const closeBand = flat
    ? { size: CLOSE_BAND_FLAT, alpha: (e: number): number => (e < 0.42 ? 1 : 0) }
    : { size: CLOSE_SOFT_SIZE, alpha: CLOSE_SOFT_ALPHA };
  // Instant handoff from held pedal to the `when: 'stop'` rising-lever animation so the lever never double-draws.
  const handoffClose = {
    size: (e: number): number => (e < 0.02 ? 1 : 0),
    alpha: (e: number): number => (e < 0.02 ? 1 : 0),
  };

  // Balanced theme-role painting: primary (brass foot lever, corona & main resonance string), secondary (lyre
  // hinge housing, outer pool & companion string), accent (warm hinge lamp, filament heart, halo ring & click sparks).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const strColors0: readonly Role[] = own('lyreStrings') ? ['primary', 'secondary'] : ['primary', 'accent', 'core'];
  const strColors1: readonly Role[] = own('lyreStrings') ? ['secondary', 'primary'] : ['secondary', 'accent', 'core'];
  const moteColors: readonly Role[] = own('warmMotes')
    ? ['primary', 'secondary']
    : onDark
      ? ['core', 'accent', 'primary']
      : ['accent', 'primary', 'secondary'];
  const sparkColors: readonly Role[] = own('hingeSparks')
    ? ['primary', 'secondary']
    : onDark
      ? ['core', 'primary', 'accent']
      : ['primary', 'accent', 'secondary'];

  // ---- 1. Warm pooled sustain lamp aura blooming behind the hinge as the pedal clicks down.
  const poolQuad = poolR * (0.82 + 0.16 * Math.min(warmth, 1.5));
  fx.shape(sustainLampPool, {
    name: 'lampPool',
    loop: false,
    dur: OPEN,
    pos: lampPos,
    size: (u) => poolQuad * (0.32 + 0.68 * ease.outCubic(pressCurve(u))),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.72 : 0,
    alpha: soft ? (u) => Math.min(0.82, (0.28 + 0.44 * pressCurve(u)) * Math.min(1.15, 0.55 + 0.45 * warmth)) : 1,
    p: { radius: 0.68, warmth: (u) => warmth * (0.35 + 0.65 * pressCurve(u)), shimmer: 0 },
  });
  fx.shape(sustainLampPool, {
    name: 'lampPool',
    at: OPEN,
    pos: lampPos,
    size: (u) => poolQuad * (0.96 + 0.07 * (calm ? 0.5 : throb(u))),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.78 : 0,
    alpha: soft ? Math.min(0.84, 0.46 + 0.24 * warmth) : 1,
    p: { radius: 0.68, warmth: heldWarm, shimmer: (u) => (calm ? 0 : u) },
    close: closePool,
  });

  // ---- 2. Sustained harmonic halo ring breathing gently outward from the hinge lamp.
  const haloSize = poolR * (0.92 + 0.14 * Math.min(warmth, 1.5));
  if (flat) {
    const flatPeakW = Math.max(0.13 * chunk, pix ? 0.24 / haloSize : 0.135);
    const flatCutW = pix ? 0.15 / haloSize : 0.095;
    fx.shape(solidRing, {
      name: 'sustainHalo',
      at: OPEN,
      pos: lampPos,
      size: haloSize,
      color: 'accent',
      color2: 'primary',
      glow: 0,
      alpha: 1,
      p: {
        radius: (u) => 0.46 + 0.42 * ease.outCubic(u),
        width: (u) => {
          if (u > 0.72) return 0;
          const raw = u < 0.12 ? flatPeakW * (u / 0.12) : flatPeakW * (1 - (u - 0.12) / 0.6);
          return raw < flatCutW ? 0 : raw;
        },
      },
      close: closePool,
    });
  } else {
    fx.shape(ring, {
      name: 'sustainHalo',
      at: OPEN,
      pos: lampPos,
      size: haloSize * ROOM,
      color: 'accent',
      color2: 'primary',
      glow: 0.85,
      alpha: (u) => keys([0, 0], [0.16, Math.min(0.76, 0.34 + 0.24 * warmth)], [0.9, 0])(u),
      p: {
        radius: (u) => (0.46 + 0.44 * ease.outCubic(u)) / ROOM,
        width: (u) => ramp(0.095 / ROOM, 0.024 / ROOM, ease.out)(u),
        bloom: 0.65,
      },
      close: closePool,
    });
  }

  // ---- 3. Twin luminous lyre resonance strings rising from the hinge cradle and humming while held.
  const strW = Math.max(0.085, (0.1 + 0.05 * warmth) * (pix ? 1.32 : flat ? 1.15 : 1.05));
  const vibCycles = calm ? 0 : Math.max(1, Math.min(4, Math.round(1 + stiff)));
  for (let i = 0; i < 2; i += 1) {
    const side = i === 0 ? -1 : 1;
    const archX = lampPos[0] + side * (0.28 * P);
    const archY = lampPos[1] + 0.1 * P;
    const bowAmp = (0.24 + 0.12 * Math.min(warmth, 1.4)) * side;
    const flutterAmp = calm ? 0.012 : (0.048 / Math.sqrt(stiff)) * (0.8 + 0.2 * warmth);

    fx.ribbon({
      name: 'lyreStrings',
      at: OPEN * 0.5,
      path: (s, u) => {
        const y = archY + s * strH;
        const archBow = Math.sin(Math.PI * s) * bowAmp;
        const hum = Math.sin(s * Math.PI * 2 + u * TAU * vibCycles + seedPhase + i * 1.8) * flutterAmp * Math.sin(Math.PI * s);
        return [archX + archBow + hum, y];
      },
      width: (u) => strW * (0.9 + 0.18 * (calm ? 0.5 : throb(u))),
      taper: (q) => Math.sin(Math.PI * q) ** 0.55 * (0.42 + 0.58 * (1 - q * 0.5)),
      color: i === 0 ? strColors0 : strColors1,
      alpha: soft ? Math.min(0.88, 0.5 + 0.22 * warmth) : 1,
      glow: soft ? 0.82 : 0.08,
      segments: 26,
      close: closeBand,
    });
  }

  // ---- 4. Brass lumen-lyre foot pedal hinge (presses down on open -> holds steady -> physically rises on stop!).
  fx.shape(lyrePedalHinge, {
    name: 'pedalHinge',
    loop: false,
    dur: OPEN,
    pos: pedalPos,
    size: (u) => P * (0.78 + 0.22 * ease.outBack(Math.min(1, u / 0.45))),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0,
    alpha: 1,
    p: { press: pressCurve, travel, warmth: (u) => warmth * (0.35 + 0.65 * pressCurve(u)) },
  });
  fx.shape(lyrePedalHinge, {
    name: 'pedalHinge',
    at: OPEN,
    pos: pedalPos,
    size: P,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    alpha: 1,
    p: { press: 1, travel, warmth: heldWarm },
    close: handoffClose,
  });
  // Release animation on stop(): the brass foot lever rises back up as the lamp dims and clears cleanly!
  fx.shape(lyrePedalHinge, {
    name: 'pedalHinge',
    when: 'stop',
    dur: RELEASE,
    pos: pedalPos,
    size: (u) => {
      if (flat) return u < 0.42 ? P : u < 0.72 ? P * (1 - (u - 0.42) / 0.3) : 0;
      return u < 0.38 ? P : P * (1 - 0.55 * ease.in((u - 0.38) / 0.62));
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.3 : 0,
    alpha: (u) => (flat ? (u < 0.72 ? 1 : 0) : keys([0, 1], [0.4, 0.9], [0.86, 0])(u)),
    p: {
      press: (u) => Math.max(0, 1 - ease.outCubic(Math.min(1, u / 0.48))),
      travel,
      warmth: (u) => Math.max(0.18, warmth * (1 - ease.out(Math.min(1, u / 0.6)))),
    },
  });

  // ---- 5. Warm rising light motes floating upward off the glowing hinge lamp (real negative gravity!).
  const moteRate = fx.p.motes * fx.intensity;
  if (moteRate > 0) {
    fx.sprites({
      name: 'warmMotes',
      at: OPEN * 0.4,
      sprite: 'mote',
      rate: moteRate,
      life: [0.5, 1.0],
      from: { shape: 'box', w: poolR * 0.7, h: 0.35, at: [lampPos[0], lampPos[1] + 0.1] },
      dir: Math.PI * 0.5,
      spread: 1.05,
      speed: [0.35, 1.05],
      // Upward thermal lift so Styling.gravity = 0 flattens the rising motes!
      gravity: -1.45 * Math.max(0.45, warmth),
      drag: 1.45,
      wobble: { amp: calm ? 0.04 : 0.16, freq: 2.0 },
      size: pix ? [0.065, 0.1] : [0.06, 0.105],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.76, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.36),
      color: moteColors,
      glow: soft ? 0.9 : 0.1,
      close: { size: CLOSE_PARTICLES },
    });
  }

  // ---- 6. Mechanical brass detent sparks popping from the hinge (real downward gravity!).
  const sparkRate = fx.p.sparks * fx.intensity;
  if (sparkRate > 0) {
    // Crisp click-down detent burst
    fx.sprites({
      name: 'hingeSparks',
      loop: false,
      at: OPEN * 0.45,
      emit: 0.08,
      sprite: 'spark',
      count: Math.max(3, Math.round((4 + 0.25 * fx.p.sparks) * k)),
      life: [0.24, 0.42],
      from: { shape: 'point', at: pivotPos },
      dir: Math.PI * 0.62,
      spread: 1.4,
      speed: [1.1, 2.5],
      gravity: 4.2,
      drag: 1.7,
      size: pix ? [0.06, 0.09] : [0.055, 0.09],
      aspect: pix ? 1 : flat ? [1.2, 1.65] : [1.8, 3.0],
      sizeOver: keys([0, 0.6], [0.18, 1], [0.72, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.04, 0.34),
      color: sparkColors,
      glow: soft ? 0.95 : 0.12,
    });
    // Steady warm brass glints shedding from the loaded hinge while held
    fx.sprites({
      name: 'hingeSparks',
      at: OPEN,
      sprite: 'spark',
      rate: sparkRate,
      life: [0.3, 0.5],
      from: { shape: 'box', w: 0.32 * P, h: 0.2 * P, at: pivotPos },
      dir: Math.PI * 0.55,
      spread: 1.6,
      speed: [0.75, 1.85],
      gravity: 4.0,
      drag: 1.65,
      size: pix ? [0.06, 0.085] : [0.055, 0.088],
      aspect: pix ? 1 : flat ? [1.2, 1.6] : [1.7, 2.8],
      sizeOver: keys([0, 0.55], [0.18, 1], [0.74, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.32),
      color: sparkColors,
      glow: soft ? 0.92 : 0.12,
      close: { size: CLOSE_PARTICLES },
    });
  }

  // ---- 7. Warm sustain lamp light centred on the hinge bulb.
  fx.light({
    name: 'light',
    at: 0.04,
    pos: lampPos,
    color: 'accent',
    intensity: (u) => (0.35 + 0.45 * warmth) * (0.85 + 0.2 * (calm ? 0.5 : throb(u))),
    radius: poolR * 2.1 + 1.1,
    close: { alpha: keys([0, 1], [0.68, 0]) },
  });

  // ---- Tactile brass click-down feel & resonant sustain audio.
  fx.feel({ shake: 0.028 * Math.min(1.5, stiff), zoom: 0.015 });
  fx.sound('pop', { at: 0.05, volume: 0.38, pitch: 0.85 + 0.22 * Math.min(1.6, stiff) });
  fx.sound('charge', { loop: true, volume: 0.34, pitch: 0.92 });
  fx.sound('whoosh', { when: 'stop', volume: 0.32, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.sustain-pedal-glow-hold',
  title: 'Sustain Pedal Glow Hold',
  category: 'light',
  kind: 'glow',
  objects: ['pedalHinge', 'lyreStrings'],
  use: 'A brass lumen-lyre foot pedal clicks down, swelling a warm amber hinge lamp and resonant light strings that hold steady until the lever rises on stop.',
  find: {
    en: ['sustain pedal', 'lumen lyre', 'pedal hinge', 'lamp hold', 'held glow', 'brass lever', 'warm light hold'],
    zh: ['延音踏板', '竖琴踏板', '暖光保持', '黄铜踏板', '持续光晕'],
  },
  events: ['charge.gather', 'buff.regen'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.08,
  extent: 2.55,
  center: [0.05, 0.28],
  // At pedalSize 1.85, poolRadius 2.5, stringHeight 2.2, lampWarmth 1.85, motes and strings reach ~4.2 units.
  extentMax: 4.8,
  elemental: true,
  source: 'sustain-pedal-glow-hold/lumen-lyre-pedal-hinge',
  params: {
    hingeStiffness: {
      default: 1.0, min: 0.35, max: 2.0,
      about: 'Mechanical tension of the brass hinge; low gives a cushioned press, high snaps down crisply with tight string hum.',
    },
    lampWarmth: {
      default: 1.0, min: 0.25, max: 1.85,
      about: 'Warmth, radiance and glow reach of the lamp tucked behind the pedal hinge.',
    },
    leverTravel: {
      default: 1.0, min: 0.45, max: 1.65,
      about: 'How far downward the brass foot lever travels when depressed into its sustain hold.',
    },
    pedalSize: {
      default: 1.35, min: 0.82, max: 1.85,
      about: 'Scale of the brass lyre foot lever, hinge yoke and glass lamp, in units.',
    },
    poolRadius: {
      default: 1.72, min: 1.0, max: 2.5,
      about: 'Radius of the warm pooled light aura and breathing sustain halo behind the hinge, in units.',
    },
    stringHeight: {
      default: 1.5, min: 0.75, max: 2.2,
      about: 'Height of the twin luminous lyre resonance ribbons rising above the hinge lamp, in units.',
    },
    motes: {
      default: 14, min: 0, max: 34,
      about: 'Warm light motes lifting gently upward from the held hinge lamp per second; 0 for none.',
    },
    sparks: {
      default: 10, min: 0, max: 28,
      about: 'Crisp brass click-detent sparks shed from the hinge per second; 0 for none.',
    },
  },
  variants: {
    amberLyre: {
      about: 'Classic workshop brass sustain pedal: rich honey-amber lamp glow, cushioned hinge and rising golden motes.',
      colors: ['#ffcf66', '#7a451d', '#fff2b8'],
      params: { lampWarmth: 1.45, hingeStiffness: 0.65, motes: 24, poolRadius: 1.9 },
    },
    cathedralOrgan: {
      about: 'Grand vaulted organ pedal: oversized bronze lever, tall golden-cyan resonance strings and crisp detent sparks.',
      colors: ['#63e6ff', '#284a7a', '#ffd875'],
      params: { pedalSize: 1.45, stringHeight: 1.95, poolRadius: 2.1, sparks: 22, leverTravel: 1.45 },
    },
    moonlightHarp: {
      about: 'Cool nocturne sustain pedal: gentle shallow lever travel, pale indigo lamp aura and starlight motes with no sparks.',
      colors: ['#96c8ff', '#2d326e', '#e8f5ff'],
      speed: 0.85,
      params: { leverTravel: 0.6, lampWarmth: 0.85, motes: 26, sparks: 0, stringHeight: 1.75 },
    },
    stiffDetent: {
      about: 'Taut studio click-pedal: compact rapid-snap lever, deep crimson-copper lamp warmth, sharp sparks and no outer halo.',
      colors: ['#ff7a4d', '#5c1f2b', '#ffd699'],
      params: { hingeStiffness: 1.9, pedalSize: 0.98, poolRadius: 1.3, sparks: 24, motes: 6 },
      parts: { sustainHalo: { off: true } },
    },
    velvetHush: {
      about: 'Soft chamber sustain: slow deep-violet and rose-gold lamp bloom with tall serene strings and light motes.',
      colors: ['#f59ad6', '#4a2466', '#ffe4b8'],
      speed: 0.75,
      params: { hingeStiffness: 0.45, lampWarmth: 1.25, stringHeight: 1.85, motes: 12, sparks: 4 },
    },
    heldNoteTail: {
      about: 'Sustained hold note: a compact mint note head with twin luminous tails streaming upward and bright trailing motes, held steady until release.',
      colors: ['#42ff7f', '#0b5c40', '#ecffe2'],
      glow: 1.1,
      params: {
        stringHeight: 2.2,
        pedalSize: 1.0,
        poolRadius: 1.25,
        lampWarmth: 1.4,
        hingeStiffness: 0.7,
        leverTravel: 0.55,
        motes: 32,
        sparks: 0,
      },
      parts: {
        sustainHalo: { off: true },
        pedalHinge: { off: true },
        lyreStrings: { glow: 1.3, size: 1.2, brightness: 1.12 },
        warmMotes: { glow: 1.25, size: 1.2, density: 1.25 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
