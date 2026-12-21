import { clamp01, defineEffect, fade } from '../../core/index.ts';
import { intakeCurrent, intakeRack, snaggedTwig } from '../../shapes/intake-twig-jam.ts';

const duration = 3.2;

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'water.intake-twig-jam',
  title: 'Twigs clog a flooded intake grate',
  category: 'water',
  use: 'Place at the upstream lip of a drain as floodwater pins forked sticks across the bars and backs up.',
  find: {
    en: ['twigs clogging flooded intake grate', 'branches caught on drain bars', 'storm drain blockage', 'rising water behind a debris jam', 'sticks piling up on trash rack'],
    zh: ['树枝堵塞进水格栅', '洪水冲来的枯枝', '雨水篦子堵塞', '拦污栅堆积树枝', '排水口积水上涨'],
  },
  events: ['water.splash'],
  timing: 'once', duration, extent: 1.94, extentMax: 2.4,
  kind: 'debris', objects: ['grate'],
  params: {
    count: { default: 8, min: 4, max: 13, about: 'Number of sticks carried into the jam.' },
    bars: { default: 7, min: 4, max: 10, about: 'Number of slats inside the intake frame.' },
    width: { default: 1.5, min: 1.12, max: 1.86, about: 'Half width of the grate and its channel in units.' },
    length: { default: 1.14, min: .76, max: 1.46, about: 'Length of a full forked branch in units.' },
    current: { default: 1, min: .74, max: 1.52, about: 'Speed of the flood current and the incoming wood.' },
    rise: { default: .55, min: .22, max: .84, about: 'Distance the waterline advances over the grate as the slots choke.' },
    churn: { default: 1, min: .38, max: 1.6, about: 'Wave height and strength of spray on contact.' },
  },
  variants: {
    flashFlood: { about: 'A fast crest shoves a dense raft of sticks against widely spaced bars.', params: { current: 1.5, rise: .84, bars: 4, count: 13, churn: 1.55 }, speed: 1.24 },
    culvert: { about: 'A narrow culvert traps a few short sticks in a slow trickle.', params: { width: 1.13, length: .81, current: .78, rise: .24, count: 4, churn: .45 }, scale: .82 },
    driftwood: { about: 'Long sunlit driftwood piles up on a broad blue steel screen.', colors: ['#49b9d6', '#234766', '#de8d4c', '#fff3bd'], params: { width: 1.85, length: 1.45, bars: 10, count: 6 } },
  },
  build(fx) {
    const { count, bars, width, length, current, rise, churn } = fx.p as Record<'count' | 'bars' | 'width' | 'length' | 'current' | 'rise' | 'churn', number>;
    const calm = fx.reduced;
    const n = Math.round(count);
    const phase = fx.rand.range(0, 6.28);
    const flow = current * (calm ? .27 : 1);
    const footprint = (u: number) => smooth(u / .095) * smooth((.986 - u) / .16);
    const waterline = (u: number) => .085 + rise * smooth((u - .18) / .63);

    // The drain lies in the channel bed. Positive local y is downstream, across the rack.
    fx.shape(intakeRack, {
      name: 'grate', space: 'ground', pos: u => [0, .7 * footprint(u)],
      size: [u => width * footprint(u), u => .88 * footprint(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', p: { bars: Math.round(bars) },
    });
    fx.shape(intakeCurrent, {
      name: 'flood', space: 'ground', size: [u => width * 1.14 * footprint(u), u => 1.77 * footprint(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { level: u => waterline(u) / 1.77, phase: u => phase + u * 13 * flow, churn: calm ? .24 : churn },
    });

    // Each new row lodges a little farther upstream. The lead fork yaws about its snag
    // before the rest of the stick comes to rest across several slots.
    for (let i = 0; i < n; i++) {
      const row = i / (n - 1);
      const at = .16 + row * 1.44;
      const travel = .61 / current;
      const impact = at + travel;
      const x = ((i * .618 + .51) % 1 - .5) * width * 1.05 + fx.rand.range(-.08,.08);
      const y = .42 - .61 * row + fx.rand.range(-.055,.055);
      const entry = x * .58 + fx.rand.range(-.2,.2) * width;
      const turn = (i % 2 ? 1 : -1) * fx.rand.range(.52,1.22) * (calm ? .18 : 1);
      const angle = fx.rand.range(-.36,.36);
      const half = .56 * length * fx.rand.range(.86,1.12);
      const approach = (u: number) => (u * duration - at) / travel;
      const away = (u: number) => 1 - clamp01(approach(u));
      const catchTurn = (u: number) => {
        const lag = approach(u) - 1;
        return turn * (away(u) + (lag > 0 ? -.24 * Math.sin(10 * lag) * Math.exp(-5 * lag) : 0));
      };
      const size = (u: number) => half * smooth(approach(u) * 3.8) * footprint(u);
      fx.shape(snaggedTwig, {
        name: 'twigs', space: 'ground',
        pos: u => [footprint(u) * (x + (entry - x) * away(u)),
          footprint(u) * (y - (1.14 + y) * away(u) * (calm ? .22 : 1) - .18 * half * Math.abs(catchTurn(u)))],
        size: [u => 1.15 * size(u), u => .78 * size(u)], rot: u => angle + catchTurn(u),
        color: 'accent', color2: 'secondary', color3: 'core',
        p: { fork: fx.rand.range(.72,1.19), side: turn > 0 ? -1 : 1, bend: fx.rand.range(-.11,.1), girth: fx.rand.range(1.34,1.76) },
      });
      // Only the leading stick in each advancing raft breaks the surface.
      if (i % Math.ceil((n - 1) / 3) === 0) {
        fx.field({
          name: 'spray', space: 'ground', at: impact, count: Math.ceil(6 * fx.intensity),
          from3d: { shape: 'box', at: [x, y + .09, .04], w: half, h: .09, d: .055 },
          sprite: 'mote', life: [.18,.36], size: [.033,.068], sizeOver: fade(.09,.68),
          speed: [.36 * churn, 1.18 * churn], dir: Math.PI / 2, spread: 3.8, tilt: .75,
          gravityZ: -4.2, drag: 1.3, color: ['core','primary'],
        });
        fx.sound('hit', { at: impact, volume: .19, pitch: .71 + row * .31 });
      }
    }
  },
});
