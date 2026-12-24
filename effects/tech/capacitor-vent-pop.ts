import { clamp01, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { capacitorCan, ventCrown } from '../../shapes/tech-capacitor-vent-pop.ts';

type Params =
  | 'canSize'
  | 'wobbleDepth'
  | 'wobblePeriod'
  | 'domeLift'
  | 'humReach'
  | 'wobbleArcs'
  | 'vapour'
  | 'sparks';

// 5/3 s: an exact whole number of frames in toon (25 at 15 fps) and pixel (20 at 12 fps), so the loop never stutters.
const PERIOD = 5 / 3;
// Seconds the capacitor takes to pop into view before the bulging loop starts.
const OPEN = 0.25;
// Seconds the closing vent-pop and shrink take after stop().
const RELEASE = 0.6;
// Everything standing is cleanly gone by GONE of RELEASE.
const GONE = 0.82;
const ROOM = 1.16;
const UP = Math.PI / 2;

/** Closing size scale for standing shapes over release: a sudden cartoon swell before venting shut cleanly. */
function popShut(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.16) return 1 + 0.16 * ease.out(e / 0.16);
    const x = clamp01((e - 0.16) / (GONE - 0.16));
    const s = 1.16 * (1 - ease.in(x));
    return flat && s < 0.34 ? 0 : Math.max(0, s);
  };
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const S = fx.p.canSize;
  const bulge = calm ? fx.p.wobbleDepth * 0.55 : fx.p.wobbleDepth;
  const wPer = fx.p.wobblePeriod;
  const dome = fx.p.domeLift;
  const humR = fx.p.humReach;
  const arcAmt = fx.p.wobbleArcs;
  const vapRate = fx.p.vapour;
  const spkRate = fx.p.sparks;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const puffScale = 1 / Math.sqrt(chunk);

  // Integer cycle count per PERIOD for seamless looping, plus continuous duty shaping across wobblePeriod.
  const cycles = calm ? 1 : Math.max(1, Math.round(wPer * 1.5));
  const duty = 0.55 + 0.35 * wPer;
  const shut = popShut(flat);
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };
  const ribbonClose = { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.39, 1], [0.41, 0]) };

  const canQuad = 1.24 * S * k;
  const canPosY = 0.18 * S * k;
  // Top dome center in world coordinates.
  const domeY = canPosY + (0.40 + 0.06 * dome) * canQuad;
  const ringClose = { size: keys([0, 1], [0.35, 0]) };

  // ---- 1. Cartoon hum-ring pressure ripples expanding out around the swelling can
  const waveSize = humR * k;
  const humDur = PERIOD / cycles;
  if (flat) {
    fx.shape(solidRing, {
      name: 'humRings',
      at: OPEN,
      dur: humDur,
      pos: [0, canPosY],
      size: waveSize,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.36, 0.94, ease.outCubic),
        width: keys([0, 0], [0.12, 0.115 * Math.sqrt(chunk)], [0.8, 0]),
      },
      close: ringClose,
    });
    fx.shape(solidRing, {
      name: 'humRings',
      space: 'ground',
      at: OPEN,
      dur: humDur,
      pos: [0, -0.78 * S * k],
      size: waveSize * 0.8,
      color: 'secondary',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.26, 0.9, ease.outCubic),
        width: keys([0, 0], [0.16, 0.095 * Math.sqrt(chunk)], [0.78, 0]),
      },
      close: ringClose,
    });
  } else {
    fx.shape(ring, {
      name: 'humRings',
      at: OPEN,
      dur: humDur,
      pos: [0, canPosY],
      size: waveSize * ROOM,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.85,
      alpha: keys([0, 0], [0.16, 0.82], [1, 0]),
      p: {
        radius: ramp(0.34 / ROOM, 0.94 / ROOM, ease.outCubic),
        width: ramp(0.13 / ROOM, 0.022 / ROOM, ease.out),
        bloom: 0.8,
      },
      close: ringClose,
    });
    fx.shape(ring, {
      name: 'humRings',
      space: 'ground',
      at: OPEN,
      dur: humDur,
      pos: [0, -0.78 * S * k],
      size: waveSize * 0.8 * ROOM,
      color: 'secondary',
      color2: 'primary',
      glow: 0.55,
      alpha: keys([0, 0], [0.2, 0.65], [1, 0]),
      p: {
        radius: ramp(0.24 / ROOM, 0.9 / ROOM, ease.outCubic),
        width: ramp(0.1 / ROOM, 0.02 / ROOM, ease.out),
        bloom: 0.6,
      },
      close: ringClose,
    });
  }

  // ---- 2. Cylindrical electrolytic capacitor can (intro pop-in + standing bulge-wobble loop)
  const introOpen = (u: number): number => 0.3 + 0.7 * ease.outBack(u);
  const canParams = { bulge, cycles, dome, duty };

  fx.shape(capacitorCan, {
    name: 'can',
    loop: false,
    dur: OPEN,
    pos: [0, canPosY],
    size: canQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.42 : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : fade(0.18, 0)(u)) : 0),
    p: { ...canParams, cycles: 1, bulge: bulge * 0.35, open: introOpen },
  });

  fx.shape(capacitorCan, {
    name: 'can',
    at: OPEN,
    pos: [0, canPosY],
    size: canQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.42 : 0,
    p: { ...canParams, open: 1 },
    close: { size: shut },
  });

  if (soft) {
    const breathe = pulse(cycles);
    fx.shape(glow, {
      name: 'can',
      at: OPEN,
      pos: [0, canPosY],
      size: [1.1 * S * k, 1.25 * S * k],
      color: 'primary',
      color2: 'core',
      alpha: (u) => 0.18 + 0.22 * Math.min(1.3, bulge) * breathe(u),
      glow: 1,
      p: { power: 1.8 },
      close: { alpha: keys([0, 1], [GONE, 0]) },
    });
  }

  // ---- 3. Pulsing scored-cross warning crown hugging the domed lid + cheerful pop starburst on stop()
  // Extra quad headroom (1.28x size, scaled-down radius/width) keeps the soft bloom well inside the quad border.
  const crownWSize = (0.50 * S + 0.14 * dome) * 1.28 * k;
  const crownHSize = crownWSize * 0.58;
  const crownW = Math.max(0.072 * Math.min(1.2, Math.sqrt(chunk)), pix ? 0.078 : 0);
  fx.shape(ventCrown, {
    name: 'ventCrown',
    loop: false,
    dur: OPEN,
    pos: (u) => [0, canPosY + (domeY - canPosY) * introOpen(u)],
    size: [crownWSize, crownHSize],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.85 : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : fade(0.25, 0)(u)) : 0),
    p: { radius: 0.64, width: crownW, cycles: 1, open: introOpen },
  });
  fx.shape(ventCrown, {
    name: 'ventCrown',
    at: OPEN,
    pos: (u) => [0, domeY + 0.12 * bulge * (0.5 - 0.5 * Math.cos(u * TAU * cycles)) * S * k],
    size: [crownWSize, crownHSize],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.85 : 0,
    p: { radius: 0.65, width: crownW, cycles, open: 1 },
    // Once stop() pops the scored top open, the intact warning crown snaps away immediately into the starburst.
    close: { size: keys([0, 1], [0.22, 0]) },
  });

  // Cheerful cartoon pop starburst from the scored top when stop() vents the can!
  if (!calm) {
    fx.shape(burst, {
      name: 'ventCrown',
      when: 'stop',
      at: 0.04,
      dur: 0.24,
      pos: [0, domeY],
      size: ramp(0.45 * S * k, (1.15 * S + 0.35 * dome) * k, ease.outExpo),
      rot: fx.rand.angle(),
      color: 'accent',
      color2: 'core',
      alpha: flat ? 1 : fall(0.32),
      glow: 0.9,
      p: {
        spikes: 9,
        sharp: 1.9,
        inner: ramp(0.38, 0.08),
        radius: flat ? keys([0, 0.86], [0.64, 0.94], [1, 0]) : 0.92,
        jitter: 0.34,
      },
    });
  }

  // ---- 4. Twin cartoon bulge-wobble vibration arcs flickering cleanly outside the swelling barrel flanks
  const arcDur = PERIOD / cycles;
  const arcW = (0.085 + 0.055 * arcAmt) * k * (pix ? 0.95 : Math.min(1.18, Math.sqrt(chunk)));
  const arcOffset = (0.74 + 0.28 * bulge + 0.14 * arcAmt) * S * k;
  const arcH = (0.76 + 0.16 * arcAmt) * S * k;
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'wobbleArcs',
      at: OPEN,
      dur: arcDur,
      segments: 16,
      path: (s, u) => {
        const swell = Math.sin(u * Math.PI);
        const bow = Math.sin(s * Math.PI) * (0.24 + 0.2 * bulge) * S * k;
        const jitter = calm ? 0 : Math.sin(s * Math.PI * 3 + u * TAU) * 0.05 * S * k;
        const x = side * (arcOffset + bow * (0.65 + 0.55 * swell) + jitter);
        const y = canPosY + (s - 0.52) * arcH;
        return [x, y];
      },
      head: ramp(0.18, 1, ease.outCubic),
      tail: ramp(0, 1, ease.inCubic),
      width: keys([0, 0], [0.22, arcW], [0.72, arcW * 0.45], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.7,
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: soft ? 0.85 : 0,
      close: ribbonClose,
    });
  }

  // ---- 5. Buoyant vent vapour puffs rising cleanly above the scored aluminium dome (negative gravity!)
  if (vapRate >= 1) {
    const vapSpeed = (0.75 + 0.45 * dome) * k;
    const vapY = domeY + 0.22 * S * k;
    fx.sprites({
      name: 'vapour',
      sprite: 'puff',
      rate: vapRate * n,
      life: [PERIOD / 4, PERIOD / 2],
      from: { shape: 'box', w: 0.45 * S * k, h: 0.12 * k, at: [0, vapY] },
      dir: UP,
      spread: 0.65,
      speed: calm ? [vapSpeed * 0.55, vapSpeed * 0.85] : [vapSpeed * 0.75, vapSpeed * 1.25],
      drag: 1.4,
      gravity: -(calm ? 1.0 : 1.9) * k,
      size: [0.16 * puffScale * k, 0.28 * puffScale * k],
      sizeOver: pix
        ? keys([0, 0.48], [0.22, 1], [0.74, 0.85], [1, 0])
        : keys([0, 0.4], [0.24, 1.1], [1, 0.45]),
      rot: [0, TAU],
      spin: [-1.0, 1.0],
      wobble: calm ? undefined : { amp: 0.08, freq: 1.4 },
      color: ['core', 'secondary', 'primary'],
      alpha: flat ? 1 : 0.82,
      alphaOver: pix ? undefined : fade(0.14, 0.42),
      glow: 0.15,
      close: shrinkOut,
    });

    // Cheerful puff of vent vapour on stop(), finishing cleanly before RELEASE ends!
    fx.sprites({
      name: 'vapour',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(4, Math.round(vapRate * 0.55 * n)),
      emit: 0.06,
      life: [0.18, 0.31],
      from: { shape: 'ring', r: 0.25 * S * k, at: [0, domeY] },
      dir: UP,
      spread: 1.35,
      speed: calm ? [1.2 * k, 2.0 * k] : [1.8 * k, 3.2 * k],
      drag: 2.2,
      gravity: -(calm ? 1.0 : 1.8) * k,
      size: [0.18 * puffScale * k, 0.32 * puffScale * k],
      sizeOver: keys([0, 0.5], [0.22, 1.08], [0.75, 0.8], [1, 0]),
      rot: [0, TAU],
      spin: [-1.2, 1.2],
      color: ['core', 'secondary', 'primary'],
      alpha: flat ? 1 : 0.88,
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      glow: 0.18,
    });
  }

  // ---- 6. Lead-tip spark ticks popping off the two wire legs with real downward gravity
  if (spkRate >= 1) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: spkRate * n,
      life: [PERIOD / 4, PERIOD / 2],
      from: { shape: 'box', w: 0.55 * S * k, h: 0.18 * k, at: [0, -0.72 * S * k] },
      dir: UP,
      spread: 2.5,
      speed: calm ? [1.1 * k, 2.1 * k] : [1.9 * k, 3.6 * k],
      drag: 2.6,
      gravity: (calm ? 3.2 : 6.4) * k,
      size: [0.06, 0.098],
      aspect: [2.2, 3.8],
      sizeOver: pix ? keys([0, 0.6], [0.16, 1], [0.72, 0.72], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });

    // Playful pop sparks off the lid when stop() triggers the vent pop!
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, Math.round(spkRate * 0.65 * n)),
      emit: 0.05,
      life: [0.18, 0.32],
      from: { shape: 'ring', r: 0.28 * S * k, at: [0, domeY] },
      dir: UP,
      spread: 2.2,
      speed: calm ? [1.6 * k, 2.8 * k] : [2.8 * k, 5.2 * k],
      drag: 2.8,
      gravity: (calm ? 3.5 : 7.0) * k,
      size: [0.065, 0.105],
      aspect: [2.4, 4.2],
      sizeOver: keys([0, 0.65], [0.18, 1], [0.74, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 7. Pulsing overload light, comic feel, and hum/pop audio
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, canPosY + 0.2 * S * k],
    color: 'primary',
    radius: (2.2 + humR) * k,
    intensity: (u) => 0.65 + 0.45 * Math.min(1.4, bulge) * (0.5 - 0.5 * Math.cos(u * TAU * cycles)),
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });
  fx.light({
    name: 'light',
    when: 'stop',
    dur: 0.34,
    pos: [0, domeY],
    color: 'accent',
    radius: (2.4 + humR) * k,
    intensity: keys([0, 0.4], [0.22, calm ? 1.2 : 1.9], [1, 0]),
  });

  fx.feel(calm ? { when: 'stop', hitstop: 20 } : { when: 'stop', shake: 0.22, hitstop: 30, zoom: 0.035 });
  fx.sound('charge', { loop: true, volume: 0.36, pitch: 0.9 + 0.2 * wPer });
  fx.sound('pop', { when: 'stop', volume: 0.85, pitch: 1.08 });
  fx.sound('whoosh', { when: 'stop', at: 0.04, volume: 0.55, pitch: 1.3 });
}

