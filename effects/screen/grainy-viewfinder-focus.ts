import { clamp01, defineEffect, ease, lerp, type Fx } from '../../core/index.ts';
import {
  viewfinderBezel,
  viewfinderBrackets,
  viewfinderGauge,
  viewfinderGrain,
  viewfinderPicture,
} from '../../shapes/grainy-viewfinder-focus.ts';

type Param =
  | 'focusTime'
  | 'blur'
  | 'hunt'
  | 'grain'
  | 'grainSize'
  | 'frameMargin'
  | 'bracketWidth'
  | 'focusBox';

const DURATION = 2.4;
const EXIT_START = 0.82;
const EXIT_END = 0.92;

/** Shared builder for the full motion play and the calm reduced-motion version (`calm`). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { focusTime, blur, hunt, grain, grainSize, frameMargin, bracketWidth, focusBox } = fx.p;
  const k = Math.min(1.3, Math.sqrt(fx.intensity));
  const shift = fx.rand.next();
  const uLock = Math.min(0.9, Math.max(0.12, focusTime));
  const lockAt = DURATION * uLock;

  // Defocus starts at full blur, pulls in fast and hunts around focus before locking crisp.
  const pull = (u: number): number => {
    const p = clamp01(u / uLock);
    if (calm) return 1 - ease.smooth(p);
    const base = 1 - ease.inOut(p);
    const wobble = hunt * 0.22 * Math.sin(p * Math.PI * 4) * (1 - p);
    return Math.max(0, base + wobble);
  };
  const defocus = (u: number): number => blur * pull(u);
  const progress = (u: number): number => ease.inOut(clamp01(u / uLock));
  const lockFlash = (u: number): number => {
    if (u < uLock) return 0;
    const t = (u - uLock) * DURATION;
    const v = Math.exp(-t * (calm ? 4 : 5.6));
    return calm ? v * 0.55 : v;
  };
  const exit = (u: number): number => 1 - ease.smooth(clamp01((u - EXIT_START) / (EXIT_END - EXIT_START)));
  // Reduced motion holds the settled viewfinder steady until it ends, so it never flashes as it appears or clears.
  const layerAlpha = (u: number): number => (calm ? 1 : exit(u));

  const sx = -0.24 + (shift - 0.5) * 0.22;
  const boxLock = 0.36 * focusBox * k;
  const boxStart = Math.min(0.78, boxLock * 1.9);
  const boxHalf = (u: number): number => {
    const p = clamp01(u / uLock);
    const pullSize = boxStart + (boxLock - boxStart) * (calm ? ease.smooth(p) : ease.inOut(p));
    const wob = calm ? 0 : hunt * 0.06 * Math.sin(p * Math.PI * 4) * (1 - p) * boxLock;
    return Math.max(boxLock * 0.8, pullSize + wob);
  };
  const grainFrame = (u: number): number => (calm ? 0 : Math.floor(Math.min(u, uLock) * DURATION * 22));
  const grainPitch = (u: number): number => lerp(54, 128, progress(u)) / Math.max(0.4, grainSize);
  const grainAmount = (u: number): number => grain * lerp(1.05, 0.38, ease.smooth(progress(u)));

  // 1. Dark viewfinder surround outside the picture window.
  fx.post(viewfinderBezel, {
    name: 'bezel', color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: layerAlpha,
    p: { margin: frameMargin, line: bracketWidth },
  });

  // 2. The camera image: a grainy out-of-focus coastal view that sharpens into crisp focus.
  fx.post(viewfinderPicture, {
    name: 'picture', color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: layerAlpha,
    p: { defocus, margin: frameMargin, shift, fringe: 1 },
  });

  // 3. Sensor grain: coarse animated speckles settle into fine grain as the image locks.
  fx.post(viewfinderGrain, {
    name: 'grain', color: 'core', color2: 'primary', color3: 'accent',
    alpha: layerAlpha,
    p: { pitch: grainPitch, density: 0.62, amount: grainAmount, frame: grainFrame, margin: frameMargin },
  });

  // 4. Viewfinder corner brackets, hunting autofocus box and centre reticle.
  fx.post(viewfinderBrackets, {
    name: 'brackets', color: 'accent', color2: 'core', color3: 'secondary',
    alpha: layerAlpha,
    p: { margin: frameMargin, boxX: sx, boxY: 0.15, boxHalf, lock: lockFlash, thick: bracketWidth },
  });

  // 5. Bottom focus-distance scale and top status pips.
  fx.post(viewfinderGauge, {
    name: 'gauge', color: 'accent', color2: 'core', color3: 'secondary',
    alpha: layerAlpha,
    p: { margin: frameMargin, progress, lock: lockFlash, thick: bracketWidth },
  });

  fx.sound('sweep', { at: 0.03, volume: 0.2, pitch: 0.78 });
  fx.sound('tick', { at: Math.max(0.05, lockAt * 0.62), volume: 0.16, pitch: 1.25 });
  fx.sound('pop', { at: lockAt, volume: 0.4, pitch: 1.5 });
  fx.sound('click', { at: DURATION * EXIT_START, volume: 0.16, pitch: 1.1 });
  fx.signal('focused', lockAt);
  if (!calm) fx.feel({ at: lockAt, shake: 0.025, zoom: 0.008 });
}

export default defineEffect({
  id: 'screen.grainy-viewfinder-focus',
  title: 'Grainy viewfinder coming into focus',
  category: 'screen',
  kind: 'hud',
  objects: [],
  use: 'Play over the whole screen when a camera viewfinder rack-focuses: heavy grain and a soft blur pull into a crisp, locked image with focus brackets and a scale.',
  find: {
    en: [
      'grainy viewfinder coming into focus',
      'noisy camera image sharpening',
      'camera focus pull into focus',
      'autofocus lock with grain',
      'viewfinder image sharpening',
    ],
    zh: ['颗粒取景器逐渐清晰', '相机对焦拉近', '噪点画面变清晰', '取景器自动对焦', '镜头对焦锁定'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 4,
  params: {
    focusTime: { default: 0.52, min: 0.3, max: 0.78, about: 'Fraction of the play at which the lens locks into crisp focus.' },
    blur: { default: 1, min: 0.4, max: 1.7, about: 'Softness of the out-of-focus image at the start.' },
    hunt: { default: 1, min: 0, max: 2.2, about: 'How much the lens hunts past focus before locking; 0 pulls straight in.' },
    grain: { default: 1, min: 0.3, max: 1.8, about: 'Amount of sensor grain before the image sharpens.' },
    grainSize: { default: 1, min: 0.5, max: 1.9, about: 'Coarseness of the sensor grain blocks.' },
    frameMargin: { default: 1, min: 0.55, max: 1.8, about: 'Width of the dark bezel around the viewfinder image.' },
    bracketWidth: { default: 1, min: 0.6, max: 1.7, about: 'Thickness of the viewfinder brackets, focus box and scale lines.' },
    focusBox: { default: 1, min: 0.65, max: 1.35, about: 'Size of the locked autofocus box around the subject.' },
  },
  variants: {
    nightVision: {
      about: 'A green phosphor low-light viewfinder whose coarse heavy grain settles into a sharp night view.',
      colors: ['#8dffab', '#1f5a3c', '#d6ffb4', '#f3ffe8'],
      params: { grain: 1.55, grainSize: 1.35, focusTime: 0.6, hunt: 1.4 },
      speed: 0.9,
    },
    quickSnap: {
      about: 'A fast camera snap with light grain and no focus gauge, for a snappy lock-on.',
      speed: 1.45,
      params: { focusTime: 0.42, grain: 0.5, blur: 0.85, hunt: 0.35 },
      parts: { gauge: { off: true } },
    },
    macro: {
      about: 'A slow amber macro hunt with a large focus box and thick brackets.',
      colors: ['#ffc24a', '#6e3413', '#fff0a8', '#fffbe8'],
      params: { focusBox: 1.3, bracketWidth: 1.45, hunt: 1.9, focusTime: 0.66, blur: 1.45 },
      speed: 0.9,
    },
    cleanStudio: {
      about: 'A clean cool studio viewfinder with no grain and thin lines for a smooth in-focus reveal.',
      colors: ['#8fd3ff', '#1d3f73', '#e6f4ff', '#ffffff'],
      params: { blur: 0.65, hunt: 0, focusTime: 0.45, bracketWidth: 0.72, grain: 0.35 },
      parts: { grain: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
