// ambient.embroidered-horse-unravel: a stitched horse silhouette holds for a moment while a sheen runs along the
// floss, then unzips from the muzzle back to the tail: stitches pop off, loose threads peel free and curl away,
// snippets of stitch fall and glints of light drift up. Fits a decorative or magical emblem coming undone.
import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { embroideredHorse } from '../../shapes/embroidered-horse-unravel.ts';

type Param = 'stitchSize' | 'yarn' | 'hold' | 'unravel' | 'threads' | 'reach' | 'curl' | 'snippets' | 'glints';

/** Total run in seconds: the hold, the unzip, and the loose threads trailing away. */
const DURATION = 3.0;
/** Quad half-size of the stitched horse in units: the horse spans about x -1.03..1.02 and y -0.99..0.99. */
const HORSE_W = 1.32;
const HORSE_H = 1.24;
// The embroidered emblem stands upright in space on the origin plane; loose threads peel off it toward the viewer
// and the snippets and glints scatter through the volume in front of and behind the stitching.
const HORSE_Z = 0;
const THREAD_Z = 0.42; // how far a loose thread lifts off the emblem plane at full reach
const SNIPPET_Z = 1.5; // depth fan of the flying floss snippets, in effect units
const GLINT_Z = 1.3; // depth fan of the drifting glints

/** Points on the horse contour where loose threads pull free, ordered around the outline, with the pull direction. */
const ANCHORS: readonly { at: Vec2; out: Vec2 }[] = [
  { at: [-1.01, -0.31], out: [-0.80, -0.35] }, // tail tip
  { at: [-0.90, 0.16], out: [-0.85, 0.35] }, // tail root
  { at: [-0.70, 0.38], out: [-0.55, 0.80] }, // rump
  { at: [-0.32, 0.44], out: [-0.20, 0.95] }, // croup
  { at: [0.06, 0.43], out: [0.08, 0.95] }, // back
  { at: [0.36, 0.44], out: [0.42, 0.88] }, // withers
  { at: [0.52, 0.62], out: [0.70, 0.66] }, // neck crest
  { at: [0.55, 1.00], out: [0.15, 0.95] }, // ear
  { at: [0.76, 0.79], out: [0.50, 0.82] }, // poll
  { at: [1.04, 0.53], out: [0.88, 0.30] }, // muzzle
  { at: [0.74, 0.60], out: [0.58, 0.45] }, // cheek
  { at: [0.61, 0.18], out: [0.95, 0.22] }, // chest
  { at: [0.36, -0.16], out: [0.30, -0.85] }, // belly front
  { at: [0.02, -0.20], out: [0.08, -0.88] }, // belly
  { at: [-0.30, -0.19], out: [-0.35, -0.82] }, // flank
  { at: [-0.58, -0.50], out: [-0.78, -0.45] }, // hock
  { at: [0.57, -0.60], out: [0.82, -0.35] }, // raised fore hoof
  { at: [0.46, -0.96], out: [0.35, -0.85] }, // fore hoof
  { at: [-0.45, -0.96], out: [-0.50, -0.82] }, // hind hoof
];

const GRADIENTS: readonly (readonly Role[])[] = [
  ['secondary', 'primary', 'core'],
  ['secondary', 'accent', 'core'],
  ['secondary', 'primary', 'accent', 'core'],
];

