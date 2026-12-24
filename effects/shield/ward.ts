import { clamp01, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { wardCurtain, wardRing } from '../../shapes/ward.ts';

type Params = 'radius' | 'glyphs' | 'curtainHeight' | 'rim' | 'spin' | 'curtainGlow' | 'motes' | 'orbitGlyphs';

/** Two seconds: a whole number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps) so loops never stutter. */
const PERIOD = 2;
/** Seconds after stop() for the curtain to drop and the floor glyphs to go out in reverse order. */
const RELEASE = 0.65;
/** Seconds the opening sequential glyph ignition takes before the standing ward holds. */
const OPEN = 0.45;
/** Ward floor ring radius inside its quad, leaving room for outer guard ticks and soft bloom without quad clipping. */
const RING_R = 0.78;
/** Closure pulse ring quad slack so the expanding halo never hits the quad edge. */
const PULSE_ROOM = 1.28;

/** Shared builder for full and reduced-motion versions (`calm` holds spin still, drops shake and slows drift). */
function buildWard(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const n = fx.intensity;
  const glyphs = Math.round(fx.p.glyphs);
  const curtainH = fx.p.curtainHeight;
  const rim = fx.p.rim;
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const curtainGlow = fx.p.curtainGlow;
  const moteRate = fx.p.motes * n;
  const orbitRate = fx.p.orbitGlyphs * n;

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const quadRing = R / RING_R;

  // Live strike response: game sets handle.set('hit', 0..1) and optionally handle.aim(x, y) for the struck side.
  const hitVal = (): number => clamp01(fx.input('hit', 0));
  const hitAng = (): number => (fx.target ? Math.atan2(fx.target[1], fx.target[0]) : 0);

  // Glyph size scales cleanly with glyph count so 16 glyphs never crowd and 4 glyphs stay bold.
  const glyphSize = Math.min(0.155, Math.max(0.075, (1.05 / glyphs) * Math.sqrt(chunk)));
  const ringBase = {
    radius: RING_R,
    width: Math.min(0.115, 0.048 * rim * Math.sqrt(chunk)),
    glyphs,
    inner: RING_R * 0.86,
    glyphSize,
    bloom: soft ? 0.9 : 0,
    hit: hitVal,
    hitAng,
    solid: flat ? 1 : 0,
  };

  // ---- Part 1: ring (floor ward circle in ground space: sequential glyph ignition, standing hold, reverse extinguish)
  // Opening copy draws glyphs 0..(glyphs-1) one by one and finishes at phase 0, handing off cleanly to the loop at OPEN.
  fx.shape(wardRing, {
    name: 'ring',
    space: 'ground',
    loop: false,
    dur: OPEN,
    size: quadRing,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0 : 0.58,
    alpha: 1,
    p: {
      ...ringBase,
      turn: 0,
      reveal: ramp(0.06, 1, ease.out),
    },
  });
  // Standing floor ward ring: rotates whole glyph steps per period (0% loop seam); on stop, `reveal` sweeps 1 -> 0
  // so glyphs extinguish in reverse order and disappear cleanly before RELEASE ends.
  fx.shape(wardRing, {
    name: 'ring',
    space: 'ground',
    at: OPEN,
    size: quadRing,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0 : 0.58,
    alpha: 1,
    p: {
      ...ringBase,
      turn: spin,
      reveal: 1,
    },
    close: {
      p: {
        reveal: keys([0, 1], [0.08, 1], [0.76, 0]),
      },
      size: keys([0, 1], [0.78, 1], [0.86, 0]),
    },
  });

  // ---- Part 2: pulse (soft flash as the ring closes + subtle breathing ground light + gentle periodic ward pulse)
  if (soft) {
    fx.shape(glow, {
      name: 'pulse',
      space: 'ground',
      loop: false,
      at: OPEN - 0.06,
      dur: 0.28,
      size: R * 1.15,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0], [0.22, 0.78], [1, 0]),
      p: { radius: 0.92, power: 1.5 },
    });
    fx.shape(ring, {
      name: 'pulse',
      space: 'ground',
      loop: false,
      at: OPEN - 0.05,
      dur: 0.34,
      size: quadRing * PULSE_ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0.95,
      alpha: fall(0.18, ease.out),
      p: {
        radius: ramp((RING_R * 0.72) / PULSE_ROOM, (RING_R * 1.06) / PULSE_ROOM, ease.outCubic),
        width: ramp(0.14 / PULSE_ROOM, 0.025 / PULSE_ROOM, ease.out),
        bloom: 0.85,
      },
    });
    // Gentle periodic ground ripple during the standing hold.
    fx.shape(ring, {
      name: 'pulse',
      space: 'ground',
      at: OPEN,
      size: quadRing * PULSE_ROOM,
      color: 'secondary',
      color2: 'accent',
      glow: 0.75,
      alpha: keys([0, 0], [0.12, 0.42], [0.55, 0], [1, 0]),
      p: {
        radius: (u) => (RING_R * (0.76 + 0.26 * ease.outCubic(Math.min(1, u / 0.55)))) / PULSE_ROOM,
        width: (u) => (0.065 * (1 - 0.7 * Math.min(1, u / 0.55))) / PULSE_ROOM,
        bloom: 0.6,
      },
      close: { alpha: keys([0, 1], [0.35, 0]) },
    });
  } else {
    // Flat themes: crisp solid closure ring thinning to nothing (zero ghosts / checkerboards).
    fx.shape(solidRing, {
      name: 'pulse',
      space: 'ground',
      loop: false,
      at: OPEN - 0.05,
      dur: 0.3,
      size: quadRing * PULSE_ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp((RING_R * 0.78) / PULSE_ROOM, (RING_R * 1.06) / PULSE_ROOM, ease.outCubic),
        width: ramp(0.11 / PULSE_ROOM, 0),
      },
    });
    fx.shape(solidRing, {
      name: 'pulse',
      space: 'ground',
      at: OPEN,
      size: quadRing * PULSE_ROOM,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        radius: (u) => (RING_R * (0.78 + 0.22 * ease.outCubic(Math.min(1, u / 0.42)))) / PULSE_ROOM,
        width: (u) => (u < 0.42 ? (0.065 * (1 - u / 0.42)) / PULSE_ROOM : 0),
      },
      close: { p: { width: keys([0, 1], [0.25, 0]) }, size: keys([0, 1], [0.25, 1], [0.3, 0]) },
    });
  }
  fx.light({
    name: 'pulse',
    pos: [0, 0.35],
    color: 'primary',
    intensity: (u) => 0.75 + 0.22 * pulse(1)(u) + 0.6 * hitVal(),
    radius: R * 2.8,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- Part 3: curtain (low standing curtain of light rising ~curtainHeight units around the circle edge)
  const curtainW = R * 1.18;
  const curtainHalfH = curtainH * 0.68 + 0.34;
  const curtainPos: readonly [number, number] = [0, curtainH * 0.36];
  const curtainRad = R / curtainW;
  const curtainBase = {
    rad: curtainRad,
    glyphs,
    turn: spin,
    glowAmt: curtainGlow,
    hit: hitVal,
    hitAng,
    solid: flat ? 1 : 0,
  };
  // Curtain rises swiftly right as the floor ring finishes drawing.
  fx.shape(wardCurtain, {
    name: 'curtain',
    loop: false,
    at: OPEN - 0.08,
    dur: 0.28,
    pos: curtainPos,
    size: [curtainW, curtainHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0 : 0.72,
    alpha: 1,
    p: {
      ...curtainBase,
      turn: 0,
      height: ramp(0.04, 1, ease.outCubic),
    },
  });
  // Standing curtain: breathes gently in height, ripples on input('hit'), and collapses smoothly into the floor ring on stop.
  fx.shape(wardCurtain, {
    name: 'curtain',
    at: OPEN + 0.2,
    pos: curtainPos,
    size: [curtainW, curtainHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0 : 0.72,
    alpha: 1,
    p: {
      ...curtainBase,
      height: (u) => 0.94 + 0.06 * pulse(1)(u),
    },
    close: {
      p: { height: keys([0, 1], [0.46, 0]) },
      size: keys([0, 1], [0.48, 1], [0.54, 0]),
    },
  });

  // ---- Part 4: glyphs (drifting ward sigils circling slowly around the low curtain perimeter + opening ignition sparks)
  const spriteFit = 1 / Math.sqrt(chunk);
  // Ignition pops around the ring as the opening glyphs draw on.
  fx.sprites({
    name: 'glyphs',
    loop: false,
    at: 0.04,
    sprite: 'flare',
    count: Math.max(4, Math.round(glyphs * Math.sqrt(n))),
    emit: OPEN * 0.85,
    life: [0.22, 0.34],
    from: { shape: 'ring', r: R * 0.9 },
    dir: Math.PI / 2,
    spread: 0.5,
    speed: [0.25, 0.75],
    gravity: -0.9 * curtainH,
    drag: 2.2,
    size: [0.075 * spriteFit, 0.125 * spriteFit],
    sizeOver: flat ? keys([0, 0.35], [0.22, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.22, 1], [1, 0.2]),
    alpha: 1,
    alphaOver: flat ? undefined : fade(0.08, 0.35),
    spin: calm ? 0 : [-2.5, 2.5],
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.9,
  });
  // Drifting ward glyphs orbiting slowly around the standing curtain (max life 1 s divides PERIOD = 2 s).
  if (orbitRate > 0) {
    fx.sprites({
      name: 'glyphs',
      at: OPEN * 0.7,
      sprite: 'shard',
      rate: orbitRate,
      life: [0.65, 1],
      from: { shape: 'box', w: R * 1.88, h: curtainH * 0.42, at: [0, curtainH * 0.28] },
      dir: Math.PI / 2,
      spread: 0.35,
      speed: [0.12 * curtainH, 0.35 * curtainH],
      gravity: -0.45 * curtainH,
      drag: 1.1,
      wobble: { amp: 0.12, freq: 1.2 },
      size: [0.068 * spriteFit, 0.108 * spriteFit],
      aspect: pixel ? 1 : [1.15, 1.55],
      sizeOver: flat ? keys([0, 0.3], [0.18, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.8, 0.85], [1, 0.2]),
      alpha: flat ? 1 : 0.92,
      alphaOver: flat ? undefined : fade(0.15, 0.3),
      rot: [0, TAU],
      spin: calm ? 0 : [-2.2, 2.2],
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.82,
      close: flat ? { size: keys([0, 1], [0.32, 0]) } : { alpha: keys([0, 1], [0.45, 0]) },
    });
  }

  // ---- Part 5: motes (buoyant protective sparks rising up the curtain wall under real negative gravity)
  // Max life 1 s divides PERIOD = 2 s cleanly.
  if (moteRate > 0) {
    fx.sprites({
      name: 'motes',
      at: OPEN * 0.55,
      sprite: 'mote',
      rate: moteRate,
      life: [0.6, 1],
      from: { shape: 'box', w: R * 1.88, h: 0.22, at: [0, 0.04] },
      dir: Math.PI / 2,
      spread: 0.24,
      speed: [0.35 * curtainH, 0.75 * curtainH],
      gravity: -1.25 * curtainH,
      drag: 1.0,
      wobble: { amp: 0.07, freq: 1.4 },
      size: [0.052 * spriteFit, 0.092 * spriteFit],
      sizeOver: flat ? keys([0, 0.3], [0.16, 1], [0.74, 0.85], [1, 0]) : keys([0, 0.25], [0.16, 1], [0.78, 0.8], [1, 0.2]),
      alpha: flat ? 1 : 0.9,
      alphaOver: flat ? undefined : fade(0.12, 0.32),
      color: ['core', 'accent', 'secondary'],
      glow: flat ? 0 : 0.88,
      close: flat ? { size: keys([0, 1], [0.3, 0]) } : { alpha: keys([0, 1], [0.4, 0]) },
    });
  }

  // ---- Audio & subtle camera feel
  if (!calm) {
    fx.feel({ at: OPEN - 0.04, shake: 0.05, zoom: 0.012 });
    fx.feel({ when: 'stop', at: 0.12, shake: 0.03 });
  }
  fx.sound('charge', { at: 0, pitch: 1.08, volume: 0.45 });
  fx.sound('shield', { at: OPEN - 0.04, pitch: 1.02, volume: 0.72 });
  fx.sound('portal', { at: OPEN, loop: true, pitch: 1.25, volume: 0.35 });
  fx.sound('sparkle', { when: 'stop', at: 0.15, pitch: 0.78, volume: 0.52 });
}

export default defineEffect({
  id: 'shield.ward',
  title: 'Ward circle',
  category: 'shield',
  kind: 'glyph',
  objects: [],
  use: 'A protective rune ring on the floor guards an area with a low standing curtain of light; play it centred on the guarded spot, send hit input when struck, and stop it when the ward expires.',
  find: {
    en: ['ward', 'ward circle', 'protective circle', 'rune ward', 'sanctuary', 'barrier ring', 'magic ward', 'ground shield', 'glyph ring'],
    zh: ['结界', '防护结界', '符文结界', '护盾阵', '守护法阵', '结界环'],
  },
  events: ['shield.on'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.06,
  extent: 2.35,
  center: [0, 0.2],
  extentMax: 4.5,
  elemental: true,
  source: 'shields/glyph-circle-ignites',
  params: {
    radius: { default: 1.35, min: 0.6, max: 2.6, about: 'Radius of the protective ward circle on the floor, in units.' },
    glyphs: { default: 8, min: 4, max: 16, about: 'Number of protective glyphs spaced round the floor ring; rounded to a whole number.' },
    curtainHeight: { default: 1.0, min: 0.35, max: 2.0, about: 'Height of the low curtain of light rising from the ring edge, in units.' },
    rim: { default: 1, min: 0.45, max: 2.0, about: 'Thickness of the floor ward ring and its inner band.' },
    spin: {
      default: 1,
      min: -3,
      max: 3,
      about: 'Glyph slots the ward turns by every 2 s period; negative turns the other way, 0 holds still. Rounded to a whole number.',
    },
    curtainGlow: { default: 1, min: 0.3, max: 2.0, about: 'Brightness and pillar strength of the standing light curtain.' },
    motes: { default: 14, min: 0, max: 36, about: 'Protective sparks and motes rising up the curtain per second; 0 for none.' },
    orbitGlyphs: { default: 8, min: 0, max: 24, about: 'Drifting ward sigil sparks circling the curtain edge per second; 0 for none.' },
  },
  variants: {
    sanctuary: {
      about: 'A warm golden sanctuary ward: wide bright circle with twelve runes and a tall glowing curtain.',
      colors: ['#ffd24c', '#c77a14', '#fff2a6'],
      params: { radius: 2.0, glyphs: 12, curtainHeight: 1.5, curtainGlow: 1.5 },
    },
    arcane: {
      about: 'A mystical violet-magenta arcane ward spinning rapidly with dense drifting sigils and rising sparks.',
      colors: ['#a45cff', '#4b22c4', '#ff5ce1'],
      params: { glyphs: 10, spin: 2, orbitGlyphs: 18, motes: 24 },
    },
    frost: {
      about: 'A still crystalline ice ward: crisp cyan-blue ring with a low sharp barrier and slow drifting frost.',
      colors: ['#4cd4ff', '#1b5cd4', '#c8f4ff'],
      params: { glyphs: 6, spin: 0, curtainHeight: 0.65, rim: 1.4 },
      speed: 0.8,
    },
    runeOnly: {
      about: 'A floor-only protective glyph ring with no standing curtain or rising motes, for subtle ground wards.',
      params: { glyphs: 8, rim: 1.35, motes: 0 },
      parts: { curtain: { off: true } },
    },
    fortress: {
      about: 'A massive heavy defensive perimeter: thick double ring, sixteen runes and a tall fortress curtain.',
      params: { radius: 2.4, glyphs: 16, curtainHeight: 1.8, rim: 1.8, curtainGlow: 1.7 },
      shake: 1.5,
    },
  },
  build(fx) {
    buildWard(fx, false);
  },
  reduced(fx) {
    buildWard(fx, true);
  },
});
