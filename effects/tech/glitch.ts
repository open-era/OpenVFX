import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glitchSlices, glitchWarp } from '../../shapes/glitch.ts';
import { glitchGhostPlane } from '../../shapes/tech-glitch.ts';

type Params = 'area' | 'strength' | 'bursts' | 'strips' | 'split' | 'blocks' | 'blockSize' | 'bars';

interface BurstWindow { at: number; dur: number; power: number; steps: number }

/** Burst schedule: default 2 gives a 0.30 s main fault, a 0.18 s snap-back pause, then a shorter 0.14 s aftershock. */
function schedule(count: number): readonly BurstWindow[] {
  if (count <= 1) return [{ at: 0, dur: 0.34, power: 1, steps: 6 }];
  if (count === 2) {
    return [
      { at: 0, dur: 0.3, power: 1, steps: 5 },
      { at: 0.48, dur: 0.14, power: 0.78, steps: 3 },
    ];
  }
  return [
    { at: 0, dur: 0.24, power: 1, steps: 4 },
    { at: 0.34, dur: 0.12, power: 0.82, steps: 3 },
    { at: 0.52, dur: 0.11, power: 0.72, steps: 2 },
  ];
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const area = fx.p.area;
  const strength = fx.p.strength;
  const burstCount = Math.max(1, Math.min(3, Math.round(fx.p.bursts)));
  const strips = fx.p.strips;
  const split = fx.p.split;
  const blockCount = fx.p.blocks;
  const blockSz = fx.p.blockSize;
  const barCount = fx.p.bars;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light';
  const bloom = soft ? (lightBg ? 0.55 : 1) : 0;

  // Keep core on dark backgrounds and custom colours; on light soft themes neon core turns dark ink, so use primary there.
  const hot: Role = lightBg && soft ? 'primary' : 'core';

  const windows = schedule(burstCount);
  const quadW = area * 1.18;
  const quadH = area * 1.05;
  const blockScale = 1 / Math.sqrt(chunk);
  const depthFlip = fx.rand.sign();
  const zSplit = fx.rand.range(0.28, 0.36) * area * depthFlip;
  const zSlice = fx.rand.range(0.04, 0.08) * area * -depthFlip;

  for (let b = 0; b < windows.length; b += 1) {
    const win = windows[b];
    if (win) {
      const pow = win.power * strength;
      const steps = calm ? 1 : win.steps;
      // Flat themes shrink strip thickness cleanly to 0 at burst end; soft themes fade cleanly over the final 24%.
      const fillCurve = flat ? keys([0, 0.85], [0.1, 1], [0.75, 1], [0.95, 0]) : 1;
      const softAlpha = keys([0, 0.7], [0.1, 1], [0.76, 0.95], [1, 0]);
      const burstIndex = b + 1;

      // ---- 1. Scene-image horizontal strip warp with displaced slice fallback when no scene image is present.
      const fallbackSpec = {
        name: 'slices', at: win.at, dur: win.dur,
        pos: [0, 0, zSlice] as const,
        facing: 'upright' as const,
        size: [quadW, quadH] as const,
        color: 'primary' as Role, color2: hot, color3: 'secondary' as Role,
        glow: soft ? 0.65 : 0.1,
        alpha: flat ? 1 : (u: number): number => 0.82 * softAlpha(u),
        p: { strips, strength: pow, steps, burst: burstIndex, fill: fillCurve, bloom },
      };
      if (calm) {
        // Reduced motion skips the scene warp and holds a calm single-step slice silhouette.
        fx.shape(glitchSlices, { ...fallbackSpec, p: { ...fallbackSpec.p, strength: pow * 0.35, steps: 1 } });
      } else {
        fx.post(glitchWarp, {
          name: 'slices', anchored: true, at: win.at, dur: win.dur,
          alpha: keys([0, 0.85], [0.1, 1], [0.78, 1], [0.94, 0]),
          p: { area, strength: pow, strips, steps, burst: burstIndex },
          fallback: { shape: glitchSlices, spec: fallbackSpec },
        });
      }

      // ---- 2. Chromatic ghost copies split horizontally and across depth in primary and accent roles.
      const sep = Math.min(0.3, (calm ? 0.09 : 0.14) * split * (0.65 + 0.35 * Math.min(pow, 1.5)));
      const ghostAlpha = flat ? 1 : (u: number): number => (lightBg ? 0.92 : 0.88) * softAlpha(u);
      const ghostBase = {
        name: 'ghosts', at: win.at, dur: win.dur,
        facing: 'upright' as const,
        size: [quadW * 1.05, quadH] as const,
        color: 'primary' as Role, color2: 'accent' as Role, color3: hot,
        glow: soft ? 0.82 : 0.14,
        alpha: ghostAlpha,
      };
      const ghostParams = { strips, split: sep, strength: calm ? pow * 0.4 : pow, steps, burst: burstIndex, fill: fillCurve, bloom };
      fx.shape(glitchGhostPlane, { ...ghostBase, pos: [0, 0, -zSplit], p: { ...ghostParams, side: -1 } });
      fx.shape(glitchGhostPlane, { ...ghostBase, pos: [0, 0, zSplit], p: { ...ghostParams, side: 1 } });

      // ---- 3. Blocky digital noise squares flickering across the fault area.
      if (blockCount > 0) {
        const share = b === 0 ? 0.72 : 0.48;
        const nBlocks = Math.max(1, Math.round(blockCount * share * k));
        const boxW = area * 1.85;
        const boxH = area * 1.65;
        const lifeMin = Math.min(win.dur * 0.45, 0.08);
        const lifeMax = Math.min(win.dur * 0.78, 0.16);
        const emitWin = Math.max(0, win.dur - lifeMax);

        fx.sprites({
          name: 'blocks', at: win.at, sprite: 'square',
          count: nBlocks, emit: emitWin, life: [lifeMin, lifeMax],
          from: { shape: 'box', w: boxW, h: boxH },
          depthOffset: (p) => (p.r[3] - 0.5) * area * 1.45,
          speed: calm ? 0 : [0.25 * pow, 0.9 * pow], dir: 0, spread: TAU, drag: 6,
          size: [0.09 * blockSz * blockScale, 0.21 * blockSz * blockScale],
          aspect: [0.85, 2.1],
          rot: 0,
          sizeOver: flat ? keys([0, 1], [0.75, 1], [1, 0]) : keys([0, 0.9], [0.15, 1], [0.8, 0.95], [1, 0]),
          alphaOver: pix ? fade(0.02, 0) : fade(0.04, 0.2),
          color: b % 2 === 0 ? ['primary', 'secondary', 'accent'] : ['accent', 'secondary', 'primary'],
          glow: soft ? 0.85 : 0.15,
        });
      }

      // ---- 4. Thin horizontal tear streaks darting sideways across the glitched zone.
      if (barCount > 0) {
        const nBars = Math.max(1, Math.round(barCount * (b === 0 ? 0.75 : 0.5) * k));
        const lifeMin = Math.min(win.dur * 0.35, 0.07);
        const lifeMax = Math.min(win.dur * 0.68, 0.13);
        const emitWin = Math.max(0, win.dur - lifeMax);
        fx.sprites({
          name: 'streaks', at: win.at, sprite: 'square',
          count: nBars, emit: emitWin, life: [lifeMin, lifeMax],
          from: { shape: 'box', w: area * 1.4, h: area * 1.6 },
          depthOffset: (p) => (p.r[3] - 0.5) * area * 1.3,
          dir: 0, spread: 0.05, speed: calm ? 0 : [-1.8 * pow, 1.8 * pow], drag: 4,
          size: [0.032 * blockScale, 0.06 * blockScale],
          aspect: [4.5, 9.5],
          rot: 0,
          sizeOver: flat ? keys([0, 1], [0.72, 1], [1, 0]) : keys([0, 1], [0.75, 0.9], [1, 0]),
          alphaOver: pix ? fade(0.02, 0) : fade(0.04, 0.25),
          color: ['accent', 'secondary', hot],
          glow: soft ? 0.9 : 0.15,
        });
      }

      // ---- 5. Brief electric light pulse, subtle jolt, and digital zap/static sound per burst.
      fx.light({
        name: 'light', at: win.at, dur: win.dur, color: b % 2 === 0 ? 'primary' : 'accent',
        intensity: (u) => (b === 0 ? 1.2 : 0.85) * (1 - ease.in(u)),
        radius: area * 2.4 + 0.8,
      });
      if (b === 0) {
        fx.feel({ at: 0, shake: 0.12 * Math.min(strength, 1.5), hitstop: 25 });
        fx.sound('zap', { volume: 0.7, pitch: 1.25 });
      } else {
        fx.feel({ at: win.at, shake: 0.07 * Math.min(strength, 1.5) });
        fx.sound('zap', { at: win.at, volume: 0.45, pitch: 1.55 + 0.15 * b });
      }
    }
  }
}

