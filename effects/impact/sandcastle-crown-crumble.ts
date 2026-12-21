import { defineEffect } from '../../core/index.ts';
import { sandParapet, sandTurret } from '../../shapes/sandcastle-crown-crumble.ts';

export default defineEffect({
  id: 'impact.sandcastle-crown-crumble',
  title: 'Sandcastle crown crumble',
  category: 'impact',
  use: 'Play at the centre of a sandcastle turret when its battlements crumble away but the tower stays standing.',
  find: {
    en: ['sandcastle tower top crumbles off', 'sand castle turret loses its crown', 'sand battlements break away', 'sand spilling down intact tower'],
    zh: ['沙堡塔顶崩落', '沙雕城垛碎裂', '沙塔顶部散落', '塔身完好沙粒滑落'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.72, extent: 1.65, extentMax: 2.12,
  kind: 'spray', objects: ['tower', 'crown'], elemental: true,
  params: {
    breadth: { default: 1, min: 0.76, max: 1.17, about: 'Width of the sand mould and its battlements.' },
    height: { default: 0.34, min: 0.19, max: 0.47, about: 'Height of the four teeth above the rim.' },
    arch: { default: 0.18, min: 0.11, max: 0.26, about: 'Radius of the doorway scooped into the tower.' },
    crumble: { default: 0.53, min: 0.32, max: 0.74, about: 'Seconds for the break to cross the entire crown.' },
    count: { default: 22, min: 9, max: 38, about: 'Loose grains released by each failing battlement.' },
    throw: { default: 1.12, min: 0.52, max: 1.72, about: 'Outward speed of the tumbling sand.' },
    clump: { default: 0.092, min: 0.055, max: 0.135, about: 'Half-width of the largest packed pieces.' },
    grain: { default: 0.16, min: 0.05, max: 0.32, about: 'Contrast of the granular texture in the sand.' },
  },
  variants: {
    drySand: { about: 'A brittle golden rim scatters a wide veil of fine dry sand.', colors: ['#edb461', '#984c2b', '#ffe7a2'], params: { throw: 1.65, count: 36, clump: 0.056, crumble: 0.37 } },
    wetSand: { about: 'A damp broad turret breaks slowly into heavy clods.', colors: ['#bd8c69', '#5b4035', '#eccda1'], params: { breadth: 1.16, height: 0.22, clump: 0.134, count: 11, throw: 0.64, crumble: 0.72 } },
    watchtower: { about: 'A narrow high crown sheds its teeth in quick succession.', params: { breadth: 0.76, height: 0.47, arch: 0.13, crumble: 0.33, grain: 0.26 } },
  },
  build(fx) {
    const { breadth, height, arch, crumble, count, throw: speed, clump, grain } = fx.p as Record<
      'breadth' | 'height' | 'arch' | 'crumble' | 'count' | 'throw' | 'clump' | 'grain', number>;
    const sweep = fx.rand.sign();
    const start = fx.rand.range(0.16, 0.21);
    const release = start + crumble;
    const calm = fx.reduced ? 0.54 : 1;
    const spray = speed * calm * Math.sqrt(fx.intensity);
    const gritSize = 1 + 0.48 * fx.look.edge;
    fx.shape(sandTurret, {
      name: 'tower', size: 1.28, dur: 1.68, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { breadth, arch, grain }, alpha: u => {
        const t = Math.max(0, (u - 0.77) / 0.23);
        return (1 - t) ** 2 * (1 + 2 * t);
      },
    });
    fx.shape(sandParapet, {
      name: 'crown', pos: [0, 0.76], size: [0.94, 0.58], dur: release,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { breadth, height, grain, sweep, phase: u => 4 * (release * u - start) / crumble },
    });
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.34 * sweep;
      const side = x > 0 ? 1 : -1;
      const at = start + (i + 0.1) * crumble / 4;
      const y = 0.55 + 0.16 * x * x + 0.58 * height;
      const dir = side > 0 ? 0.22 : Math.PI - 0.22;
      fx.sprites({
        name: 'clods', sprite: i % 2 ? 'shard' : 'square', at, emit: crumble * 0.17, count: 4 * fx.intensity,
        from: { shape: 'box', at: [x * breadth, y], w: 0.16 * breadth, h: height * 0.58 },
        dir, spread: 0.96, speed: [spray * 0.52, spray * 1.18], gravity: 10.4, drag: 0.64,
        life: [0.52, 0.69], size: [0.71 * clump, clump * 1.18], aspect: [0.76, 1.27],
        spin: [-6 * calm, 6 * calm], rot: [-0.48, 0.48], color: ['accent', 'primary', 'secondary'],
        sizeOver: u => (1 - u ** 3) * (1 - 0.12 * u), glow: 0,
      });
      fx.sprites({
        name: 'grains', sprite: 'mote', at: at + 0.025, emit: 0.22 * crumble, count: count * fx.intensity,
        from: { shape: 'box', at: [x * breadth, y - 0.1], w: 0.27 * breadth, h: height },
        dir, spread: 1.68, speed: [0.15 * spray, 1.52 * spray], gravity: 10.6, drag: 1.08,
        life: [0.46, 0.68], size: [0.022 * gritSize, 0.05 * gritSize], sizeOver: u => 1 - u ** 4,
        color: ['accent', 'primary', 'secondary'], glow: 0.08,
      });
    }
    fx.feel({ at: start, shake: 0.055 });
    fx.sound('hit', { at: start, volume: 0.34 });
  },
});