export default defineEffect({
  id: 'tech.capacitor-vent-pop',
  title: 'Electrolytic Capacitor Vent',
  category: 'tech',
  kind: 'deform',
  objects: ['can', 'ventCrown'],
  source: 'capacitor-vent-pop/capacitor-can-bulge-wobble',
  use: 'An overcharged cartoon electrolytic capacitor swells outward like a balloon with a traveling wobble, glowing scored top vent, hum ripples and rising vapour until stop() vents it with a cheerful pop. Place on the component or workbench.',
  find: {
    en: [
      'capacitor',
      'electrolytic capacitor',
      'capacitor vent',
      'bulging can',
      'overcharge wobble',
      'electronics bench',
      'circuit overload',
      'capacitor pop',
      'vent steam',
    ],
    zh: ['电解电容', '电容鼓包', '电容泄压', '电路过载', '卡通鼓胀', '泄压蒸汽'],
  },
  events: ['charge.gather', 'debuff.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.3,
  // At canSize 1.65 + domeLift 1.4 + humReach 2.5 * ROOM 1.16 the rising vapour, hum rings and pop sparks stay inside 4.2 units.
  extentMax: 4.2,
  center: [0, 0.25],
  elemental: true,
  params: {
    canSize: {
      default: 1.05,
      min: 0.6,
      max: 1.65,
      about: 'Overall size of the cylindrical electrolytic capacitor can and leads, in units.',
    },
    wobbleDepth: {
      default: 0.78,
      min: 0.2,
      max: 1.35,
      about: 'How far the cylindrical can bows outward like an overfilled balloon and wobbles on each cycle.',
    },
    wobblePeriod: {
      default: 1.0,
      min: 0.5,
      max: 2.0,
      about: 'Pace and pulse sharpness of the bulge-wobble cycles per loop; higher values wobble more times per cycle.',
    },
    domeLift: {
      default: 0.75,
      min: 0.2,
      max: 1.4,
      about: 'How high the scored aluminium top cap domes upward under internal pressure.',
    },
    humReach: {
      default: 1.65,
      min: 0.85,
      max: 2.5,
      about: 'Radius of the cartoon hum-ring pressure ripples expanding out from the swelling can, in units.',
    },
    wobbleArcs: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Thickness and spread of the cartoon vibration arcs flickering along the bulging flanks.',
    },
    vapour: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Buoyant vent vapour puffs curling up off the scored top per second; 0 for none.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Small electrical spark ticks popping off the wire leads per second; 0 for none.',
    },
  },
  variants: {
    overvolt: {
      about: 'Overvolted crimson capacitor: huge balloon bulge, rapid jittery wobble, wide warning ripples and thick rising vapour.',
      colors: ['#ff4733', '#8c1414', '#ffe047', '#fff8db'],
      speed: 1.25,
      params: { wobbleDepth: 1.3, wobblePeriod: 2.0, domeLift: 1.35, humReach: 2.3, vapour: 26, sparks: 24 },
      shake: 1.6,
    },
    vintageCan: {
      about: 'Retro aluminium radio filter can: tall teal-green sleeve swelling slowly in a calm rhythm with soft steam and no lead sparks.',
      colors: ['#32bfa3', '#155c54', '#f0b848', '#ebfff8'],
      speed: 0.8,
      params: { canSize: 1.35, wobbleDepth: 0.65, wobblePeriod: 0.65, vapour: 16 },
      parts: { sparks: { off: true } },
    },
    miniSmd: {
      about: 'A tiny circuit-board capacitor: compact royal-blue can buzzing rapidly with crisp vibration arcs and no vapour puffs.',
      colors: ['#4596ff', '#1b3f8c', '#6ef5ff', '#edf8ff'],
      scale: 0.72,
      speed: 1.2,
      params: { canSize: 0.72, wobblePeriod: 1.6, humReach: 1.15, sparks: 14 },
      parts: { vapour: { off: true } },
    },
    toxicLeak: {
      about: 'Leaking acid-lime capacitor: deep sluggish jelly bulge with a tall domed top and billowing toxic vapour puffs.',
      colors: ['#8ee62e', '#2c6e18', '#ffd23f', '#f4ffdb'],
      speed: 0.85,
      params: { wobbleDepth: 1.2, domeLift: 1.3, vapour: 28, sparks: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