function build(fx: Fx<Param>): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const { hold, unravel, reach, curl } = p;
  const shapeDur = hold + unravel;

  // 1. The embroidered horse: stitched outline holding, then unzipping from the muzzle back to the tail. The sheen
  //    travels from the muzzle (pulse 0) back along the chain during the hold and keeps going as it unravels.
  const seed = fx.rand.next();
  fx.shape(embroideredHorse, {
    name: 'horse',
    dur: shapeDur,
    pos: [0, 0, HORSE_Z],
    facing: 'upright',
    size: [HORSE_W, HORSE_H],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: 1,
    glow: 0.8,
    p: {
      seed,
      pitch: p.stitchSize,
      yarn: p.yarn,
      bloom: 1,
      unravel: (u: number) => clamp01((u * shapeDur - hold) / Math.max(0.05, unravel)),
      pulse: (u: number) => {
        const t = u * shapeDur;
        if (t <= hold) return 0.85 * clamp01(t / Math.max(0.05, hold));
        return 0.85 + 1.4 * clamp01((t - hold) / Math.max(0.05, unravel));
      },
    },
  });

  // 2. Loose threads: each peels free from a stitch on the contour as the unzip wave reaches its side of the horse,
  //    whips out in a curling S, then slips loose and drifts away while its width shrinks to nothing.
  const threadCount = Math.max(1, Math.round(p.threads));
  const start = fx.rand.next();
  const n = ANCHORS.length;
  for (let i = 0; i < threadCount; i += 1) {
    const pick = Math.floor((((i * 0.61803398875 + start) % 1) + 1) % 1 * n) % n;
    const anchor = ANCHORS[pick]!;
    const ax = anchor.at[0];
    const ay = anchor.at[1];
    const ry = fx.rand.range(0.78, 1.12);
    const ang = Math.atan2(anchor.out[1], anchor.out[0]) + fx.rand.range(-0.38, 0.38);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const px = -dy;
    const py = dx;
    const phase = fx.rand.next() * Math.PI * 2;
    const phase2 = fx.rand.next() * Math.PI * 2;
    const len = (0.50 + 0.46 * reach) * ry * k;
    const curlAmp = 0.16 + 0.30 * curl;
    // Most threads peel off toward the viewer; every third one curls away behind the emblem, so the tangle
    // wraps around the upright stitching in depth.
    const zSide = pick % 3 === 0 ? -0.6 : 1;
    const zLift = zSide * THREAD_Z * (0.55 + 0.45 * ry) * (0.6 + 0.4 * reach) * k;
    const zCurl = (0.06 + 0.14 * curl) * ry * k;
    const sx = clamp01((ax + 1.10) / 2.20);
    const rel = 0.05 + 0.80 * (1 - sx) + fx.rand.range(-0.04, 0.05);
    const at = hold + Math.max(0, rel) * unravel * 0.90;
    const dur = Math.max(0.35, DURATION - 0.12 - at);
    const thickness = 0.074 * k * (0.82 + 0.30 * ry);
    const gradient = GRADIENTS[i % GRADIENTS.length]!;
    const route = (s: number, u: number): Vec3 => {
      const tug = ease.outCubic(clamp01(u / 0.55));
      const ph = phase + u * 2.4;
      const l = len * (0.30 + 0.70 * tug);
      const along = s * l;
      const w1 = Math.sin(s * Math.PI * (1.15 + 0.75 * curl) + ph) * curlAmp * s;
      const w2 = Math.sin(s * Math.PI * 2.35 + phase2 + u * 1.8) * 0.11 * curl * s * s;
      const flutter = Math.sin(ph * 1.3) * 0.06 * curl * s * s;
      const across = (w1 + w2 + flutter) * l;
      const fling = (0.10 + 0.60 * reach) * k * u * u;
      // Depth: the floss lifts off the emblem plane toward the viewer as it peels free, curling in and out of
      // the plane like a loose ribbon in the air.
      const lift = zLift * tug * (0.30 + 0.70 * s) + zLift * 0.35 * u * u;
      const zWave = Math.sin(s * Math.PI * (1.3 + 0.8 * curl) + phase2 + u * 2.1) * zCurl * s;
      const z = HORSE_Z + lift + zWave;
      return [
        ax + dx * (along + fling) + px * across,
        ay + dy * (along + fling) + py * across + 0.08 * reach * k * u * u,
        z,
      ];
    };
    fx.ribbon({
      name: 'threads',
      at,
      dur,
      segments: 16,
      path: route,
      head: (u: number) => ease.outCubic(clamp01(u / 0.58)),
      tail: (u: number) => ease.in(clamp01((u - 0.66) / 0.34)),
      width: (u: number) => thickness * keys([0, 0], [0.10, 1], [0.60, 0.92], [0.86, 0.34], [1, 0])(u),
      taper: (s: number) => 0.42 + 0.58 * Math.sin(Math.PI * clamp01(0.08 + 0.84 * s)),
      color: gradient,
      glow: 0.8,
    });
  }

  // 3. Snippets of stitch: short lengths of floss thrown off as the chain breaks, falling back under gravity.
  if (Math.round(p.snippets * fx.intensity) > 0) {
    fx.sprites({
      name: 'snippets',
      sprite: 'spark',
      at: hold + 0.04,
      emit: Math.max(0.06, unravel * 0.70),
      count: Math.round(p.snippets * fx.intensity),
      from: { shape: 'box', w: 1.9, h: 1.7, at: [0, 0.02] },
      dir: Math.PI / 2,
      spread: 2.7,
      speed: [1.4 * k, 4.0 * k],
      gravity: 4.4,
      drag: 1.5,
      life: [0.50, 0.90],
      size: [0.030 * k, 0.052 * k],
      aspect: [3.5, 7.5],
      rot: 'velocity',
      depthOffset: (particle) => HORSE_Z + (particle.r[3] * 1.35 - 0.35) * SNIPPET_Z * (0.30 + 0.70 * particle.u),
      sizeOver: keys([0, 0.35], [0.12, 1], [0.60, 0.80], [1, 0.10]),
      alphaOver: keys([0, 0], [0.10, 1], [0.62, 0.90], [1, 0]),
      color: ['core', 'secondary', 'primary'],
      glow: 0.7,
    });
  }

  // 4. Glints: little knotted sparks of light lifted off the unzipping stitches, buoyant and drifting up.
  if (Math.round(p.glints * fx.intensity) > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      at: hold + 0.08,
      emit: Math.max(0.06, unravel * 0.62),
      count: Math.round(p.glints * fx.intensity),
      from: { shape: 'box', w: 1.85, h: 1.70, at: [0, 0.02] },
      dir: Math.PI / 2,
      spread: 2.4,
      speed: [0.35, 1.1],
      gravity: -0.55,
      drag: 0.9,
      wobble: { amp: 0.09, freq: 2.4 },
      life: [0.55, 0.95],
      size: [0.035 * k, 0.065 * k],
      depthOffset: (particle) => HORSE_Z + (particle.r[3] - 0.40) * GLINT_Z * (0.25 + 0.75 * particle.u),
      sizeOver: keys([0, 0.3], [0.14, 1], [0.68, 0.75], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.60, 0.90], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  fx.sound('hum', { at: 0.03, pitch: 0.84, volume: 0.30 });
  fx.sound('sweep', { at: hold, pitch: 1.05, volume: 0.42 });
  fx.sound('shimmer', { at: hold + unravel * 0.55, pitch: 1.1, volume: 0.34 });
}

