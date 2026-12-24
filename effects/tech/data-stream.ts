import { clamp01, defineEffect, ease, fade, fall, keys, pulse } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { dataGlyphs } from '../../shapes/data-stream.ts';

type Params = 'density' | 'speed' | 'glyphSize' | 'area' | 'tail' | 'flicker' | 'pauses' | 'packets';

// 3 seconds: matches the brief and divides cleanly into whole frames in toon (45 at 15 fps) and pixel (36 at 12 fps).
const PERIOD = 3;
const RELEASE = 0.6;
const DOWN = -Math.PI / 2;
// Drag and matching downward gravity keep packets falling at steady speed while obeying Styling.gravity, wind and floor.
const DRAG = 4;

/** Shared builder for normal and reduced-motion (`calm`) playback. */
function make(fx: Fx<Params>, calm: boolean): void {
  const half = fx.p.area * 0.5;
  const density = fx.p.density;
  const speed = calm ? 0 : Math.max(1, Math.round(fx.p.speed));
  const glyph = fx.p.glyphSize;
  const tail = fx.p.tail;
  const flicker = calm ? 0 : Math.round(fx.p.flicker);
  const pauses = calm ? 0 : fx.p.pauses;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Shared column/row grid so backStream, columns and accents sit in clean, non-overlapping vertical channels.
  const baseCell = (pix ? 0.44 : flat ? 0.38 : 0.32) * glyph;
  const cols = Math.max(4, Math.min(24, Math.round(fx.p.area / (baseCell * 1.04))));
  const rows = Math.max(6, Math.min(28, Math.round(fx.p.area / (baseCell * 0.88))));

  // Snappy top-to-bottom drain on stop(), finishing cleanly before the end of release so stepped themes show no specks.
  const closeGlyphs = {
    p: { wipe: keys([0, 1], [0.58, 0], [1, 0]) },
    alpha: keys([0, 1], [0.6, 1], [0.7, 0], [1, 0]),
  };
  const closeMarks = {
    size: keys([0, 1], [0.35, 0], [1, 0]),
    alpha: keys([0, 1], [0.38, 1], [0.46, 0], [1, 0]),
  };

  // ---- 1. Subtle cyber monitor haze behind the falling columns (soft themes only).
  if (soft) {
    const breathe = pulse(1);
    fx.shape(glow, {
      name: 'glow', size: half * 1.02, color: 'secondary', color2: 'primary', glow: 0.7,
      alpha: (u) => (0.09 + 0.04 * breathe(u)) * (0.65 + 0.35 * density),
      p: { radius: 0.92, power: 2.0 },
      close: { alpha: fall(0, ease.out) },
    });
  }

  // ---- 2. Deeper background stream columns (25% of lanes: smaller, slower, secondary -> primary).
  fx.shape(dataGlyphs, {
    name: 'backStream', size: half, color: 'secondary', color2: 'primary', color3: 'core',
    alpha: flat ? 1 : 0.86,
    glow: flat ? 0 : 0.65,
    p: {
      cols, rows,
      density,
      speed: calm ? 0 : Math.max(1, Math.round(speed * 0.5)),
      tail: Math.min(0.92, tail * 1.08),
      flick: calm ? 0 : Math.max(0, Math.round(flicker * 0.5)),
      pause: pauses * 0.65,
      laneMin: 0.45,
      laneMax: 0.72,
      glyphScale: flat ? 0.84 : 0.8,
      solid: flat ? 1 : 0,
      wipe: 1,
    },
    close: closeGlyphs,
  });

  // ---- 3. Main foreground glyph columns (50% of lanes: crisp primary tails with bright core heads).
  fx.shape(dataGlyphs, {
    name: 'columns', size: half, color: 'primary', color2: 'secondary', color3: 'core',
    alpha: 1,
    glow: flat ? 0 : 0.9,
    p: {
      cols, rows,
      density,
      speed,
      tail,
      flick: flicker,
      pause: pauses,
      laneMin: 0,
      laneMax: 0.45,
      glyphScale: 0.96,
      solid: flat ? 1 : 0,
      wipe: 1,
    },
    close: closeGlyphs,
  });

  // ---- 4. Highlighted accent data columns (25% of lanes: priority streams in accent colour with bright heads).
  fx.shape(dataGlyphs, {
    name: 'accents', size: half, color: 'accent', color2: 'secondary', color3: 'core',
    alpha: 1,
    glow: flat ? 0 : 0.95,
    p: {
      cols, rows,
      density,
      speed,
      tail: Math.max(0.22, tail * 0.92),
      flick: flicker,
      pause: pauses,
      laneMin: 0.72,
      laneMax: 1,
      glyphScale: 0.96,
      solid: flat ? 1 : 0,
      wipe: 1,
    },
    close: closeGlyphs,
  });

  // ---- 5 & 6. Falling data packets and binary bits obeying real gravity, wind, and floor.
  const clipField = (p: Particle): void => {
    const outX = Math.abs(p.x) - half * 0.92;
    const outY = Math.abs(p.y) - half * 0.92;
    const out = Math.max(outX, outY);
    if (flat) {
      if (out > 0) {
        p.size = 0;
        p.alpha = 0;
      }
    } else if (out > -0.25) {
      p.alpha *= clamp01((0.05 - out) / 0.3);
    }
  };

  const packetRate = fx.p.packets * (0.45 + 0.55 * density) * fx.intensity;
  if (fx.p.packets > 0 && packetRate > 0) {
    // Packet lives divide PERIOD (3 s) exactly so baked loops close without a seam.
    const fallSpd = calm ? half * 0.35 : half * (0.65 + 0.32 * speed);
    const packetSize = (flat ? 0.052 : 0.078) * Math.sqrt(glyph);
    fx.sprites({
      name: 'packets', sprite: 'mote', rate: packetRate * 0.55, life: 1,
      from: { shape: 'box', w: fx.p.area * 0.84, h: fx.p.area * 0.35, at: [0, half * 0.65] },
      dir: DOWN, spread: 0.04, speed: [fallSpd * 0.85, fallSpd * 1.15],
      drag: DRAG, gravity: fallSpd * DRAG,
      size: [packetSize * 0.8, packetSize * 1.25],
      sizeOver: flat ? keys([0, 0.45], [0.16, 1], [0.78, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.5], [0.15, 1], [0.82, 0.7], [1, 0]),
      alpha: 1,
      alphaOver: flat ? keys([0, 1], [0.92, 1], [0.97, 0], [1, 0]) : fade(0.12, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.95,
      each: clipField,
      close: closeMarks,
    });

    const bitSpd = calm ? half * 0.28 : half * (0.85 + 0.38 * speed);
    const bitSize = (flat ? 0.048 : 0.056) * Math.sqrt(glyph);
    fx.sprites({
      name: 'bits', sprite: 'spark', rate: packetRate * 0.75, life: 0.75,
      from: { shape: 'box', w: fx.p.area * 0.86, h: fx.p.area * 0.55, at: [0, half * 0.42] },
      dir: DOWN, spread: 0.05, speed: [bitSpd * 0.8, bitSpd * 1.2],
      drag: DRAG, gravity: bitSpd * DRAG,
      size: [bitSize * 0.8, bitSize * 1.2],
      aspect: flat ? [1.3, 1.8] : [2.2, 3.6],
      sizeOver: flat ? keys([0, 0.45], [0.15, 1], [0.76, 0.8], [0.94, 0], [1, 0]) : fall(0.35),
      alpha: 1,
      alphaOver: flat ? keys([0, 1], [0.92, 1], [0.97, 0], [1, 0]) : fade(0.1, 0.35),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.85,
      each: clipField,
      close: closeMarks,
    });
  }

  // ---- 7. Ambient digital glow light & quiet looping cyber hum.
  fx.light({
    name: 'light', color: 'primary',
    intensity: (u) => 0.65 + 0.2 * pulse(1)(u),
    radius: half * 1.9,
    close: { alpha: fall(0) },
  });

  fx.sound('portal', { loop: true, volume: 0.24, pitch: 1.75 });
  fx.sound('sweep', { when: 'stop', volume: 0.28, pitch: 1.35 });
}

export default defineEffect({
  id: 'tech.data-stream',
  title: 'Data stream',
  category: 'tech',
  kind: 'glyph',
  objects: [],
  use: 'Ordered columns of falling digital glyphs with bright heads and fading tails for a hacking terminal, cyber realm or computer world; play over the area and stop when the feed closes.',
  find: {
    en: ['data stream', 'matrix rain', 'code rain', 'digital rain', 'cyber stream', 'hacking screen', 'falling glyphs', 'terminal code'],
    zh: ['数据流', '代码雨', '数字雨', '黑客屏幕', '赛博字符流', '终端代码'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.65,
  // At max area 7.2 (half-size 3.6), glyphs and clipped falling packets stay within 3.9 units.
  extentMax: 3.9,
  elemental: true,
  params: {
    density: { default: 0.72, min: 0.25, max: 1, about: 'Share of glyph columns active across the area: 0.25 is sparse, 1 fills the grid.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole-cycle fall speed per 3 s loop; rounded to a whole number so the loop never jumps.' },
    glyphSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of each falling character glyph; larger glyphs make fewer, bolder columns.' },
    area: { default: 4.8, min: 2.4, max: 7.2, about: 'Width and height of the data stream field in units.' },
    tail: { default: 0.58, min: 0.22, max: 0.88, about: 'Length of each column tail behind its bright head, as a share of the field height.' },
    flicker: { default: 6, min: 0, max: 12, about: 'How many times each glyph flicks to a new character per 3 s loop; 0 holds characters still. Rounded to a whole number.' },
    pauses: { default: 0.85, min: 0, max: 1, about: 'How strongly a subset of columns pauses mid-fall before restarting; 0 falls steadily.' },
    packets: { default: 10, min: 0, max: 24, about: 'Bright falling data packets and signal bits drifting through the columns per second; 0 for none.' },
  },
  variants: {
    matrix: {
      about: 'Classic phosphor-green code rain: dense emerald columns with bright pale heads and long trailing tails.',
      colors: ['#26e86b', '#0a6e34', '#9effb8'],
      params: { density: 0.9, tail: 0.76, flicker: 8 },
    },
    breach: {
      about: 'A crimson intrusion alert: fast, dense red-and-amber hacking columns surging with heavy packet traffic.',
      colors: ['#ff3b3b', '#8f1024', '#ffb833'],
      params: { speed: 4, density: 0.95, packets: 20, pauses: 0.2 },
    },
    sparse: {
      about: 'A quiet idle mainframe: slow, sparse oversized glyphs with long pauses and no loose packets.',
      speed: 0.75,
      params: { density: 0.35, speed: 1, glyphSize: 1.35, pauses: 1, packets: 0 },
      parts: { accents: { off: true } },
    },
    holo: {
      about: 'A glowing cyan-violet holographic projection with fine dense glyphs and brisk character flicker.',
      colors: ['#00a8e8', '#522bff', '#e01ec4'],
      params: { density: 0.9, glyphSize: 0.8, flicker: 12, tail: 0.68, packets: 16 },
    },
    amber: {
      about: 'A retro amber CRT console feed: warm gold-orange columns scrolling smoothly without pauses.',
      colors: ['#ffb020', '#8c4a08', '#ffe38a'],
      params: { speed: 2, pauses: 0, glyphSize: 1.2, tail: 0.68 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
