import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { drumskinPulse, vibratoHeatBands } from '../../shapes/ambient-vibrato-heat-wobble.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'bandCount'
  | 'wobbleDepth'
  | 'bandSpeed'
  | 'reach'
  | 'mirageHeight'
  | 'ribbonWidth'
  | 'shimmerCount'
  | 'dustCount';

const UP = Math.PI / 2;
// Total one-shot duration in seconds.
const DUR = 1.22;
// Extra quad margin for soft ground rings so glow never clips.
const RING_ROOM = 1.25;

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const bands = Math.round(fx.p.bandCount);
  const wob = calm ? fx.p.wobbleDepth * 0.3 : fx.p.wobbleDepth;
  const speed = fx.p.bandSpeed;
  const reach = fx.p.reach;
  const mHeight = fx.p.mirageHeight;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onLight ? 'accent' : 'core';
  const shimmerPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent', 'primary'];
  const dustPaint: readonly Role[] = ['secondary', 'accent', 'primary'];
  const ribbonPaint: readonly Role[] = onLight ? ['secondary', 'accent', 'primary'] : ['secondary', 'accent', 'core'];

  const timeScale = Math.min(1.06, 0.74 / speed + 0.18);
  const waveDur = Math.min(DUR * 0.94, 1.12 * timeScale);
  const phase0 = fx.rand.next() * TAU;
  const groundY = -0.45;

  // Clean flat-theme scale exit for the struck drumskin disc (zero grey ghosts or pixel checkers).
  const drumDur = Math.min(DUR * 0.68, 0.78 * timeScale);
  const drumScale = (u: number): number => {
    const pop = 0.32 + 0.68 * ease.outBack(clamp01(u / 0.18));
    const shut = 1 - ease.inCubic(clamp01((u - 0.56) / 0.38));
    const s = pop * shut;
    return flat && s < 0.26 ? 0 : s;
  };

  // ---- 1. Expanding concentric vibrato heat-wobble bands across the flagstones ----
  fx.shape(vibratoHeatBands, {
    name: 'heatBands', dur: waveDur, space: 'ground', pos: [0, groundY],
    size: reach * 1.15,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.68 : 0,
    p: {
      bands,
      wobble: wob,
      progress: (u) => u,
      phase: (u) => phase0 + u * TAU * (calm ? 1 : 2.8),
      bloom: soft ? 0.88 : 0,
    },
  });

  // ---- 2. Leading acoustic shockwave ring racing ahead of the heat bands ----
  const leadDur = Math.min(DUR * 0.62, 0.68 * timeScale);
  const leadSize = reach * 1.06;
  const leadFlatW = Math.max(0.065 * chunk, pix ? 0.1 / Math.max(leadSize, 0.4) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'shockRing', dur: leadDur, space: 'ground', pos: [0, groundY],
      size: leadSize, color: 'accent', color2: 'primary', glow: 0,
      p: { radius: ramp(0.16, 0.94, ease.outCubic), width: ramp(leadFlatW, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'shockRing', dur: leadDur, space: 'ground', pos: [0, groundY],
      size: leadSize * RING_ROOM, color: 'accent', color2: hot, glow: 1,
      alpha: keys([0, 0], [0.12, 0.88], [0.78, 0], [1, 0]),
      p: {
        radius: ramp(0.16 / RING_ROOM, 0.94 / RING_ROOM, ease.outCubic),
        width: ramp(0.12 / RING_ROOM, 0.028 / RING_ROOM, ease.out),
        bloom: 0.8,
      },
    });
  }

  // ---- 3. Struck courtyard hide-drum resonance disc at the origin ----
  fx.shape(drumskinPulse, {
    name: 'drumskin', dur: drumDur, space: 'ground', pos: [0, groundY],
    size: (u) => reach * 0.42 * (flat ? drumScale(u) : 0.4 + 0.6 * ease.outBack(clamp01(u / 0.16))),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.58 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 1], [0.58, 0.9], [0.95, 0], [1, 0]),
    p: {
      radius: 0.72,
      wobble: wob,
      phase: (u) => phase0 + u * TAU * (calm ? 1 : 4.5),
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 4. Three rising, undulating mirage heat-wave ribbons bending the air above the courtyard ----
  const ribW = fx.p.ribbonWidth;
  if (ribW > 0) {
    const tiers = [0.05, 0.55, 1.05] as const;
    for (let i = 0; i < tiers.length; i++) {
      const at = Math.min(0.2, 0.04 + i * 0.055 * timeScale);
      const rDur = Math.min(DUR - 0.12 - at, 0.86 * timeScale);
      const halfSpan = reach * (0.72 + 0.14 * (2 - i));
      const baseRise = groundY + 0.55 + tiers[i]! * 0.68 * mHeight;
      fx.ribbon({
        name: 'mirageArcs', at, dur: rDur,
        path: (s, u) => {
          const x = (s - 0.5) * 2 * halfSpan * (0.55 + 0.45 * ease.outCubic(clamp01(u / 0.65)));
          const liftY = baseRise + u * 0.85 * mHeight;
          const wav = Math.sin(s * 9.0 - u * 7.5 + i * 2.1 + phase0) * 0.14 * wob * Math.sin(s * Math.PI);
          return [x, liftY + wav];
        },
        head: (u) => ease.outCubic(clamp01(u / 0.34)),
        tail: (u) => ease.inCubic(clamp01((u - 0.46) / 0.46)),
        width: (u) => (pix ? 0.18 : 0.145) * ribW * keys([0, 0], [0.16, 1], [0.68, 0.84], [0.90, 0], [1, 0])(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: ribbonPaint,
        alpha: 0.92,
        glow: soft ? 0.9 : 0,
        segments: 20,
      });
    }
  }

  // ---- 5. Buoyant desert heat-shimmer motes lifting off the warm flagstones ----
  const shimmerN = Math.round(fx.p.shimmerCount * k);
  if (shimmerN > 0) {
    const sEmit = Math.min(0.36, 0.32 * timeScale);
    const sLife = Math.min(0.68, Math.max(0.34, DUR - 0.12 - sEmit));
    fx.sprites({
      name: 'shimmerMotes', at: 0.04, sprite: 'mote', count: shimmerN, emit: sEmit,
      life: [sLife * 0.55, sLife],
      from: { shape: 'disc', r: reach * 0.72, at: [0, groundY + 0.12] },
      dir: UP, spread: 0.5, speed: [0.65 * mHeight, 1.25 * mHeight],
      gravity: -2.0 * mHeight, drag: 0.95,
      wobble: calm ? undefined : { amp: 0.18 * wob, freq: 2.0 },
      size: [0.065, 0.112],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.22, 1], [0.78, 0.75], [1, 0]),
      alpha: pix ? 1 : 0.92, alphaOver: pix ? undefined : fade(0.1, 0.42),
      color: shimmerPaint, glow: soft ? 0.9 : 0,
    });
  }

  // ---- 6. Courtyard sand & dust specks kicked outward by the struck drum ----
  // Uses real downward gravity so a game's gravity/wind/floor options steer the dust naturally.
  const dustN = Math.round(fx.p.dustCount * k);
  if (dustN > 0) {
    const dLife = Math.min(0.48, Math.max(0.26, DUR - 0.16));
    fx.sprites({
      name: 'dustEddies', at: 0.03, sprite: 'puff', count: dustN, emit: 0.12,
      life: [dLife * 0.55, dLife],
      from: { shape: 'ring', r: reach * 0.32, at: [0, groundY + 0.04] },
      speed: [1.35 * reach * 0.65, 2.6 * reach * 0.65],
      gravity: 5.5, drag: 2.2,
      size: [0.075, 0.135],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.22, 1], [0.8, 1.1], [1, 0]),
      alpha: pix ? 1 : 0.84, alphaOver: pix ? undefined : fade(0.08, 0.42),
      color: dustPaint, glow: soft ? 0.55 : 0,
    });
  }

  // ---- 7. Warm sunlit pulse light, drum-thump feel and resonant sound ----
  fx.light({
    name: 'light', dur: Math.min(DUR * 0.88, 1.04 * timeScale),
    pos: [0, groundY + 0.35 * mHeight], color: 'primary',
    intensity: keys([0, 0], [0.1, 1.2], [0.65, 0.5], [1, 0]),
    radius: reach * 2.1 + 0.8,
  });
  fx.feel({ shake: 0.14 * Math.min(1.5, wob), zoom: 0.02 });
  fx.sound('heavy', { at: 0, volume: 0.65 });
  fx.sound('whoosh', { at: 0.06, volume: 0.5 });
  fx.sound('sparkle', { at: 0.22, volume: 0.35 });
}

