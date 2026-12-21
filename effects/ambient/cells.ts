import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { cellChromosomes, cellMembrane } from '../../shapes/ambient-cells.ts';

type Params = 'radius' | 'threads' | 'condense' | 'coil' | 'rodSize' | 'armSpread' | 'looseness' | 'granules';

const DURATION = 3.2;
// The membrane's own radius inside its quad; the quad is sized so the wall lands on `radius` units.
const WALL = 0.8;

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => clamp(x) * clamp(x) * (3 - 2 * clamp(x));

/** Both versions share one builder; `calm` is the reduced-motion one: the strands hold still, nothing is shed. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const { radius, threads, condense, coil, rodSize, armSpread, looseness, granules } = fx.p as Record<Params, number>;
  const quad = radius / WALL;
  const rate = condense;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  // How condensed the chromatin is, and how far the nucleus wall has dissolved, over the play. `condense` scales how soon.
  const cond = (u: number): number => smooth(((u - 0.1) * rate) / 0.5);
  const dissolve = (u: number): number => smooth(((u - 0.06) * rate) / 0.4);
  // Everything leaves by shrinking at the end, solid, so flat themes show no ghost.
  const life = keys([0, 0.6], [0.1, 1], [0.86, 1], [1, 0]);

  if (soft) {
    // The pool of nucleoplasm inside the wall, which drains away as the wall breaks.
    fx.shape(glow, {
      name: 'nucleus', size: quad * 1.05, color: 'secondary', color2: 'primary', glow: 1,
      alpha: (u) => 0.34 * (1 - 0.85 * dissolve(u)) * life(u), p: { radius: 0.9, power: 1.6 },
    });
  }

  fx.shape(cellMembrane, {
    name: 'nucleus', size: (u) => quad * (0.85 + 0.15 * ease.outCubic(clamp(u / 0.12))) * (1 + 0.12 * dissolve(u)),
    color: 'core', color2: 'secondary', glow: 0.9,
    alpha: (u) => (u < 0.5 ? 1 : 1 - smooth((u - 0.5) / 0.2)),
    p: { radius: WALL, width: 0.07 * Math.sqrt(chunk), dissolve, dashes: 13, turn: (u) => 0.05 * u },
  });

  // Keep each pair of arms together as the loose strands draw in from different depths.
  const count = Math.round(threads);
  for (let rod = 0; rod < count; rod++) {
    const depth = (rod % 3 === 0 ? -1 : 1) * fx.rand.range(0.22, 0.5) * radius;
    fx.shape(cellChromosomes, {
      name: 'chromosomes', size: (u) => quad * life(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.6,
      pos: (u) => [0, 0, depth * life(u) * (1 - 0.32 * cond(u))], facing: 'upright',
      alpha: keys([0, 1], [0.86, 1], [1, 0]),
      p: {
        cond, count, rod, coil, spread: armSpread, fat: rodSize * Math.sqrt(chunk), loose: looseness,
        wob: calm ? 0 : 1, width: 1,
      },
    });
  }

  // Chromatin dust shed as the wall breaks, drifting out and away.
  fx.sprites({
    name: 'granules', sprite: 'mote', at: 0.1 * DURATION, count: granules * n * (calm ? 0 : 1), emit: 0.4 * DURATION, life: [0.7, 1.3],
    from: { shape: 'ring', r: radius * 0.85 }, speed: [0.25, 0.7], drag: 0.8,
    depthOffset: (p) => (p.r[3] - 0.5) * (radius + 0.8 * p.u),
    size: [0.05, 0.1], sizeOver: bump(0.3), alphaOver: pix ? undefined : keys([0, 0], [0.2, 1], [0.7, 0.8], [1, 0]),
    color: ['core', 'accent', 'secondary', 'primary'], glow: 1,
  });

  fx.light({ name: 'light', color: 'primary', radius: 2.5 * fx.p.radius + 1, intensity: keys([0, 0.3], [0.5, 0.8], [0.85, 0.6], [1, 0]) });
  fx.sound('rise', { volume: 0.4 });
  fx.sound('pop', { at: 0.5 * DURATION, volume: 0.5 });
}

export default defineEffect({
  id: 'ambient.cells',
  title: 'Chromosome condensing',
  kind: 'cord',
  category: 'ambient',
  use: 'A cell begins to divide: its nucleus wall breaks down as loose strands of chromatin wind up into X-shaped rods. Play it centred on a cell or a nucleus for a biology scene, a life-science transition or a spawning microbe.',
  find: {
    en: [
      'chromosome', 'cell division', 'mitosis', 'chromatin', 'nucleus dissolves', 'dna condensing', 'cell cycle', 'prophase',
      'x shaped chromosome', 'biology',
    ],
    zh: ['染色体', '细胞分裂', '有丝分裂', '染色质', '核膜解体', '细胞周期'],
  },
  events: ['spawn', 'levelup'],
  source: 'cells/chromosome-threads-tighten',
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 3.2,
  params: {
    radius: { default: 1.5, min: 0.8, max: 2.4, about: 'Radius of the nucleus wall, in units; the strands and rods are in proportion.' },
    threads: { default: 6, min: 2, max: 8, about: 'How many chromosomes there are. Rounded to a whole number.' },
    condense: { default: 1, min: 0.6, max: 2.2, about: 'How fast the strands wind into rods and the wall dissolves: high is over in a moment, low is slow and drawn out.' },
    coil: { default: 5, min: 2, max: 9, about: 'How tight the coil is: bands along each arm of a rod, few and broad or many and fine.' },
    rodSize: { default: 1, min: 0.6, max: 1.25, about: 'How thick and stubby the finished rods are.' },
    armSpread: { default: 0.5, min: 0.25, max: 0.85, about: 'Half the angle between the two arms of a rod, in radians: narrow is a closed rod, wide an open X.' },
    looseness: { default: 1, min: 0.3, max: 2, about: 'How wavy the loose strands are before they wind up.' },
    granules: { default: 18, min: 0, max: 40, about: 'Specks of chromatin dust shed as the wall breaks; 0 for none.' },
  },
  variants: {
    stained: {
      about: 'A lab slide: purple rods with pale blue bands on a pink wall, as dyed cells are seen.',
      colors: ['#7a2bd1', '#ec5fa0', '#6fb7ff', '#fff2fb'], params: { coil: 7, rodSize: 1.2 },
    },
    glowing: {
      about: 'A fluorescent tag: bright green rods with a hot centre and a lot of drifting light.',
      colors: ['#3dff8a', '#0b7a4a', '#b6ffd4', '#f4fff8'], params: { granules: 36, armSpread: 0.65 },
    },
    slow: {
      about: 'A drawn-out division: the strands take their time, long and wavy, and the rods come out fine.',
      params: { condense: 0.65, looseness: 1.8, coil: 8, rodSize: 0.75 },
    },
    swarm: {
      about: 'A crowded nucleus: eight short, fast rods and a cloud of dust, for a microbe seen from afar.',
      params: { threads: 8, condense: 1.8, rodSize: 0.7, granules: 34 }, scale: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
