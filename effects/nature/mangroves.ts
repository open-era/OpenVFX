import { TAU, bump, clamp01, defineEffect, fade, fall } from '../../core/index.ts';

import { mangroveRoots, mangroveWater } from '../../shapes/nature-mangrove.ts';

/** One tide, ebbing and returning. 6 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), and the ripples turn whole cycles in it. */
const PERIOD = 6;
// Seconds the ending takes after stop().
const RELEASE = 0.8;
/** Half the width the web of roots stands across, in units. */
const WIDTH = 2.4;
/** Height of the mud line above the bottom of the effect's square's middle: the roots stand on y = 0. */
const MID = 1.1;

export default defineEffect({
  id: 'nature.mangroves',
  title: 'Tidal mangrove roots',
  category: 'nature',
  kind: 'reflect',
  objects: ['roots'],
  use: 'A mangrove shore as the tide ebbs: a web of arched stilt roots stands out of brown water, each root mirrored in it. Place it at the mud line of the scene and stop it when the swamp is left.',
  find: {
    en: ['mangrove', 'tidal forest', 'stilt roots', 'swamp', 'tide', 'arched roots', 'root lattice', 'low tide', 'brackish water', 'estuary'],
    zh: ['红树林', '潮汐', '支柱根', '沼泽', '退潮', '拱形根系', '河口'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.5,
  extent: 3.2,
  // The mud line sits a little below the middle of the square, so the arches have room to rise.
  center: [0, MID],
  extentMax: 3.6,
  params: {
    arch: { default: 1, min: 0.6, max: 1.6, about: 'How high the roots arch, as a share of the usual height: 0.6 low and squat, 1.6 tall stilts.' },
    spacing: { default: 0.8, min: 0.5, max: 1.3, about: 'Distance between neighbouring arches along the shore, in units: 0.5 a dense web, 1.3 a few wide arches.' },
    thick: { default: 1, min: 0.6, max: 2.2, about: 'Thickness of the roots.' },
    level: { default: 0.7, min: 0.3, max: 1.1, about: 'Height of the water at high tide, in units above the mud.' },
    tide: { default: 0.6, min: 0, max: 0.8, about: 'Share of the water that drains away at low tide; 0 holds the water still.' },
    murk: { default: 0.4, min: 0.15, max: 0.8, about: 'How thick and dark the water is: low and you see through it, high and it is a brown soup (flat styles draw only its surface and the mud).' },
    drips: { default: 6, min: 0, max: 16, about: 'Drops falling from the roots into the water per second; 0 for none.' },
    glints: { default: 10, min: 2, max: 24, about: 'Glints sparkling on the water surface per second.' },
  },
  variants: {
    ebb: {
      about: 'A deep ebb: the water falls away to a shallow film and the roots stand high on their stilts.',
      params: { level: 1.1, tide: 0.8, arch: 1.3 },
    },
    flood: {
      about: 'A flooded forest: still, murky water drowns the roots to the knee and the surface glitters.',
      colors: ['#7a5a32', '#c9a45a', '#bfe8ff'], params: { level: 1.1, tide: 0, murk: 0.8, glints: 20 },
    },
    swamp: {
      about: 'A sickly swamp: thick green roots over dark, murky water that drips steadily.',
      colors: ['#6f9a2a', '#3b4f14', '#d9ff7a'], params: { thick: 1.3, murk: 0.8, drips: 14, spacing: 0.8, arch: 1.3 },
    },
    moonlit: {
      about: 'A moonlit estuary: pale, sparse roots whose reflections shimmer in clear water.',
      colors: ['#9fb8ff', '#4a5fb8', '#f2f6ff'], params: { spacing: 1.2, arch: 1.4, murk: 0.15, glints: 24, drips: 2 },
    },
    barrier: {
      about: 'A woven flood barrier: a tight, dense lattice of thick dark roots holds back high still flood water.',
      colors: ['#3e2c14', '#9a7a42', '#a8d8c0'], params: { spacing: 0.55, thick: 1.8, arch: 1.5, level: 1.0, tide: 0, murk: 0.65, drips: 12, glints: 4 },
    },
  },
  source: 'mangroves/arching-root-lattice',
  build(fx) {
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const high = fx.p.level;
    const drain = fx.p.tide;
    /** The water's height above the mud at layer time u: high at the start, lowest half way, back at the end. */
    const level = (u: number): number => high * (1 - drain * 0.5 * (1 - Math.cos(TAU * u)));
    const kr = (u: number): number => clamp01(0.1 + (level(u) / 1.1) ** 1.2);
    const size: [number, number] = [WIDTH + 0.6, 2.4];
    // Flat styles have no see-through paint, so the water there is its surface and the mud only.
    const murk = soft ? fx.p.murk : 0;

    // ---- the water and mud, then the roots standing out of it
    fx.shape(mangroveWater, {
      name: 'water', pos: [0, MID], size, color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0.5,
      p: { cy: MID, level, murk, wid: WIDTH, shrink: 1 }, close: { alpha: fall(0.3), p: { shrink: fall(0) } },
    });
    fx.shape(mangroveRoots, {
      name: 'roots', pos: [0, MID], size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.5,
      p: { cy: MID, level, kr, arch: fx.p.arch, spacing: fx.p.spacing, thick: Math.max(1, chunk * 0.8) * fx.p.thick, wid: WIDTH + 0.4, shrink: 1 }, close: { alpha: fall(0.3), p: { shrink: fall(0) } },
    });

    // ---- drops fall from the roots and glints sparkle on the water
    fx.sprites({
      name: 'drips', sprite: 'drop', rate: fx.p.drips * fx.intensity, life: [0.35, 0.6],
      from: { shape: 'box', w: WIDTH * 1.7, h: 0.5, at: [0, 0.85 + 0.3 * high] }, dir: -Math.PI / 2, spread: 0.2, speed: [0.1, 0.5], gravity: 7, drag: 0.1,
      size: [0.05, 0.09], sizeOver: pix ? fall(0.5) : fall(0.6), alphaOver: pix ? undefined : fade(0.05, 0.3), color: ['core', 'accent'], glow: 0.7, close: { size: fall(0) },
    });
    fx.sprites({
      name: 'glints', sprite: 'mote', rate: fx.p.glints * fx.intensity, life: [0.3, 0.6],
      from: { shape: 'box', w: WIDTH * 1.9, h: 0.4 * high + 0.1, at: [0, high * (1 - drain * 0.5)] }, speed: [0, 0.05],
      size: [0.04, 0.08], sizeOver: bump(0.4), alphaOver: pix ? undefined : bump(0.4), color: ['core', 'accent'], glow: 1, close: { size: fall(0) },
    });

    // The damp light of the shore.
    fx.light({ name: 'light', pos: [0, 0.8], color: 'accent', radius: 3.5, intensity: (u) => 0.45 + 0.15 * Math.cos(TAU * u), close: { alpha: fall(0) } });
    fx.sound('rise', { volume: 0.25 });
  },
});
