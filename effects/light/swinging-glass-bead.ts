import { defineEffect, keys } from '../../core/index.ts';
import { swingingBead } from '../../shapes/swinging-glass-bead.ts';

type Frame = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function swing(fx: Frame, calm: boolean) {
  const { length, radius, swing, thickness, glint, focus, grain } = fx.p as Record<'length' | 'radius' | 'swing' | 'thickness' | 'glint' | 'focus' | 'grain', number>;
  const phase = fx.rand.range(0, Math.PI * 2);
  const sweep = (u: number) => Math.cos(u * Math.PI * 2 + phase);
  const angle = (u: number) => swing * (calm ? 0.09 : 1) * sweep(u);
  const size = Math.max(length * Math.sin(swing) + radius * 1.36, length * 0.56 + radius * 1.32);
  const flare = (u: number) => {
    const beam = (sweep(u) - 0.19) / focus;
    return glint * (calm ? 0.18 : 0.12 + 0.88 * Math.exp(-beam * beam));
  };
  const p = { span: length / size, radius: radius / size, cord: thickness / size, angle, grain,
    sweep: (u: number) => sweep(u) * (calm ? 0.1 : 1), flare };
  const close = { size: keys([0, 1], [0.27, 0.92], [0.82, 0], [1, 0]) };
  const closeSlice = { size: close.size, alpha: keys([0, 1], [0.18, 0.5], [0.42, 0], [1, 0]) };
  // Draw back-to-front in painter's order (three draws fx.shape by emit order with depthWrite off).
  for (const slice of [-0.86, -0.72, -0.56, -0.40, -0.22]) {
    fx.shape(swingingBead, {
      name: 'bead', size, color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [0, 0, slice * radius], facing: 'upright', p: { ...p, layer: 3, slice }, close: closeSlice, glow: 0,
    });
  }
  fx.shape(swingingBead, {
    name: 'cord', size, color: 'primary', color2: 'secondary', color3: 'accent',
    pos: [0, 0, 0], facing: 'upright', p: { ...p, layer: 0 }, close, glow: 0,
  });
  fx.shape(swingingBead, {
    name: 'bead', size, color: 'primary', color2: 'secondary', color3: 'accent',
    pos: [0, 0, 0], facing: 'upright', p: { ...p, layer: 1 }, close, glow: 0,
  });
  for (const slice of [0.22, 0.40, 0.56, 0.72, 0.86]) {
    fx.shape(swingingBead, {
      name: 'bead', size, color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [0, 0, slice * radius], facing: 'upright', p: { ...p, layer: 3, slice }, close: closeSlice, glow: 0,
    });
  }
  fx.shape(swingingBead, {
    name: 'glint', size, color: fx.recoloured('glint', true) ? 'primary' : 'core', color2: 'primary',
    pos: [0, 0, 0.58 * radius], facing: 'upright', p: { ...p, layer: 2 }, close: closeSlice, glow: 0.52,
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'light.swinging-glass-bead',
  title: 'Swinging glass bead',
  category: 'light',
  use: 'Centre the swing beneath a hook for a glass charm that flashes on each pass, with a short hold for a pickup reveal.',
  find: {
    en: ['swinging glass bead flashes', 'swaying pendant', 'glinting bead on string', 'crystal pendulum', 'hanging glass charm'],
    zh: ['摆动的玻璃珠闪光', '摇晃的吊坠', '水晶摆锤', '绳上的玻璃珠'],
  },
  events: ['pickup.item'],
  kind: 'glints',
  objects: ['cord', 'bead'],
  timing: 'loop', duration: 2, release: 0.42,
  extent: 1.82, extentMax: 2.65,
  params: {
    length: { default: 1.84, min: 1.38, max: 2.22, about: 'Distance from the suspension point to the bead centre.' },
    radius: { default: 0.53, min: 0.32, max: 0.68, about: 'Radius of the round threaded bead.' },
    swing: { default: 0.58, min: 0.16, max: 0.86, about: 'Angle from vertical at each turning point in radians.' },
    thickness: { default: 0.041, min: 0.029, max: 0.071, about: 'Half-width of the cord through the bead.' },
    glint: { default: 1.14, min: 0.32, max: 1.44, about: 'Reach of the reflected star in bead radii.' },
    focus: { default: 0.28, min: 0.14, max: 0.52, about: 'Width of the light beam that sets the length of each flash.' },
    grain: { default: 0, min: 0, max: 1, about: 'Amount of turned wood grain, with 0 for polished glass.' },
  },
  variants: {
    wooden: {
      about: 'A slow wooden bead on a thick cord for a quiet hanging ornament.',
      colors: ['#c98043', '#522511', '#ffcb81'], speed: 0.42,
      params: { grain: 1, swing: 0.32, thickness: 0.046, radius: 0.57 }, parts: { glint: { off: true } },
    },
    ruby: {
      about: 'A small ruby charm swings in a broad fast arc with a sharp reflection.',
      colors: ['#fb3554', '#6c083f', '#ffab6c'], speed: 1.24,
      params: { radius: 0.36, length: 2.1, swing: 0.79, focus: 0.15, glint: 1.4 },
    },
    seaGlass: {
      about: 'A large sea-green bead rocks gently on a short thread in diffuse light.',
      colors: ['#40cfa8', '#105184', '#b6ffda'], speed: 0.76,
      params: { radius: 0.65, length: 1.46, swing: 0.23, glint: 0.55, focus: 0.5 },
    },
    redGlide: {
      about: 'A plain red ball floats untethered and glides slowly from side to side without a flash.',
      colors: ['#ff3030', '#961818', '#f04a3c'], speed: 0.32,
      params: { radius: 0.64, length: 2.05, swing: 0.31, thickness: 0.029 },
      parts: { cord: { off: true }, glint: { off: true } },
    },
  },
  build(fx) { swing(fx, false); },
  reduced(fx) { swing(fx, true); },
});
