import { defineEffect } from '../../core/index.ts';
import { stairLantern } from '../../shapes/bronze-stair-lamps.ts';

export default defineEffect({
  id: 'light.bronze-stair-lamps',
  title: 'Bronze lamps lighting down stairs',
  category: 'light',
  use: 'Centre on a newly unlocked stairway to light its lanterns from the upper left down to the lower right.',
  find: {
    en: ['bronze lamps lighting down stairs', 'staircase lanterns igniting one by one', 'descending stair lights', 'light the path to a tomb'],
    zh: ['台阶上的铜灯依次点亮', '沿楼梯向下亮起的灯笼', '古墓引路灯'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 2.4,
  extent: 2.2,
  extentMax: 3.3,
  kind: 'lamprow',
  objects: ['stairs', 'lamps'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of steps with a bronze lamp.' },
    drop: { default: 0.56, min: 0.35, max: 0.74, about: 'Vertical drop from each tread to the next.' },
    lamp: { default: 1, min: 0.78, max: 1.15, about: 'Height and width of each lantern relative to its tread.' },
    radius: { default: 0.47, min: 0.32, max: 0.62, about: 'Reach of the light around the glass.' },
    sweep: { default: 0.42, min: 0.2, max: 0.53, about: 'Fraction of the play between the first and last ignition.' },
    attack: { default: 0.08, min: 0.035, max: 0.14, about: 'Fraction of the play each wick needs to catch.' },
    shimmer: { default: 0.12, min: 0.03, max: 0.26, about: 'Depth of the flicker inside each lantern.' },
  },
  variants: {
    temple: { about: 'Six lamps mark a steep descent into a temple.', params: { count: 6, drop: 0.72, sweep: 0.51 }, colors: ['#ffbb51', '#9e5126', '#ffe796'] },
    moonlit: { about: 'Low silver lamps cast broad blue halos over shallow steps.', params: { lamp: 0.8, radius: 0.61, drop: 0.36 }, colors: ['#76c6ff', '#524799', '#d4fdff'] },
    signal: { about: 'Three large lamps catch in quick succession to mark a shortcut.', params: { count: 3, lamp: 1.14, sweep: 0.21, attack: 0.04 }, speed: 1.4 },
  },
  build(fx) {
    const { drop, lamp, radius, sweep, attack, shimmer } = fx.p;
    const count = Math.round(fx.p.count);
    const size = (u: number) => count * 0.55 * (1 - Math.min(1, Math.max(0, (u - 0.83) / 0.13)) ** 3);
    const treadDepth = 0.36 + fx.rand.range(-0.03, 0.03);
    const p = { count, drop, lamp, radius, sweep, attack, shimmer, power: Math.sqrt(fx.intensity) };
    const dur = 2.4;
    const last = count - 1;
    // Recessed duplicate stair stringer gives the flight real 3D thickness from side angles; 2D hides it behind the front.
    fx.shape(stairLantern, {
      name: 'stairs', pos: [0, 0, -treadDepth], facing: 'upright', dur, size, color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, layer: 0 },
    });
    for (let i = 0; i < count; i++) {
      const rank = i / last;
      const offset = i - 0.5 * last;
      const x = offset;
      const y = -offset * drop - 0.34;
      const stepVis = (u: number) => {
        const arrive = Math.min(1, Math.max(0, (u + 0.035 - rank * 0.08) / 0.105));
        const leave = 1 - Math.min(1, Math.max(0, (u - rank * 0.055 - 0.72) / 0.14));
        return arrive * leave * (1 - Math.min(1, Math.max(0, (u - 0.80) / 0.10)) ** 3);
      };
      fx.ribbon({
        name: 'stairs', dur, segments: 2, glow: 0, color: ['secondary', 'primary', 'secondary'],
        path: (s) => [x, y, -s * treadDepth],
        width: (u) => 0.16 * stepVis(u),
        alpha: (u) => stepVis(u),
        taper: () => 1,
      });
    }
    fx.shape(stairLantern, {
      name: 'stairs', pos: [0, 0, 0], facing: 'upright', dur, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, layer: 0 },
    });
    fx.shape(stairLantern, {
      name: 'halos', pos: [0, 0, 0.07], facing: 'upright', dur, size, color: 'gold', color2: 'accent', glow: 0.85, p: { ...p, layer: 1 },
    });
    fx.shape(stairLantern, {
      name: 'lamps', pos: [0, 0, 0.13], facing: 'upright', dur, size, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, layer: 2 },
    });
    fx.shape(stairLantern, {
      name: 'wicks', pos: [0, 0, 0.17], facing: 'upright', dur, size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.42, p: { ...p, layer: 3 },
    });
    fx.shape(stairLantern, {
      name: 'glints', pos: [0, 0, 0.22], facing: 'upright', dur, size, color: 'core', color2: 'accent', glow: 0.7, p: { ...p, layer: 4 },
    });
    for (let i = 0; i < count; i++) {
      fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: dur * (0.105 + sweep * i / (count - 1) + attack * 0.5), pitch: 1.25 - i * 0.09 });
    }
  },
});
