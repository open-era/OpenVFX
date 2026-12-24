import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { milkChips, milkPool, tileFloor } from '../../shapes/milk-tile-puddle.ts';

type Control = 'radius' | 'depth' | 'lobes' | 'dryTime' | 'cracks' | 'flakes' | 'vapour' | 'tile' | 'grout' | 'gloss' | 'lift';

const duration = 3.4;
// The puddle shader's shoreline sits at 0.74 of its quad, so the declared reach and the tile patch are sized from it.
const POOL_EDGE = 0.74;
// All layers finish before this fraction of the play, so the last stretch is cleanly empty in every theme.
const TAIL = 0.945;
// The crust and tiles crumble away by this fraction; the layer alpha curves close just after it.
const ERODE_END = 0.9;

function paint(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const soft = fx.look.edge > 0.2;
  const grain = fx.rand.range(0.4, 9.6);
  const shift = fx.rand.range(0.12, 1.5);
  const phase = fx.rand.range(0.3, 9.7);
  const dryStart = 0.03;
  const span = Math.max(0.06, p.dryTime - dryStart);
  const dry = (u: number) => ease.inOut(clamp01((u - dryStart) / span));
  const sweep = (u: number) => {
    const t = ease.inOut(clamp01((u - dryStart) / span));
    return calm ? -0.24 : -1.25 + 2.5 * t;
  };
  const tailFade = (u: number) => 1 - ease.in(clamp01((u - ERODE_END) / (TAIL - ERODE_END)));
  const dryFade = (u: number) => 1 - clamp01((u - p.dryTime) / 0.04);
  const tail = Math.max(0.02, ERODE_END - p.dryTime);
  const crustErode = (u: number) => clamp01((u - (p.dryTime + tail * 0.12)) / (tail * 0.88));
  const flakeStart = p.dryTime + tail * 0.18;
  const flakeEnd = ERODE_END - 0.025;
  const flakeErode = (u: number) => ease.in(clamp01((u - flakeStart) / Math.max(0.02, flakeEnd - flakeStart)));
  const tileErode = (u: number) => clamp01((u - (p.dryTime + tail * 0.15)) / (tail * 0.85));
  const flakeGrow = (u: number) => ease.out(clamp01((u - 0.1) / Math.max(0.14, p.dryTime * 0.42)));
  const pool = { dur: duration, space: 'ground' as const, size: [R, R * p.depth] as const };
  const poolP = {
    edge: POOL_EDGE, lobes: p.lobes, phase, dry, cracks: p.cracks, sweep, gloss: p.gloss,
    pitch: p.tile, gap: p.grout, shift, grain,
  };

  // 1. The tiled floor the spill sits on: an object part, so a game with its own tiles can switch it off.
  const tileReach = R + 0.95;
  fx.shape(tileFloor, {
    name: 'tiles', space: 'ground', dur: duration, size: [tileReach * 1.04, tileReach * 1.04],
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: tailFade, glow: 0,
    p: { reach: tileReach, tile: p.tile, gap: p.grout, shift, grain, erode: tileErode },
  });

  // 2. The wet milk lying across the tiles: creamy white, pulling back from its rim as it dries.
  fx.shape(milkPool, {
    ...pool, name: 'puddle', color: 'core', color2: 'primary', color3: 'accent', alpha: dryFade, glow: soft ? 0.05 : 0,
    p: { ...poolP, mode: 0, erode: 0 },
  });

  // 3. The wet gloss: reflection bands and glints sliding across the wet film, gone as it dries.
  fx.shape(milkPool, {
    ...pool, name: 'sheen', color: 'core', color2: 'accent', color3: 'primary', alpha: dryFade, glow: soft ? 0.42 : 0.06,
    p: { ...poolP, mode: 1, erode: 0 },
  });

  // 4. The dried crust left inside the old shoreline: a chalky cracked skin with a pale tide ring.
  fx.shape(milkPool, {
    ...pool, name: 'crust', color: 'core', color2: 'secondary', color3: 'accent', alpha: tailFade, glow: soft ? 0.04 : 0,
    p: { ...poolP, mode: 2, erode: crustErode },
  });

  // 5. Dried crust flakes lifting off the floor: solid shards curling up above the tiles as the crust breaks.
  const flakeCount = Math.round(p.flakes * fx.intensity);
  if (flakeCount > 0) {
    const ringR = (u: number) => R * p.depth * 0.66 * (1 - 0.3 * dry(u));
    const flakeSize = (u: number) => R * 0.13 * flakeGrow(u);
    fx.mesh({
      name: 'flakes', geometry: 'shards', count: flakeCount, dur: duration,
      size: flakeSize, radius: ringR, variation: 0.45,
      tilt: (u: number) => 0.55 * flakeGrow(u), rot: phase,
      speed: 0.14, lift: p.lift * (calm ? 0.45 : 1), gravity: 0.12, drag: 0.9, spin: calm ? 0.45 : 1.25,
      erode: flakeErode, alpha: 1,
      color: 'core', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: soft ? 0.1 : 0.04,
      fallback: {
        shape: milkChips,
        spec: {
          name: 'flakes', space: 'ground', dur: duration, size: [R, R * p.depth],
          color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
          p: { ring: 0.66, dry, grow: flakeGrow, erode: flakeErode, count: Math.min(8, flakeCount), seed: grain, chip: 0.085 },
        },
      },
    });
  }

  // 6. Evaporating milk vapour: fine motes lifting off the wet surface on buoyant spatial flight.
  const vapourCount = Math.round(p.vapour * fx.intensity);
  if (vapourCount > 0) {
    const rise = calm ? 0.55 : 1;
    fx.field({
      name: 'vapour', sprite: 'mote', count: vapourCount,
      space: 'ground', from3d: { shape: 'box', w: R * 1.25, h: R * p.depth * 1.25, d: 0.04, at: [0, 0, 0.03] },
      emit: Math.min(duration * 0.7, p.dryTime * duration * 0.7), life: [0.55, 1.05],
      tilt: 1.12, speed: [0.26 * rise, 0.7 * rise], gravityZ: -0.95 * rise, drag: 0.42, dragZ: 0.55,
      flow: { strength: 0.06, z: 0.1 * rise, scale: 0.7, scroll: 0.55 },
      size: [0.045 * k, 0.1 * k],
      sizeOver: keys([0, 0.5], [0.32, 0.94], [0.72, 1.06], [0.94, 0.55], [1, 0]),
      alphaOver: fade(0.1, 0.36),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.55 : 0.06,
    });
  }

  fx.sound('sweep', { volume: 0.2, pitch: 1.16 });
  fx.sound('pop', { at: duration * Math.min(0.8, p.dryTime * 0.92), volume: 0.12, pitch: 1.5 });
}

