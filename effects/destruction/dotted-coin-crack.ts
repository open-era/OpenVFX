import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { coinPit, struckCoin } from '../../shapes/dotted-coin-crack.ts';

const duration = 1.8;

export default defineEffect({
  id: 'destruction.dotted-coin-crack',
  title: 'Dotted coin crack',
  category: 'destruction',
  use: 'Play at the centre of a damaged coin or spent token as a dotted fracture races from rim to rim.',
  find: {
    en: ['dotted crack spreading across coin', 'perforated fracture', 'coin damage', 'broken token', 'pinhole crack', 'dotted split in metal'],
    zh: ['金币上的点状裂纹', '硬币裂痕蔓延', '代币破损', '点状裂缝', '金属穿孔'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 1.85, extentMax: 2.45,
  kind: 'branch', objects: ['coin'],
  params: {
    radius: { default: 1.45, min: 0.85, max: 1.9, about: 'Radius of the struck face in effect units.' },
    count: { default: 13, min: 9, max: 18, about: 'Number of individual pits across the main split.' },
    width: { default: 0.77, min: 0.61, max: 0.94, about: 'Diameter of each punch relative to the spacing.' },
    bend: { default: 0.14, min: 0.05, max: 0.23, about: 'Sideways deflection at the turns of the crack.' },
    angle: { default: -0.65, min: -1.5, max: 1.5, about: 'Direction of the advancing crack in radians.' },
    travel: { default: 0.85, min: 0.42, max: 1.03, about: 'Seconds for the split to cross the face.' },
    rim: { default: 0.15, min: 0.09, max: 0.23, about: 'Thickness of the raised metal border.' },
    stamp: { default: 0.46, min: 0.26, max: 0.58, about: 'Size of the embossed star in the centre.' },
    forks: { default: 3, min: 0, max: 5, about: 'Pits in each smaller offshoot, 0 for none.' },
  },
  variants: {
    silver: { about: 'Fine pinholes trace a steep split through a bright silver piece.',
      colors: ['#bacde0', '#344664', '#f8feff'], params: { count: 17, angle: -1.28, rim: 0.1, width: 0.68 } },
    copper: { about: 'Heavy punches hit a broad copper rim in quick succession.',
      colors: ['#f39152', '#642639', '#ffdf9d'], params: { count: 9, width: 0.91, travel: 0.46, rim: 0.22, bend: 0.2 } },
    hairline: { about: 'A single shallow seam creeps up a small token without forks.',
      params: { radius: 1.08, count: 15, width: 0.62, forks: 0, angle: 0.4, travel: 1, stamp: 0.32 } },
  },
  build(fx) {
    const { radius, count, width, bend, angle, travel, rim, stamp, forks } = fx.p as Record<
      'radius' | 'count' | 'width' | 'bend' | 'angle' | 'travel' | 'rim' | 'stamp' | 'forks', number>;
    const n = Math.round(count);
    const forkLength = Math.round(forks);
    const size = radius * Math.sqrt(fx.intensity) / 0.88;
    const turn = angle + (fx.rand.next() - 0.5) * 0.22;
    const cs = Math.cos(turn), sn = Math.sin(turn);
    const mirror = fx.rand.next() < 0.5 ? 1 : -1;
    const reach = 0.874 / (1 + 1.02 * width / (n - 1));
    const step = 2 * reach / (n - 1);
    const calm = fx.reduced;
    const scale = (u: number) => size * (calm ? 1 : ease.outBack(clamp01(u / 0.14)))
      * ease.smooth(clamp01((0.96 - u) / 0.21));
    const sweep = (u: number) => calm ? -0.56 : -1.35 + 2.7 * ease.smooth(clamp01(u / 0.78));
    // Thick upright coin cylinder with milled reeded edge slices behind the struck front face.
    for (const [zf, edge] of [[-0.24, 1], [-0.18, 1], [-0.12, 1], [-0.06, 1], [0, 0]] as const) {
      fx.shape(struckCoin, {
        name: 'coin', facing: 'upright', pos: u => [0, 0, zf * scale(u)],
        dur: duration, size: scale, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
        p: { rim, stamp, sweep, edge },
      });
    }

    // The cut is sampled at regular intervals along its axis. Its turns never join adjacent pits.
    type Pit = [number, number, number, number]; // x, y, onset, radius
    const main: Pit[] = [];
    const runs = [main];
    const turns = [0, 0.42, -0.82, 0.92, -0.55, 0.3, 0];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const j = Math.min(5, Math.floor(6 * t));
      const x = -reach + i * step;
      const y = mirror * bend * (turns[j]! + (turns[j + 1]! - turns[j]!) * (6 * t - j)
        + (fx.rand.next() - 0.5) * 0.32);
      const fork = i === Math.round((n - 1) / 3) ? -mirror : i === Math.round((n - 1) * 0.5) ? mirror : 0;
      const branch: Pit[] = [];
      if (fork && forkLength) runs.push(branch);
      for (let k = 0; k <= (fork ? forkLength : 0); k++) {
        const px = x + k * 0.045 + (k % 2) * 0.035;
        const py = y + fork * k * 0.104;
        const at = 0.16 + travel * t + k * 0.046;
        const punch = width * (k ? Math.min(0.069, step * 0.5) * (1 - 0.06 * k) : step * 0.601);
        (k ? branch : main).push([px * cs - py * sn, 0.04 + px * sn + py * cs, at, punch]);
      }
    }
    for (const run of runs) {
      const gap = run === main ? travel / (n - 1) : 0.046;
      for (let i = 0; i < run.length; i += 3) {
        const group = run.slice(i, i + 3);
        const [, , at, punch] = group[0]!;
        const xs = group.map(p => p[0]), ys = group.map(p => p[1]);
        const x = (Math.min(...xs) + Math.max(...xs)) / 2;
        const y = (Math.min(...ys) + Math.max(...ys)) / 2;
        const half = Math.max(Math.max(...xs) - x, Math.max(...ys) - y) + punch * 1.1;
        const points = group.map(([px, py]) => [(px - x) / half, (py - y) / half] as const);
        const [ax, ay] = points[0]!;
        const [bx, by] = points[1] ?? [3, 3];
        const [cx, cy] = points[2] ?? [3, 3];
        const remaining = duration - at;
        const radiusAt = (u: number) => scale((at + remaining * u) / duration);
        fx.shape(coinPit, {
          name: run === main ? 'dots' : 'offshoots', facing: 'upright', at, dur: remaining, glow: 0,
          pos: u => [radiusAt(u) * x, radiusAt(u) * y, radiusAt(u) * 0.018], size: u => radiusAt(u) * half,
          color: 'primary', color2: 'secondary', color3: 'core',
          p: { ax, ay, bx, by, cx, cy, radius: punch / half, progress: u => u * remaining / gap },
        });
      }
    }
    if (!calm) {
      const span = Math.min(0.14, 1.25 * travel / (n - 1));
      for (let i = 0; i < n; i++) {
        const [x, y, at, punch] = main[i]!;
        const radiusAt = (u: number) => scale((at + span * u) / duration);
        fx.shape(burst, {
          name: 'glints', at, dur: span, color: 'accent', color2: 'core', glow: 0.48,
          pos: u => [radiusAt(u) * x, radiusAt(u) * y, radiusAt(u) * 0.048],
          size: u => radiusAt(u) * Math.min(0.21, punch * 3.3) * Math.sin(Math.PI * u),
          rot: turn + i * 0.7, p: { spikes: 4, sharp: 1.65, inner: 0.26, jitter: 0.11 },
        });
      }
    }
    fx.sound('hit', { at: 0.16, pitch: 1.4, volume: 0.45 });
    fx.sound('hit', { at: 0.16 + travel, pitch: 1.12, volume: 0.34 });
    fx.feel({ at: 0.16 + travel, shake: 0.055 });
  },
});
