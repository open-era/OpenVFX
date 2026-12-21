import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paintPuddleMural } from '../../shapes/paint-puddle-mural.ts';

type Params = 'radius' | 'depth' | 'lobes' | 'ripple' | 'waves' | 'mural' | 'rays' | 'gloss' | 'drops';

/** How the spill spreads and later drains away over the whole play. */
function grow(u: number): number {
  if (u <= 0) return 0.06;
  if (u < 0.13) return 0.06 + 0.94 * ease.outCubic(u / 0.13);
  if (u < 0.64) return 1;
  if (u >= 0.90) return 0;
  return 1 - ease.inCubic((u - 0.64) / 0.26);
}

function spill(fx: Fx<Params>, calm: boolean): void {
  const { radius, depth, lobes, ripple, waves, mural, rays, gloss, drops } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const half = radius * 1.25 * k;
  const dur = fx.duration;
  const shared = {
    space: 'ground' as const,
    dur,
    size: [(u: number) => half * grow(u), (u: number) => half * depth * grow(u)] as const,
  };
  const p = {
    lobes,
    ripple: ripple * (calm ? 0.2 : 1),
    waves,
    mural,
    rays,
    gloss,
    motion: calm ? 0.15 : 1,
  };

  fx.shape(paintPuddleMural, {
    ...shared, name: 'puddle', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
    p: { ...p, pass: 0 },
  });
  fx.shape(paintPuddleMural, {
    ...shared, name: 'mural', color: 'accent', color2: 'primary', color3: 'core', glow: 0.10,
    p: { ...p, pass: 1 },
  });
  fx.shape(paintPuddleMural, {
    ...shared, name: 'ripples', color: 'core', color2: 'primary', glow: 0.24,
    p: { ...p, pass: 2 },
  });
  fx.shape(paintPuddleMural, {
    ...shared, name: 'gloss', color: 'core', color2: 'accent', glow: 0.55,
    p: { ...p, pass: 3 },
  });

  fx.sprites({
    name: 'drops', sprite: 'mote', count: Math.round(drops * fx.intensity), at: 0.01, emit: 0.06,
    from: { shape: 'disc', r: radius * 0.45 },
    speed: [0.7, 2.6], gravity: 8, drag: 2.2, life: [0.32, 0.7],
    size: [0.045, 0.09], aspect: [1, 1.3], rot: [0, 6.2831853],
    sizeOver: fall(0.3, ease.out), alphaOver: fall(0.35, ease.out),
    color: ['primary', 'secondary'], glow: 0.3,
  });

  fx.sound('splash', { volume: 0.75 });
  fx.sound('shimmer', { at: 0.12, volume: 0.35 });
}

export default defineEffect({
  id: 'liquid.paint-puddle-mural',
  title: 'Paint puddle reflecting mural',
  category: 'liquid',
  use: 'Place on a floor where spilled paint pools into a glossy puddle that mirrors a painted wall mural with rippling sun and hills.',
  find: {
    en: [
      'paint puddle',
      'puddle reflecting mural',
      'paint spill with mural reflection',
      'glossy paint pool mirroring wall art',
      'rippling fresco reflection',
    ],
    zh: ['油漆水洼', '水洼映出壁画', '颜料洼倒影', '壁画倒影', '彩漆积水'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2,
  extent: 2.0,
  extentMax: 2.6,
  kind: 'reflect',
  objects: [],
  params: {
    radius: { default: 1.55, min: 0.9, max: 2.0, about: 'Half the puddle width in units once the paint has spread.' },
    depth: { default: 0.64, min: 0.42, max: 0.86, about: 'Reach of the puddle towards the viewer as a share of its width.' },
    lobes: { default: 5, min: 2, max: 9, about: 'How many rounded scallops shape the rim of the spill.' },
    ripple: { default: 0.55, min: 0.08, max: 1, about: 'How strongly the paint ripples and bends the reflected mural.' },
    waves: { default: 4, min: 2, max: 7, about: 'How many ripple crests travel across the puddle.' },
    mural: { default: 0.62, min: 0.5, max: 0.8, about: 'Share of the puddle filled by the reflected mural panel.' },
    rays: { default: 8, min: 4, max: 14, about: 'How many painted sun rays radiate across the mural.' },
    gloss: { default: 0.55, min: 0.25, max: 1, about: 'Thickness and brightness of the wet sheen and glints.' },
    drops: { default: 12, min: 0, max: 30, about: 'Paint droplets flung around the rim; 0 for none.' },
  },
  variants: {
    sunset: {
      about: 'Warm sunset pigments pool beneath a big golden sun reflecting a desert mural.',
      colors: ['#ff7a3d', '#8a1f52', '#ffd447', '#fff6d6'],
      params: { radius: 1.85, depth: 0.72, lobes: 4, ripple: 0.5, waves: 5, mural: 0.72, rays: 12, gloss: 0.8, drops: 18 },
    },
    midnight: {
      about: 'A deep blue night spill mirrors a cool pale mural under slow dark ripples.',
      colors: ['#3f6fdc', '#131f52', '#7fe1ea', '#eafcff'],
      speed: 0.75,
      params: { radius: 1.75, depth: 0.58, lobes: 6, ripple: 0.32, waves: 3, mural: 0.56, rays: 6, gloss: 0.35, drops: 8 },
    },
    bigSpill: {
      about: 'A huge scalloped paint spill throws many beads around a broad reflected fresco.',
      colors: ['#e42a1c', '#7c0f2c', '#ffb13b', '#fff1c4'],
      params: { radius: 2.0, depth: 0.84, lobes: 3, ripple: 0.72, waves: 6, mural: 0.52, rays: 10, gloss: 0.5, drops: 30 },
    },
    mini: {
      about: 'A small neat puddle for a tile or icon, with a compact mural and only a few beads.',
      scale: 0.62,
      params: { radius: 1.05, depth: 0.58, lobes: 7, ripple: 0.42, waves: 3, mural: 0.76, rays: 6, gloss: 0.75, drops: 4 },
    },
    glassCalm: {
      about: 'A perfectly still mirror pool with thin bright glints and no splashed droplets.',
      colors: ['#9fe8e0', '#25506e', '#ffffff', '#efffff'],
      speed: 0.7,
      params: { radius: 1.62, depth: 0.66, lobes: 4, ripple: 0.1, waves: 2, mural: 0.68, rays: 8, gloss: 0.95, drops: 0 },
      parts: { ripples: { off: true } },
    },
  },
  build(fx) { spill(fx, false); },
  reduced(fx) { spill(fx, true); },
});
