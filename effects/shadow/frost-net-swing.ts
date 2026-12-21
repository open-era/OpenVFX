import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { frostNet } from '../../shapes/frost-net-swing.ts';

type Control = 'radius' | 'swing' | 'pitch' | 'cord' | 'sag' | 'crystals' | 'linger' | 'shade';

function build(fx: Fx<Control>) {
  const { radius, swing, pitch, cord, sag, crystals, linger, shade } = fx.p as Record<Control, number>;
  const seed = fx.rand.range(1, 16);
  const phase = fx.rand.range(-0.35, 0.35);
  const tilt = fx.rand.range(-0.16, 0.16);
  const angle = (u: number) => {
    const x = Math.cos(2 * Math.PI * u + phase);
    return swing * (fx.reduced ? 0.12 : 1) * x * (1 + linger * (1 - x * x));
  };
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.18, 0.92], [0.7, 0], [1, 0]) };
  const ground = { size, close, space: 'ground' as const, glow: 0 };
  fx.shape(frostNet, {
    ...ground, name: 'frost', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { pass: 0, seed },
  });
  fx.shape(frostNet, {
    ...ground, name: 'crystals', color: 'core', color2: 'accent', color3: 'primary',
    p: { pass: 1, seed, crystals },
  });
  fx.shape(frostNet, {
    ...ground, name: 'netShadow', color: fx.recoloured('netShadow', true) ? 'primary' : 'secondary',
    color2: 'primary', color3: 'accent', p: { pass: 2, seed, tilt, angle, pitch, cord, sag, shade },
  });
  fx.sound('wind', { loop: true, volume: 0.065, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.frost-net-swing', title: 'Swinging net shadow on frost', category: 'shadow',
  use: 'Place on frozen ground beneath a hanging net to cast its swaying diamond pattern over the ice.',
  find: {
    en: ['swinging net shadow frost', 'fishing net shadow on ice', 'swaying rope net casting crisscross shadows', 'moving diamond mesh on frosty ground'],
    zh: ['霜地上摇摆的网影', '渔网投影扫过冰面', '冰霜上的菱形网格阴影', '绳网晃动的影子'],
  },
  kind: 'shadow', objects: ['frost', 'crystals'], events: [],
  timing: 'loop', duration: 4, release: 0.6, extent: 2.8, extentMax: 3.9,
  params: {
    radius: { default: 2.8, min: 1.9, max: 3.9, about: 'Half width of the frosted ground in world units.' },
    swing: { default: 0.58, min: 0.16, max: 0.86, about: 'Peak deflection of the hanging net in radians.' },
    pitch: { default: 0.32, min: 0.22, max: 0.48, about: 'Spacing of the diamond knots as a fraction of the frost radius.' },
    cord: { default: 0.015, min: 0.009, max: 0.022, about: 'Half thickness of each projected rope in patch radii.' },
    sag: { default: 0.14, min: 0.04, max: 0.26, about: 'Extra drop at the middle of the loose bottom rope.' },
    crystals: { default: 2.5, min: 1.7, max: 4.6, about: 'Clusters of frost branches per ground radius.' },
    linger: { default: 0.13, min: -0.36, max: 0.39, about: 'How long the net hangs at either end of its arc.' },
    shade: { default: 0.82, min: 0.52, max: 1, about: 'Depth of the shadow cast by each strand.' },
  },
  variants: {
    trawl: { about: 'Heavy ropes bow deeply under a slow, wide swing.', speed: 0.65,
      params: { pitch: 0.46, cord: 0.022, sag: 0.25, swing: 0.78, linger: 0.33 } },
    gauze: { about: 'A taut fine mesh stirs lightly over a pale blue ice crust.', colors: ['#75c7df', '#325496', '#d7fff9'],
      params: { pitch: 0.23, cord: 0.01, sag: 0.055, swing: 0.2, crystals: 4.6 } },
    dusk: { about: 'Low violet light casts a quick dark lattice over coarse golden frost.', speed: 1.35,
      colors: ['#eda976', '#473061', '#ffe7af'], params: { crystals: 2.3, shade: 1, swing: 0.85, linger: -0.25 } },
  },
  build, reduced: build,
});
