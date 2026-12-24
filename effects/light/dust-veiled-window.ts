import { defineEffect, fade, keys, materialShape, type Fx } from '../../core/index.ts';
import { dustBank, windowReflection } from '../../shapes/dust-veiled-window.ts';

const TAU = Math.PI * 2;

const params = {
  radius: { default: 2.05, min: 1.5, max: 2.9, about: 'Half-width of the reflected window image.' },
  height: { default: 0.8, min: 0.55, max: 1.05, about: 'Height of the reflected window relative to its width.' },
  panes: { default: 3, min: 2, max: 5, about: 'Number of casement panes across the reflected window.' },
  lean: { default: 0.16, min: 0.04, max: 0.3, about: 'Slant of the reflected window frame and mullions.' },
  drift: { default: 0.55, min: 0.15, max: 1, about: 'Sideways travel of the drifting dust across the window.' },
  veil: { default: 0.85, min: 0.35, max: 1.4, about: 'Thickness and opacity of the drifting dust veil.' },
  soften: { default: 0.76, min: 0.15, max: 1, about: 'How much the dust diffuses and dims the reflected window.' },
  curl: { default: 0.85, min: 0.3, max: 1.4, about: 'How far the dusty billows and threads billow out of line.' },
  motes: { default: 26, min: 8, max: 60, about: 'Dust motes drifting through the light each second.' },
  grain: { default: 0.06, min: 0.034, max: 0.09, about: 'Size of the nearest drifting dust motes.' },
};

type P = keyof typeof params;

function veiled(calm: boolean) {
  return function build(fx: Fx<P>) {
    const { radius, height, panes, lean, drift, veil, soften, curl, motes, grain } = fx.p as Record<P, number>;
    const k = Math.sqrt(fx.intensity);
    const W = radius * k;
    const H = W * height;
    const flat = fx.look.solid > 0;
    const travel = drift * k * (calm ? 0.15 : 1);
    const phase = fx.rand.next() * TAU;
    const phase2 = phase + 2.3 + fx.rand.range(-0.6, 0.6);
    const close = { size: keys([0, 1], [0.34, 0]) };
    const sway = (u: number, p: number) => Math.sin(u * TAU + p);
    const breathe = (u: number, p: number) => 0.62 + 0.38 * Math.cos(u * TAU + p * 0.7);

    fx.shape(windowReflection, {
      name: 'reflection', size: [W, H], close,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.34,
      p: { panes: Math.round(panes), lean, bars: 0.15, soft: soften, sweep: u => 0.62 + 0.38 * Math.cos(u * TAU + phase), phase },
      alpha: flat ? 1 : 0.94,
    });

    fx.volume({
      name: 'haze', fallback: dustBank, ...materialShape('earth'), color2: 'accent',
      pos: u => [travel * sway(u, phase), 0.05 * H + 0.06 * H * Math.cos(u * TAU + phase * 1.3)] as const,
      size: [W * 1.18, H * 1.22],
      thickness: 0.5, density: u => flat ? 1 : veil * (0.68 + 0.32 * breathe(u, phase)), turbulence: curl, flow: 0.5,
      alpha: flat ? 1 : 0.95, glow: 0.32, close,
      p: { phase: phase * 0.7, travel: travel * 1.15, curl, thick: flat ? veil * 0.95 : 0.95, strand: 0 },
    });

    fx.shape(dustBank, {
      name: 'wisps',
      pos: u => [-travel * 0.72 * sway(u, phase2), -0.1 * H + 0.05 * H * Math.sin(u * TAU + phase2 * 1.2)] as const,
      size: [W * 1.12, H * 0.72], close,
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0.34,
      p: { phase: phase2, travel: travel * 1.5, curl, thick: veil * 1.05, strand: 1 },
      alpha: flat ? 1 : 0.96,
    });

    fx.sprites({
      name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [2, 3],
      from: { shape: 'box', w: 1.85 * W, h: 1.75 * H, at: [0, 0.04 * H] },
      flight: {
        from3d: { shape: 'sphere', at: [0, 0.04 * H, 0.5 * k], r: 0.62 * k },
        tilt: calm ? 0.12 : 0.35, dragZ: 0.6, flowZ: 0.12 * (calm ? 0.3 : 1),
      },
      speed: [0.02, calm ? 0.06 : 0.22], gravity: -0.06, drag: 0.7,
      wobble: { amp: 0.09 * k * (calm ? 0.3 : 1), freq: 0.85 },
      size: [grain * 0.6 * k, grain * 1.15 * k],
      sizeOver: keys([0, 0], [0.2, 1], [0.78, 0.85], [1, 0]), alphaOver: fade(0.12, 0.3),
      color: ['core', 'accent', 'primary'], glow: 0.82,
      close: { size: keys([0, 1], [0.32, 0]) },
    });

    fx.sound('sweep', { loop: true, pitch: 0.62, volume: 0.07 });
  };
}

export default defineEffect({
  id: 'light.dust-veiled-window',
  title: 'Dust-veiled window reflection',
  category: 'light',
  use: 'Place where a reflected window falls across a glass wall or floor and drifting dust softens its bright panes.',
  find: {
    en: [
      'drifting dust softens window reflections',
      'dust veil over window reflection',
      'hazy window reflection in dust',
      'motes drifting across reflected window',
      'softened reflection of a window',
    ],
    zh: ['浮尘柔化窗户倒影', '尘埃中的窗影', '飘尘遮映玻璃反光', '柔和窗格倒影', '窗前浮尘'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.9, attack: 0.4,
  extent: 3.05, extentMax: 4.5,
  kind: 'fog', objects: [],
  params,
  variants: {
    thickVeil: {
      about: 'Thick slow ochre dust nearly erases the reflected window.',
      colors: ['#ffc98a', '#7d4f3a', '#ffdfb0', '#fff8e8'],
      params: { veil: 1.35, soften: 0.96, drift: 0.34, curl: 1.26, motes: 44, panes: 3 },
      speed: 0.7,
    },
    crispMotes: {
      about: 'Thin cool dust leaves a crisp blue window hung with bright motes.',
      colors: ['#a9d8ff', '#3d618c', '#d9f2ff', '#ffffff'],
      params: { veil: 0.38, soften: 0.16, drift: 0.82, motes: 54, grain: 0.082, panes: 4, curl: 0.42 },
      speed: 1.2,
    },
    sashWindow: {
      about: 'A tall narrow two-pane sash window in pale dust drifting quickly.',
      colors: ['#ffe4c2', '#8b6a5a', '#fff0d8', '#fffdf6'],
      params: { radius: 1.55, height: 1.02, panes: 2, lean: 0.08, drift: 0.95, soften: 0.55, motes: 18, curl: 0.55 },
      speed: 1.35,
    },
    flourHaze: {
      about: 'Pale warm flour dust hangs as a wide backlit haze behind a kitchen work space.',
      colors: ['#fff1d8', '#cbb08a', '#fff8ea', '#fffef8'],
      params: { radius: 2.55, height: 1.04, panes: 4, lean: 0.1, drift: 0.55, veil: 1.4, soften: 1, curl: 1.35, motes: 52, grain: 0.042 },
      parts: { reflection: { off: true }, wisps: { glow: 0.7 } },
      speed: 0.85,
    },
  },
  build: veiled(false),
  reduced: veiled(true),
});