export default defineEffect({
  id: 'ambient.vibrato-heat-wobble',
  title: 'Vibrato Heat Wobble',
  category: 'ambient',
  kind: 'shimmer',
  objects: ['drumskin'],
  source: 'vibrato-heat-wobble/sabrah-drumskin-heat-band',
  use: 'A struck courtyard drum sends concentric shimmering heat-wobble rings and rising mirage bands across the flagstones. Place on the ground for sound magic, gong strikes, desert heat waves or sonic pulses.',
  find: {
    en: [
      'heat wobble', 'vibrato', 'heat wave', 'mirage', 'sound magic', 'drum pulse', 'sonic wave',
      'desert shimmer', 'courtyard drum', 'heat haze', 'acoustic ripple',
    ],
    zh: ['热浪', '颤音', '海市蜃楼', '声波魔法', '鼓声波动', '空气扭曲', '热雾'],
  },
  events: ['spell.cast', 'hit.heavy', 'land.heavy'],
  timing: 'once',
  duration: DUR,
  attack: 0.12,
  extent: 2.6,
  center: [0, 0.15],
  extentMax: 4.15,
  elemental: true,
  params: {
    bandCount: { default: 4, min: 2, max: 6, about: 'Number of concentric shimmering heat-wobble rings rolling outward; rounded to a whole number.' },
    wobbleDepth: { default: 1, min: 0.25, max: 2, about: 'Amplitude of the vibrato air tremor bending each expanding heat ring and mirage ribbon.' },
    bandSpeed: { default: 1, min: 0.6, max: 1.65, about: 'How rapidly the sonic heat bands roll outward across the courtyard.' },
    reach: { default: 1.65, min: 0.9, max: 2.35, about: 'Maximum outer radius of the rolling heat rings across the ground, in units.' },
    mirageHeight: { default: 1, min: 0.5, max: 1.7, about: 'How high the wavering mirage ribbons and heat motes rise above the flagstones.' },
    ribbonWidth: { default: 1, min: 0, max: 2, about: 'Thickness of the rising horizontal vibrato mirage bands; 0 for none.' },
    shimmerCount: { default: 22, min: 0, max: 52, about: 'Buoyant heat-shimmer motes lifting off the struck courtyard; 0 for none.' },
    dustCount: { default: 18, min: 0, max: 44, about: 'Courtyard dust specks kicked outward by the drumbeat; 0 for none.' },
  },
  variants: {
    sunbakedDrum: {
      about: 'A sun-baked Sabrah courtyard drumbeat sending amber heat bands, terracotta troughs and warm dust.',
      colors: ['#ff9c2e', '#943514', '#ffe878'],
      glow: 1.2,
      params: { bandCount: 5, wobbleDepth: 1.4, dustCount: 30 },
    },
    desertMirage: {
      about: 'A tall shimmering turquoise-and-gold oasis mirage trembling high above hot sand.',
      colors: ['#45e0d4', '#1d5e7a', '#fff0a6'],
      speed: 0.78,
      params: { mirageHeight: 1.55, wobbleDepth: 1.85, ribbonWidth: 1.65 },
    },
    gongTremor: {
      about: 'A wide, deep bronze gong resonance rolling slowly across the entire courtyard floor.',
      colors: ['#e8b642', '#5c3c12', '#fff7cc'],
      speed: 0.72,
      params: { reach: 2.2, bandCount: 6, bandSpeed: 0.7, dustCount: 36 },
    },
    sonicHaze: {
      about: 'A brisk violet-magenta arcane resonance pulse snapping outward with bright motes and no dust.',
      colors: ['#c44dff', '#42168a', '#ff80e8'],
      speed: 1.3,
      params: { bandSpeed: 1.5, dustCount: 0, shimmerCount: 44 },
    },
    reedWhisper: {
      about: 'A compact, gentle musical shiver with two soft rings and narrow mirage ribbons.',
      params: { reach: 1.0, bandCount: 2, wobbleDepth: 0.55, ribbonWidth: 0.65, dustCount: 8 },
    },
    coalHeat: {
      about: 'Slow rising amber heat distortion waves and glowing embers above a pulsing bed of hot coals.',
      colors: ['#ff5514', '#380902', '#ffcb5c'],
      speed: 0.72,
      glow: 1.15,
      params: {
        reach: 1.2,
        bandCount: 4,
        wobbleDepth: 1.3,
        bandSpeed: 0.65,
        mirageHeight: 1.5,
        ribbonWidth: 1.25,
        shimmerCount: 46,
        dustCount: 0,
      },
      parts: {
        shockRing: { off: true },
        drumskin: { colors: ['#ff3d00', '#290601', '#ffba3b'], stretch: [1.25, 0.48], brightness: 1.15 },
        heatBands: { colors: ['#ff5a0a', '#3b0b03', '#ff9d2e'], stretch: [1.25, 0.48], brightness: 0.85 },
        mirageArcs: { colors: ['#ff9c42', '#cc4414', '#ffe8b8'], offset: [0, -0.22], brightness: 0.82 },
        shimmerMotes: { colors: ['#ff7b14', '#ff3300', '#ffe680'], offset: [0, 0.15] },
      },
    },
    gaspRing: {
      about: 'A small ring of warm air ripples out from a sharp gasp and trails a faint curl of breath.',
      colors: ['#ffb88c', '#bb7060', '#fff3dc'],
      speed: 1.45,
      glow: 0.48,
      params: {
        reach: 1.05,
        bandCount: 2,
        bandSpeed: 1.4,
        wobbleDepth: 1.08,
        mirageHeight: 0.6,
        ribbonWidth: 0.72,
        shimmerCount: 0,
        dustCount: 0,
      },
      parts: {
        drumskin: { off: true },
        light: { off: true },
        shockRing: { off: true },
        heatBands: { offset: [0, 0.45], saturation: 0.28, brightness: 0.8 },
        mirageArcs: { offset: [0, -0.18], stretch: [0.66, 0.82], saturation: 0.2, brightness: 0.85 },
      },
    },
    roofHeat: {
      about: 'Three wavering bands of sunlit air rise from the roofline and fade as they climb.',
      colors: ['#cd793a', '#aa562e', '#f4b34e'],
      speed: 0.64,
      glow: 0.35,
      params: {
        reach: 2.2,
        bandSpeed: 0.72,
        wobbleDepth: 1.15,
        mirageHeight: 1.6,
        ribbonWidth: 1.1,
        shimmerCount: 0,
        dustCount: 0,
      },
      parts: {
        heatBands: { off: true },
        drumskin: { off: true },
        shockRing: { off: true },
        light: { off: true },
      },
    },
    oreStrike: {
      about: 'A pick strike kicks up stone dust as a tight pulse of heat ripples out from the ore.',
      colors: ['#ff7426', '#813328', '#ffdb82'],
      speed: 1.48,
      glow: 0.78,
      params: {
        reach: 1.35,
        bandCount: 2,
        bandSpeed: 1.55,
        wobbleDepth: 1.75,
        mirageHeight: 0.56,
        ribbonWidth: 0.75,
        shimmerCount: 10,
        dustCount: 40,
      },
      parts: {
        drumskin: { colors: ['#ffc04a', '#ff631a', '#fff9c5'], stretch: [0.7, 0.55], brightness: 1.35 },
        heatBands: { stretch: [1.2, 0.58] },
        shockRing: { stretch: [1.2, 0.58] },
        dustEddies: { colors: ['#ceb294', '#ffe3ad', '#83766c'], size: 2, brightness: 1.35 },
        mirageArcs: { offset: [0, -0.35], stretch: [0.96, 0.86], brightness: 0.85 },
        shimmerMotes: { colors: ['#ffe59a', '#ff9c32', '#ff6018'], stretch: [0.85, 1.15], offset: [0, 0.12] },
      },
    },
    darkHeatRipples: {
      about: 'Dark espresso-brown and smoldering amber heat ripples undulating horizontally across a roasting bean.',
      colors: ['#6b2d12', '#210b05', '#cf6e2b'],
      speed: 0.8,
      glow: 0.48,
      params: {
        reach: 1.48,
        bandCount: 6,
        wobbleDepth: 1.8,
        bandSpeed: 0.75,
        mirageHeight: 0.55,
        ribbonWidth: 1.85,
        shimmerCount: 24,
        dustCount: 0,
      },
      parts: {
        shockRing: { off: true },
        drumskin: { off: true },
        heatBands: { colors: ['#6b2d12', '#210b05', '#cf6e2b'], offset: [0, 0.36], stretch: [1.28, 0.96], brightness: 0.95 },
        mirageArcs: { colors: ['#59220d', '#1f0a04', '#d97832'], offset: [0, -0.52], stretch: [1.32, 1.08], brightness: 0.92 },
        shimmerMotes: { colors: ['#7d3616', '#2b0f06', '#de843c'], offset: [0, -0.05], brightness: 0.85 },
      },
    },
    micCough: {
      about: 'A short sharp cough burst that warps a tight column of pale air around a microphone, with no floor ripple or dust.',
      colors: ['#8fe2ff', '#4f8fb8', '#f4fcff'],
      speed: 1.3,
      glow: 1.05,
      params: {
        reach: 1.15,
        bandCount: 2,
        bandSpeed: 1.15,
        wobbleDepth: 2,
        mirageHeight: 0.72,
        ribbonWidth: 2,
        shimmerCount: 0,
        dustCount: 0,
      },
      parts: {
        heatBands: { off: true },
        drumskin: { off: true },
        dustEddies: { off: true },
        shimmerMotes: { off: true },
        light: { off: true },
        shockRing: {
          offset: [0, 0.9], stretch: [0.64, 0.7], speed: 0.82,
          colors: ['#c8efff', '#7fb4d6', '#ffffff'], brightness: 1.15,
        },
        mirageArcs: {
          offset: [0, 0.1], stretch: [0.72, 1], speed: 0.9,
          colors: ['#b8ecff', '#5c93b8', '#ffffff'], brightness: 1.2,
        },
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
