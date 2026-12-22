import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Curve } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { swarmLattice } from '../../shapes/ambient-lattice.ts';

/** One slow turn of the hold. 3 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
// Seconds the ending takes after stop(): the lattice unlocks from the middle outward and the droplet closes.
const RELEASE = 0.7;
// The droplet and lattice share one quad, this much bigger than the droplet's radius, so a ring's glow is never
// cut off into a flat side.
const ROOM = 1.2;
// The lattice square's half-width as a share of the quad: its corners sit just inside the droplet's rim.
const HALF = 0.54;

export default defineEffect({
  id: 'ambient.swarms',
  title: 'Nanite swarm lattice',
  category: 'ambient',
  use: 'A swarm of microscopic machines builds a lattice inside a clear droplet, filling it in from the corners to the middle. Play it where a tiny build, repair or growth runs, and stop it when the work ends.',
  find: {
    en: ['nanites', 'nanite swarm', 'swarm', 'nanobots', 'self assembly', 'lattice build', 'assembling', 'repair swarm', 'crystal growth', 'micro machines', 'dust bees'],
    zh: ['纳米机器人', '纳米虫群', '虫群', '自组装', '晶格生长', '微型机器', '修复'],
  },
  events: ['charge.gather', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 1.3,
  // The droplet and its quad grow with the radius: 1.2 x 2 units plus the glow's margin.
  extentMax: 2.7,
  source: 'swarms/dust-bees-build',
  params: {
    radius: { default: 1, min: 0.5, max: 2.2, about: 'Radius of the droplet in units; 1 is about one character wide.' },
    cells: { default: 5, min: 3, max: 9, about: 'Cells along one side of the lattice: 3 is a coarse grid, 9 a fine mesh. Rounded to a whole number.' },
    density: { default: 70, min: 10, max: 240, about: 'Nanites drifting through the droplet each second.' },
    buildTime: { default: 2, min: 0.8, max: 2.6, about: 'Seconds the lattice takes to fill in before it holds.' },
    builders: { default: 36, min: 4, max: 110, about: 'Nanites streaming in from the corners each second while the lattice builds.' },
    nodeSize: { default: 1, min: 0.5, max: 2.2, about: 'Size of the locked nodes at the joints of the lattice.' },
    lineWidth: { default: 1, min: 0.5, max: 2.5, about: 'Thickness of the lattice lines and the guide grid.' },
    drift: { default: 1, min: 0.3, max: 2.5, about: 'How fast the free nanites drift and swirl round the droplet.' },
    guide: { default: 1, min: 0, max: 1.6, about: 'How clear the bare guide grid is before it fills in; 0 for none.' },
    sweep: { default: 1, min: 0, max: 3, about: 'Times a band of light crosses the finished lattice every 3 s; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    mini: {
      about: 'A pinhead droplet with a coarse grid and a thin cloud, for a tiny repair beside a character.',
      params: { radius: 0.55, cells: 3, density: 30, builders: 14, nodeSize: 1.3 },
    },
    forge: {
      about: 'A hot orange foundry mesh that fills in quickly and sparks with builders, for a forge or a welding swarm.',
      colors: ['#ff8a2a', '#ffd25e', '#ff3d14'], params: { cells: 7, buildTime: 1.2, builders: 90, sweep: 2, lineWidth: 1.4 },
    },
    toxic: {
      about: 'A sickly green culture of crawling cells, thick with free nanites and a slow build.',
      colors: ['#8dff3a', '#e4ff6b', '#2fd16b'], params: { density: 170, buildTime: 2.6, drift: 1.8, guide: 0.5, nodeSize: 1.5 },
    },
    frost: {
      about: 'A pale blue ice lattice that grows slowly and quietly, with no builders and a still cloud.',
      colors: ['#9fe3ff', '#e8fbff', '#4aa8ff'], params: { cells: 8, buildTime: 2.6, builders: 4, drift: 0.4, lineWidth: 0.7, sweep: 1 },
      parts: { swarm: { opacity: 0.6 } },
    },
    ghost: {
      about: 'Only the free swarm drifting in the droplet, with no lattice, for a loose cloud of machines.',
      params: { density: 150, drift: 1.6 }, parts: { lattice: { off: true }, builders: { off: true } },
    },
  },
  build(fx) {
    const R = fx.p.radius;
    const Q = ROOM * R;
    const k = fx.intensity;
    const chunk = fx.look.chunk;
    // Flat themes have no see-through paint: a faded ring is a grey ghost in toon and a checker in pixel, so there
    // everything thins or shrinks away and the droplet's film is left out.
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const BUILD = fx.p.buildTime;
    // The lattice square's half-width in units, and its corners.
    const Lh = HALF * Q;
    const corners: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const speed = fx.p.drift;

    // How the lattice unlocks over the release: nodes let go from the middle outward. In flat themes the whole
    // thing then shrinks shut; in soft ones the default fade finishes it.
    const unbuild: Record<string, Curve> = { built: (e) => 1 - ease.in(Math.min(1, e / 0.75)) };
    const closeFlat = { size: keys([0, 1], [0.55, 1], [0.78, 0]), p: unbuild };
    const closeSoft = { alpha: keys([0, 1], [0.75, 0]), p: unbuild };
    const fadeSoft = { alpha: keys([0, 1], [0.75, 0]) };

    // The spec of the lattice shape: the same at every moment but `built`.
    const lattice = (built: Curve): Record<string, Curve> => ({
      half: HALF, cells: fx.p.cells, built, line: 0.012 * chunk * fx.p.lineWidth, node: 0.045 * Math.sqrt(chunk) * fx.p.nodeSize,
      bare: fx.p.guide, sweep: 0, solid: flat ? 1 : 0,
    });

    // ---- the droplet: a clear bead with a bright rim and a small highlight. Flat themes draw the rim solid.
    if (flat) {
      fx.shape(solidRing, {
        name: 'droplet', pos: [0, 0, 0], facing: 'upright', size: Q, color: 'primary', color2: 'core', glow: 0,
        p: { radius: 1 / ROOM, width: 0.05 * chunk },
        close: { size: keys([0, 1], [0.6, 1], [0.82, 0]) },
      });
    } else {
      fx.shape(disc, {
        name: 'droplet', pos: [0, 0, -0.15 * R], size: Q, color: 'secondary', color2: 'primary', glow: 0.5, alpha: 0.1,
        p: { radius: 1 / ROOM, bloom: 0 }, close: fadeSoft,
      });
      fx.shape(ring, {
        name: 'droplet', pos: [0, 0, 0], facing: 'upright', size: Q, color: 'primary', color2: 'core', glow: 0.9,
        alpha: (u) => 0.75 + 0.25 * Math.sin(u * Math.PI * 2),
        p: { radius: 1 / ROOM, width: 0.03 }, close: fadeSoft,
      });
    }
    // The highlight on the glass, upper left, seated just inside the upright rim.
    fx.shape(disc, {
      name: 'droplet', pos: [-0.42 * R, 0.46 * R, 0.08 * R], facing: 'upright', size: [0.2 * R, 0.08 * R], rot: 0.75, color: 'core', color2: 'core',
      glow: flat ? 0 : 0.5, alpha: flat ? 1 : 0.55, p: { radius: 0.9, bloom: 0 },
      close: flat ? { size: keys([0, 1], [0.6, 1], [0.8, 0]) } : fadeSoft,
    });
    // The first moments: a soft light the droplet is lit by.
    if (!flat) {
      fx.shape(glow, {
        name: 'droplet', pos: [0, 0, -0.32 * R], size: Q * 1.05, color: 'secondary', color2: 'primary', glow: 1, alpha: 0.2, p: { power: 1.8 }, close: fadeSoft,
      });
    }

    // ---- the lattice: the bare grid, then nodes locking in from the corners toward the middle
    const latticeSpec = { color: 'primary' as const, color2: 'accent' as const, color3: 'secondary' as const, glow: 0.7 };
    fx.shape(swarmLattice, {
      ...latticeSpec, name: 'lattice', pos: [0, 0, 0], facing: 'upright', loop: false, dur: BUILD,
      // It comes in with the droplet: growing in flat themes, fading in soft ones.
      size: flat ? (u) => Q * Math.min(1, 0.25 + 0.75 * ease.out(Math.min(1, (u * BUILD) / 0.3))) : Q,
      alpha: flat ? undefined : (u) => Math.min(1, (u * BUILD) / 0.3),
      p: lattice((u) => ease.inOut(u)),
    });
    fx.shape(swarmLattice, {
      ...latticeSpec, name: 'lattice', pos: [0, 0, 0], facing: 'upright', at: BUILD, size: Q,
      p: { ...lattice(1), sweep: fx.p.sweep ? Math.round(fx.p.sweep) : 0 },
      close: flat ? closeFlat : closeSoft,
    });

    // ---- the free swarm: thousands of silver specks drifting and turning through the droplet. Their longest life
    // divides the period, so the loop closes.
    const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
    fx.sprites({
      name: 'swarm', sprite: 'mote', rate: fx.p.density * k, life: [0.75, 1.5],
      from: { shape: 'disc', r: 0.8 * R },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.48 * R,
      speed: [0.1 * speed, 0.45 * speed], drag: 0.3, orbit: [-0.7 * speed, 0.7 * speed],
      wobble: { amp: 0.1 * R, freq: 1.6 * speed }, size: flat ? [0.03, 0.05] : [0.04, 0.08], sizeOver: bump(0.5),
      alphaOver: flat ? undefined : fade(0.2, 0.3), color: ['core', 'secondary', 'accent'], glow: 1, close: shrinkOut,
    });

    // ---- the builders: nanites stream in from the four corners toward the middle, many while it builds, a few
    // after to keep it whole.
    for (const [sx, sy] of corners) {
      const from = { shape: 'disc' as const, r: 0.1 * R, at: [sx * Lh, sy * Lh] as [number, number] };
      const pull = { to: [sx * 0.3 * Lh, sy * 0.3 * Lh] as [number, number], over: ease.out };
      const cornerZ = (sx * sy > 0 ? 1 : -1) * 0.55 * R;
      const look = {
        sprite: 'spark' as const, life: [0.5, 0.75] as [number, number], from, pull,
        depthOffset: (p: { r: readonly number[]; u: number }) => cornerZ * (1 - p.u * 0.65) + (p.r[3]! - 0.5) * 0.52 * R,
        speed: [0.2, 0.7] as [number, number],
        size: [0.04, 0.075] as [number, number], aspect: [1.5, 2.6] as [number, number], rot: 'velocity' as const,
        sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 0.8], [1, 0]), color: ['core', 'accent', 'primary'] as const, glow: 1,
      };
      fx.sprites({ ...look, name: 'builders', loop: false, dur: BUILD, rate: (fx.p.builders * k) / 4 });
      fx.sprites({ ...look, name: 'builders', at: BUILD, rate: (fx.p.builders * 0.18 * k) / 4, close: shrinkOut });
    }

    // ---- sparkle and a soft light
    fx.light({ name: 'droplet', color: 'primary', intensity: (u) => 0.3 + 0.1 * Math.sin(u * Math.PI * 2), radius: 2.2 * R + 1 });
    fx.sound('sweep', { volume: 0.4 });
    fx.sound('sparkle', { when: 'stop', volume: 0.45 });
  },
});
