import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { soulWisp } from '../../shapes/soul-wisp.ts';

type Params = 'rise' | 'sway' | 'swayCycles' | 'wispSize' | 'tail' | 'flicker' | 'motes' | 'ringSize';

const UP = Math.PI / 2;
// Margin multiplier on the floor ring quad so its soft bloom fades to zero before the quad border.
const ROOM = 1.2;

/** Both normal and reduced-motion versions share one builder so they stay in step. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const ws = fx.p.wispSize * (0.86 + 0.14 * k);
  const riseH = calm ? fx.p.rise * 0.78 : fx.p.rise;
  const riseScale = riseH / 2;
  const swayAmp = calm ? 0 : fx.p.sway;
  const cycles = fx.p.swayCycles;
  const flicker = calm ? fx.p.flicker * 0.15 : fx.p.flicker;
  const tailLen = fx.p.tail;
  const sign = fx.rand.sign();

  // Gentle buoyant climb: lifts softly off the floor, sways smoothly upward, eases into the stretch-and-fade at top.
  const riseCurve = (u: number): number => 0.58 * ease.inOut(u) + 0.42 * ease.out(u);
  const swayEnv = (u: number): number => ease.out(clamp01(u / 0.16)) * (1 - 0.3 * ease.in(clamp01((u - 0.72) / 0.28)));
  const posAt = (u: number): Vec2 => [
    sign * swayAmp * swayEnv(u) * Math.sin(u * cycles * TAU),
    0.2 + riseH * riseCurve(u),
  ];
  // Subtle tail curve lagging opposite horizontal sway velocity.
  const leanAt = (u: number): number => {
    const dt = 0.025;
    const dx = (posAt(Math.min(1, u + dt))[0] - posAt(Math.max(0, u - dt))[0]) / (2 * dt);
    return Math.max(-0.24, Math.min(0.24, -dx * 0.085));
  };

  // ---- Faint ring lying on the floor where the spirit departed.
  // Painted in secondary + primary (without hot core) so it stays quieter than the pale wisp lifting off it.
  const ringHalf = 0.66 * fx.p.ringSize * ROOM;
  if (flat) {
    // Pixel themes need enough band width to clear solidRing's 1.5-pixel cut-off while staying slender.
    const band = pix ? 0.2 : 0.125 * Math.sqrt(fx.look.chunk);
    fx.shape(solidRing, {
      name: 'floorRing', space: 'ground', at: 0, dur: 0.92, size: ringHalf, color: 'secondary', color2: 'primary', glow: 0,
      p: {
        radius: ramp(0.28 / ROOM, 0.84 / ROOM, ease.outCubic),
        width: keys([0, band * 0.75 / ROOM], [0.14, band / ROOM], [0.58, band * 0.85 / ROOM], [0.76, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'floorRing', space: 'ground', at: 0, dur: 0.98, size: ringHalf, color: 'primary', color2: 'secondary', glow: 0.65,
      alpha: keys([0, 0], [0.14, 0.48], [0.58, 0.28], [0.95, 0], [1, 0]),
      p: {
        radius: ramp(0.28 / ROOM, 0.84 / ROOM, ease.outCubic),
        width: ramp(0.1 / ROOM, 0.035 / ROOM, ease.out),
        bloom: 0.65,
      },
    });
  }

  // ---- Soft aura halo behind the wisp on glowing themes.
  const haloAlpha = keys([0, 0], [0.14, 0.4], [0.68, 0.28], [0.96, 0], [1, 0]);
  if (soft) {
    fx.shape(glow, {
      name: 'halo', at: 0.02, dur: 1.15, pos: posAt,
      size: [
        (u) => 0.68 * ws * keys([0, 0.3], [0.14, 1], [0.68, 0.95], [0.94, 0.2], [1, 0])(u),
        (u) => 0.82 * ws * keys([0, 0.3], [0.14, 1], [0.84, 1.3], [0.96, 0.2], [1, 0])(u),
      ],
      color: 'primary', color2: 'core', glow: 1, alpha: haloAlpha,
      p: { radius: 0.92, power: 2.1 },
    });
  }

  // ---- Delicate wispy tail ribbon flowing seamlessly from the teardrop's lower tip along its swaying wake.
  const tailSpan = 0.12 + 0.12 * tailLen;
  const tailWidthCurve = keys([0, 0], [0.16, 0.82], [0.3, 1], [0.62, 0.72], [0.82, 0], [1, 0]);
  const tailBaseW = flat ? 0.085 : 0.125;
  fx.ribbon({
    name: 'tail', at: 0.06, dur: 1.04, segments: 20,
    path: (s, u) => {
      // Map ribbon u into the wisp's timeline so s = 1 anchors right at the teardrop's lower tip.
      const wispU = clamp01((0.06 + u * 1.04 - 0.02) / 1.15);
      const span = tailSpan * keys([0, 0.2], [0.22, 1], [0.66, 0.95], [0.84, 0.12], [1, 0.1])(u);
      const t = Math.max(0, wispU - (1 - s) * span);
      const p = posAt(t);
      const tipX = leanAt(t) * 0.42 * ws * s;
      const flutter = calm ? 0 : Math.sin((u * 9 - s * 4.5) * Math.PI) * 0.025 * (1 - s) * flicker;
      return [p[0] + tipX + flutter, p[1] - 0.28 * ws];
    },
    head: 1,
    tail: keys([0, 0.72], [0.18, 0], [0.66, 0], [0.84, 0.96], [1, 1]),
    width: (u) => tailBaseW * ws * Math.min(tailLen, 1.6) * tailWidthCurve(u),
    taper: (s) => ease.in(s) * (1 - 0.32 * s * s),
    color: ['secondary', 'secondary', 'primary'],
    alpha: flat ? keys([0, 1], [0.81, 1], [0.83, 0]) : keys([0, 0], [0.14, 0.62], [0.64, 0.48], [0.84, 0], [1, 0]),
    glow: 0.55,
  });

  // ---- The hero teardrop wisp: lifts, sways, flickers along its edge, then stretches thin and fades at the top.
  const wispW = keys([0, 0.22], [0.13, 1], [0.68, 0.96], [0.86, 0.36], [0.95, 0.08], [0.98, 0], [1, 0]);
  const wispH = keys([0, 0.28], [0.13, 1], [0.66, 1.02], [0.86, 1.38], [0.95, 0.42], [0.98, 0], [1, 0]);
  const dissolve = keys([0, 0], [0.68, 0], [0.96, 1], [1, 1]);
  fx.shape(soulWisp, {
    name: 'wisp', at: 0.02, dur: 1.15, pos: posAt,
    size: [
      (u) => 0.54 * ws * wispW(u),
      (u) => 0.7 * ws * wispH(u),
    ],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.85,
    alpha: flat ? keys([0, 1], [0.95, 1], [0.97, 0]) : keys([0, 0], [0.11, 0.96], [0.74, 0.92], [0.97, 0], [1, 0]),
    p: {
      radius: 0.42,
      tail: 0.56 + 0.16 * Math.min(tailLen, 1.5),
      lean: leanAt,
      flicker,
      flickerRate: calm ? 1.5 : 6.2,
      dissolve,
      bloom: 0.95,
    },
  });

  // ---- Two or three pale motes trailing behind the wisp on real upward buoyancy (negative gravity).
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.1, emit: 0.44, count: fx.p.motes * fx.intensity,
    life: [0.42, 0.56],
    from: { shape: 'box', w: 0.34, h: 0.55 * riseScale, at: [0, 0.55 * riseScale] },
    dir: UP, spread: 0.35,
    speed: [1.05 * riseScale, 1.55 * riseScale],
    gravity: -2.15 * riseScale,
    drag: 0.28,
    wobble: { amp: calm ? 0.02 : Math.max(0.08, swayAmp * 0.45), freq: 1.5 },
    size: [0.08, 0.125],
    sizeOver: keys([0, 0.18], [0.16, 1], [0.72, 0.72], [1, 0]),
    alphaOver: fade(0.08, 0.32),
    color: ['core', 'primary', 'secondary'],
    glow: 0.95,
  });

  // ---- Quiet ethereal light accompanying the spirit's departure.
  fx.light({
    name: 'light', pos: [0, 0.45 * riseH], color: 'primary', dur: 1.12,
    intensity: keys([0, 0], [0.18, 0.85], [0.68, 0.58], [0.96, 0], [1, 0]),
    radius: 2.2 + 0.5 * riseH,
  });

  // Quiet, slow departure chime and a soft dissolve whisper at the top.
  fx.sound('rise', { volume: 0.45, pitch: 0.9 });
  fx.sound('sparkle', { at: 0.78, volume: 0.22, pitch: 1.15 });
}

export default defineEffect({
  id: 'death.soul-rise',
  title: 'Soul leaves body',
  category: 'death',
  kind: 'vapour',
  objects: [],
  use: 'A defeated enemy or fallen character gives up its spirit: play at the body on the floor as a quiet teardrop wisp sways upward and fades.',
  find: {
    en: ['soul rise', 'spirit leaves body', 'ghost wisp', 'enemy death spirit', 'soul departure', 'wisp ascend', 'gentle death'],
    zh: ['灵魂升起', '灵魂离体', '幽灵飘起', '死亡灵魂', '亡魂升空'],
  },
  events: ['death.enemy', 'player.death'],
  timing: 'once',
  duration: 1.2,
  extent: 2.1,
  center: [0, 1.2],
  extentMax: 4.5,
  elemental: true,
  params: {
    rise: { default: 2, min: 0.9, max: 3.4, about: 'How high the spirit climbs above the floor, in units.' },
    sway: { default: 0.36, min: 0, max: 0.75, about: 'How far the wisp drifts left and right as it climbs, in units; 0 rises straight up.' },
    swayCycles: { default: 1.25, min: 0.5, max: 2.5, about: 'How many left-right waves the spirit weaves along its climb.' },
    wispSize: { default: 1, min: 0.55, max: 1.6, about: 'Size multiplier for the teardrop wisp body.' },
    tail: { default: 1, min: 0, max: 2, about: 'Length and fullness of the wispy tail trailing behind the spirit; 0 hides the tail.' },
    flicker: { default: 1, min: 0, max: 2.2, about: 'How strongly the wisp edge ripples and flickers as it rises; 0 keeps a smooth silhouette.' },
    motes: { default: 3, min: 0, max: 14, about: 'Number of small pale motes trailing behind the ascending spirit; 0 for none.' },
    ringSize: { default: 1, min: 0.4, max: 1.8, about: 'Radius multiplier for the faint ring left on the floor where the spirit began.' },
  },
  variants: {
    spectral: {
      about: 'A ghostly cyan spirit with a wide swaying weave, long trailing tail, flickering edge and extra motes.',
      colors: ['#8ef2ff', '#3a7bd5', '#e8fdff'],
      params: { sway: 0.58, swayCycles: 1.75, tail: 1.6, flicker: 1.6, motes: 6 },
    },
    ember: {
      about: 'A warm golden-amber soul climbing tall and nearly straight with a wide ring and drifting ember motes.',
      colors: ['#ffbe4f', '#e05a1e', '#fff4c2'],
      params: { rise: 3, sway: 0.1, wispSize: 1.25, motes: 10, ringSize: 1.4 },
    },
    wraith: {
      about: 'A slow, heavy violet spirit with a large flickering silhouette, long tail and no floor ring.',
      colors: ['#b347ff', '#4a0e78', '#ff66b2'],
      speed: 0.72,
      params: { wispSize: 1.45, flicker: 2, tail: 1.8, sway: 0.48, motes: 7 },
      parts: { floorRing: { off: true } },
    },
    faint: {
      about: 'A quiet, subdued misty-slate departure for minor foes: short climb, petite wisp, slim tail and soft glow.',
      colors: ['#60aeb8', '#2e6478', '#d8f4f8'],
      blend: 'normal',
      volume: 0.55,
      params: { rise: 1.25, wispSize: 0.9, sway: 0.14, tail: 0.78, flicker: 0.3, motes: 2, ringSize: 1.05 },
    },
    clothVapour: {
      about: 'A faint curl of pale vapour drifts up from warm cloth and thins away.',
      colors: ['#697579', '#849092', '#626e71', '#505b5e'],
      blend: 'normal',
      speed: 0.6,
      glow: 0,
      volume: 0,
      params: { rise: 2.3, sway: 0.29, swayCycles: 1.65, wispSize: 1.4, tail: 2, flicker: 1.9, motes: 0 },
      parts: { floorRing: { off: true }, light: { off: true }, halo: { size: 1.6 }, tail: { size: 2 } },
    },
    threadFlame: {
      about: 'A pale, flickering flame climbs straight up a fine luminous thread.',
      colors: ['#ffc979', '#a35b30', '#ffebb9', '#fffbe4'],
      blend: 'normal',
      speed: 0.82,
      glow: 0.52,
      params: { rise: 3.1, sway: 0, wispSize: 1.22, tail: 2, flicker: 1.8, motes: 0 },
      parts: { floorRing: { off: true }, light: { off: true } },
    },
    gildedMist: {
      about: 'A swaying cloud of golden mist turns violet as it rises and thins away.',
      colors: ['#a34bf4', '#762cfd', '#ffbc21', '#ffbc21'],
      blend: 'normal',
      speed: 0.62,
      glow: 0.38,
      volume: 0,
      params: { rise: 2.1, sway: 0.53, swayCycles: 1.7, wispSize: 1.35, motes: 12 },
      parts: {
        floorRing: { off: true }, light: { off: true }, tail: { off: true }, wisp: { off: true },
        halo: { size: 1.3, colors: ['#a044ff', '#8837dc', '#c06fe9', '#bb64ff'] },
        motes: { size: 10 },
      },
    },
    ascend: {
      about: 'A serene, tall ascension rising straight up in pale gold and sky light with a wide ring and trailing motes.',
      colors: ['#fff2a6', '#74c7ff', '#ffffff'],
      speed: 0.8,
      params: { rise: 3.2, sway: 0, wispSize: 1.3, tail: 1.5, motes: 9, ringSize: 1.5 },
    },
    thermalGhost: {
      about: 'A smooth heat-map silhouette in white-hot, red-orange and violet slides sideways away from the body and fades out intact.',
      colors: ['#ff3d1a', '#4a2ed6', '#fff4a3'],
      blend: 'normal',
      glow: 0.2,
      speed: 0.68,
      params: { rise: 0.9, sway: 0.75, swayCycles: 0.5, wispSize: 1.42, tail: 0, flicker: 0, motes: 0, ringSize: 1 },
      parts: {
        tail: { off: true },
        motes: { off: true },
        light: { off: true },
        halo: { offset: [0.35, 0], opacity: 0.45 },
        wisp: { offset: [0.35, 0] },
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
