import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { iceFocus, iceGleam, iceLens } from '../../shapes/ice-lenses.ts';

type Controls = 'count' | 'radius' | 'spread' | 'bob' | 'rim' | 'bend' | 'fan' | 'glint' | 'sweep';

// The largest lens anchors the cluster. Smaller ones float independently in 3D space around it.
const seats = [
  [0, 0, 1, 0], [-0.84, 0.44, 0.63, -0.78], [0.25, -0.89, 0.68, 0.72], [0.61, 0.76, 0.52, 0.85],
  [-0.62, -0.72, 0.48, -0.92], [1, 0.14, 0.34, -0.58], [-0.18, 0.93, 0.39, 0.64], [-1, -0.21, 0.31, 0.52],
];

function floating(motion: number) {
  return function build(fx: Fx<Controls>) {
    const { count, radius, spread, bob, rim, bend, fan, glint, sweep } = fx.p;
    const size = Math.sqrt(fx.intensity);
    const total = Math.min(seats.length, Math.max(2, Math.round(count * size)));
    const spacing = Math.max(spread, radius * 2.05) * size;
    const start = TAU * fx.rand.next();
    const close = { size: keys([0, 1], [0.14, 1.04], [0.53, 0.35], [0.78, 0]) };
    for (let i = 0; i < total; i++) {
      const [x, y, scale, zFrac] = seats[i] as [number, number, number, number];
      const phase = start + i * 2.4;
      const tilt = (fx.rand.next() - 0.5) * 0.64;
      const r = radius * size * scale;
      const wave = (u: number) => Math.sin(phase + TAU * u);
      const posAt = (zBias: number) => (u: number): [number, number, number] => [
        x * spacing + bob * size * motion * 0.38 * Math.cos(phase + TAU * u),
        y * spacing + bob * size * motion * wave(u),
        zFrac * spacing * 0.68 + zBias + bob * size * motion * 0.45 * Math.cos(phase * 1.1 + TAU * u),
      ];
      const light = (u: number) => Math.cos(phase + TAU * u * 2);
      fx.shape(iceLens, {
        name: 'ice', facing: 'camera', pos: posAt(0), size: r / 0.91, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { rim, bend, turn: u => tilt + motion * 0.32 * wave(u), sweep: u => sweep * motion * light(u) },
      });
      // On the small satellites the curved caustic is enough; reserve the split beams
      // and moving star reflections for the three foreground lenses.
      if (scale >= 0.6) {
        fx.shape(iceFocus, {
          name: 'rays', facing: 'camera', pos: posAt(0.03 * r), size: r * 2, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0.36,
          rot: u => -0.68 + tilt * 0.5 + motion * 0.15 * wave(u),
          p: { fan, reach: u => 1.14 + motion * 0.25 * light(u) },
        });
        fx.shape(iceGleam, {
          name: 'glints', facing: 'camera', pos: posAt(0.06 * r), size: r * 1.32, close, color: 'core', color2: 'core', glow: 0.23,
          rot: u => tilt * 0.4 + 0.12 * motion * wave(u),
          p: { flash: u => glint * (0.58 + motion * 0.42 * light(u)) },
        });
      }
    }
    fx.sound('sparkle', { volume: 0.28, pitch: 1.18 });
    fx.sound('sparkle', { when: 'stop', volume: 0.16, pitch: 0.84 });
  };
}

export default defineEffect({
  id: 'ambient.ice-lenses',
  title: 'Floating ice spheres',
  category: 'ambient',
  use: 'Place a cluster of hovering ice spheres around a frozen target or above a frost shrine to split passing light.',
  find: {
    en: ['floating icy spheres refracting light', 'hovering frost orbs', 'ice lenses', 'glacial prism caustics', 'frozen crystal balls'],
    zh: ['漂浮的冰球折射光线', '悬浮冰晶球', '寒冰透镜', '冰棱折射光', '冰球闪光'],
  },
  events: ['debuff.freeze', 'buff.defense'],
  timing: 'sustained', duration: 4, attack: 0.3, release: 0.55,
  kind: 'lightcast', objects: ['ice'], elemental: true,
  extent: 2.25, extentMax: 3.25,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of ice spheres at normal intensity.' },
    radius: { default: 0.64, min: 0.42, max: 0.86, about: 'Radius of the central sphere in world units.' },
    spread: { default: 1.54, min: 1.12, max: 2.1, about: 'Distance of the outer spheres from the centre, with room for the ice.' },
    bob: { default: 0.17, min: 0.04, max: 0.31, about: 'Height of each slow hover above its resting point.' },
    rim: { default: 0.15, min: 0.06, max: 0.32, about: 'Fraction of the radius occupied by the frosted rim.' },
    bend: { default: 1, min: 0.55, max: 1.48, about: 'Curvature of the light band through the ice.' },
    fan: { default: 0.26, min: 0.11, max: 0.49, about: 'Divergence of the two rays beyond the focus.' },
    glint: { default: 0.47, min: 0.22, max: 0.64, about: 'Reach of the star reflection on each sphere.' },
    sweep: { default: 0.21, min: 0.07, max: 0.38, about: 'Distance the refracted band sweeps across each lens.' },
  },
  variants: {
    deepFreeze: { about: 'Three large, slow lenses with heavy frost for a deep freeze.', speed: 0.65, params: { count: 3, radius: 0.84, rim: 0.31, bob: 0.07 } },
    diamondDust: { about: 'A loose cloud of tiny glinting spheres for sparkling winter air.', params: { count: 8, radius: 0.43, spread: 1.88, glint: 0.62, bob: 0.26 }, speed: 1.3 },
    aurora: { about: 'Violet ice splits broad green rays for a polar light display.', colors: ['#5cebd5', '#5038b8', '#abf8ff'], params: { fan: 0.46, sweep: 0.34, bend: 1.38 } },
    rainbowBubble: { about: 'A huge floating bubble with broad prism rays casting rainbow light around it.', scale: 2, colors: { primary: '#ffb347', secondary: '#ff5d9e', accent: '#5de8ff', core: '#b6ff6b' }, speed: 0.8, glow: 1.5, parts: { rays: { size: 1.4, glow: 2.2 }, glints: { size: 0.75 } }, params: { count: 3, radius: 0.86, spread: 1.12, bob: 0.31, rim: 0.14, bend: 1.48, fan: 0.49, glint: 0.4, sweep: 0.38 } },
  },
  build: floating(1),
  reduced: floating(0.12),
});
