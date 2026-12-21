import { defineEffect, fall, keys, type Fx } from '../../core/index.ts';
import { flybyPod, flybySeed } from '../../shapes/seed-pod-flyby.ts';

// Project a constant approach speed onto the image plane, normalised to the near pass.
function project(u: number, depth: number): number {
  return u / (1 + depth * (1 - u));
}

function build(fx: Fx) {
  const { count, radius, size, seedSize, spread, depth, spin, pollen } = fx.p as Record<
    'count' | 'radius' | 'size' | 'seedSize' | 'spread' | 'depth' | 'spin' | 'pollen', number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(count * k));
  const start = fx.rand.angle();
  const travel = radius * k * (calm ? 0.36 : 1);
  const lens = calm ? 0.25 : depth;
  const split = keys([0, 0], [0.29, 0], [0.44, 0.8], [0.65, 1]);
  const exit = fall(0.81);

  // Later arrivals sit behind the first pods until the latter pass the camera.
  for (let i = n - 1; i >= 0; i--) {
    const a = start + i * 2.4 + 0.09 * Math.sin(fx.rand.angle());
    const x = Math.cos(a), y = Math.sin(a);
    const at = 0.28 * i / (n - 1);
    const dur = 0.74 + 0.04 * Math.cos(fx.rand.angle());
    const turn = (i % 2 ? -1 : 1) * spin * (calm ? 0.1 : 1);
    const reach = travel * (0.91 + 0.09 * Math.cos(fx.rand.angle()));
    const width = size * k * (0.92 + 0.08 * Math.sin(fx.rand.angle()));
    const along = (u: number) => reach * ((calm ? 1.12 : 0.095) + 0.91 * project(u, lens));
    const podSize = (u: number) => width * (calm ? 1.08 : 0.41 + 1.12 * project(u, lens));
    const rot = (u: number) => a + 0.74 + turn * (u - 0.4);
    const pop = at + dur * 0.36;
    const r = along(0.36);
    fx.sprites({
      name: 'pollen', at: pop, from: { shape: 'point', at: [r * x, r * y] },
      sprite: 'mote', count: Math.round(pollen * k), life: [0.27, 0.51],
      dir: a, spread: 3.8, speed: [0.8, calm ? 1.6 : 4.2], gravity: 1.8, drag: 1.6,
      size: [0.036 * k, 0.084 * k], sizeOver: fall(0.38), color: ['core', 'accent', 'secondary'], glow: 0.43,
    });
    fx.shape(flybyPod, {
      name: 'pods', at, dur, pos: u => [x * along(u), y * along(u)], rot,
      size: podSize, alpha: exit, color: 'primary', color2: 'secondary', color3: 'accent', p: { split },
    });

    // Paired kernels peel out at different depths. Each shares a quad with its wake.
    for (const j of [-1, 1]) {
      const heading = a + j * spread + 0.19 * Math.cos(fx.rand.angle());
      const dx = Math.cos(heading), dy = Math.sin(heading);
      const length = travel * (0.84 + 0.12 * Math.sin(fx.rand.angle()));
      const life = (j < 0 ? 0.41 : 0.53) + 0.065 * Math.sin(fx.rand.angle());
      const sx = r * x + j * podSize(0.36) * 0.36 * Math.cos(rot(0.36));
      const sy = r * y + j * podSize(0.36) * 0.36 * Math.sin(rot(0.36));
      const grain = seedSize * k * (j < 0 ? 1.28 : 1.06);
      const scale = (u: number) => grain * (calm ? 0.92 : 0.24 + 1.75 * project(u, lens));
      fx.shape(flybySeed, {
        name: 'seeds', at: pop, dur: life, rot: heading,
        pos: u => {
          const d = length * project(u, lens) - scale(u) * 0.82;
          return [sx + dx * d, sy + dy * d];
        },
        size: u => scale(u) * 1.85,
        p: { wake: u => calm ? 0 : Math.min(1, 1.6 * u) * exit(u), turn: u => turn * u },
        color: 'accent', color2: 'secondary', color3: 'core', alpha: exit,
      });
    }
  }
  fx.sound('hit', { at: 0.26, volume: 0.48 });
  fx.feel({ shake: 0.08 });
}

export default defineEffect({
  id: 'nature.seed-pod-flyby', category: 'nature', title: 'Seed pod flyby',
  use: 'Place at the vanishing point when ripe pods burst open and their seeds rush past the viewer.',
  find: {
    en: ['seed pods bursting past camera', 'seed shells flying toward viewer', 'explosive seed dispersal', 'plant pod flyby', 'seeds rushing past lens'],
    zh: ['种荚在镜头前爆开', '种子迎面飞来', '果荚爆裂', '种子掠过镜头'],
  },
  events: ['hit.heavy'], kind: 'spray', objects: ['pods'], elemental: true,
  // Include the near-plane quads of the turning valves and the seed wakes.
  timing: 'once', duration: 1.2, extent: 4.7, extentMax: 6.4,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of pods crossing the view.' },
    radius: { default: 2.85, min: 1.9, max: 3.8, about: 'Radial travel to the near plane in units.' },
    size: { default: 1.14, min: 0.74, max: 1.5, about: 'Half-length of the approaching husk in units.' },
    seedSize: { default: 0.32, min: 0.19, max: 0.49, about: 'Half-length of a passing kernel in units.' },
    spread: { default: 0.87, min: 0.36, max: 1.44, about: 'Angle in radians between the seed paths of one pod.' },
    depth: { default: 2.1, min: 0.6, max: 3.8, about: 'Perspective acceleration as the pods approach the lens.' },
    spin: { default: 1.75, min: 0.4, max: 3.5, about: 'Tumble in radians over a pass.' },
    pollen: { default: 9, min: 4, max: 18, about: 'Pollen grains shaken from each splitting case.' },
  },
  variants: {
    harvest: { about: 'Two large golden pods roll slowly past with oversized seeds.', speed: 0.74, colors: ['#df9635', '#773823', '#ffdc70'], params: { count: 2, size: 1.5, seedSize: 0.48, spin: 3 } },
    crossfire: { about: 'A dense volley of small pods scatters seeds across the view.', speed: 1.2, params: { count: 4, spread: 1.42, depth: 1, size: 0.8, pollen: 14 } },
    nightBloom: { about: 'Violet husks send tight fans of luminous green seeds toward the lens.', colors: ['#ac7cef', '#503390', '#afff65'], params: { spread: 0.38, depth: 3.5, radius: 3.6, seedSize: 0.4 }, parts: { pollen: { off: true } } },
  },
  build, reduced: build,
});
