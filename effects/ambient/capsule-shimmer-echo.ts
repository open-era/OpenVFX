import { defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { capsuleEcho, capsuleRow, shimmerBands } from '../../shapes/capsule-shimmer-echo.ts';

type Params =
  | 'capsules'
  | 'capsuleSize'
  | 'capsuleLength'
  | 'spacing'
  | 'drop'
  | 'echoSize'
  | 'copies'
  | 'split'
  | 'ripple'
  | 'shimmer'
  | 'bob'
  | 'lines';

/** One period: 2 s is a whole number of drawings at 15 and 12 fps, and every wave runs a whole number of cycles. */
const PERIOD = 2;

/** The release shrinks each shape and particle to nothing. */
const ending = (e: number): number => Math.max(0, 1 - ease.in(e));

function make(fx: Fx, calm: boolean): void {
  const {
    capsules, capsuleSize, capsuleLength, spacing, drop, echoSize, copies, split, ripple, shimmer, bob, lines,
  } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const phase = fx.rand.angle();

  const n = Math.max(2, Math.round(capsules));
  const R = capsuleSize * k;
  const H = capsuleLength * k;
  const pitch = 2 * R * spacing;
  const halfRow = 0.5 * (n - 1) * pitch;
  const rowHalf = halfRow + R;
  const bobA = bob * k * (calm ? 0.25 : 1);
  const capPad = 0.12 * k;
  const capsulesY = 0.58 * k;

  const dropD = drop * k;
  const rE = R * echoSize;
  const hE = H * echoSize;
  const N = Math.max(1, Math.min(4, Math.round(copies)));
  const splitD = split * k;
  const maxCopyX = 0.5 * (N - 1) * splitD;
  const maxCopyY = maxCopyX * 0.55;
  const rippleA = ripple * k;
  const ghostTop = capsulesY - H - dropD;
  const ghostCY = ghostTop - hE - maxCopyY;
  const echoPad = 0.13 * k;
  const echoHalfW = halfRow + maxCopyX + rE + rippleA * 1.02 + echoPad;
  const echoHalfH = maxCopyY + hE + echoPad;

  const zoneTop = ghostTop - 0.04 * k;
  const zoneBottom = ghostCY - maxCopyY - hE - rippleA * 0.6 - 0.08 * k;
  const ripCY = 0.5 * (zoneTop + zoneBottom);
  const ripSpan = rowHalf + 0.08 * k;
  const ampW = rippleA * 0.55;
  const thickW = 0.025 * k;
  const ripHalfW = ripSpan + 0.12 * k;
  const ripHalfH = 0.5 * (zoneTop - zoneBottom) + ampW * 1.15 + 3 * thickW + 0.07 * k;

  // Every travelling wave advances a whole number of cycles per period, so the loop joins without a seam at any
  // value of shimmer. Reduced motion runs half as many cycles, still whole.
  const cycles = Math.max(1, Math.round(shimmer));
  const cyc = calm ? Math.max(1, Math.round(cycles / 2)) : cycles;
  const omega = (2 * Math.PI * cyc) / D;
  const bobRate = (2 * Math.PI * (calm ? 1 : 2)) / D;
  const lineCount = Math.max(2, Math.round(lines));
  const close = { size: ending, p: { end: ending } };

  fx.shape(capsuleRow, {
    name: 'capsules', pos: [0, capsulesY], size: [rowHalf + capPad, H + bobA + capPad],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0, close,
    p: { count: n, r: R, hh: H, pitch, bob: bobA, bobRate, phase, end: 1 },
  });

  fx.shape(capsuleEcho, {
    name: 'echo', pos: [0, ghostCY], size: [echoHalfW, echoHalfH],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.38, close,
    p: {
      count: n, r: rE, hh: hE, pitch, ripple: rippleA, waveSpeed: omega, phase: phase + 0.9,
      split: splitD, copies: N, bandFreq: 8.5, bandSpeed: -omega, fade: 0.85, end: 1,
    },
  });

  fx.shape(shimmerBands, {
    name: 'ripples', pos: [0, ripCY], size: [ripHalfW, ripHalfH],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.45, close,
    p: {
      lines: lineCount, span: ripSpan, top: zoneTop - ripCY, bottom: zoneBottom - ripCY, amp: ampW,
      thick: thickW, phase: phase * 1.3 + 0.4, speed: omega, end: 1,
    },
  });

  const drive = calm ? 0.35 : 1;
  fx.sprites({
    name: 'glints', sprite: 'mote', rate: 10 * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', w: 2 * (halfRow + rE) * 0.92, h: hE * 1.8, at: [0, ghostCY] },
    dir: Math.PI / 2, spread: 1.1, speed: [0.06 * k, 0.18 * k * drive], gravity: -0.30 * k * (calm ? 0.4 : 1),
    drag: 0.8, size: [0.03 * k, 0.06 * k], aspect: [1.2, 1.6], alphaOver: fade(0.12, 0.4),
    color: ['core', 'accent', 'primary'], glow: 1, close: { size: (e: number) => Math.max(0, 1 - 3 * e) },
  });

  fx.sound('shimmer', { loop: true, pitch: calm ? 0.85 : 1, volume: 0.34 });
}

export default defineEffect({
  id: 'ambient.capsule-shimmer-echo',
  title: 'Shimmering double image below capsules',
  category: 'ambient',
  use: 'Play under a row of capsules, pods or pill displays on a glossy surface: below them a rippling double image shimmers and breaks into travelling bands.',
  find: {
    en: [
      'shimmering double image below capsules',
      'capsule shimmer echo',
      'double image under capsules',
      'shimmering capsule reflection',
      'rippling ghost capsules',
      'mirage echo below capsules',
      'shimmering capsules',
    ],
    zh: ['胶囊下方的闪烁重影', '胶囊闪影', '胶囊双重影像', '涟漪倒影', '胶囊波动重影', '胶囊虚影'],
  },
  events: ['ui.target', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 1.75,
  center: [0, -0.12],
  extentMax: 2.75,
  elemental: true,
  kind: 'echo',
  objects: ['capsules'],
  params: {
    capsules: { default: 4, min: 2, max: 5, about: 'Number of capsules standing in the row; rounded to a whole number.' },
    capsuleSize: { default: 0.24, min: 0.18, max: 0.32, about: 'Half-width of one capsule in units.' },
    capsuleLength: { default: 0.58, min: 0.42, max: 0.74, about: 'Half-height of one capsule in units: how tall the pill is.' },
    spacing: { default: 1.55, min: 1.15, max: 1.95, about: 'Centre-to-centre spacing of the capsules in capsule widths.' },
    drop: { default: 0.14, min: 0.05, max: 0.32, about: 'Gap in units between the capsules and the double image below them.' },
    echoSize: { default: 0.88, min: 0.62, max: 1.05, about: 'Size of the double image relative to the capsules.' },
    copies: { default: 2, min: 1, max: 4, about: 'How many wavy ghost copies make the double image; rounded to a whole number.' },
    split: { default: 0.18, min: 0.08, max: 0.28, about: 'Offset in units between the ghost copies of the double image.' },
    ripple: { default: 0.08, min: 0.03, max: 0.16, about: 'Sideways sway of the mirage waves across the double image, in units.' },
    shimmer: { default: 2, min: 1, max: 4, about: 'Travelling shimmer waves per loop; rounded to a whole number, higher is faster.' },
    bob: { default: 0.05, min: 0, max: 0.12, about: 'Gentle float of the capsules in units; 0 for none.' },
    lines: { default: 3, min: 2, max: 5, about: 'Number of travelling light bands across the double image; rounded to a whole number.' },
  },
  variants: {
    mirage: {
      about: 'A hot amber desert mirage: a wide, fast, rippling double image split into three wavy copies.',
      colors: ['#ffb347', '#a1361f', '#ff6a3d', '#fff3c9'],
      speed: 1.1,
      params: { copies: 3, split: 0.22, ripple: 0.14, shimmer: 3, echoSize: 0.98, capsuleLength: 0.54 },
    },
    frosted: {
      about: 'An icy pale shimmer: narrow slow ghost images behind crisp wavy bands on still capsules.',
      colors: ['#cfe9ff', '#3f6f9e', '#9fe6ff', '#ffffff'],
      speed: 0.9,
      params: { ripple: 0.06, shimmer: 1, echoSize: 0.80, split: 0.12, lines: 5, capsuleSize: 0.23 },
    },
    mini: {
      about: 'A small tidy echo for compact spots: three little capsules and one close, faint ghost image.',
      scale: 0.8,
      params: { capsules: 3, capsuleSize: 0.21, capsuleLength: 0.50, spacing: 1.35, drop: 0.10, echoSize: 0.82, copies: 1, split: 0.08, ripple: 0.06, lines: 2, shimmer: 2, bob: 0.04 },
    },
    drifting: {
      about: 'A slow dreamy drift: five long capsules bob high above three deep lazy ghost copies, with no sparkles.',
      speed: 0.8,
      parts: { glints: { off: true } },
      params: { capsules: 5, capsuleSize: 0.22, capsuleLength: 0.64, spacing: 1.45, drop: 0.26, echoSize: 0.94, copies: 3, split: 0.22, ripple: 0.10, shimmer: 1, bob: 0.10, lines: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
