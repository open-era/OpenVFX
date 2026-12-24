import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { silkscreenMesh, uvLampWash } from '../../shapes/tech-silkscreen-label-print.ts';

type Param =
  | 'exposureTime'
  | 'lightSpread'
  | 'meshDensity'
  | 'frameSize'
  | 'stencilSharp'
  | 'cureGlints'
  | 'motes'
  | 'sweepWidth';

const DURATION = 0.92;
const UP = Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays. `calm` slows the UV sweep, softens the lamp flash peak,
 * removes camera shake, and keeps the emerging circuit-legend stencil and sounds clear.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const W = fx.p.frameSize * k;
  const H = W * 0.74;
  const expFrac = fx.p.exposureTime;
  const spread = fx.p.lightSpread;
  const mesh = Math.round(fx.p.meshDensity);
  const sharp = fx.p.stencilSharp;
  const sweepW = fx.p.sweepWidth;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightSoft = soft && fx.look.backdrop === 'light';
  const lampCore: Role = lightSoft ? 'accent' : 'core';

  // Timing phases strictly inside DURATION so every layer finishes cleanly before 0.92 s.
  const expDur = Math.min(DURATION - 0.16, Math.max(0.24, DURATION * expFrac));
  const sweepAt = 0.055;
  const sweepDur = Math.max(0.2, expDur * 0.85);

  // ---- 1. Framed Silkscreen Mesh & Emulsion Stencil (`mesh`): holds the screen and hardens the PCB legend.
  const meshDur = DURATION - 0.04;
  const openCurve = flat
    ? keys([0, 0.55], [0.08, 1], [0.76, 1], [0.91, 0.28], [0.93, 0], [1, 0])
    : keys([0, 0.6], [0.1, 1], [0.85, 1], [1, 0.92]);
  fx.shape(silkscreenMesh, {
    name: 'mesh', dur: meshDur, size: [W * 1.15, H * 1.15],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : keys([0, 0.35], [0.07, 1], [0.74, 1], [1, 0]),
    p: {
      sweep: (u) => ease.inOut(Math.min(1, Math.max(0, (u * meshDur - sweepAt) / sweepDur))),
      mesh,
      sharp,
      open: openCurve,
    },
  });

  // ---- 2. Overhead UV Lamp Exposure Beam (`lamp`): floods across the mesh during the exposure window.
  fx.shape(uvLampWash, {
    name: 'lamp', at: sweepAt, dur: expDur, size: [W * (1.02 + 0.32 * spread), H * (1.08 + 0.32 * spread)],
    color: lampCore, color2: 'primary', color3: 'accent', glow: soft ? 0.92 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.14, calm ? 0.65 : 0.9], [0.72, calm ? 0.55 : 0.78], [1, 0]),
    p: {
      sweep: ramp(0, 1, calm ? ease.linear : ease.inOut),
      spread,
      strength: flat
        ? keys([0, 0.85], [0.15, 1], [0.74, 0.76], [0.86, 0], [1, 0])
        : keys([0, 0.2], [0.2, 1], [0.8, 0.85], [1, 0]),
    },
  });

  // ---- 3. Sweeping UV Exposure Scan Bar (`sweep`): crisp luminous light blade traversing the stencil.
  const barW = (0.095 + 0.065 * sweepW) * (flat ? Math.sqrt(chunk) : 1);
  fx.ribbon({
    name: 'sweep', at: sweepAt, dur: sweepDur,
    path: (s, u) => {
      const x = W * (-0.92 + 1.84 * (calm ? u : ease.inOut(u)));
      const y = H * (-0.7 + 1.4 * s);
      return [x, y];
    },
    width: flat
      ? keys([0, barW * 0.5], [0.12, barW], [0.82, barW * 0.85], [0.93, 0], [1, 0])
      : keys([0, barW * 0.25], [0.15, barW], [0.8, barW * 0.8], [1, 0]),
    taper: (s) => 0.4 + 0.6 * Math.sin(s * Math.PI),
    color: ['secondary', 'accent', lampCore],
    alpha: flat ? keys([0, 1], [0.929, 1], [0.93, 0]) : fall(0.7, ease.out),
    glow: soft ? 0.95 : 0,
    segments: 12,
  });

  // ---- 4. Photo-Cure Glints (`cure`): crisp star flares snapping along the hardened stencil edge.
  if (fx.p.cureGlints >= 1) {
    const glintSize = pix ? [0.095, 0.155] as const : [0.1, 0.19] as const;
    const glintAt = sweepAt + 0.03;
    const glintEmit = Math.min(sweepDur * 0.8, DURATION - glintAt - 0.26);
    const glintLifeMax = Math.max(0.18, Math.min(DURATION - glintAt - glintEmit - 0.06, 0.28 + 0.18 * expFrac));
    fx.sprites({
      name: 'cure', sprite: 'flare', at: glintAt, emit: glintEmit,
      count: fx.p.cureGlints * n,
      life: [Math.max(0.14, glintLifeMax * 0.62), glintLifeMax],
      from: { shape: 'box', w: W * 1.45, h: H * 0.95 },
      dir: UP, spread: 1.4,
      speed: calm ? [0.18, 0.42] : [0.3, 0.78],
      drag: 2.2,
      gravity: -(calm ? 0.7 : 1.45),
      size: glintSize,
      sizeOver: flat
        ? keys([0, 0.35], [0.22, 1], [0.68, 0.62], [0.72, 0])
        : keys([0, 0.2], [0.22, 1], [0.72, 0.8], [1, 0]),
      rot: pix ? 0 : [0, 1.5],
      spin: calm || pix ? 0 : [-1.8, 1.8],
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.38),
      color: [lampCore, 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 5. Airborne Emulsion Dust & UV Specks (`motes`): lifting softly off the exposed screen.
  if (fx.p.motes >= 1) {
    const moteAt = sweepAt + 0.02;
    const moteEmit = Math.min(sweepDur * 0.82, DURATION - moteAt - 0.28);
    const moteLifeMax = Math.max(0.2, Math.min(DURATION - moteAt - moteEmit - 0.06, 0.34 + 0.2 * expFrac));
    fx.sprites({
      name: 'motes', sprite: 'mote', at: moteAt, emit: moteEmit,
      count: fx.p.motes * n,
      life: [Math.max(0.16, moteLifeMax * 0.65), moteLifeMax],
      from: { shape: 'box', w: W * 1.65, h: H * 1.1 },
      dir: UP, spread: 1.25,
      speed: calm ? [0.25, 0.55] : [0.42, 0.95],
      drag: 1.3,
      gravity: -(calm ? 0.85 : 1.85),
      wobble: { amp: 0.07, freq: 1.6 },
      size: [0.055, 0.1],
      sizeOver: flat
        ? keys([0, 0.5], [0.18, 1], [0.66, 0.6], [0.7, 0])
        : keys([0, 0.3], [0.18, 1], [0.74, 0.7], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.42),
      color: [lampCore, 'secondary', 'accent'],
      glow: 1,
    });
  }

  // ---- 6. Exposure Lamp Light, Feel & Sound.
  fx.light({
    name: 'light', at: sweepAt, dur: expDur + 0.1, color: 'primary',
    intensity: keys([0, 0], [0.16, calm ? 1.0 : 1.5], [0.72, 1.1], [1, 0]),
    radius: W * (2.2 + 0.6 * spread),
  });
  fx.feel(calm ? { hitstop: 0 } : { shake: 0.05 });
  fx.sound('sweep', { at: sweepAt, volume: 0.58, pitch: 1.15 });
  fx.sound('sparkle', { at: sweepAt + sweepDur * 0.45, volume: 0.38, pitch: 1.3 });
}

export default defineEffect({
  id: 'tech.silkscreen-label-print',
  title: 'Silkscreen Label Print',
  category: 'tech',
  kind: 'sweep',
  objects: ['mesh', 'lamp'],
  source: 'silkscreen-label-print/silkscreen-mesh-light-exposure',
  use: 'A silkscreen mesh stencil is exposed under a UV lamp to harden a sharp circuit legend: play over a board, console or crafting bench.',
  find: {
    en: ['silkscreen', 'stencil', 'uv exposure', 'emulsion', 'pcb label', 'screen print', 'mesh cure', 'circuit legend', 'photo cure'],
    zh: ['丝印', '网版曝光', '感光胶', '电路板丝印', '紫外线固化', '丝网印刷', '标牌印刷'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  center: [0, 0.1],
  // At max params (frameSize 2.0, lightSpread 1.75) the UV lamp quad reaches ~3.16 horizontally and motes climb to ~2.3.
  extentMax: 3.6,
  elemental: true,
  params: {
    exposureTime: { default: 0.55, min: 0.25, max: 0.85, about: 'Share of the print spent under the active UV exposure lamp before the hardened stencil settles.' },
    lightSpread: { default: 1.0, min: 0.45, max: 1.75, about: 'Width of the UV lamp beam spreading across the mesh frame: 0.45 is a tight spotlight, 1.75 floods the screen.' },
    meshDensity: { default: 10, min: 4, max: 20, about: 'Fineness of the woven silkscreen mesh thread grid across the stencil; rounded to a whole number.' },
    frameSize: { default: 1.25, min: 0.65, max: 2.0, about: 'Half-width of the silkscreen stencil frame in units.' },
    stencilSharp: { default: 1.0, min: 0.35, max: 1.65, about: 'Crispness and line weight of the hardened circuit-legend stencil pattern emerging in the emulsion.' },
    cureGlints: { default: 12, min: 0, max: 30, about: 'How many photo-cure glint stars snap along the hardened stencil edge; 0 for none.' },
    motes: { default: 14, min: 0, max: 32, about: 'How many airborne emulsion specks drift upward from the exposed mesh; 0 for none.' },
    sweepWidth: { default: 1.0, min: 0.45, max: 1.85, about: 'Thickness of the sweeping UV exposure scan bar crossing the screen.' },
  },
  variants: {
    uvCure: {
      about: 'Deep ultraviolet darkroom exposure: vivid violet-cyan UV flood hardening a razor-sharp legend with bright cure glints.',
      colors: ['#8f5cff', '#2d1c7a', '#52f0ff', '#f7f4ff'],
      params: { exposureTime: 0.72, lightSpread: 1.45, meshDensity: 14, cureGlints: 24, stencilSharp: 1.4 },
    },
    pcbGreen: {
      about: 'Classic green solder-mask board legend: crisp mint-white silkscreen stencil exposed over emerald board tones.',
      colors: ['#34d984', '#0f5c3a', '#d8ffe8', '#ffffff'],
      params: { meshDensity: 16, stencilSharp: 1.5, lightSpread: 0.9, sweepWidth: 0.75, motes: 8 },
    },
    quickStamp: {
      about: 'A fast, compact assembly-line label flash: tight spotlight exposure with a thin sweep and no airborne dust.',
      scale: 0.78,
      speed: 1.35,
      params: { frameSize: 0.95, exposureTime: 0.35, lightSpread: 0.6, motes: 0, cureGlints: 6 },
      parts: { motes: { off: true } },
    },
    amberSafe: {
      about: 'Warm darkroom safelight bench: slow amber-gold exposure across a coarse woven screen with dense drifting specks.',
      colors: ['#ffae38', '#8c3b10', '#ffe985', '#fffcf0'],
      params: { meshDensity: 6, exposureTime: 0.82, lightSpread: 1.25, motes: 26, cureGlints: 10, sweepWidth: 1.5 },
      speed: 0.8,
    },
    blueprint: {
      about: 'Wide cyanotype engineering plate: large cyan-indigo stencil frame with heavy exposure sweep and crisp glints.',
      colors: ['#38b6ff', '#16388a', '#b8f4ff', '#ffffff'],
      params: { frameSize: 1.75, lightSpread: 1.55, meshDensity: 12, stencilSharp: 1.5, sweepWidth: 1.6, cureGlints: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
