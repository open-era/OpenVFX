import { defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tarmacPlate, tarmacCrew, longShadows, shadowPenumbra } from '../../shapes/walking-shadows.ts';

const E = 4.4;
const QUAD = 5.2;
const DURATION = 4.6;
const TAU = Math.PI * 2;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

const params = {
  walkers: { default: 4, min: 2, max: 5, about: 'How many crew members walk in the line.' },
  spacing: { default: 1.45, min: 1.05, max: 1.75, about: 'Gap between walkers along the tarmac in units.' },
  pace: { default: 4.4, min: 2.5, max: 6, about: 'Strides walked across the tarmac during the play.' },
  stride: { default: 0.42, min: 0.26, max: 0.64, about: 'Swing of each walker leg and arm in radians.' },
  height: { default: 1.55, min: 1.15, max: 1.9, about: 'Height of each walker in units.' },
  stretch: { default: 2.6, min: 1.85, max: 3.5, about: 'Length of the long shadows relative to walker height.' },
  slant: { default: 0.42, min: 0.06, max: 0.62, about: 'Angle the long shadows lean up the tarmac in radians.' },
  bend: { default: 0.55, min: 0, max: 1, about: 'How far the line bows and bunches mid-walk; 0 for a straight line.' },
  dust: { default: 9, min: 0, max: 18, about: 'Dust motes kicked up along the line; 0 for none.' },
};

function scene(fx: Fx<keyof typeof params>, calm: boolean) {
  const { walkers, spacing, pace, stride, height, stretch, slant, bend, dust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(5, Math.round(walkers)));
  const gap = spacing * Math.sqrt(k) * (calm ? 0.72 : 1);
  const rise = height * k;
  const travel = calm ? 0.45 : pace * 0.76 * Math.sqrt(k);
  const phase0 = fx.rand.range(0, TAU);
  const lean = slant + fx.rand.range(-0.03, 0.03);
  const cycles = calm ? pace * 0.22 : pace;
  const baseY = -0.55;
  const cx = (u: number) => (calm ? 1.75 : -0.5 * travel) + travel * u;
  const bow = (u: number) => bend * (calm ? 0.35 : Math.sin(Math.PI * u));
  const phase = (u: number) => phase0 + TAU * cycles * u;
  const plateAlpha = (u: number) => smooth(u / 0.06) * (1 - smooth((u - 0.885) / 0.075));
  const inkAlpha = (u: number) => smooth(u / 0.07) * (1 - smooth((u - 0.895) / 0.075));
  const pathArc = (u: number) => 0.58 * bend * (calm ? 0.35 : Math.sin(Math.PI * u));

  if (!calm) {
    fx.shape(tarmacPlate, {
      name: 'tarmac', size: QUAD, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: plateAlpha,
      p: { pathY: baseY, pathArc, pathX: cx },
    });
  }
  fx.shape(shadowPenumbra, {
    name: 'penumbra', size: QUAD, glow: 0,
    color: 'accent', color2: 'secondary', color3: 'primary',
    alpha: inkAlpha,
    p: { count: n, cx, cy: baseY, spacing: gap, bend: bow, phase, stride, size: rise, stretch, slant: lean, bias: 0.055 },
  });
  fx.shape(longShadows, {
    name: 'shadows', size: QUAD, glow: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: inkAlpha,
    p: { count: n, cx, cy: baseY, spacing: gap, bend: bow, phase, stride, size: rise, stretch, slant: lean, bias: 0 },
  });
  fx.shape(tarmacCrew, {
    name: 'crew', size: QUAD, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: inkAlpha,
    p: { count: n, cx, cy: baseY, spacing: gap, bend: bow, phase, stride, size: rise },
  });
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.round(dust * fx.intensity), emit: 2.9, at: 0.3, dur: 4.25,
    from: { shape: 'box', w: 6.2, h: 1.1, at: [0, -0.35] }, dir: Math.PI / 2, spread: 1.25,
    speed: [0.18, 0.65], gravity: 0.45, drag: 1.3, life: [0.7, 1.25], size: [0.035, 0.085],
    sizeOver: (u) => 1 - 0.35 * u, alphaOver: fade(0.16, 0.42), color: ['core', 'accent', 'primary'], glow: 0.45,
  });
  for (let i = 0; i < 4; i++) {
    fx.sound('step', { at: 0.52 + i * 1.04, volume: 0.22 - 0.015 * i, pitch: 1.02 - 0.03 * i });
  }
}

export default defineEffect({
  id: 'shadow.long-walking-shadows',
  title: 'Long walking shadows on tarmac',
  category: 'shadow',
  use: 'Play over an apron or runway when a line of ground crew walks past at low sun, stretching long striding shadows across the tarmac.',
  find: {
    en: ['long walking shadows on tarmac', 'crew line shadows across apron', 'striding figures casting long shadows', 'walking silhouettes on runway concrete', 'low sun walker shadows'],
    zh: ['停机坪上的长人影', '众人走过柏油路的长影', '跑道上的行人影子', '低阳拉长的行走人影'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: E,
  kind: 'shadow',
  objects: ['tarmac', 'crew'],
  source: 'jet-bridge-telescope/bag-cart-crew-line-walk',
  params,
  variants: {
    dusk: {
      about: 'A warm low sunset throws the longest amber shadows across the whole apron under a slow line.',
      colors: ['#ffb45e', '#5b3152', '#ffe7b0'],
      speed: 0.9,
      params: { stretch: 3.45, slant: 0.46, height: 1.58, dust: 14, pace: 3.6 },
    },
    brisk: {
      about: 'A tight line of five walks quickly with a longer stride and thicker dust.',
      speed: 1.25,
      params: { walkers: 5, spacing: 1.08, pace: 5.6, stride: 0.58, dust: 16, bend: 0.85 },
    },
    noon: {
      about: 'Two walkers cross under a high sun with short crisp shadows and no dust.',
      params: { walkers: 2, stretch: 1.9, slant: 0.07, dust: 0, bend: 0.1, spacing: 1.65, height: 1.25 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
