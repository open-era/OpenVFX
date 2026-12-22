import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { breathWisp, winterWalker } from '../../shapes/walking-group-breath-mist.ts';

type Controls = 'walkers' | 'spacing' | 'stride' | 'reach' | 'radius' | 'buoyancy' | 'linger' | 'curl';

function walking(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { walkers, spacing, stride, reach, radius, buoyancy, linger, curl } = fx.p as Record<Controls, number>;
    const count = Math.round(walkers);
    const close = { size: keys([0, 1], [.55, 0]) };
    const vigor = calm ? .24 : 1;
    const width = radius * Math.sqrt(fx.intensity);
    const { gravity, wind, lift } = fx.look;
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * spacing;
      const scale = (i % 2 ? 1.15 : 1) * (.95 + fx.rand.next() * .11);
      const y = .86 * scale + (i % 2 ? -.13 : .12);
      const phase = fx.rand.next() * TAU;
      const cycle = (u: number) => TAU * (calm ? 1 : 2) * u + phase;
      const bob = (u: number) => .036 * vigor * Math.cos(2 * cycle(u));
      fx.shape(winterWalker, {
        name: 'walkers', pos: [x, y], size: scale, close,
        color: 'secondary', color2: 'primary', color3: 'accent',
        p: {
          step: u => stride * vigor * Math.sin(cycle(u)), swing: u => vigor * Math.cos(cycle(u)), bob,
          scarf: u => .062 * vigor * Math.sin(cycle(u) + .8),
        },
      });

      // Each mouth releases a front and a softer trailing fold. Both vanish before their phase wraps.
      const start = i / count + .065 * fx.rand.next();
      for (let j = 0; j < 3; j++) {
        const fold = j === 1;
        const jet = j === 2;
        const delay = start + (jet ? 0 : fold ? .112 : .036);
        const age = (u: number) => ((u - delay + 2) % 1) / (jet ? .31 : linger);
        const noise = fx.rand.next() * 6;
        const size = width * (jet ? .54 : fold ? .78 : 1) * scale;
        const swell = keys([0, 0], [.14, .54], [.46, 1], [.7, .97], [.9, .55], [1, 0]);
        const span = (u: number) => size * swell(Math.min(1, age(u)));
        const speed = reach * (jet ? .24 : fold ? .61 : 1) * (calm ? .65 : 1);
        fx.shape(breathWisp, {
          name: jet ? 'exhale' : fold ? 'wisps' : 'mist', close,
          pos: u => {
            const t = Math.min(1, age(u));
            const coast = 1 - (1 - t) ** 2.7;
            const drift = t * t * (jet ? .03 : .29) * (calm ? .45 : 1);
            return [x + scale * .27 + speed * coast + drift * wind,
              y + scale * (.438 + bob(jet ? u : delay)) + .08 * coast + drift * (lift + gravity * buoyancy * (fold ? .55 : 1))];
          },
          size: [u => span(u) * (jet ? 1.46 : 1.25), u => span(u) * (jet ? .67 : 1.06)],
          p: { age: u => Math.min(1, age(u)), phase: noise, curl: curl * (jet ? .48 : 1) },
          color: 'core', color2: 'accent', color3: fold ? 'secondary' : 'primary',
          material: 'steam', alpha: u => Math.max(0, 1 - age(u) ** 2) * (fold ? .7 : .94),
        });
      }
    }
    fx.sound('whoosh', { volume: .16, pitch: .8 });
    fx.sound('rain', { loop: true, volume: .08, pitch: .72 });
  };
}

export default defineEffect({
  id: 'smoke.walking-group-breath-mist',
  title: 'Walking group breath mist',
  category: 'smoke', kind: 'vapour', objects: ['walkers'],
  use: 'Anchor at the feet of a party walking right through cold air for staggered clouds of visible breath.',
  find: {
    en: ['walking group breath mist', 'winter hikers breathing out', 'cold breath clouds', 'party exhaling vapour', 'frosty air footsteps'],
    zh: ['行人呼出的白雾', '冬日徒步队伍', '寒气中呼吸', '多人呼气白烟'],
  },
  events: ['weather.fog'], timing: 'loop', duration: 2, release: .65,
  extent: 3.1, extentMax: 5.1, center: [.57, 1.06],
  params: {
    walkers: { default: 3, min: 2, max: 4, about: 'Number of separate walkers breathing out of step.' },
    spacing: { default: 1.66, min: 1.35, max: 2.02, about: 'Space between adjacent walkers in the file.' },
    stride: { default: .94, min: .45, max: 1.24, about: 'Length of each step and the opposing arm swing.' },
    reach: { default: .94, min: .56, max: 1.29, about: 'Forward travel of each exhalation before it disperses.' },
    radius: { default: .55, min: .37, max: .7, about: 'Spread of the breath at its fullest.' },
    buoyancy: { default: 1.64, min: .42, max: 3.2, about: 'How far warm vapour lifts as it slows.' },
    linger: { default: .69, min: .48, max: .86, about: 'Share of a breathing cycle before the cloud evaporates.' },
    curl: { default: .13, min: .035, max: .26, about: 'Depth of the rolling folds in each plume.' },
  },
  variants: {
    pair: { about: 'Two friends amble close together with short, quiet breaths.', params: { walkers: 2, spacing: 1.39, stride: .58, reach: .7 }, speed: .78 },
    march: { about: 'Four hikers march briskly in single file with quick, narrow puffs.', params: { walkers: 4, stride: 1.2, linger: .49, radius: .38 }, speed: 1.26 },
    deepFreeze: { about: 'Thick blue plumes linger and roll upward in bitter cold.', colors: ['#96d6fa', '#435784', '#effcff'], params: { radius: .63, buoyancy: 3, curl: .21, linger: .85 } },
    crowdFrost: { about: 'Four close walkers exhale broad frosty clouds that overlap into one shared mist.', colors: ['#ffffff', '#d6f2ff', '#9ad4f7'], intensity: 1.25, glow: 1.1, params: { walkers: 4, spacing: 1.35, radius: .7, linger: .86, reach: .8, buoyancy: 2.2, stride: .75, curl: .16 } },
    lamplitCrowd: { about: 'Four close walkers breathe out warm golden mist that rises and gathers glowing above the crowd.', colors: ['#ffbb44', '#fff0c2', '#b05814'], intensity: 1.3, glow: 1.55, speed: .9, params: { walkers: 4, spacing: 1.35, radius: .7, linger: .86, reach: 1.22, buoyancy: 3.15, stride: .82, curl: .15 } },
  },
  build: walking(false), reduced: walking(true),
});
