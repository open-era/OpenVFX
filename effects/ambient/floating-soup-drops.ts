import { defineEffect, keys } from '../../core/index.ts';
import { brothDrop, soupBowl } from '../../shapes/floating-soup-drops.ts';
import { soupTablePool } from '../../shapes/ambient-floating-soup-drops-depth.ts';

// x, height over the soup, relative diameter. Small satellites fill the outer gaps last.
const beads = [
  [-0.13, 1.16, 1], [0.66, 0.72, 0.68], [-0.74, 0.64, 0.51],
  [0.46, 1.81, 0.55], [-0.84, 1.55, 0.42], [0.95, 1.26, 0.29],
  [-0.27, 2.03, 0.32], [-0.06, 0.52, 0.26], [-1.03, 1.06, 0.28],
] as const;
// Height of the soup surface above the bowl's foot, in bowl half-sizes: the bowl stands on the table through the
// effect origin and the floating drops hover above the soup surface.
const FOOT_HEIGHT = 0.657;

export default defineEffect({
  id: 'ambient.floating-soup-drops',
  title: 'Glowing soup drops',
  category: 'ambient',
  use: 'Place at the surface of a bowl to suspend glowing beads of broth over a magic meal.',
  find: {
    en: ['floating soup drops glow', 'levitating broth droplets', 'magic soup bowl', 'glowing liquid beads', 'weightless soup'],
    zh: ['漂浮发光的汤滴', '悬浮汤汁', '魔法汤碗', '发光液滴', '失重的汤'],
  },
  events: ['pickup.item'],
  timing: 'loop', duration: 3, release: 0.5,
  center: [0, 1.385], extent: 2.02, extentMax: 2.4,
  kind: 'glow', objects: ['bowl'],
  params: {
    count: { default: 7, min: 3, max: 9, about: 'How many beads of soup hang over the bowl.' },
    radius: { default: 0.47, min: 0.32, max: 0.56, about: 'Half size of the largest floating drop.' },
    spread: { default: 1, min: 0.84, max: 1.34, about: 'Sideways spacing of the drops.' },
    height: { default: 1, min: 0.88, max: 1.23, about: 'Height of the suspended cluster over the broth.' },
    bob: { default: 0.12, min: 0.035, max: 0.19, about: 'Distance each drop bobs above and below its resting place.' },
    wobble: { default: 0.085, min: 0.02, max: 0.14, about: 'How far the broth squeezes and stretches as it rocks.' },
    halo: { default: 2.16, min: 1.8, max: 2.65, about: 'Reach of the glow around each drop.' },
    bowlSize: { default: 1.36, min: 1.05, max: 1.58, about: 'Width and depth of the soup bowl together.' },
  },
  variants: {
    tomato: { about: 'Big, slow drops of rich tomato soup for a hearty meal.', colors: ['#fa5728', '#9e1933', '#ffac32', '#fff9c6'], params: { count: 4, radius: 0.56, bob: 0.06 }, speed: 0.72 },
    pea: { about: 'A lively cloud of small green drops above a wide bowl of pea soup.', colors: ['#9ad342', '#216e41', '#f7ec70', '#ffffe3'], params: { count: 9, radius: 0.36, spread: 1.23, bowlSize: 1.56 }, speed: 1.24 },
    weightless: { about: 'Loose, luminous broth droplets for a scene with its own tableware.', parts: { bowl: { off: true } }, params: { spread: 1.31, count: 6, bob: 0.18, halo: 2.56 } },
  },
  build(fx) {
    const { count, radius, spread, height, bob, wobble, halo, bowlSize } = fx.p as Record<'count' | 'radius' | 'spread' | 'height' | 'bob' | 'wobble' | 'halo' | 'bowlSize', number>;
    const period = Math.PI * 2;
    const close = { size: keys([0, 1], [0.17, 1.04], [0.8, 0]) };
    const n = Math.max(1, Math.min(beads.length, Math.round(count * fx.intensity)));
    const soft = fx.look.edge > 0.2;
    const start = fx.rand.range(0, period);
    // The table the bowl stands on lies through the effect origin: the soup surface is FOOT_HEIGHT bowl-sizes above
    // it, and the drops and their glow float relative to that surface as before.
    const floor = FOOT_HEIGHT * bowlSize;
    const bowlOn = !fx.partOff('bowl');
    // The floor mark under the bowl: warm soup light spilled on the table, the bowl's contact shadow and a ring
    // rippling outward with the soup. It lies flat on the ground; the bowl and drops stand upright above it.
    fx.shape(soupTablePool, {
      name: 'glow', space: 'ground', pos: [0, 0], size: [1.26 * bowlSize, 0.44 * bowlSize], dur: 3, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { shadow: bowlOn ? 1 : 0, ripple: u => 0.5 + 0.5 * Math.sin(period * u * 2 + start + 1.1) },
    });
    const ripple = (u: number) => 0.115 * Math.sin(period * u * 2 + start);
    const pottery = { name: 'bowl', size: bowlSize, pos: [0, 0, floor], dur: 3, close, emissive: 0, rim: 0.16 } as const;
    // Shrink every section about the lip so the soup and pottery stay together on release.
    const turn = (profile: [number, number][]) => ({ kind: 'lathe' as const, segments: 24,
      profile: profile.map(([r, h]): [number, number] => [r, h - FOOT_HEIGHT]),
    });
    fx.mesh({ ...pottery, color: 'secondary', color2: 'secondary', color3: 'accent',
      geometry: turn([[0.35, 0], [0.37, 0.025], [0.37, 0.134]]),
      fallback: { shape: soupBowl, spec: { name: 'bowl', size: bowlSize, pos: [0, floor - 0.18 * bowlSize], dur: 3, close,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ripple } } },
    });
    fx.mesh({ ...pottery, color: 'accent', color2: 'secondary', color3: 'accent', fallback: 'none',
      geometry: turn([[0.35, 0.12], [0.54, 0.20], [0.655, 0.27], [0.744, 0.36], [0.792, 0.43]]),
    });
    fx.mesh({ ...pottery, color: 'accent', color2: 'secondary', color3: 'primary', fallback: 'none',
      geometry: turn([[0.792, 0.43], [0.849, 0.56], [0.86, 0.625], [0.89, 0.65], [0.85, 0.683]]),
    });
    fx.shape(soupBowl, {
      name: 'bowl', size: bowlSize, pos: [0, floor, 0], dur: 3, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ripple, surfaceOnly: 1 },
    });
    const drops = Array.from({ length: n }, (_, i) => {
      const [sx, sy, fraction] = beads[i]!;
      const phase = start + i * 2.38;
      const angle = (u: number) => period * u + phase;
      const x = (u: number) => sx * spread + 0.58 * bob * Math.cos(angle(u));
      const y = (u: number) => floor + sy * height + bob * Math.sin(angle(u));
      const size = radius * fraction;
      const p = {
        wobble: (u: number) => wobble * Math.sin(2 * angle(u) + 0.6),
        bend: (u: number) => 2 * wobble * Math.cos(angle(u)),
        herbs: fraction > 0.48 ? 1 : 0,
      };
      const z = (u: number) => spread * (0.27 * Math.sin(2.38 * i + 0.74) - 0.33 * sx) + bob * Math.sin(angle(u) + 0.92);
      const pos = (u: number): [number, number, number] => [x(u), y(u), z(u)];
      return { pos, angle, size, p, fraction };
    });
    const lit = drops.filter(drop => drop.fraction > 0.4);
    fx.sprites({
      name: 'glow', sprite: soft ? 'glow' : 'ring', dur: 3, close, count: lit.length,
      life: 3, size: 1, color: 'primary', glow: soft ? 1 : 0, alpha: soft ? 0.67 : 1, alphaOver: 1,
      pull: { to: [0, 0], over: 1 }, depthOffset: p => lit[p.i % lit.length]!.pos(p.u)[2],
      each: p => {
        const drop = lit[p.i % lit.length]!;
        const [x, y] = drop.pos(p.u);
        p.x += x;
        p.y += y;
        p.size *= drop.size * halo * ((soft ? 0.82 : 0.55) + 0.055 * Math.cos(2 * drop.angle(p.u)));
      },
    });
    for (const { pos, size, p } of drops) {
      fx.shape(brothDrop, {
        name: 'broth', dur: 3, pos, close, size, p,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      });
    }
    // The glowing broth lights the table around it: one light at the soup surface and one among the hovering drops.
    fx.light({
      name: 'glow', color: 'primary', pos: [0, floor + 0.12 * bowlSize], radius: 2.4 * bowlSize,
      intensity: u => 1.05 + 0.3 * Math.sin(period * u * 2 + start),
    });
    fx.light({
      name: 'glow', color: 'accent', pos: [0, floor + 1.15 * height], radius: 1.8 * height,
      intensity: u => 0.52 + 0.12 * Math.cos(period * u * 2 + start),
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0]);
  },
});
