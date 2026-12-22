import { defineEffect, ease, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { dominoFootprints, popDomino } from '../../shapes/domino-pop-wave.ts';

function smooth(t: number): number {
  return ease.smooth(Math.min(1, Math.max(0, t)));
}

export default defineEffect({
  id: 'ambient.domino-pop-wave',
  title: 'Dominoes popping up in sequence',
  category: 'ambient',
  use: 'Place at the foot of a row of dominoes to celebrate a completed chain with a wave of rising tiles.',
  find: {
    en: ['dominoes popping up in sequence', 'domino pop wave', 'dominos spring up one by one', 'staggered jumping domino tiles', 'domino row reveal'],
    zh: ['多米诺骨牌依次弹起', '骨牌逐个跳起', '多米诺骨牌波浪', '一排骨牌依次升起'],
  },
  events: ['combo', 'ui.confirm'],
  timing: 'once', duration: 1.85,
  center: [0, 1], extent: 2.85, extentMax: 4.7,
  kind: 'wave', objects: ['tiles'],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of dominoes in the row.' },
    tileSize: { default: 0.7, min: 0.55, max: 0.82, about: 'Half height of each tile in units, scaling the row with it.' },
    spacing: { default: 1.29, min: 1.14, max: 1.45, about: 'Distance between centres in tile half heights.' },
    jump: { default: 1.26, min: 0.55, max: 1.75, about: 'Clearance beneath the highest tile in half heights.' },
    sweep: { default: 0.83, min: 0.48, max: 0.98, about: 'Seconds between the first and last launches.' },
    tilt: { default: 0.17, min: 0.04, max: 0.3, about: 'How far a tile tips at the crest in radians.' },
    pipSize: { default: 0.092, min: 0.068, max: 0.108, about: 'Radius of each recessed pip in tile half heights.' },
    ripple: { default: 0.83, min: 0.54, max: 1.08, about: 'Radius of each landing ripple in tile half heights.' },
  },
  variants: {
    trio: { about: 'Three large ivory tiles jump high in quick succession for a small win.',
      colors: ['#fff0c5', '#522d42', '#ea9952'], params: { count: 3, tileSize: 0.82, jump: 1.7, sweep: 0.48 } },
    longRun: { about: 'Eight closely spaced pieces rise in a low, measured ripple along a long chain.',
      params: { count: 8, tileSize: 0.6, spacing: 1.15, sweep: 0.98, jump: 0.7, tilt: 0.055 } },
    encore: { about: 'A reversed wave of jaunty pink and mint pieces with wide landing rings.',
      colors: ['#ff80ae', '#41358e', '#75ffdc'], mirror: true, params: { count: 5, tilt: 0.29, ripple: 1.08, spacing: 1.42 } },
  },
  build(fx) {
    const { count, tileSize, spacing, jump, sweep, tilt, pipSize, ripple } = fx.p as
      Record<'count' | 'tileSize' | 'spacing' | 'jump' | 'sweep' | 'tilt' | 'pipSize' | 'ripple', number>;
    const calm = fx.reduced;
    const n = Math.round(count);
    const h = tileSize * Math.sqrt(fx.intensity);
    const duration = fx.duration;
    const first = fx.rand.int(6);
    const flight = 0.38;
    fx.shape(dominoFootprints, {
      name: 'footprints', space: 'ground', pos: [0, 0, 0.01],
      size: [h * ((n - 1) * spacing / 2 + 0.85), h * 0.36],
      color: 'secondary', color2: 'primary', glow: 0, dur: 1.8,
      p: { count: n, spacing, sweep, age: ramp(0, 1.8), flight },
    });
    for (let i = 0; i < n; i++) {
      const phase = i / (n - 1);
      const x = (i - (n - 1) / 2) * spacing * h;
      const launch = 0.11 + phase * sweep;
      const reach = jump * fx.rand.range(0.92, 1.06) * (calm ? 0.16 : 1);
      const lean = tilt * fx.rand.range(0.8, 1.1) * (calm ? 0 : 1);
      const time = (u: number) => u * duration - launch;
      const open = (u: number) => smooth(u * duration / 0.12) * (1 - smooth((u * duration - 1.48 - phase * 0.1) / 0.22));
      const air = (u: number) => {
        const t = Math.max(0, Math.min(1, time(u) / flight));
        return 4 * t * (1 - t);
      };
      const squash = (u: number) => smooth((time(u) - flight + 0.045) / 0.045) * (1 - smooth((time(u) - flight) / 0.105));
      const height = (u: number) => h * open(u) * ((calm ? 0.84 : 0.62) + (calm ? 0.16 : 0.38) * smooth(time(u) / 0.115)
        - (calm ? 0 : 0.12) * squash(u));
      const width = (u: number) => h * open(u) * (0.53 - 0.04 * air(u) + 0.035 * squash(u));
      const face = i % 3 === 1 ? 'accent' : 'primary';
      const zArc = (i % 2 === 0 ? 1 : -1) * 0.55 * h * (calm ? 0.2 : 1);
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at: launch + flight - 0.035, dur: 0.2, pos: [x, 0, 0.02],
        size: [h * ripple * 1.15, h * ripple * 1.15], color: 'accent', color2: 'primary', glow: 0.28,
        p: { radius: ramp(0.35, 0.66, ease.outCubic), width: ramp(0.22, 0.03), bloom: 0.3 }, alpha: u => 1 - u * u,
      });
      fx.shape(popDomino, {
        name: 'tiles', facing: 'upright', size: [width, height],
        pos: u => [x, height(u) * 0.94 + h * reach * air(u), zArc * air(u)],
        rot: u => lean * air(u) * (i % 2 ? -1 : 1), color: face, color2: 'secondary', color3: 'core', glow: 0,
        p: { upper: 1 + (first + i) % 6, lower: 1 + fx.rand.int(6), pip: pipSize, glint: air },
      });
      fx.sound('hit', { at: launch, volume: 0.23, pitch: 1.05 + 0.65 * phase });
    }
  },
});
