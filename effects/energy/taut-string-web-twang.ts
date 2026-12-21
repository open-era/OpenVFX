import { clamp01, defineEffect, ease, fade, keys, lerp, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { chasmAnchor, humHalo } from '../../shapes/energy-taut-string-web-twang.ts';

type Params =
  | 'stringGlow'
  | 'spanSag'
  | 'humWidth'
  | 'spanWidth'
  | 'stringCount'
  | 'twangAmp'
  | 'sparkRate'
  | 'moteRate';

// Two seconds: exact whole frames in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel) and evenly divides
// 0.5 s / 1.0 s particle lifetimes so the sustained chasm hum loops seamlessly.
const PERIOD = 2;
const RELEASE = 0.55;

/** Smooth close curve on stop(): brief final twang swell, then cleanly retracts to zero before release ends. */
function closeSnap(e: number): number {
  if (e < 0.1) return 1 + 0.05 * ease.out(e / 0.1);
  return 1.05 * (1 - ease.in(clamp01((e - 0.1) / 0.62)));
}

const closeRibbonSize = keys([0, 1], [0.1, 1.08], [0.56, 0]);

/** Shared builder for full and reduced-motion plays. In reduced motion (`calm`), strings hold their glowing sag steadily without rapid twang flutter. */
function make(fx: Fx<Params>, calm: boolean): void {
  const glowP = fx.p.stringGlow;
  const sag = fx.p.spanSag;
  const humW = fx.p.humWidth;
  const spanW = fx.p.spanWidth;
  const count = Math.max(3, Math.min(5, Math.round(fx.p.stringCount)));
  const twang = fx.p.twangAmp;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const breathe = pulse(1);
  const hot = (part: string): Role => (fx.recoloured(part, true) || !onDark ? 'accent' : 'core');

  const openDur = 0.28;
  const closeShape = flat
    ? { size: (e: number) => (closeSnap(e) < 0.34 ? 0 : closeSnap(e)) }
    : { size: closeSnap };
  const closeRibbon = {
    size: closeRibbonSize,
    alpha: flat ? (e: number) => (e < 0.58 ? 1 : 0) : keys([0, 1], [0.44, 1], [0.62, 0]),
  };
  const shrinkOut = { size: keys([0, 1], [0.28, 0]) };

  // Note: `fx.shape` `size: [rx, ry]` is HALF-EXTENT (UV runs -1..+1 across [-rx, +rx]).
  // Inner cliff wall sits at `0.67 + overhang` inside `anchorHalfW`, so strings pin directly into every cliff knot.
  const anchorHalfW = spanW * 0.72;
  const anchorHalfH = 0.82;

  // ---- 1. Hum (glowing elliptical harmonic resonance aura swelling around the sagged midpoint) ----
  const humHalfW = spanW * (0.28 + 0.14 * humW);
  const humHalfH = (0.34 + 0.18 * humW) * (0.78 + 0.22 * (sag / 0.42));
  const humCenterY = 0.05 - sag * 0.85;
  const humParams = {
    glow: glowP,
    bloom: soft ? Math.min(1.05, 0.56 + 0.34 * glowP) : 0,
  };

  fx.shape(humHalo, {
    name: 'hum',
    loop: false,
    dur: openDur,
    pos: [0, humCenterY],
    size: [(u) => humHalfW * (0.2 + 0.8 * ease.outCubic(u)), (u) => humHalfH * (0.2 + 0.8 * ease.outCubic(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.78 * ease.outCubic(u)) : 0),
    glow: soft ? Math.min(1, 0.48 + 0.28 * glowP) : 0,
    p: { ...humParams, phase: (u) => u * 0.25 },
  });
  fx.shape(humHalo, {
    name: 'hum',
    at: openDur,
    pos: [0, humCenterY],
    size: [humHalfW, humHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : (u) => (0.74 + 0.2 * breathe(u)) * clamp01(0.65 + 0.35 * glowP),
    glow: soft ? Math.min(1, 0.48 + 0.28 * glowP) : 0,
    p: {
      ...humParams,
      phase: (u) => (calm ? 0.25 : u),
    },
    close: closeShape,
  });

  // ---- 2. Cliffs (twin jagged cliff-lip stone piers & glowing mooring knots framing the chasm gap) ----
  const cliffParams = {
    glow: glowP,
    pinCount: count,
    bloom: soft ? Math.min(1, 0.42 + 0.26 * glowP) : 0,
  };
  fx.shape(chasmAnchor, {
    name: 'cliffs',
    loop: false,
    dur: openDur,
    pos: [0, 0],
    size: [(u) => anchorHalfW * (0.76 + 0.24 * ease.outCubic(u)), (u) => anchorHalfH * (0.28 + 0.72 * ease.outBack(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => (u < 1 ? 1 : 0),
    glow: soft ? Math.min(0.95, 0.36 + 0.22 * glowP) : 0,
    p: cliffParams,
  });
  fx.shape(chasmAnchor, {
    name: 'cliffs',
    at: openDur,
    pos: [0, 0],
    size: [anchorHalfW, anchorHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? Math.min(0.95, 0.36 + 0.22 * glowP) : 0,
    p: cliffParams,
    close: closeShape,
  });

  // ---- 3. Strings (3..5 luminous catenary wires strung cliff-to-cliff, brightening & swelling where they sag most) ----
  // Compute exact knot positions matching `chasmAnchor` (`pinC = (wallAtY - 0.01, py)` scaled by half-extents).
  const pinSpanX = anchorHalfW * 0.675;
  for (let i = 0; i < count; i++) {
    const frac = i / Math.max(count - 1, 1) - 0.5; // -0.5 .. +0.5
    const pyUv = 0.08 + frac * 0.76;
    const overhangAtY = 0.055 * clamp01((0.6 - pyUv) / 1.25);
    const knotX = (0.66 + overhangAtY) * anchorHalfW;
    const pinY = pyUv * anchorHalfH;
    const localSag = sag * (1.14 - 0.26 * Math.abs(frac));
    const harmonic = (i % 2 === 0 ? 1 : 2);
    const phaseOff = i * 1.25;
    const baseW = (0.066 + 0.036 * humW) * (0.76 + 0.24 * glowP) * (flat ? 1.05 : 1.15);
    const strColor: Role | readonly Role[] = soft
      ? (i % 2 === 0 ? ['primary', 'accent', hot('strings'), 'accent', 'primary'] : ['secondary', 'primary', 'accent', 'primary', 'secondary'])
      : (i % 2 === 0 ? 'accent' : 'primary');

    fx.ribbon({
      name: 'strings',
      at: 0.05 + i * 0.03,
      path: (s, u) => {
        const x = lerp(-knotX, knotX, s);
        const catenary = 4 * s * (1 - s); // 0 at cliff knots, 1 at deepest middle sag
        const vib = calm
          ? 0
          : Math.sin(s * Math.PI * harmonic) * Math.sin(u * TAU * (harmonic + 1) + phaseOff) * 0.1 * twang * catenary;
        const y = pinY - localSag * catenary + vib;
        return [x, y];
      },
      head: 1,
      tail: 0,
      width: (u) => baseW * (0.88 + 0.22 * Math.sin(u * TAU * 2 + phaseOff)),
      // Thickens and brightens toward the sagged midpoint (`s = 0.5`), tapering crisp & taut at the cliff knots.
      taper: (s) => 0.34 + (0.66 + 0.28 * humW) * Math.sin(s * Math.PI),
      color: strColor,
      alpha: flat ? 1 : clamp01(0.76 + 0.22 * glowP),
      glow: soft ? Math.min(1, 0.74 + 0.22 * glowP) : 0.14,
      segments: 24,
      close: closeRibbon,
    });
  }

  // ---- 4. KnotSparks (golden resonance sparks flicking off the sagged midpoint & cliff knots under real gravity) ----
  const sparkSizeOver = pix ? keys([0, 0.5], [0.16, 1], [0.75, 0.5], [1, 0]) : keys([0, 0.35], [0.16, 1], [1, 0.12]);
  const particleAlphaOver = pix ? undefined : fade(0.08, 0.35);

  if (fx.p.sparkRate > 0) {
    fx.sprites({
      name: 'knotSparks',
      sprite: 'spark',
      rate: fx.p.sparkRate * fx.intensity,
      life: [0.3, 0.5],
      from: {
        shape: 'line',
        from: [-pinSpanX * 0.92, humCenterY + 0.15],
        to: [pinSpanX * 0.92, humCenterY + 0.15],
      },
      dir: Math.PI * 0.5,
      spread: 2.1,
      speed: [0.9, 2.2],
      gravity: 4.6,
      drag: 1.4,
      rot: 'velocity',
      size: pix ? [0.048, 0.078] : [0.056, 0.095],
      aspect: pix ? 1 : flat ? [1.3, 2.0] : [2.2, 3.6],
      sizeOver: sparkSizeOver,
      alphaOver: particleAlphaOver,
      color: [hot('knotSparks'), 'accent', 'primary'],
      glow: Math.min(1, 0.85 + 0.15 * glowP),
      close: shrinkOut,
    });
    // Crisp parting twang sparks on stop().
    fx.sprites({
      name: 'knotSparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.min(14, Math.max(4, Math.round(fx.p.sparkRate * 0.5))) * k,
      emit: 0.05,
      life: [0.14, 0.22],
      from: { shape: 'line', from: [-pinSpanX * 0.72, humCenterY], to: [pinSpanX * 0.72, humCenterY] },
      dir: Math.PI * 0.5,
      spread: 2.4,
      speed: [1.1, 2.5],
      gravity: 4.8,
      drag: 1.5,
      rot: 'velocity',
      size: pix ? [0.046, 0.072] : [0.05, 0.082],
      aspect: pix ? 1 : flat ? [1.3, 1.9] : [2.0, 3.2],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: ['accent', 'primary'],
      glow: 0.96,
    });
  }

  // ---- 5. Motes (moonlit chasm dust motes drifting upward through the humming strings under buoyant lift) ----
  const moteSizeOver = pix ? keys([0, 0.5], [0.18, 1], [0.76, 0.72], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.8, 0.68], [1, 0.12]);
  if (fx.p.moteRate > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: fx.p.moteRate * fx.intensity,
      life: [0.45, 0.5],
      from: { shape: 'box', w: spanW * 0.86, h: 0.55, at: [0, humCenterY] },
      dir: Math.PI * 0.5,
      spread: 1.3,
      speed: calm ? [0.25, 0.55] : [0.4, 0.95],
      gravity: -1.1,
      drag: 1.2,
      size: pix ? [0.05, 0.08] : [0.065, 0.115],
      sizeOver: moteSizeOver,
      alphaOver: particleAlphaOver,
      color: onDark ? ['primary', 'accent', 'secondary'] : ['primary', 'secondary'],
      glow: soft ? 0.82 : 0.08,
      close: shrinkOut,
    });
  }

  // ---- Light, feel & sound ----
  fx.light({
    name: 'hum',
    at: openDur,
    pos: [0, humCenterY],
    color: 'accent',
    intensity: (u) => (0.75 + 0.3 * breathe(u)) * glowP,
    radius: spanW * 0.95 + 0.9,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });

  fx.feel({ at: 0, shake: Math.min(0.18, 0.06 * twang * k), zoom: 0.015 });
  fx.sound('whoosh', { at: 0, pitch: 1.1, volume: 0.45 });
  fx.sound('charge', { loop: true, pitch: 0.95, volume: 0.42 });
  fx.sound('sweep', { when: 'stop', pitch: 1.2, volume: 0.46 });
}

export default defineEffect({
  id: 'energy.taut-string-web-twang',
  title: 'Taut String Web Twang',
  category: 'energy',
  kind: 'cord',
  objects: ['cliffs'],
  use: 'Thin moonlit energy wires stretched across a dark chasm from cliff lip to cliff lip, sagging and humming brighter toward the middle with standing-wave vibrations and resonance sparks.',
  find: {
    en: ['taut string', 'chasm span', 'glowing wire', 'harp string', 'catenary', 'twang', 'hum', 'cliff anchor', 'resonance'],
    zh: ['绷紧光弦', '峡谷光索', '弦网颤鸣', '悬链光丝', '共鸣微光', '崖壁锚钉'],
  },
  events: ['charge.gather', 'shield.on'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.3,
  center: [0, -0.08],
  extentMax: 3.1,
  elemental: true,
  source: 'taut-string-web-twang/thrumweft-chasm-span',
  params: {
    stringGlow: {
      default: 1.0,
      min: 0.35,
      max: 1.9,
      about: 'Brightness and moonlight sheen of the taut chasm strings, cliff knots and midpoint hum.',
    },
    spanSag: {
      default: 0.42,
      min: 0.14,
      max: 0.85,
      about: 'How deeply the strung wires sag toward the middle of the chasm, in units.',
    },
    humWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'Breadth of the glowing harmonic hum aura and midpoint thickening around the sagged strings.',
    },
    spanWidth: {
      default: 2.55,
      min: 1.55,
      max: 3.5,
      about: 'Distance across the dark chasm between the left and right cliff lips, in units.',
    },
    stringCount: {
      default: 4,
      min: 3,
      max: 5,
      about: 'Number of luminous catenary strings stretched across the chasm; rounded to a whole number.',
    },
    twangAmp: {
      default: 1.0,
      min: 0.25,
      max: 2.0,
      about: 'Amplitude of the plucked harmonic standing-wave vibration pulsing along each string.',
    },
    sparkRate: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Resonance sparks flicking off the sagged midpoint and cliff knots into the chasm per second; 0 for none.',
    },
    moteRate: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Moonlit chasm dust motes drifting upward through the humming strings per second; 0 for none.',
    },
  },
  variants: {
    moonlitGold: {
      about: 'Bright moonlit gold harp wires stretched wide across a deep obsidian chasm with a lush golden midpoint hum and falling knot sparks.',
      colors: ['#ffd95e', '#2d3b5e', '#ff8c42'],
      params: { stringGlow: 1.55, spanWidth: 3.1, spanSag: 0.58, humWidth: 1.45, sparkRate: 26 },
    },
    stormRigging: {
      about: 'Tightly strung gale-whipped cyan cables humming fast with fierce standing waves, vivid violet sparks and rising storm motes.',
      colors: ['#52e5ff', '#3a2a6b', '#ff64c4'],
      speed: 1.35,
      params: { spanSag: 0.22, twangAmp: 1.85, stringCount: 5, sparkRate: 30, moteRate: 24 },
    },
    deepRavine: {
      about: 'Heavy slack amber-copper cables sagging low across a slow-breathing gorge with a broad soft hum and no knot sparks.',
      colors: ['#ff9d47', '#4a2b29', '#7ef2d4'],
      speed: 0.78,
      params: { spanSag: 0.78, humWidth: 1.65, stringCount: 3, sparkRate: 0, moteRate: 20 },
    },
    silverWire: {
      about: 'Compact crisp emerald-silver wires humming cleanly across a narrow gap with tight sag and no rising motes.',
      colors: ['#63f5b8', '#214d4a', '#e8ff78'],
      params: { spanWidth: 1.85, spanSag: 0.28, humWidth: 0.75, moteRate: 0, sparkRate: 14 },
      parts: { hum: { opacity: 0.85 } },
    },
    ballastCords: {
      about: 'Five heavy steel-blue ballast cords pulled taut yet sagging deep under their load, barely trembling, with a dim low hum and no sparks.',
      colors: ['#9fb4cc', '#2b3442', '#d9e4f0'],
      speed: 0.7,
      params: { stringGlow: 0.7, spanSag: 0.68, twangAmp: 0.3, stringCount: 5, humWidth: 0.7, sparkRate: 0, moteRate: 6 },
    },
    saggingGold: {
      about: 'A dim golden web of five wires sagging deep and swaying slowly, its low glow fading while the twang fades to a faint quiver.',
      colors: ['#e6c15c', '#2a2418', '#9c7a3a'],
      speed: 0.58,
      params: {
        stringGlow: 0.36,
        spanSag: 0.82,
        humWidth: 0.82,
        stringCount: 5,
        twangAmp: 0.28,
        sparkRate: 4,
        moteRate: 6,
      },
      parts: { hum: { opacity: 0.45 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
