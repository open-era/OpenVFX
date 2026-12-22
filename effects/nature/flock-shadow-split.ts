import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { bankingSwift, passingHawk } from '../../shapes/flock-shadow-split.ts';

function smooth(a: number, b: number, t: number) {
  return ease.smooth(clamp01((t - a) / (b - a)));
}

function passage(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { count, span, spread, shadow, clearance, beats, travel, alert } = fx.p as Record<
      'count' | 'span' | 'spread' | 'shadow' | 'clearance' | 'beats' | 'travel' | 'alert', number>;
    const k = Math.sqrt(fx.intensity);
    const sway = fx.rand.range(-0.18, 0.18);
    const fly = (calm ? 0.24 : 1) * travel;
    const pass = (calm ? 1.8 : 6.15);
    const crossing = (u: number) => pass * (0.5 - u);
    const size = (u: number) => smooth(0.1, 0.34, u) * smooth(0.89, 0.65, u);
    fx.shape(passingHawk, {
      name: 'shadow', space: 'ground', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      pos: u => [k * sway * (2*u - 1), k * crossing(u), 0.02], rot: sway * 0.3,
      size: u => 1.2 * k * shadow * size(u),
      p: { softness: 0.12, shade: fx.recoloured('shadow') ? 0.58 : 0.29 },
    });

    // Staggered pairs meet the leading edge at different times. Each peels away
    // before the shadow reaches its row and tucks back in behind the tail.
    const n = Math.max(6, Math.min(14, Math.round(count * k)));
    const rows = Math.ceil(n / 2);
    for (let i = n - 1; i >= 0; --i) {
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const rank = row / (rows - 1);
      const depth = 1.28 - rank * 2.56 + fx.rand.range(-0.05, 0.05);
      const lane = spread * (0.39 + 0.68 * (row % 2) + fx.rand.range(-0.08, 0.08));
      const phase = fx.rand.angle();
      const frequency = beats * fx.rand.range(0.87, 1.12) * (calm ? 0.12 : 1);
      const reach = span * fx.rand.range(0.89, 1.08) * (1.05 - 0.19 * rank);
      const meet = 0.5 - depth / (6.15 + 2 * travel);
      const gap = (u: number) => {
        const t = u - meet;
        const bank = smooth(-alert - 0.08, -0.035, t) * smooth(0.265, 0.065, t);
        return calm ? 0.7 + 0.22 * bank : bank;
      };
      const name = side < 0 ? 'leftFlight' : 'rightFlight';
      const paint = fx.recoloured(name, true) || row % 3 === 0 ? 'primary' : row % 3 === 1 ? 'accent' : 'secondary';
      const turn = (u: number) => side * (gap(u - 0.04) - gap(u + 0.04)) * 1.6;
      fx.shape(bankingSwift, {
        name, space: 'ground', facing: 'camera', color: paint, color2: row % 3 === 2 ? 'accent' : 'secondary', color3: 'core', glow: 0.08,
        pos: u => {
          const bank = gap(u);
          const x = lane + bank * (shadow + clearance - lane * 0.25 + 0.04 * Math.sin(phase + 8*u));
          const y = depth + fly * (2*u - 1) + 0.05 * Math.sin(phase + 5*u) - 0.12 * bank;
          const z = 0.92 + 0.34 * (row % 2) + 0.52 * bank + 0.14 * Math.sin(phase + 5*u);
          return [k * side * x, k * y, k * z];
        },
        rot: turn,
        size: u => k * reach * smooth(0.05*rank, 0.14+0.05*rank, u) * smooth(0.91+0.055*rank, 0.76+0.06*rank, u),
        p: { fold: u => (calm ? 0.055 : 0.17) * (1 + Math.cos(phase + TAU * frequency * u)),
          bank: u => 0.12 * turn(u) },
      });
    }
    fx.sound('whoosh', { at: 0.68, volume: 0.24 });
    fx.sound('whoosh', { at: 1.29, volume: 0.46 });
  };
}

export default defineEffect({
  id: 'nature.flock-shadow-split', title: 'Flock parting around a shadow', category: 'nature',
  use: 'Place at the crossing point as a hawk shadow sweeps down and small birds bank to either side before rejoining.',
  find: {
    en: ['flock parting around shadow', 'birds split around an approaching shadow', 'swifts dodging a hawk', 'flock scatters and regroups', 'overhead predator flyby'],
    zh: ['鸟群避开黑影', '鸟群分成两股', '鹰影掠过', '飞鸟躲避猛禽', '鸟群散开再聚拢'],
  },
  kind: 'flock', objects: [], events: ['attack.warning'], timing: 'once', duration: 3.2,
  extent: 3.25, extentMax: 4.1,
  params: {
    count: { default: 12, min: 6, max: 14, about: 'Number of swifts before intensity scaling.' },
    span: { default: 0.51, min: 0.33, max: 0.59, about: 'Reach of a swift wing at full extension.' },
    spread: { default: 0.94, min: 0.74, max: 1.24, about: 'Width of each half of the undisturbed flock.' },
    shadow: { default: 1.48, min: 1.05, max: 1.85, about: 'Half span of the approaching hawk shadow.' },
    clearance: { default: 0.32, min: 0.16, max: 0.73, about: 'Extra room left beyond the shadow at the closest pass.' },
    beats: { default: 6, min: 2, max: 9, about: 'Wing beats per crossing before individual variation.' },
    travel: { default: 1.4, min: 0.86, max: 1.85, about: 'Distance the flock flies from the start to the crossing.' },
    alert: { default: 0.17, min: 0.09, max: 0.26, about: 'Fraction of the flight spent anticipating the crossing.' },
  },
  variants: {
    nearMiss: { about: 'A few large birds swerve late and just clear the wings.', speed: 1.23,
      params: { count: 8, span: 0.55, clearance: 0.16, alert: 0.09, beats: 8 } },
    migration: { about: 'A long procession of small birds makes a wide, unhurried detour.', speed: 0.8,
      params: { count: 14, span: 0.34, spread: 1.14, clearance: 0.69, beats: 3, alert: 0.25 } },
    sunset: { about: 'Amber and coral wings break around a broad dusk shadow.', colors: ['#ffa545', '#66376e', '#ff675f'],
      params: { shadow: 1.84, travel: 1.05, spread: 0.78, count: 10 } },
    goldenFairies: { about: 'Glowing golden sprites scatter around a dim shadow and gather back together.', speed: 0.86,
      colors: ['#ffe066', '#ffb01f', '#fff7c2'], glow: 2,
      params: { count: 14, span: 0.4, spread: 1.08, shadow: 1.1, clearance: 0.5, travel: 1.25, beats: 8, alert: 0.2 } },
  },
  build: passage(false), reduced: passage(true),
});
