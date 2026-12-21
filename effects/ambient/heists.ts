import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Param = 'beams' | 'fan' | 'sweep' | 'swings' | 'reach' | 'width' | 'haze' | 'dust' | 'spots';

/** One slow swing of the fan. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
const RELEASE = 0.6;
const DOWN = -Math.PI / 2;

/**
 * Depth fan of the beams in space: across the fan (k from left to right) the wall end leans toward the viewer
 * (+z) on the left and away (-z) on the right. The 2D view keeps the authored [x, y] projection of the same
 * fan, while in space the beams sweep a 3D wedge through the corridor.
 */
const ZFAN = 0.45;

export default defineEffect({
  id: 'ambient.heists',
  title: 'Laser beam fan',
  category: 'ambient',
  kind: 'lightcast',
  objects: ['housing'],
  use: 'A security system guards a corridor or a vault. Play it at the ceiling housing; the beams fan down and swing until you stop it.',
  find: {
    en: ['laser beams', 'laser fan', 'security beams', 'laser sweep', 'alarm lasers', 'vault security', 'laser corridor', 'heist'],
    zh: ['激光束', '激光扇', '安保激光', '金库警报', '激光走廊'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 4.4,
  center: [0, -2.4],
  extentMax: 9.2,
  params: {
    beams: { default: 5, min: 2, max: 6, about: 'How many beams leave the housing. Rounded to a whole number.' },
    fan: { default: 1.2, min: 0.5, max: 2.4, about: 'Angle the beams are spread over, in radians: small is a tight bundle, large a wide fan.' },
    sweep: { default: 0.35, min: 0, max: 0.7, about: 'How far the whole fan swings from side to side, in radians; 0 holds it still.' },
    swings: { default: 1, min: 1, max: 3, about: 'Swings to and fro in each three seconds. Rounded to a whole number so the loop has no jump.' },
    reach: { default: 5, min: 3, max: 8, about: 'How far the beams run to the far wall, in units.' },
    width: { default: 1, min: 0.5, max: 2, about: 'Thickness of each beam, as a share of the usual width.' },
    haze: { default: 1, min: 0, max: 2, about: 'How strongly the haze lights each beam into a cone; 0 for none.' },
    dust: { default: 10, min: 0, max: 24, about: 'Specks of dust per second hanging in the corridor; 0 for none.' },
    spots: { default: 1, min: 0.5, max: 2, about: 'Size of the bright spots where the beams hit the far wall.' },
  },
  variants: {
    alarm: {
      about: 'A tripped alarm: a wide, fast, hard red fan with plenty of haze.',
      colors: ['#ff2a2a', '#b30000', '#ff9a8a', '#ffffff'], params: { beams: 6, fan: 1.8, sweep: 0.6, swings: 3, haze: 1.6 },
    },
    lattice: {
      about: 'A still green curtain of fine beams, with no swing.',
      colors: ['#3dff7a', '#1a9e4a', '#b8ffd0', '#eafff0'], params: { beams: 6, fan: 1.6, sweep: 0, width: 0.6, dust: 16 },
    },
    scanner: {
      about: 'One slow blue scanner beam sweeping a very wide arc, with no wall spots.',
      colors: ['#4aa8ff', '#1d56c9', '#9fd4ff', '#ffffff'], params: { beams: 2, fan: 0.5, sweep: 0.7, width: 1.6, reach: 7 },
      parts: { spots: { off: true } },
    },
    dusty: {
      about: 'A short fan in a very hazy, dusty vault, its beams thick and soft.',
      params: { reach: 3.5, haze: 2, dust: 24, width: 1.4 },
    },
  },
  build(fx: Fx<Param>) {
    const n = Math.max(2, Math.round(fx.p.beams));
    const swings = Math.round(fx.p.swings);
    const L = fx.p.reach;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    // The beams are red alarm beams unless the game gave colours: then the roles carry them, one to each part.
    const paint = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'bad');
    const beamPaint = paint('beams', 'primary');
    const hazePaint = paint('haze', 'secondary');
    // Given colours, a beam runs from its own colour at the housing to the third at the wall, and its haze from the
    // second to the third, so every colour of a list lights a real share of it.
    const beamRun: readonly Role[] = fx.recoloured('beams') ? ['primary', 'primary', 'accent'] : ['bad', 'bad'];
    const hazeRun: readonly Role[] = fx.recoloured('haze') ? ['secondary', 'secondary', 'accent'] : ['bad', 'bad'];
    const spotPaint = paint('spots', 'accent');
    const aim = (k: number, u: number): number => {
      const spread = n > 1 ? (k / (n - 1) - 0.5) * fx.p.fan : 0;
      return DOWN + spread + fx.p.sweep * Math.sin(TAU * swings * u);
    };
    const at = (k: number, u: number, d: number): [number, number, number] => {
      const a = aim(k, u);
      const t = n > 1 ? k / (n - 1) : 0.5;
      // The fan spreads through depth as it leaves the housing: left beams toward the viewer, right beams away.
      const z = -ZFAN * (2 * t - 1) * d;
      return [Math.cos(a) * d, Math.sin(a) * d, z];
    };
    // Every layer stands solid and shuts like an iris: its width shrinks over the release, the beams last.
    const shut = { size: keys([0, 1], [0.7, 0]) };

    for (let k = 0; k < n; k += 1) {
      // The haze: a cone of lit air round the beam, narrow at the housing and wide at the wall. Flat themes have no
      // see-through paint, so there it is a thin solid band that hugs the beam.
      if (fx.p.haze > 0) {
        fx.ribbon({
          name: 'haze', path: (s, u) => at(k, u, s * L), width: (flat ? 0.16 : 0.8) * fx.p.haze * (flat ? chunk : 1), taper: (s) => 0.25 + 0.75 * s,
          color: hazeRun, alpha: flat ? 1 : 0.3 + 0.12 * Math.min(1, fx.p.haze), glow: 0.8, close: { ...shut, alpha: keys([0, 1], [0.7, 0]) }, segments: 2,
        });
      }
      // The beam itself: a hot line with a coloured edge.
      fx.ribbon({
        name: 'beams', path: (s, u) => at(k, u, s * L), width: 0.07 * fx.p.width * chunk, taper: () => 1,
        color: beamRun, alpha: 1, glow: 1, close: { ...shut, alpha: keys([0, 1], [0.7, 0]) }, segments: 2,
      });
      // Where the beam meets the far wall.
      fx.shape(disc, {
        name: 'spots', pos: (u) => at(k, u, L), size: 0.28 * fx.p.spots * chunk, color: spotPaint, color2: 'core', glow: 0.9,
        p: { radius: 0.5, bloom: 0.8 }, close: { size: keys([0, 1], [0.35, 0.6], [0.36, 0]) },
      });
    }

    // The housing in the ceiling: a small lens the beams leave, pulsing very slightly.
    fx.shape(disc, {
      name: 'housing', size: 0.4 * chunk, color: beamPaint, color2: 'core', glow: 1, alpha: (u) => 0.85 + 0.15 * Math.sin(TAU * 2 * u),
      p: { radius: 0.5, bloom: 1 }, close: { size: keys([0, 1], [0.35, 0.6], [0.36, 0]) },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'housing', size: [1.1, 0.8], pos: [0, -0.1], color: hazePaint, color2: 'core', glow: 1, alpha: 0.35, p: { power: 1.6 }, close: { size: shut.size, alpha: keys([0, 1], [0.7, 0]) },
      });
    }

    // Dust hanging in the corridor, caught by the beams. Lives divide the period.
    if (fx.p.dust > 0) {
      const width = 2 * L * Math.sin(Math.min(1.3, fx.p.fan / 2 + fx.p.sweep));
      fx.sprites({
        name: 'dust', sprite: 'mote', rate: fx.p.dust * fx.intensity, life: [1.5, PERIOD], from: { shape: 'box', w: Math.max(1, width), h: L, at: [0, -L / 2] },
        speed: [0.05, 0.25], size: [0.04, 0.08], sizeOver: bump(0.5), alphaOver: fade(0.25, 0.4), wobble: { amp: 0.06, freq: 0.7 },
        // The motes hang through the depth of the wedge the beams sweep, sharing the fan's spread from the housing.
        depthOffset: (p) => (p.r[3] * 2 - 1) * ZFAN * Math.hypot(p.x, p.y) * 0.95,
        color: ['accent', 'core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
      });
    }

    fx.light({ name: 'housing', pos: [0, -L * 0.45], color: beamPaint, radius: L * 1.1 + 1, intensity: (u) => 0.5 + 0.1 * Math.sin(TAU * swings * u) });
    fx.sound('charge', { loop: true, volume: 0.25, pitch: 0.7 });
  },
});