export default defineEffect({
  id: 'liquid.milk-puddle-dries-on-tiles',
  title: 'Milk puddle drying on tiles',
  category: 'liquid',
  use: 'Place at the centre of a spilled milk puddle on a tiled floor: the white puddle pulls back from its rim, loses its wet shine and dries into a cracked chalky crust that curls up and crumbles away.',
  find: {
    en: ['milk puddle dries on tiles', 'spilled milk drying on tiled floor', 'milk spill drying', 'milk puddle drying', 'dried milk crust on tiles', 'spilled milk evaporating'],
    zh: ['牛奶洒在瓷砖上干了', '瓷砖上的牛奶水洼变干', '牛奶水洼风干', '地砖上的奶渍', '牛奶渍干了'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration,
  extent: 2.65,
  extentMax: 3.22,
  kind: 'creep',
  objects: ['tiles'],
  params: {
    radius: { default: 1.8, min: 1.1, max: 2.4, about: 'Half-width of the milk spill in ground units.' },
    depth: { default: 0.84, min: 0.62, max: 1, about: 'Front-to-back reach of the spill relative to its width.' },
    lobes: { default: 0.3, min: 0.12, max: 0.55, about: 'How wavy and irregular the puddle edge is.' },
    dryTime: { default: 0.72, min: 0.5, max: 0.82, about: 'Fraction of the play by which the milk is completely dry.' },
    cracks: { default: 3.4, min: 1.8, max: 6, about: 'Density of the fine crack network in the dried crust.' },
    flakes: { default: 9, min: 0, max: 18, about: 'Number of curled crust flakes lifting off the drying edge; 0 for none.' },
    vapour: { default: 12, min: 0, max: 24, about: 'Motes of evaporating vapour rising off the milk; 0 for none.' },
    tile: { default: 1.15, min: 0.85, max: 1.8, about: 'Pitch of the floor tiles in units.' },
    grout: { default: 0.042, min: 0.022, max: 0.07, about: 'Half-width of each grout seam in units.' },
    gloss: { default: 1, min: 0.4, max: 1.8, about: 'Width of the wet gloss band sliding across the milk.' },
    lift: { default: 0.55, min: 0.25, max: 0.8, about: 'How strongly the lifted crust flakes drift up off the floor.' },
  },
  variants: {
    skim: {
      about: 'A thin bluish skim of milk over pale tiles dries quickly with sparse cracks and quick puffs of vapour.',
      colors: ['#b9cbd6', '#58707e', '#e6f2f8', '#ffffff'],
      params: { radius: 1.45, depth: 0.78, lobes: 0.42, dryTime: 0.55, cracks: 2, flakes: 5, vapour: 16, tile: 1, grout: 0.036, gloss: 1.35 },
      speed: 1.12,
    },
    cream: {
      about: 'A wide, rich cream spill dries slowly into broad deep cracks with many thick flakes curling up.',
      colors: ['#f2d39e', '#8a5a2c', '#ffe9bb', '#fff9ec'],
      params: { radius: 2.1, depth: 0.92, lobes: 0.24, dryTime: 0.82, cracks: 2.3, flakes: 15, vapour: 8, tile: 1.35, grout: 0.05, gloss: 1.15, lift: 0.7 },
      speed: 0.84,
    },
    slateFloor: {
      about: 'A small fresh splash dries on broad dark slate tiles with dense fine cracks and a quick gloss sweep.',
      colors: ['#6f8597', '#27333f', '#aebfcd', '#ffffff'],
      params: { radius: 1.55, depth: 0.72, lobes: 0.38, dryTime: 0.64, cracks: 5.2, flakes: 7, vapour: 10, tile: 1.75, grout: 0.065, gloss: 0.7, lift: 0.42 },
    },
    oldSpill: {
      about: 'An old spill with no wet shine left dries into a crazed crust that lifts away in heavy flakes under thick vapour.',
      params: { dryTime: 0.58, cracks: 4.6, flakes: 16, vapour: 20, gloss: 0.5, lift: 0.72, lobes: 0.44 },
      parts: { sheen: { off: true } },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