export default defineEffect({
  id: 'tech.glitch',
  title: 'Glitch',
  category: 'tech',
  kind: 'echo',
  objects: [],
  use: 'A digital fault tears a hacked console, unstable machine or corrupted enemy with sideways strip jumps, chromatic ghosts and noise blocks.',
  find: {
    en: ['glitch', 'digital fault', 'cyber glitch', 'chromatic split', 'screen tear', 'hack', 'corrupt', 'static', 'error'],
    zh: ['故障', '数字故障', '电子干扰', '色散错位', '花屏', '黑客入侵', '数据损坏'],
  },
  events: [],
  timing: 'once',
  duration: 0.72,
  extent: 2.1,
  // At max area 2.6, strength 2, blockSize 1.9: ghosts quad spans 2.6 * 1.18 * 1.05 = 3.22; blocks/streaks reach ~3.7.
  extentMax: 4.1,
  needs: ['scene-image'],
  params: {
    area: { default: 1.4, min: 0.7, max: 2.6, about: 'Half-size of the glitched region in units; 1.4 covers a character or terminal.' },
    strength: { default: 1, min: 0.35, max: 2, about: 'How far horizontal strips jump sideways and how strongly the fault tears.' },
    bursts: { default: 2, min: 1, max: 3, about: 'Number of glitch bursts: 1 is a single fault, 2 adds a short aftershock, 3 stutters three times.' },
    strips: { default: 9, min: 4, max: 18, about: 'Number of horizontal tear strips slicing across the glitched area.' },
    split: { default: 1, min: 0.25, max: 2, about: 'How wide the primary and accent chromatic ghost copies separate sideways.' },
    blocks: { default: 18, min: 0, max: 42, about: 'How many blocky digital noise squares flicker across the fault; 0 for none.' },
    blockSize: { default: 1, min: 0.5, max: 1.9, about: 'Size of the flickering noise squares; 1.9 draws chunky corrupted tiles.' },
    bars: { default: 6, min: 0, max: 14, about: 'Number of thin horizontal data-tear streaks flashing across the area; 0 for none.' },
  },
  variants: {
    hack: {
      about: 'A green terminal intrusion: fine high-count scan strips, tight chromatic split and crisp matrix noise blocks.',
      colors: ['#28ff7a', '#0a6e38', '#a8ffcf'],
      params: { strips: 15, split: 0.55, blocks: 24, blockSize: 0.75, bars: 10 },
    },
    corrupt: {
      about: 'A severe red-crimson system crash: three violent, wide-splitting bursts with chunky tiles and heavier shake.',
      colors: ['#ff2a4b', '#6b001f', '#ff9e2c'],
      shake: 1.8,
      params: { area: 1.9, strength: 1.85, bursts: 3, split: 1.75, blocks: 34, blockSize: 1.6 },
    },
    flicker: {
      about: 'A quick single micro-glitch for a subtly unstable machine: one brief burst, small area and sparse blocks.',
      speed: 1.3,
      params: { area: 0.9, strength: 0.6, bursts: 1, blocks: 6, bars: 3 },
      volume: 0.65,
    },
    chromatic: {
      about: 'Pure wide chromatic ghost separation in cyan and magenta with no blocky noise squares.',
      colors: ['#00f0ff', '#5b2dff', '#ff2bd6'],
      params: { split: 1.9, strips: 7, blocks: 0, bars: 8, strength: 1.4 },
    },
    staticBurst: {
      about: 'Heavy monochrome TV-static snow: dense blocky noise squares and horizontal tear streaks with no chromatic ghosts.',
      colors: ['#d8e6f2', '#4a5568', '#ffffff'],
      params: { blocks: 38, blockSize: 1.35, bars: 12, bursts: 2 },
      parts: { ghosts: { off: true } },
    },
    diagonalStatic: {
      about: 'A tilted diagonal burst of dense monochrome static snow and slanted tear streaks with heavy camera shake.',
      colors: ['#e8f0f8', '#5c6b7c', '#ffffff'],
      shake: 2.4,
      params: { area: 1.55, strength: 1.65, bursts: 3, strips: 14, blocks: 42, blockSize: 1.45, bars: 14 },
      parts: {
        ghosts: { off: true },
        slices: { rotation: -0.62, opacity: 0.65 },
        blocks: { rotation: -0.62, density: 2, stretch: [1.15, 0.78] },
        streaks: { rotation: -0.62, density: 1.6, size: 1.15 },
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
