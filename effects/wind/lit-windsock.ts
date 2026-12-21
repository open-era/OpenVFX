import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { windsock, windsockHalo } from '../../shapes/lit-windsock.ts';

type Params =
  | 'poleHeight' | 'length' | 'width' | 'gust' | 'flutterFreq' | 'stripes'
  | 'stiffness' | 'translucency' | 'glowSize' | 'motes';

/** Shared builder for the full and the calm reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const chunk = Math.sqrt(fx.look.chunk);
  const k = Math.sqrt(fx.intensity);
  const cycles = Math.max(1, Math.round(p.flutterFreq));
  const bands = Math.max(1, Math.round(p.stripes));
  const H = p.poleHeight * k;
  const L = p.length * k;
  const mouthR = p.width * 0.5 * k;
  const amp = p.gust * k * (calm ? 0.32 : 1);
  const taper = 0.52;
  // A softer mast lets the tail sag more, but never down through the ground.
  const nomSag = (1 - p.stiffness) * 0.55 * L;
  const sag = Math.min(nomSag, Math.max(0, H - mouthR - amp * 1.05 - 0.12));
  const V = Math.max(sag + amp + taper * mouthR, amp + mouthR);
  const Hq = Math.max(V / 0.95, V + 0.4 * mouthR) + 0.006;
  const halfW = L / 1.5;
  const mouthX = 0.03 * k;
  const quadX = mouthX + 0.76 * halfW;
  const sockX = mouthX + L * 0.46;
  const sockY = H - sag * 0.35;
  const breath = (u: number): number => 0.5 + 0.5 * (calm ? 0 : Math.sin(TAU * u + 0.6));
  const closeSize = keys([0, 1], [0.55, 1], [0.88, 0]);

  // ---- 1. Warm halo behind the lit sock: a soft glow in soft themes, a modest crisp disc in flat themes.
  const haloR = Math.max(mouthR * 2.3, L * 0.58) * p.glowSize * Math.sqrt(Math.max(0.1, p.translucency));
  const haloAt = (u: number): number => haloR * (0.93 + 0.07 * breath(u));
  if (soft) {
    fx.shape(windsockHalo, {
      name: 'glow', pos: [sockX, sockY + 0.02],
      size: haloAt,
      color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => clamp01((0.5 + 0.34 * p.translucency) * (0.8 + 0.2 * p.glowSize) * (0.88 + 0.12 * breath(u))),
      p: { radius: 1, power: 1.6 },
      close: { size: closeSize },
    });
  } else {
    fx.shape(windsockHalo, {
      name: 'glow', pos: [sockX, sockY + 0.02],
      size: (u) => (Math.max(mouthR * 1.9, L * 0.3) * p.glowSize * (0.94 + 0.06 * breath(u))) / 0.68,
      color: 'secondary', glow: 0.2,
      p: { radius: 1, power: 2 },
      close: { size: closeSize },
    });
  }

  // ---- 2. Pool of light spilled on the ground beneath the mast and sock.
  const spillX = mouthX + L * 0.42;
  const spillR = Math.max(0.45, L * 0.4) * p.glowSize * (0.85 + 0.15 * Math.min(1.4, p.translucency));
  const spillW = spillR * 1.25;
  const spillH = spillR * 0.6;
  if (soft) {
    fx.shape(windsockHalo, {
      name: 'spill', space: 'ground', pos: [spillX, 0.02],
      size: [(u) => spillW * (0.94 + 0.06 * breath(u)), (u) => spillH * (0.94 + 0.06 * breath(u))],
      color: 'secondary', color2: 'primary', glow: 0.9,
      alpha: (u) => clamp01((0.34 + 0.22 * p.translucency) * (0.78 + 0.22 * p.glowSize) * (0.9 + 0.1 * breath(u))),
      p: { radius: 1, power: 1.8 },
      close: { size: closeSize },
    });
  } else {
    fx.shape(windsockHalo, {
      name: 'spill', space: 'ground', pos: [spillX, 0.02],
      size: [(u) => (spillW * 0.78 * (0.94 + 0.06 * breath(u))) / 0.68, (u) => (spillH * 0.78 * (0.94 + 0.06 * breath(u))) / 0.68],
      color: 'secondary', glow: 0.2,
      p: { radius: 1, power: 2 },
      close: { size: closeSize },
    });
    fx.shape(windsockHalo, {
      name: 'spill', space: 'ground', pos: [spillX, 0.02],
      size: [(u) => (spillW * 0.6 * (0.94 + 0.06 * breath(u))) / 0.68, (u) => (spillH * 0.6 * (0.94 + 0.06 * breath(u))) / 0.68],
      color: 'primary', glow: 0.2,
      p: { radius: 1, power: 2 },
      close: { size: closeSize },
    });
  }

  // ---- 3. The slim mast the sock hangs from, dark at the foot and lit near the collar.
  const poleW = (soft ? 0.085 : 0.1 * Math.sqrt(fx.look.chunk)) * (0.74 + 0.36 * Math.min(1.4, p.width / 0.62));
  fx.ribbon({
    name: 'pole',
    path: (s) => [0, s * H],
    width: (u) => poleW * (0.92 + 0.08 * breath(u)),
    taper: (s) => 1.08 - 0.26 * s,
    color: ['secondary', 'primary', 'core'],
    glow: soft ? 0.8 : 0.12,
    segments: 10,
    close: { size: closeSize, alpha: closeSize },
  });

  // ---- 4. The lit windsock itself: a banded cone swaying and rippling out toward its open tail.
  fx.shape(windsock, {
    name: 'windsock',
    pos: [quadX, H],
    size: [halfW, Hq],
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.72 : 0.14,
    alpha: 1,
    p: {
      thick: mouthR / Hq,
      taper,
      sag: sag / Hq,
      amp: amp / Hq,
      phase: (u) => TAU * cycles * u,
      freq: 4.2,
      stripes: bands,
      lit: p.translucency,
    },
    close: { size: closeSize },
  });

  // ---- 5. Warm lit motes drifting downwind off the glowing fabric.
  const rate = p.motes * fx.intensity;
  if (rate > 0.01) {
    fx.sprites({
      name: 'motes', sprite: 'mote', rate,
      life: [0.5, 1],
      from: { shape: 'box', w: L * 0.7, h: Math.max(0.24, mouthR * 1.7 + amp * 0.9), at: [mouthX + L * 0.46, sockY] },
      dir: 0.14, spread: 0.4, speed: [0.32, 0.95],
      drag: 0.55, gravity: -0.5,
      wobble: { amp: calm ? 0.02 : 0.06, freq: 2 },
      size: [0.055 / chunk, 0.1 / chunk],
      sizeOver: keys([0, 0.22], [0.22, 1], [0.75, 0.78], [1, 0.18]),
      alphaOver: fade(0.12, 0.38),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.22,
      close: { size: keys([0, 1], [0.5, 0]) },
    });
  }

  // ---- 6. Warm point light breathing gently with the glow.
  fx.light({
    name: 'glow',
    pos: [sockX, sockY - 0.04],
    color: 'primary',
    radius: Math.max(1.7, L * 1.35) * (0.72 + 0.42 * p.glowSize) * (0.55 + 0.45 * p.translucency),
    intensity: (u) => clamp01((0.42 + 0.36 * p.translucency) * (0.82 + 0.18 * breath(u)) * (0.66 + 0.34 * p.glowSize)) * k,
  });

  fx.sound('wind', { loop: true, volume: Math.min(0.75, 0.24 + 0.38 * p.gust + 0.1 * p.translucency) });
}

export default defineEffect({
  id: 'wind.lit-windsock',
  title: 'Lit windsock',
  category: 'wind',
  kind: 'strips',
  objects: ['pole', 'windsock'],
  elemental: true,
  use: 'Place the origin at the foot of an airfield mast to show a lit orange windsock streaming and swaying in the breeze; stop it when the wind drops.',
  find: {
    en: ['lit orange windsock swaying', 'lit orange windsock', 'windsock swaying', 'glowing windsock', 'lit windsock', 'wind sock', 'wind cone', 'airfield windsock', 'orange windsock'],
    zh: ['发光橙色风向袋摇摆', '发光风向袋', '橙色风向袋', '风向袋随风摇摆', '风袋', '机场风向袋'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: 2,
  release: 0.7,
  extent: 1.95,
  extentMax: 4.65,
  center: [1.0, 1.42],
  params: {
    poleHeight: { default: 2.3, min: 1.4, max: 3.6, about: 'Height of the mast in units, from the ground to the windsock mouth.' },
    length: { default: 2, min: 1, max: 2.8, about: 'Length of the windsock from its mouth on the mast to the open tail, in units.' },
    width: { default: 0.62, min: 0.34, max: 0.84, about: 'Diameter of the windsock mouth in units; the tail tapers to about half of it.' },
    gust: { default: 0.3, min: 0.06, max: 0.62, about: 'How far the tail swings up and down in the gust, in units.' },
    flutterFreq: { default: 2, min: 1, max: 4, about: 'Flutter undulations the windsock makes each cycle, rounded to a whole number.' },
    stripes: { default: 5, min: 3, max: 7, about: 'Number of alternating fabric bands along the sock, rounded to a whole number.' },
    stiffness: { default: 0.65, min: 0.25, max: 1, about: 'How stiffly the wind holds the sock out: 0.25 droops deeply, 1 streams level.' },
    translucency: { default: 1, min: 0.4, max: 1.3, about: 'How brightly the lit fabric glows through, from a dim ember to a brilliant lamp.' },
    glowSize: { default: 1, min: 0.45, max: 1.3, about: 'Reach of the warm halo around the sock and the pool of light on the ground.' },
    motes: { default: 8, min: 0, max: 26, about: 'Glowing motes drifting off the lit fabric each second; 0 for none.' },
  },
  variants: {
    amber: {
      about: 'A warm sodium-amber airfield lamp: deep orange fabric with a wide glow and more drifting sparks.',
      colors: ['#ff8a1f', '#c2430b', '#ffe6b0'],
      params: { translucency: 1.22, glowSize: 1.2, motes: 14, gust: 0.26 },
      speed: 0.85,
      volume: 0.9,
    },
    gale: {
      about: 'A hard gusting gale: the sock whips and flutters fast in a strong sway with a stream of flying sparks.',
      params: { gust: 0.6, flutterFreq: 4, stiffness: 0.28, motes: 22, glowSize: 0.9 },
      speed: 1.35,
      wind: 3,
    },
    calm: {
      about: 'A gentler still evening: a soft dim glow, a wide gentle sway and only a few slow motes.',
      params: { gust: 0.1, flutterFreq: 1, stiffness: 0.88, translucency: 0.7, glowSize: 0.75, motes: 4 },
      speed: 0.65,
    },
    beacon: {
      about: 'A tall beacon mast for a windswept outpost: broad orange bands, a huge brilliant halo and no motes.',
      params: { poleHeight: 3.2, length: 1.6, width: 0.72, stripes: 3, gust: 0.18, translucency: 1.28, glowSize: 1.28, motes: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
