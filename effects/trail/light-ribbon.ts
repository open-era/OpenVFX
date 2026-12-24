import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'length' | 'width' | 'waviness' | 'waveFreq' | 'coreWidth' | 'headSize' | 'wisps' | 'shimmer';

// 4/3 s: a whole number of drawings in every stepped theme (20 at 15 fps, 16 at 12 fps), so the loop never stutters.
const PERIOD = 4 / 3;
// Seconds the ribbon takes to taper away cleanly after stop().
const RELEASE = 0.5;
// Half-span of the built-in figure-8 glide path used when the game does not drive the position itself.
const GLIDE_X = 3.15;
const GLIDE_Y = 1.55;
const GLIDE_Z = 1.65;
// Vertical lift of the glide loop so its built-in sweep stays above the origin (y = 0) and any floor beneath it.
const GLIDE_Y0 = 1.75;

/** Both normal and reduced-motion versions share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.length;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  // Flat themes carry ink borders or pixel steps, so give the ribbon a slightly fuller body there to keep its core clear.
  const W = fx.p.width * (soft ? 1 : 1 + 0.2 * (fx.look.chunk - 1));
  const waviness = calm ? 0 : fx.p.waviness;
  const waveFreq = Math.round(fx.p.waveFreq);
  const coreWidth = fx.p.coreWidth;
  const headSize = fx.p.headSize;
  const shimmer = calm ? fx.p.shimmer * 0.35 : fx.p.shimmer;
  const omega = TAU / PERIOD;
  const phase = fx.rand.next() * TAU;
  const wavePhase = fx.rand.next() * TAU;
  const glideScale = calm ? 0.65 : 1;

  // Built-in smooth figure-8 travel so the ribbon turns gracefully in both directions in previews and standalone plays.
  // A game that moves the effect itself via `follow` or `moveTo` can call `handle.set('roam', 0)` to disable the glide.
  fx.motion((age) => {
    const roam = fx.input('roam', 1);
    const th = omega * age + phase;
    const bx = GLIDE_X * Math.sin(th) * roam * glideScale;
    const by = (GLIDE_Y0 + GLIDE_Y * Math.sin(2 * th) * glideScale) * roam;
    const bz = GLIDE_Z * Math.cos(th) * roam * glideScale;
    if (waviness <= 1e-4) return [bx, by, bz];
    const wave = waviness * Math.sin(omega * waveFreq * age + wavePhase);
    if (roam <= 1e-4) return [0, wave, 0];
    const vx = GLIDE_X * omega * Math.cos(th);
    const vy = 2 * GLIDE_Y * omega * Math.cos(2 * th);
    const spd = Math.hypot(vx, vy) || 1;
    // Perpendicular wave ripple along the ribbon's wake, bowed subtly in depth.
    return [bx - (vy / spd) * wave, by + (vx / spd) * wave, bz + 0.55 * wave * Math.cos(2 * th)];
  });

  // Width pulse over the layer's own clock u, seamless across 0..1.
  const pulse = (u: number): number => 1 + shimmer * Math.sin(u * TAU * 2);

  // Clean release: flat themes narrow to zero while staying solid (no grey ghosts or pixel checkerboards), then drop
  // alpha to 0 once width is already zero so zero vertices remain before the last held frame.
  const ribbonClose = soft
    ? {
        size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.82)),
        alpha: keys([0, 1], [0.65, 0.85], [0.85, 0]),
      }
    : {
        size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.72)),
        alpha: keys([0, 1], [0.72, 1], [0.75, 0]),
      };

  // The head flare vanishes briskly right on stop so it never separates from the frozen trail tip.
  const headClose = soft
    ? { size: keys([0, 1], [0.09, 0]), alpha: keys([0, 1], [0.09, 0]) }
    : { size: keys([0, 1], [0.06, 0]), alpha: keys([0, 1], [0.06, 1], [0.08, 0]) };

  const wispClose = { size: keys([0, 1], [0.32, 0]) };

  // ---- Outer luminous halo band (soft themes only, avoiding stacked ink lines in flat themes).
  if (soft) {
    fx.trail({
      name: 'aura',
      length: L * 1.12,
      width: (u) => W * 1.42 * pulse(u),
      color: ['secondary', 'secondary', 'primary'],
      alpha: 0.62,
      glow: 0.95,
      segments: 40,
      close: ribbonClose,
    });
  }

  // ---- Main glowing light ribbon: widest and brightest at the head, tapering cleanly to nothing at the tail.
  // Painted across secondary -> primary -> accent so every recolour stop visibly shapes the band.
  fx.trail({
    name: 'band',
    length: L,
    width: (u) => W * pulse(u),
    color: ['secondary', 'secondary', 'primary', 'accent'],
    alpha: 1,
    glow: soft ? 0.85 : 0.15,
    segments: 40,
    close: ribbonClose,
  });

  // ---- Hot-core line along the centre of the ribbon, bright from accent into near-white core at the head.
  fx.trail({
    name: 'core',
    length: L * 0.88,
    width: (u) => W * coreWidth * (1 + shimmer * 0.6 * Math.cos(u * TAU * 2)),
    color: ['accent', 'core', 'core'],
    alpha: 1,
    glow: soft ? 1 : 0.6,
    segments: 36,
    close: ribbonClose,
  });

  // ---- Leading light flare riding at the head of the ribbon.
  const headBreath = (u: number): number => 1 + shimmer * 0.9 * Math.sin(u * TAU * 2);
  if (soft) {
    fx.sprites({
      name: 'head',
      sprite: 'glow',
      count: 1,
      life: PERIOD,
      size: W * 1.7 * headSize,
      sizeOver: headBreath,
      color: ['accent', 'primary', 'accent'],
      alpha: 0.72,
      alphaOver: 1,
      glow: 1,
      close: headClose,
    });
  }
  fx.sprites({
    name: 'head',
    sprite: 'flare',
    count: 1,
    life: PERIOD,
    size: W * (pixel ? 0.65 : soft ? 0.88 : 0.76) * headSize,
    sizeOver: headBreath,
    rot: 0,
    spin: calm || pixel ? 0 : 1.5,
    color: ['accent', 'core', 'accent'],
    alpha: 1,
    alphaOver: 1,
    glow: soft ? 1 : 0,
    close: headClose,
  });
  fx.sprites({
    name: 'head',
    sprite: 'mote',
    count: 1,
    life: PERIOD,
    size: W * (soft ? 0.36 : pixel ? 0.2 : 0.22) * headSize,
    sizeOver: (u) => 1 + shimmer * 0.7 * Math.cos(u * TAU * 2),
    color: 'core',
    alpha: 1,
    alphaOver: 1,
    glow: soft ? 1 : 0,
    close: headClose,
  });

  // ---- Subtle luminous wisps peeling off the ribbon wake. Max life (1/3 s) divides PERIOD (4/3 s) exactly
  // so the stream loops seamlessly. Uses real negative gravity (buoyancy) so Styling.gravity and wind reach it.
  const wispRate = fx.p.wisps * fx.intensity * (calm ? 0.45 : 1);
  fx.sprites({
    name: 'wisps',
    sprite: 'mote',
    rate: wispRate,
    life: [0.18, PERIOD / 4],
    from: { shape: 'disc', r: W * 0.38 },
    speed: [0.12, 0.46],
    gravity: -0.65,
    drag: 3.2,
    size: [0.05, 0.09],
    sizeOver: keys([0, 0.2], [0.18, 1], [0.75, 0.75], [1, 0]),
    alphaOver: soft ? fade(0.1, 0.35) : 1,
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 1 : 0,
    world: true,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.45 * p.u,
    close: wispClose,
  });

  // ---- Dynamic point light riding with the head.
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => (0.85 + 0.15 * Math.cos(u * TAU * 2)) * Math.sqrt(fx.intensity),
    radius: 3 + W * 2.5,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });

  // ---- Sound & subtle launch feel.
  fx.sound('sweep', { volume: 0.45, pitch: 1.15 });
  fx.sound('charge', { loop: true, volume: 0.26, pitch: 1.35 });
  fx.sound('whoosh', { when: 'stop', volume: 0.35, pitch: 0.9 });
  fx.feel({ zoom: 0.02 });
}

export default defineEffect({
  id: 'trail.light-ribbon',
  title: 'Light trail',
  category: 'trail',
  kind: 'trail',
  objects: [],
  use: 'A smooth glowing ribbon that follows a fast-moving character, orb or vehicle. Attach it with follow or moveTo (and call handle.set("roam", 0) to disable its built-in glide) and stop it when the motion ends.',
  find: {
    en: ['light trail', 'light ribbon', 'glowing trail', 'ribbon trail', 'speed trail', 'orb trail', 'motion ribbon', 'streak'],
    zh: ['光带拖尾', '光带', '拖尾', '流光拖尾', '霓虹拖尾', '轨迹光带'],
  },
  events: ['buff.speed'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  // Very short attack so flat themes are solid on their very first held frame while the trail grows out from the head.
  attack: 0.02,
  extent: 3.55,
  extentMax: 4.4,
  center: [0, GLIDE_Y0],
  elemental: true,
  params: {
    length: { default: 0.4, min: 0.12, max: 0.85, about: 'Seconds of travel the ribbon keeps behind the head; 0.4 s is a graceful medium tail.' },
    width: { default: 0.38, min: 0.16, max: 0.72, about: 'Width of the main light ribbon at the head, in units.' },
    waviness: { default: 0.1, min: 0, max: 0.28, about: 'Sideways wave amplitude rippling along the ribbon in units; 0 draws a glassy-smooth curve.' },
    waveFreq: { default: 5, min: 2, max: 9, about: 'Whole wave cycles per 4/3 s loop; rounded to a whole number so the motion repeats seamlessly.' },
    coreWidth: { default: 0.42, min: 0.16, max: 0.72, about: 'Thickness of the hot core line as a share of the main ribbon width.' },
    headSize: { default: 1, min: 0.4, max: 2, about: 'Size of the bright leading flare at the head of the trail.' },
    wisps: { default: 26, min: 0, max: 60, about: 'Soft glowing motes shed into the wake per second; 0 leaves a pure ribbon with no wisps.' },
    shimmer: { default: 0.14, min: 0.04, max: 0.35, about: 'How strongly the ribbon width and leading light pulse as it glides.' },
  },
  variants: {
    comet: {
      about: 'A blazing golden comet tail: long, wide and bright with a strong leading flare and a rich stream of warm wisps.',
      colors: ['#ffaa2b', '#ff4d1a', '#fff4a3'],
      params: { length: 0.72, width: 0.56, waviness: 0.04, headSize: 1.75, wisps: 50 },
    },
    whisper: {
      about: 'A thin, serene cyan silk thread: narrow and wavy with a delicate core, no outer aura and no wisps.',
      colors: ['#45f0ff', '#1b5cff', '#d6fbff'],
      params: { length: 0.58, width: 0.2, waviness: 0.24, waveFreq: 8, coreWidth: 0.28, wisps: 0 },
      parts: { aura: { off: true } },
    },
    sprint: {
      about: 'A snappy speed-boost streak: short, tight and high-energy with a broad hot core and brisk shimmer.',
      speed: 1.5,
      colors: ['#28ff9c', '#008c6e', '#e2ff66'],
      params: { length: 0.22, width: 0.38, waviness: 0.03, coreWidth: 0.58, shimmer: 0.3 },
    },
    prism: {
      about: 'A vivid magenta-to-gold energy ribbon with a wide shimmering wake, prominent flare and dense glowing motes.',
      colors: ['#ff2d95', '#6e2bff', '#ffe047'],
      params: { length: 0.65, width: 0.6, waviness: 0.2, headSize: 1.5, wisps: 54 },
    },
    phantom: {
      about: 'A violet ribbon with a shadowy outer aura and no hot core or leading flare.',
      colors: ['#7a2bff', '#512093', '#d2a6ff'],
      blend: 'normal',
      params: { length: 0.6, width: 0.5, waviness: 0.16, wisps: 16 },
      parts: { aura: { blend: 'multiply' }, head: { off: true }, core: { off: true } },
    },
    dragonfly: {
      about: 'A darting dragonfly-blue light trail: a vivid azure ribbon with quick wavy flutter, a bright leading flare and sparkling blue motes.',
      speed: 1.3,
      colors: ['#0a4dff', '#0074ff', '#bfe6ff'],
      params: { length: 0.38, width: 0.34, waviness: 0.2, waveFreq: 7, coreWidth: 0.4, headSize: 1.5, wisps: 44, shimmer: 0.28 },
    },
    warmCord: {
      about: 'A warm amber cord-like ribbon: slender, smooth and steady behind a moving cord or rope, with a small glowing tip and only a few drifting motes.',
      colors: ['#ff9a2e', '#e8590c', '#ffe9b0'],
      params: { length: 0.58, width: 0.3, waviness: 0.06, waveFreq: 4, coreWidth: 0.5, headSize: 0.75, wisps: 16, shimmer: 0.08 },
    },
    rockingGlow: {
      about: 'A warm honey-and-rose glow that sways back and forth in a slow gentle arc, with a soft lantern head and a cozy stream of drifting motes.',
      speed: 0.6,
      glow: 0.95,
      colors: ['#ffb04a', '#ff6b5e', '#ffe3ad'],
      params: { length: 0.42, width: 0.52, waviness: 0.18, waveFreq: 3, coreWidth: 0.46, headSize: 1.4, wisps: 44, shimmer: 0.22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