export default defineEffect({
  id: 'ambient.embroidered-horse-unravel',
  title: 'Embroidered horse outline unravels',
  category: 'ambient',
  use: 'Play over a stitched emblem, banner or charm when its embroidered horse comes apart into loose threads, such as a spell breaking a ward or a keepsake fading.',
  find: {
    en: ['embroidered horse unravel', 'stitched horse outline', 'embroidery comes undone', 'horse silhouette unravels', 'loose embroidery threads', 'cross stitch horse', 'needlework unstitches'],
    zh: ['刺绣马轮廓散开', '刺绣马线头松散', '绣马脱线', '刺绣马轮廓', '马轮廓刺绣散开'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.8,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    stitchSize: { default: 0.24, min: 0.16, max: 0.34, about: 'Spacing and length of the satin stitches along the horse outline, in units: larger stitches are fewer and chunkier.' },
    yarn: { default: 0.058, min: 0.032, max: 0.085, about: 'Half-thickness of the embroidery floss in units: thicker yarn reads as a heavier crewel stitch.' },
    hold: { default: 0.38, min: 0.16, max: 0.80, about: 'Seconds the complete stitched horse holds and shimmers before it starts to unravel.' },
    unravel: { default: 0.95, min: 0.50, max: 1.40, about: 'Seconds the outline takes to unzip from the muzzle back to the tail.' },
    threads: { default: 7, min: 4, max: 10, about: 'Loose threads that peel free and curl away, rounded to a whole number.' },
    reach: { default: 1.0, min: 0.70, max: 1.45, about: 'How far the loose threads whip out and drift from the horse.' },
    curl: { default: 0.80, min: 0.35, max: 1.35, about: 'How wavy and curled the loose threads are: 0.35 nearly straight, 1.35 wide curling S-bends.' },
    snippets: { default: 20, min: 0, max: 48, about: 'Short snippets of floss thrown off as the stitches snap; 0 for none.' },
    glints: { default: 18, min: 0, max: 36, about: 'Sparkling motes of light lifted off the stitches as they come loose; 0 for none.' },
  },
  variants: {
    goldwork: {
      about: 'Opulent gold and crimson floss: thick stitches, a long reach and many bright glints.',
      colors: ['#ffd257', '#b3142f', '#ff8a34', '#fff3c4'],
      params: { yarn: 0.074, stitchSize: 0.27, threads: 9, reach: 1.2, curl: 1.0, glints: 30, snippets: 26 },
      glow: 2,
    },
    sparse: {
      about: 'Sparse country embroidery: big chunky stitches, a few short threads and hardly any glints.',
      colors: ['#f0e2c0', '#a57a45', '#6d4a22', '#fff7e2'],
      params: { stitchSize: 0.33, yarn: 0.082, threads: 4, curl: 0.45, reach: 0.78, snippets: 12, glints: 6, unravel: 1.15 },
      speed: 0.85,
    },
    quickSnap: {
      about: 'A quick tug: the outline unzips in an instant and the threads whip out in a tight burst.',
      params: { hold: 0.16, unravel: 0.52, curl: 0.6, reach: 0.85, threads: 6, snippets: 28, glints: 10 },
      speed: 1.1,
    },
    tangled: {
      about: 'A wild tangle of long, curly threads that reach far and tumble high above a cool blue palette.',
      colors: ['#bfefff', '#3a6bff', '#ff5fd2', '#f4fdff'],
      params: { threads: 10, curl: 1.35, reach: 1.42, snippets: 16, glints: 12, hold: 0.5, unravel: 1.1 },
    },
    frayedSilhouette: {
      about: 'A dense, dark ink silhouette packed with tight thick stitches that slowly peels apart into a full sheaf of long curling threads, with the sparkles kept low.',
      colors: ['#3a4570', '#8f7bff', '#1f1838', '#f2f0ff'],
      params: { stitchSize: 0.16, yarn: 0.085, threads: 10, reach: 1.44, curl: 1.18, hold: 0.68, unravel: 1.3, snippets: 8, glints: 4 },
      glow: 1.6,
    },
  },
  build,
});
