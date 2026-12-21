import { defineEffect, keys, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { pouchCloth, pouchGleam, pouchLoot, pouchTie } from '../../shapes/trinket-pouch.ts';

export default defineEffect({
  id: 'ambient.trinket-pouch', title: 'Softly pulsing trinket pouch', category: 'ambient',
  use: 'Place at the centre of an unclaimed loot drop to let the charms inside a drawstring bag pulse gently until collected.',
  find: {
    en: ['bag of trinkets pulsing softly', 'glowing loot pouch', 'breathing treasure bag', 'drawstring purse of charms', 'twinkling key coin and jewel'],
    zh: ['轻轻脉动的饰品袋', '微光宝物袋', '闪烁的战利品袋', '装着钥匙金币和宝石的束口袋'],
  },
  events: ['ambient.dust'], elemental: true, kind: 'glow', objects: ['trinkets', 'pouch', 'drawstring'],
  timing: 'loop', duration: 4, release: 0.6, extent: 1.9, extentMax: 2.45,
  params: {
    fullness: { default: 1, min: 0.82, max: 1.22, about: 'Width of the stuffed part below the tie.' },
    treasure: { default: 1, min: 0.78, max: 1.08, about: 'Size of the trinkets peeking over the folded lip.' },
    drop: { default: 1, min: 0.6, max: 1.34, about: 'Length of the beaded ends of the drawstring.' },
    beats: { default: 2, min: 1, max: 4, about: 'Number of gentle pulses in four seconds.' },
    breath: { default: 0.065, min: 0.015, max: 0.13, about: 'How much the pouch swells with each pulse.' },
    radius: { default: 0.38, min: 0.23, max: 0.55, about: 'Radius of the shining charm on the pouch.' },
    count: { default: 5, min: 2, max: 8, about: 'Number of glints twinkling around the opening.' },
    spread: { default: 0.8, min: 0.61, max: 1, about: 'Distance of the glints from the middle of the pouch.' },
  },
  variants: {
    heirloom: { about: 'A plump plum velvet purse with a slow golden pulse for rare loot.', colors: ['#984093', '#381455', '#ffc859', '#fffaaf'], params: { fullness: 1.19, beats: 1, drop: 1.26, radius: 0.48 } },
    pocket: { about: 'A small moss-green coin bag with only two glints for common drops.', scale: 0.74, colors: ['#78b374', '#1e5155', '#ffc577'], params: { count: 2, treasure: 0.8, fullness: 0.87, drop: 0.65 } },
    starCache: { about: 'An icy blue bag with a bright quickening star and a wide crown of glints.', colors: ['#4180ce', '#332375', '#75ffeb'], params: { count: 8, spread: 0.96, beats: 3, breath: 0.1, radius: 0.52 } },
    wideOpen: { about: 'A bright golden coin pouch stretched wide and unfastened, glowing hard to show its coins.', colors: ['#f2b530', '#7c4610', '#ffe866', '#fffce6'], glow: 2.4, intensity: 1.2, stretch: [1.26, 1], params: { fullness: 1.22, treasure: 1.08, beats: 4, breath: 0.13, radius: 0.55, count: 8, spread: 1 }, parts: { drawstring: { off: true }, trinkets: { size: 1.12 } } },
  },
  build(fx) {
    const { fullness, treasure, drop, beats, breath, radius, count, spread } = fx.p as Record<
      'fullness' | 'treasure' | 'drop' | 'beats' | 'breath' | 'radius' | 'count' | 'spread', number>;
    const close = { size: keys([0, 1], [0.19, 0.9], [0.68, 0], [1, 0]) };
    const strength = Math.min(1.25, Math.sqrt(fx.intensity));
    const motion = fx.reduced ? 0.24 : 1;
    const phase = fx.rand.range(-0.08, 0.08);
    const rhythm = (u: number) => Math.round(beats) * u + phase;
    const pulse = (u: number) => 0.5 - 0.5 * motion * Math.cos(TAU * rhythm(u));
    const size = (u: number) => 1.72 * (1 + breath * pulse(u));
    const reach = (u: number) => radius * (0.56 + 0.56 * pulse(u)) * strength;
    if (fx.look.edge > 0.2) {
      fx.shape(glow, { name: 'pulse', size: u => size(u) * (0.82 + radius * pulse(u)), close,
        color: 'accent', alpha: u => strength * (0.19 + 0.45 * pulse(u)), glow: 0.64 });
    }
    fx.shape(pouchLoot, { name: 'trinkets', size, close, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { treasure, shine: pulse } });
    fx.shape(pouchCloth, { name: 'pouch', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { fullness, shine: pulse } });
    fx.shape(pouchTie, { name: 'drawstring', size, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0, p: { drop } });
    fx.shape(pouchGleam, { name: 'pulse', size, close,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.38, p: { pulse, reach, anchor: -0.30 } });
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.02 + 0.96 * i / (n - 1)) + fx.rand.range(-0.08, 0.08);
      const distance = spread * fx.rand.range(0.94, 1.06);
      const delay = fx.rand.range(-0.15, 0.15) + 0.48 * i / n;
      const width = fx.rand.range(0.1, 0.17) * strength;
      const gleam = (u: number) => 0.5 - 0.5 * motion * Math.cos(TAU * (rhythm(u) - delay));
      fx.shape(pouchGleam, { name: 'glints', close, rot: a * 0.14,
        pos: u => [size(u) * distance * Math.cos(a), size(u) * (0.07 + distance * Math.sin(a))],
        size: u => size(u) * width * (0.39 + 0.81 * gleam(u) ** 2),
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.45, p: { pulse: gleam } });
    }
    fx.sound('sparkle', { volume: 0.1 });
  },
});
