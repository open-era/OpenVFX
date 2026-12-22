import { defineEffect, keys } from '../../core/index.ts';
import { dustJarGlass, dustJarOrbit } from '../../shapes/dust-mote-jar.ts';

type JarBuilder = Parameters<typeof defineEffect>[0]['build'];

function jar(fx: Parameters<JarBuilder>[0], calm: boolean) {
  const { breadth, wall, cap, crack, count, grain, radius, pitch, turns, trail } = fx.p as Record<'breadth' | 'wall' | 'cap' | 'crack' | 'count' | 'grain' | 'radius' | 'pitch' | 'turns' | 'trail', number>;
  const size = 1.8 * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const close = { size: keys([0, 1], [0.12, 0.98], [0.57, 0.21], [0.74, 0]) };
  const outerClose = { size: close.size, alpha: keys([0, 1], [0.22, 0]) };
  const glass = { breadth, wall, cap, crack };
  for (const [zf, a] of [[-0.18, 0.55], [0.18, 0.9]] as const) {
    fx.shape(dustJarGlass, {
      name: 'glass', pos: [0, 0, zf * breadth], facing: 'upright', size,
      close: zf > 0 ? close : outerClose, alpha: soft ? a : 1,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...glass, plane: 0 },
    });
  }
  for (const zf of [-0.18, -0.06, 0.06, 0.18] as const) {
    fx.shape(dustJarGlass, {
      name: 'lid', pos: [0, 0, zf * breadth], facing: 'upright', size,
      close: zf === 0.18 ? close : outerClose,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...glass, plane: 1 },
    });
  }

  // The dust is trapped: each strand winds around the jar axis in staggered depth planes inside the vessel.
  const n = Math.max(4, Math.round(count * Math.min(fx.intensity, 1.5) * (calm ? 0.65 : 1)));
  const phase = fx.rand.range(0, 2 * Math.PI);
  for (let i = 0; i < Math.ceil(n / 8); i++) {
    const near = i % 2 === 0;
    const cycles = Math.round(turns) + (i % 3 === 1 ? 1 : 0);
    const orbitZ = (near ? 1 : -1) * (0.04 + 0.12 * ((Math.floor(i / 2) % 3) / 2)) * breadth;
    fx.shape(dustJarOrbit, {
      name: near ? 'motes' : 'dust', pos: [0, 0, orbitZ], facing: 'upright', size,
      close: Math.abs(orbitZ) > 0.1 ? outerClose : close,
      color: near ? 'primary' : 'accent', color2: 'secondary',
      color3: near ? 'core' : 'primary', glow: 0.35,
      p: {
        breadth, count: Math.min(8, n - i * 8), radius, pitch, grain: grain * (near ? 1 : 0.72),
        phase: phase + i * 2.4, trail: calm ? 0 : trail, shine: 0.85 + 0.7 * crack,
        travel: (u) => calm ? 0.2 * Math.sin(2 * Math.PI * u) : 2 * Math.PI * u * cycles,
      },
    });
  }
  fx.shape(dustJarGlass, {
    name: 'reflections', pos: [0, 0, 0.2 * breadth], facing: 'upright', size, close: outerClose,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.12,
    p: { ...glass, plane: 2 },
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.dust-mote-jar',
  title: 'Swirling dust motes in a jar',
  category: 'ambient',
  use: 'Place at the centre of a sealed glass jar to show a tiny dust vortex trapped inside.',
  find: {
    en: ['swirling dust motes jar', 'dust circling inside glass', 'bottled dust vortex', 'jar of floating specks'],
    zh: ['罐子里旋转的尘埃', '玻璃罐里的浮尘', '瓶中微粒旋涡'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.55, extent: 1.9,
  kind: 'motes', objects: ['glass', 'lid', 'reflections'], elemental: true,
  params: {
    breadth: { default: 1, min: 0.76, max: 1.24, about: 'Width of the glass and the orbit it contains.' },
    wall: { default: 0.04, min: 0.025, max: 0.066, about: 'Thickness of the rolled glass rim and its highlights.' },
    cap: { default: 0.145, min: 0.09, max: 0.19, about: 'Height of the fluted screw lid.' },
    crack: { default: 0, min: 0, max: 1, about: 'Strength of a branching luminous fracture, 0 for intact glass.' },
    count: { default: 32, min: 16, max: 48, about: 'Number of suspended grains in the jar.' },
    grain: { default: 0.032, min: 0.021, max: 0.046, about: 'Diameter scale of the drifting dust.' },
    radius: { default: 0.46, min: 0.26, max: 0.49, about: 'Reach of the outermost orbit inside the glass.' },
    pitch: { default: 0.11, min: 0.042, max: 0.14, about: 'Vertical excursion of each elliptical path.' },
    turns: { default: 2, min: 1, max: 4, about: 'Whole turns of the main dust stream per cycle.' },
    trail: { default: 0.72, min: 0, max: 1.35, about: 'Length of the fine wakes behind large grains, 0 for none.' },
  },
  variants: {
    cracked: {
      about: 'A golden split crosses a blue jar filled with bright glowing motes for a damaged relic.',
      colors: ['#68deff', '#414cb5', '#ffb54c', '#fff6c3'], params: { crack: 1, grain: 0.044, count: 23, trail: 0.38 },
    },
    fireflies: {
      about: 'A wide, moss-green jar holds a few slow yellow lights for a summer night.',
      colors: ['#ccff63', '#368474', '#ffb638', '#fff6b7'], params: { turns: 1, breadth: 1.21, count: 16, grain: 0.046, trail: 0 },
    },
    sandstorm: {
      about: 'A tall narrow jar holds a dense, fast coil of copper dust for a captured storm.',
      colors: ['#ffc573', '#b44e31', '#ff9959', '#fff3cf'], params: { turns: 4, breadth: 0.79, count: 48, grain: 0.023, trail: 1.3 },
    },
  },
  build(fx) { jar(fx, false); },
  reduced(fx) { jar(fx, true); },
});
