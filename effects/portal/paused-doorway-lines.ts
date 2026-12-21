import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { doorFrame, doorGlow, doorLines, doorPanel } from '../../shapes/paused-doorway-lines.ts';

type Params = 'width' | 'height' | 'arch' | 'pause' | 'lines' | 'spread' | 'thickness' | 'sparks';

/** Two seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const DURATION = 2;
/** Seconds the doorway takes to widen from a slit into the full paused doorway. */
const OPEN = 0.25;
/** Quad padding around the doorway for the soft glow, in units. */
const PAD = 0.42;
/** Reach of the halo behind the doorway, in units. */
const FALL = 0.72;

/**
 * Shared builder for the full and reduced-motion versions. The doorway widens from a slit, holds completely still
 * for `pause` seconds, then splits into vertical lines that slide apart, thin out and fade, throwing off sparks.
 * `calm` (reduced motion) keeps the same beats but parts the lines and sparks more gently.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.width;
  const H = fx.p.height;
  const halfW = W * 0.5;
  const halfH = H * 0.5;
  const arch = fx.p.arch;
  const pause = fx.p.pause;
  const nLines = Math.max(3, Math.round(fx.p.lines));
  const spreadEnd = 1 + (fx.p.spread - 1) * (calm ? 0.5 : 1);
  const thick = fx.p.thickness;
  const seed = fx.rand.next();
  const flat = fx.look.solid > 0 ? 1 : 0;
  const softEdge = fx.look.edge > 0.2;
  const frameT = (softEdge ? 0.075 : 0.075 * Math.sqrt(fx.look.chunk)) * Math.sqrt(fx.intensity);
  // Split starts after the open and the still pause; the rest of the duration is the split.
  const T = OPEN + pause;
  const splitDur = fx.duration - T;
  const splitAt = (t: number): number => clamp01((t - T) / splitDur);
  const openAt = (t: number): number => ease.outCubic(clamp01((t - 0.05) / (OPEN - 0.05)));
  const tallAt = (t: number): number => 0.55 + 0.45 * ease.outCubic(clamp01(t / (OPEN * 0.8)));
  const growW = calm ? 0.06 : 0.13;
  const growH = calm ? 0.04 : 0.08;

  // ---- 1. Halo behind the doorway: steady through the paused hold, swelling and collapsing as the lines part.
  fx.shape(doorGlow, {
    name: 'glow',
    dur: fx.duration,
    pos: [0, halfH],
    size: [halfW * (1 + growW) + FALL * 1.08, halfH * (1 + growH) + FALL * 1.08],
    color: 'secondary',
    color2: 'primary',
    alpha: (u: number): number => {
      const t = u * fx.duration;
      // Flat styles draw a solid hollow rim: it blooms by size and its pad thins away as the lines part, so its
      // padded quad never shrinks into a solid block over the background.
      if (flat) {
        if (t <= T) return 1;
        return Math.max(0, 1 - ease.in(clamp01(splitAt(t) / 0.42)));
      }
      if (t < OPEN) return ease.outCubic(clamp01(t / OPEN));
      if (t <= T) return 1;
      return Math.max(0, 1 - ease.in(clamp01((splitAt(t) - 0.08) / 0.78)));
    },
    p: {
      halfW,
      halfH,
      arch,
      fall: FALL,
      power: 2.2,
      flat,
      pad: 0.15,
      grow: (u: number): number => {
        const t = u * fx.duration;
        const s = splitAt(t);
        if (t < OPEN) {
          const from = flat ? -0.93 : -0.75;
          return from + (growW - from) * ease.outCubic(clamp01(t / OPEN));
        }
        return growW * ease.outCubic(clamp01(s / 0.6));
      },
    },
  });
  fx.light({
    name: 'glow',
    dur: fx.duration,
    pos: [0, halfH],
    color: 'primary',
    radius: Math.max(W, H) * 1.5,
    intensity: (u: number): number => {
      const t = u * fx.duration;
      const pre = 0.35 + 0.65 * ease.outCubic(clamp01(t / OPEN));
      const s = t <= T ? 0 : splitAt(t);
      return pre * (1 - ease.in(clamp01(s / 0.72)));
    },
  });

  // ---- 2. Paused doorway interior: widens from a slit, then holds completely still until the split.
  fx.shape(doorPanel, {
    name: 'panel',
    dur: T,
    pos: [0, halfH],
    size: [halfW + PAD, halfH + PAD],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: softEdge ? 0.45 : 0,
    p: {
      halfW,
      halfH,
      arch,
      count: nLines,
      seed,
      bloom: 1,
      open: (u: number) => openAt(u * T),
      tall: (u: number) => tallAt(u * T),
    },
  });

  // ---- 3. Doorway frame: opens as a vertical slit, holds, then expands, thins and vanishes as the split starts.
  fx.shape(doorFrame, {
    name: 'frame',
    dur: fx.duration,
    pos: [0, halfH],
    size: [halfW * (1 + growW) + PAD, halfH * (1 + growH) + PAD],
    color: 'accent',
    color2: 'core',
    glow: softEdge ? 0.6 : 0,
    alpha: (u: number): number => {
      const t = u * fx.duration;
      if (t <= T) return 1;
      return Math.max(0, 1 - ease.in(clamp01(splitAt(t) / 0.42)));
    },
    p: {
      halfW: (u: number) => halfW * (1 + growW * ease.out(clamp01(splitAt(u * fx.duration) / 0.42))),
      halfH: (u: number) => halfH * (1 + growH * ease.out(clamp01(splitAt(u * fx.duration) / 0.42))),
      arch,
      open: (u: number) => openAt(u * fx.duration),
      thick: (u: number) => frameT * (1 - 0.35 * ease.outCubic(clamp01(splitAt(u * fx.duration) / 0.42))),
      bloom: 1,
    },
  });

  // ---- 4. The split: the doorway's packed strips slide apart into vertical lines, thin and fade.
  const pitch0 = (2 * halfW) / nLines;
  const splitLook = {
    name: 'lines',
    at: T,
    dur: splitDur,
    pos: [0, halfH] as const,
    size: [halfW * spreadEnd + 0.38, halfH + PAD] as const,
    color: 'primary' as const,
    color2: 'secondary' as const,
    color3: 'accent' as const,
    glow: softEdge ? 0.6 : 0,
    alpha: keys([0, 1], [0.6, 1], [0.86, 0], [1, 0]),
    p: {
      halfW,
      halfH,
      arch,
      count: nLines,
      seed,
      bloom: 1,
      gap: (u: number) => 1 + (spreadEnd - 1) * ease.outCubic(clamp01(u / 0.82)),
      thick: (u: number): number => {
        const part = pitch0 + (thick - pitch0) * ease.outCubic(clamp01(u / 0.35));
        return part * (1 - 0.35 * ease.in(clamp01((u - 0.55) / 0.45)));
      },
    },
  };
  fx.shape(doorLines, splitLook);

  // ---- 5. A quick expanding outline at the split moment, like a breath of the door breaking.
  const pulseDur = Math.min(0.45, splitDur * 0.75);
  fx.shape(doorFrame, {
    name: 'pulse',
    at: T,
    dur: pulseDur,
    pos: [0, halfH],
    size: [halfW * 1.32 + PAD * 1.2, halfH * 1.22 + PAD * 1.2],
    color: 'accent',
    color2: 'secondary',
    glow: softEdge ? 0.8 : 0,
    alpha: keys([0, 0], [0.08, 1], [0.45, 0.9], [0.88, 0], [1, 0]),
    p: {
      halfW: (u: number) => halfW * (1 + (calm ? 0.1 : 0.24) * ease.outCubic(u)),
      halfH: (u: number) => halfH * (1 + (calm ? 0.06 : 0.14) * ease.outCubic(u)),
      arch,
      open: 1,
      thick: (u: number) => frameT * (1 - 0.6 * u),
      bloom: 1,
    },
  });

  // ---- 6. Sparks flung off the breaking lines: real gravity, so the game's gravity and wind move them.
  const sSize = Math.max(thick, 0.1);
  const speedScale = (0.55 + 0.45 * fx.p.spread) * (calm ? 0.45 : 1);
  fx.sprites({
    name: 'sparks',
    at: T,
    sprite: 'spark',
    count: Math.max(3, Math.round(fx.p.sparks * fx.intensity)),
    emit: 0.14 * splitDur,
    life: [0.3 * splitDur, 0.62 * splitDur],
    from: { shape: 'box', w: W * 0.8, h: H * 0.8, at: [0, halfH] },
    speed: [1.3 * speedScale, 3.1 * speedScale],
    drag: 1.5,
    gravity: 2.6,
    size: [0.26 * sSize, 0.5 * sSize],
    aspect: [1.4, 2.6],
    sizeOver: keys([0, 0.15], [0.18, 1], [0.7, 0.8], [1, 0]),
    alphaOver: fade(0.08, 0.4),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
  });

  // ---- 7. Feel and sound: a low rise as the door appears, a tick as it locks still, then the split.
  fx.feel({ at: T, shake: 0.07, zoom: 0.012 });
  fx.sound('rise', { at: 0, volume: 0.42, pitch: 1.2 });
  fx.sound('click', { at: OPEN * 0.8, volume: 0.32, pitch: 1.15 });
  fx.sound('sweep', { at: T, volume: 0.62, pitch: calm ? 1.0 : 0.88 });
  fx.sound('sparkle', { at: T + 0.05, volume: 0.36, pitch: 1.25 });
}

export default defineEffect({
  id: 'portal.paused-doorway-lines',
  title: 'Paused doorway into lines',
  category: 'portal',
  use: 'A light doorway holds perfectly still for a beat, then splits apart into vertical lines: play it where a frozen portal, doorway or gate pauses and breaks into streaks of light.',
  find: {
    en: [
      'paused doorway',
      'doorway splitting into lines',
      'door splitting into lines',
      'paused portal',
      'frozen doorway',
      'lines doorway',
      'splitting doorway',
      'doorway lines',
      'light door lines',
    ],
    zh: ['暂停的门', '门分裂成线', '门口分裂', '暂停门', '门化作竖线', '发光门分裂', '竖线门'],
  },
  events: ['teleport.out', 'teleport.in', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 1.1],
  extentMax: 3.4,
  kind: 'lamprow',
  objects: [],
  params: {
    width: { default: 1.1, min: 0.6, max: 1.8, about: 'Width of the doorway in units.' },
    height: { default: 2.2, min: 1.4, max: 3, about: 'Height of the doorway in units.' },
    arch: { default: 0.45, min: 0, max: 1, about: 'Roundness of the doorway top as a share of half its width; 0 for a square-topped doorway, 1 a full round arch.' },
    pause: { default: 0.75, min: 0.25, max: 1.1, about: 'Seconds the doorway holds completely still before it splits into lines.' },
    lines: { default: 5, min: 3, max: 8, about: 'Number of vertical lines the doorway splits into; rounded to a whole number.' },
    spread: { default: 1.8, min: 1.2, max: 2.8, about: 'How far apart the lines end up: the final spacing scale, 1.2 a slight parting, 2.8 a wide fan.' },
    thickness: { default: 0.12, min: 0.05, max: 0.24, about: 'Width of each separated line in units.' },
    sparks: { default: 16, min: 4, max: 40, about: 'Sparks flung off as the doorway breaks into lines.' },
  },
  variants: {
    longPause: {
      about: 'A doorway that stays frozen much longer before its lines peel slowly apart.',
      params: { pause: 1.1, spread: 1.5, lines: 4 },
    },
    wideBurst: {
      about: 'A wide doorway that bursts into a full fan of thin lines with a shower of sparks.',
      params: { width: 1.6, lines: 8, spread: 2.6, thickness: 0.06, sparks: 34, pause: 0.4 },
    },
    crimson: {
      about: 'A blood-red gate that snaps open quickly and splits into thick ember lines.',
      colors: ['#ff4d3d', '#5a0a12', '#ffd08a'],
      params: { pause: 0.35, thickness: 0.2, spread: 2.2, lines: 4, sparks: 26 },
    },
    tiny: {
      about: 'A small, slim door for a character-scale archway, with a short pause and a narrow parting.',
      scale: 0.65,
      params: { width: 0.7, height: 1.5, lines: 3, spread: 1.4, thickness: 0.08, sparks: 8 },
    },
    nightGate: {
      about: 'A cool blue-violet portal held in a long hush, splitting into a tall fan of many lines.',
      colors: ['#8f7bff', '#231a66', '#9ff4ff'],
      params: { pause: 0.95, lines: 7, spread: 2.3, height: 2.7, arch: 0.9 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
