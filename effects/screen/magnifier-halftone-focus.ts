import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { halftonePatch, magnifierFocusRing, magnifierGlass, magnifierHandle, magnifierRim } from '../../shapes/magnifier-halftone.ts';

type Params =
  | 'dotCount'
  | 'screenAngle'
  | 'lensRadius'
  | 'zoom'
  | 'focusTime'
  | 'drift'
  | 'blur'
  | 'rimWidth'
  | 'handleLength'
  | 'patchSpan';

const DURATION = 2;
const HANDLE_ANGLE = -0.72;
const LIGHT_ANGLE = 2.25;
const OPEN_END = 0.1;
const CLOSE_START = 0.86;
const CLOSE_END = 0.95;
/** Rim centre radius in the lens quad's own uv, shared by rim, glass and focus ring. */
const LENS_R = 0.82;

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const L = p.lensRadius * k;
  const span = p.patchSpan * k;
  const rimW = p.rimWidth * k;
  const hLen = p.handleLength * k;
  const lockU = clamp01(p.focusTime);
  const angle = (p.screenAngle * Math.PI) / 180;
  const dots = Math.round(p.dotCount);
  const zoom = p.zoom;
  const blur = p.blur;
  const drift = calm ? 0 : p.drift * k;
  const picR = ((L / span) / zoom) * 0.88;

  // Seeded variations: picture rotation, dot-grid phase, rim glint start and drift direction.
  const rand = fx.rand;
  const turn = rand.angle();
  const offX = rand.next();
  const offY = rand.next();
  const glint0 = rand.angle();
  const driftAng = 2.25 + (rand.next() - 0.5) * 0.5;

  const open = (u: number): number => ease.outCubic(clamp01(u / OPEN_END));
  const close = (u: number): number => 1 - ease.inCubic(clamp01((u - CLOSE_START) / (CLOSE_END - CLOSE_START)));
  const scl = (u: number): number => open(u) * close(u);

  const glide = (u: number): number => ease.inOut(clamp01(u / Math.max(lockU, 0.05)));
  const tilt = (u: number): number => (calm ? 0 : 0.08 * (1 - glide(u)));

  const lensPos = (u: number): [number, number] => {
    const s = scl(u);
    const g = 1 - glide(u);
    return [Math.cos(driftAng) * drift * g * s, Math.sin(driftAng) * drift * g * s];
  };
  const qLens = (u: number): number => (L / LENS_R) * scl(u);
  const rimUv = (rimW * LENS_R) / L;
  const bevelUv = 0.042 + 0.34 * rimUv;

  const handleAngle = (u: number): number => HANDLE_ANGLE + tilt(u);
  const tipDist = L + rimW * 0.5 + hLen;
  const baseDist = L - 0.02;
  const hw = (tipDist - baseDist) / 1.84;
  const ht = Math.max(0.11, L * 0.15);
  const hh = ht / 0.64;
  const centerD = (tipDist + baseDist) * 0.5;
  const handlePos = (u: number): [number, number] => {
    const s = scl(u);
    const g = 1 - glide(u);
    const a = handleAngle(u);
    return [
      (Math.cos(driftAng) * drift * g + Math.cos(a) * centerD) * s,
      (Math.sin(driftAng) * drift * g + Math.sin(a) * centerD) * s,
    ];
  };

  const fWin = Math.min(0.3, lockU * 0.9);
  const focusAt = (u: number): number => ease.inOut(clamp01((u - (lockU - fWin)) / Math.max(fWin, 0.01)));

  const ringStart = Math.max(0.02, lockU - 0.3);
  const ringEnd = Math.min(CLOSE_START - 0.02, lockU + 0.1);
  const ringScale = (u: number): number =>
    1.34 - 0.34 * ease.inOut(clamp01((u - ringStart) / Math.max(lockU - ringStart, 0.05)));
  const ringAmt = (u: number): number => {
    if (u <= ringStart || u >= ringEnd) return 0;
    const rise = ease.outCubic(clamp01((u - ringStart) / 0.05));
    const fall = 1 - ease.inCubic(clamp01((u - lockU) / Math.max(ringEnd - lockU, 0.04)));
    return rise * fall;
  };
  const flash = (u: number): number => {
    const x = (u - lockU) / 0.06;
    return Math.exp(-x * x);
  };
  const sweepT = (u: number): number => clamp01((u - (lockU - 0.08)) / 0.16);
  const sweepAmt = (u: number): number => {
    const x = sweepT(u);
    return x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI);
  };
  const glintAngle = (u: number): number => glint0 + 1.2 + 4.2 * u;
  const glintAmt = (u: number): number => 0.42 + 0.58 * flash(u);

  // 1. Printed halftone patch with the magnified, resolving dot field inside the lens.
  fx.shape(halftonePatch, {
    name: 'halftone',
    size: (u) => span * scl(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.06,
    p: {
      lensR: (u) => L * scl(u),
      lensX: (u) => lensPos(u)[0],
      lensY: (u) => lensPos(u)[1],
      zoom,
      dots,
      angle,
      focus: focusAt,
      blur,
      offX,
      offY,
      turn,
      picR,
      swim: calm ? 0 : 1,
    },
  });

  // 2. Magnifier handle, drawn behind the rim so the bezel covers its joint.
  fx.shape(magnifierHandle, {
    name: 'handle',
    pos: handlePos,
    rot: handleAngle,
    size: [(u) => hw * scl(u), (u) => hh * scl(u)],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.2,
    p: { collar: 0.58 },
  });

  // 3. Glass sheen, inner bevel, arc reflection, window glint and specular sweep.
  fx.shape(magnifierGlass, {
    name: 'lens',
    pos: lensPos,
    rot: tilt,
    size: qLens,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.2,
    p: {
      bevel: bevelUv,
      sweep: sweepT,
      sweepAmt,
      angle: LIGHT_ANGLE,
    },
  });

  // 4. Metal bezel ring with inner lip and travelling glint.
  fx.shape(magnifierRim, {
    name: 'rim',
    pos: lensPos,
    rot: tilt,
    size: qLens,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.3,
    p: {
      width: rimUv,
      angle: LIGHT_ANGLE,
      glint: glintAngle,
      glintAmt,
    },
  });

  // 5. Contracting focus ring with bracket dashes and lock flash.
  fx.shape(magnifierFocusRing, {
    name: 'focusRing',
    pos: lensPos,
    rot: tilt,
    size: (u) => (L / LENS_R) * ringScale(u) * scl(u) * ringAmt(u),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.48,
    p: {
      width: (u) => 0.032 + 0.014 * flash(u),
      spark: flash,
      flash,
    },
  });

  fx.sound('sweep', { at: 0.02, pitch: 1.05, volume: 0.22 });
  fx.sound('shimmer', { at: DURATION * lockU, pitch: 1.45, volume: 0.28 });
}

