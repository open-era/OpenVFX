import { defineEffect, keys } from '../../core/index.ts';
import { siltSpiral } from '../../shapes/silt-spiral.ts';

type Context = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 2.4;

function eddy(fx: Context, calm: boolean) {
  const { radius, arms, curl, speed, brake, breadth, pitch, grains, bubbles } = fx.p as Record<'radius' | 'arms' | 'curl' | 'speed' | 'brake' | 'breadth' | 'pitch' | 'grains' | 'bubbles', number>;
  const scale = radius * Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.13, 0.88], [0.24, 1], [0.68, 0.94], [0.84, 0.62], [0.96, 0]);
  const settle = keys([0, 1], [0.74, 1], [0.84, 0.9], [0.91, 0.64], [0.96, 0]);
  const size = (u: number) => scale * settle(u) * (calm ? 0.92 : 0.68 + 0.32 * (1 - (1-u)**5));
  // Integral of a speed that loses a fraction of its momentum to water drag.
  const phase = (u: number) => 6.2831853 * speed * (calm ? 0.055 : 1) *
    ((1-brake) * u + brake * (1 - (1-u)**3) / 3);
  const spiral = { phase, arms: Math.round(arms), curl, breadth, pitch, open, grit: fx.p.grit! };
  fx.shape(siltSpiral, {
    name: 'current', dur: duration, size, color: 'secondary', color2: 'primary',
    p: { ...spiral, layer: 0 }, glow: 0.15,
  });
  fx.shape(siltSpiral, {
    name: 'sand', dur: duration, size, color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...spiral, layer: 1 }, glow: 0.04,
  });
  fx.shape(siltSpiral, {
    name: 'fringe', dur: duration, size, color: 'accent', color2: 'primary',
    p: { ...spiral, layer: 2 }, glow: 0.1,
  });
  fx.sprites({
    name: 'grains', sprite: 'mote', count: grains * fx.intensity, emit: 1.33,
    life: [0.5, 0.92], speed: [0.38 * scale, 1.32 * scale],
    orbit: calm ? 0.1 : 1.8, gravity: 0.84, drag: 1.3, size: [0.029, 0.059],
    sizeOver: keys([0, 0], [0.23, 1], [0.55, 0.9], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.18,
  });
  fx.sprites({
    name: 'bubbles', sprite: 'mote', count: bubbles * fx.intensity, emit: 1.22,
    life: [0.63, 1.04], speed: [0.28 * scale, 0.66 * scale], gravity: calm ? -0.55 : -2.1,
    drag: 0.9, size: [0.038, 0.077], sizeOver: keys([0, 0], [0.3, 1], [0.76, 0.78], [1, 0]),
    color: ['primary', 'core', 'primary'], glow: 0.35,
  });
  fx.sound('whoosh', { pitch: 0.7, volume: 0.42 });
}

export default defineEffect({
  id: 'water.sand-ribbons',
  title: 'Spinning underwater sand ribbons',
  category: 'water',
  use: 'Place at the centre of a seabed eddy when a passing swimmer stirs sand into twisting ribbons.',
  find: {
    en: ['spinning underwater sand ribbons', 'seabed silt spiral', 'swirling sediment', 'underwater sand vortex'],
    zh: ['水下旋转沙带', '海底泥沙漩涡', '水下扬沙', '沙粒螺旋'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, extent: 2.1, extentMax: 2.75,
  kind: 'vortex', objects: [], elemental: true,
  params: {
    radius: { default: 2, min: 1.35, max: 2.65, about: 'Reach of the current around the point of disturbance.' },
    arms: { default: 2, min: 1, max: 3, about: 'Number of sand ribbons caught in the spin.' },
    curl: { default: 0.88, min: 0.48, max: 1.18, about: 'Turns in each ribbon from its root to the outer tip.' },
    speed: { default: 1.65, min: 0.7, max: 2.5, about: 'Initial spin in turns per play before drag.' },
    brake: { default: 0.56, min: 0.1, max: 1, about: 'Share of the spin lost to drag by the end.' },
    breadth: { default: 1, min: 0.65, max: 1.45, about: 'Width of the sand and the stream on its trailing edge.' },
    pitch: { default: 0.75, min: 0.52, max: 0.94, about: 'Depth of the spiral seen across the seabed.' },
    grit: { default: 0.9, min: 0, max: 1, about: 'Roughness of the sediment in the ribbon, with 0 for a smooth edge.' },
    grains: { default: 72, min: 22, max: 126, about: 'Loose grains carried out of the spiral.' },
    bubbles: { default: 14, min: 4, max: 32, about: 'Air beads released above the sand.' },
  },
  variants: {
    slowingRibbon: {
      about: 'One broad silk ribbon spins fast, then slows to a standstill as it thins away.',
      colors: ['#ff93af', '#82285d', '#fd446d', '#ffeac3'],
      params: { arms: 1, brake: 1, speed: 2.5, breadth: 1.45, curl: 1.08, pitch: 0.9, grit: 0 },
      parts: { bubbles: { off: true }, grains: { off: true }, fringe: { off: true } },
    },
    shoal: {
      about: 'Three pale sand streams fan out in a shallow turquoise current over a sunlit shoal.',
      colors: ['#29cbc6', '#1077a6', '#f1b967', '#fff9cc'],
      params: { arms: 3, pitch: 0.56, curl: 0.59, grains: 112, bubbles: 26 },
    },
    deepPool: {
      about: 'A compact indigo eddy winds slowly around a deep pocket of dark sand.',
      colors: ['#4ebce1', '#353777', '#9a86dc', '#b2ffed'],
      params: { radius: 1.45, curl: 1.14, speed: 0.84, pitch: 0.92, bubbles: 6 },
    },
    siltBlanket: {
      about: 'A wide, slow surge of pale sand spreads low over the seabed and settles across what lies beneath it.',
      colors: ['#6fa3a0', '#6d5a3a', '#d9b46a', '#f5e7c2'],
      params: { radius: 2.6, arms: 3, curl: 0.48, speed: 0.7, brake: 1, breadth: 1.45, pitch: 0.52, grit: 0.12, grains: 126, bubbles: 4 },
    },
  },
  build(fx) { eddy(fx, false); },
  reduced(fx) { eddy(fx, true); },
});
