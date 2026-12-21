import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cornerMirror, cornerPulse, cornerSheen } from '../../shapes/mirror-corner-pulse.ts';

type Controls = 'width' | 'height' | 'rim' | 'pulse' | 'beats' | 'glints' | 'streak';

function mirrorCorner(calm: boolean) {
  return function build(fx: Fx) {
    const { width, height, rim, pulse, beats, glints, streak } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const W = width * k;
    const H = height * k;
    const rounds = Math.max(1, Math.round(beats));
    const beatDur = fx.duration / rounds;
    const rise = 0.16;
    // One beat, local time u 0..1: fast rise to a white peak, soft fall, and a quiet gap that closes the loop.
    const beat: (u: number) => number = calm
      ? () => 0.84
      : (u: number) => {
          const t = u - Math.floor(u);
          if (t < rise) return ease.outCubic(t / rise);
          const rest = Math.max(0, 1 - (t - rise) / (1 - rise));
          return rest ** 2.2;
        };
    // A small persistent glint at the corner between beats, so the pulse breathes instead of vanishing.
    const level: (u: number) => number = calm ? () => 0.84 : (u: number) => 0.13 + 0.87 * beat(u);
    const flat = fx.look.solid > 0;
    const cx = 0.89 * W;
    const cy = 0.89 * H;
    const corner: readonly [number, number] = [cx, cy];
    const shift = fx.rand.range(-0.26, 0.26);
    const tilt = fx.rand.range(-0.32, 0.32);
    const fan = fx.rand.range(-0.3, 0.3);
    const star = fx.rand.range(0.82, 0.94);
    const core = fx.rand.range(0.21, 0.29);
    const p = pulse * k;
    const S = streak * Math.min(W, H);
    const pWid = 0.052 / (streak * Math.min(width, height));
    const closeStand = { size: keys([0, 1], [0.34, 0.93], [0.82, 0], [1, 0]) };
    const closeGlow = { size: keys([0, 1], [0.3, 0.9], [0.8, 0], [1, 0]) };
    const closeGlints = { size: keys([0, 1], [0.34, 0], [1, 0]) };

    fx.shape(cornerMirror, {
      name: 'mirror', size: [W, H], close: closeStand,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.06,
      p: { rim, shift, lit: u => (calm ? 0.72 : 0.1 + 0.9 * beat(u * rounds)) },
    });
    fx.shape(cornerSheen, {
      name: 'sheen', pos: corner, size: [S, S], close: closeGlow,
      color: 'core', color2: 'primary', color3: 'accent', alpha: u => (calm ? 0.82 : level(u)), glow: flat ? 0 : 0.55,
      p: { wid: pWid },
    });
    fx.shape(cornerPulse, {
      name: 'pulse', pos: corner, rot: tilt, close: closeGlow,
      size: u => p * (calm ? 1 : 0.68 + 0.32 * beat(u)),
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: u => (calm ? 0.9 : 0.16 + 0.84 * level(u)), glow: 0.9,
      p: { star, core: u => core * (calm ? 1 : 0.82 + 0.18 * beat(u)) },
    });
    fx.sprites({
      name: 'glints', sprite: 'flare', dur: beatDur, close: closeGlints,
      count: Math.max(1, Math.round(glints * fx.intensity)),
      from: { shape: 'disc', r: 0.06 * k, at: corner },
      dir: Math.PI * 0.25 + fan, spread: 1.5,
      speed: calm ? [0.02, 0.07] : [0.22 * k, 0.62 * k], drag: 3.2,
      life: [beatDur * 0.28, beatDur * 0.62],
      size: [0.04 * k, 0.075 * k], rot: [0, TAU],
      color: ['core', 'primary', 'accent'],
      alphaOver: keys([0, 0.35], [0.1, 1], [0.62, 0.8], [1, 0]),
      glow: 0.85,
    });
    fx.light({
      name: 'pulse', pos: corner, color: 'core', dur: beatDur,
      intensity: u => (calm ? 0.85 : beat(u)) * 1.6, radius: 1.5 * k,
      close: { alpha: keys([0, 1], [0.42, 0], [1, 0]) },
    });
    fx.sound('chime', { volume: 0.3, pitch: 1.24 });
  };
}

export default defineEffect({
  id: 'light.mirror-corner-pulse',
  title: 'Mirror corner pulse',
  category: 'light',
  use: 'Place over a wall or standing mirror when a single corner of its glass flashes with a pulsing white light.',
  find: {
    en: ['mirror corner pulsing white', 'white pulse at mirror corner', 'glowing corner on a mirror', 'single corner flash on looking glass', 'mirror corner light pulse'],
    zh: ['镜角脉冲白光', '镜子一角闪白光', '镜面角落白色脉冲', '镜子边角白光闪烁', '镜角发光'],
  },
  events: ['charge.gather', 'portal.open'],
  timing: 'loop', duration: 2, release: 0.48, attack: 0,
  extent: 1.4, extentMax: 1.9,
  kind: 'glow', objects: ['mirror'], elemental: true, needs: ['light'],
  params: {
    width: { default: 0.8, min: 0.62, max: 0.95, about: 'Half-width of the mirror in units.' },
    height: { default: 1.04, min: 0.78, max: 1.25, about: 'Half-height of the mirror in units.' },
    rim: { default: 0.12, min: 0.055, max: 0.19, about: 'Thickness of the mirror frame as a share of its half-size.' },
    pulse: { default: 0.42, min: 0.26, max: 0.72, about: 'Size of the white corner pulse in units.' },
    beats: { default: 2, min: 1, max: 4, about: 'Number of white pulses in one loop.' },
    glints: { default: 4, min: 1, max: 7, about: 'Sparkles thrown from the corner per pulse.' },
    streak: { default: 0.6, min: 0.3, max: 0.9, about: 'Length of the light streak reflected in the glass, as a share of the mirror size.' },
  },
  variants: {
    wide: {
      about: 'A wide, low vanity mirror flashes once in a slow, broad swell.',
      speed: 0.85, params: { width: 0.95, height: 0.8, rim: 0.085, pulse: 0.5, beats: 1, streak: 0.72, glints: 3 },
    },
    quick: {
      about: 'A slim frame winks three quick, small pulses from its corner.',
      speed: 1.15, params: { beats: 3, pulse: 0.38, glints: 6, streak: 0.4, rim: 0.15 },
    },
    rose: {
      about: 'A tall rose-lacquered mirror breathes one deep pink-white pulse.',
      colors: ['#ff9ad5', '#6a2a9e', '#ffe8b0'], speed: 0.78,
      params: { width: 0.64, height: 1.2, rim: 0.17, pulse: 0.62, beats: 1, streak: 0.82, glints: 2 },
    },
  },
  build: mirrorCorner(false),
  reduced: mirrorCorner(true),
});