export default defineEffect({
  id: 'screen.magnifier-halftone-focus',
  title: 'Magnifier brings halftone into focus',
  category: 'screen',
  use: 'Place over a printed page or comic panel to glide a magnifying glass across it and bring the halftone dots inside the lens into crisp focus.',
  find: {
    en: [
      'magnifier brings halftone into focus',
      'magnifying glass over halftone dots',
      'comic dot screen sharpens under a lens',
      'loupe resolves printed dots',
      'halftone focus pull',
      'printed dots come into focus',
    ],
    zh: ['放大镜下网点变清晰', '放大镜半调网点聚焦', '漫画网点放大镜', '印刷网点对焦'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 2.8,
  kind: 'shimmer',
  objects: ['lens', 'rim', 'handle'],
  source: 'comic-books/screen-lens-blur',
  params: {
    dotCount: { default: 24, min: 20, max: 40, about: 'Halftone dots across the printed patch, rounded to a whole number.' },
    screenAngle: { default: 42, min: 15, max: 75, about: 'Angle of the halftone dot screen in degrees.' },
    lensRadius: { default: 1.05, min: 0.88, max: 1.25, about: 'Radius of the magnifying lens in units.' },
    zoom: { default: 1.4, min: 1.2, max: 1.7, about: 'Magnification of the halftone dots inside the lens.' },
    focusTime: { default: 0.42, min: 0.22, max: 0.66, about: 'Fraction of the play when the dots snap into crisp focus.' },
    drift: { default: 0.55, min: 0, max: 1, about: 'How far the magnifier glides across the page before it settles; 0 holds it centered.' },
    blur: { default: 0.6, min: 0.2, max: 1, about: 'Softness of the out-of-focus dots outside the lens.' },
    rimWidth: { default: 0.11, min: 0.06, max: 0.18, about: 'Thickness of the magnifier bezel in units.' },
    handleLength: { default: 1.05, min: 0.65, max: 1.4, about: 'Length of the magnifier handle in units.' },
    patchSpan: { default: 1.9, min: 1.65, max: 2.1, about: 'Half-width of the printed halftone patch in units.' },
  },
  variants: {
    newsprint: {
      about: 'Coarse dark dots in warm newsprint colours with a heavy bezel, for a comic page reveal.',
      colors: ['#a8232b', '#e8c87a', '#2f2738', '#fff6dc'],
      speed: 0.85,
      params: { dotCount: 20, screenAngle: 30, lensRadius: 1.1, zoom: 1.5, rimWidth: 0.15, blur: 0.65, drift: 0.35 },
    },
    loupe: {
      about: 'A small jeweller loupe with fine dense dots and high magnification, for inspecting a small detail.',
      speed: 1.1,
      params: { lensRadius: 0.88, zoom: 1.7, dotCount: 38, handleLength: 0.72, rimWidth: 0.07, drift: 0.75, blur: 0.85, focusTime: 0.38 },
    },
    quickSnap: {
      about: 'A centered instant focus with no drift and light blur, for a snappy UI reveal.',
      speed: 1.25,
      params: { drift: 0, focusTime: 0.24, blur: 0.3, lensRadius: 0.92, zoom: 1.3 },
    },
    slowPull: {
      about: 'A slow glide across very soft print that only resolves late, for a lingering reveal.',
      speed: 0.65,
      params: { drift: 1, focusTime: 0.62, blur: 1, lensRadius: 1.05, zoom: 1.25 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
