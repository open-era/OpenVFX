import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { browningCrust } from '../../shapes/earth-crust-browning.ts';

type Param = 'radius' | 'depth' | 'plates' | 'spread' | 'bank' | 'stain' | 'count' | 'puffSize';

function spreadDust(fx: Fx<Param>, calm: boolean): void {
  const { radius, depth, plates, spread, bank, stain, count, puffSize } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const dur = 2.46;
  const travel = spread * (calm ? 1.12 : 1);
  const front = (u: number): number => 1.1 * ease.smooth(clamp01((dur * u - 0.04) / travel)) - 0.025;
  const earth = !fx.recoloured('crust');
  const dust = !fx.recoloured('clouds');
  const form = { front, phase, cells: plates, depth, thickness: bank, stain };

  fx.shape(browningCrust, {
    name: 'crust', space: 'ground', dur, size, glow: 0,
    color: earth ? 'gold' : 'primary', color2: earth ? 'gold' : 'secondary', color3: earth ? 'core' : 'accent',
    alpha: keys([0, 0], [0.07, 1], [0.81, 1], [1, 0]),
    p: { ...form, natural: earth ? 1 : 0, erode: keys([0, -0.2], [0.65, -0.2], [0.76, 0.28], [0.95, 0.85], [1, 1.1]) },
  });
  fx.shape(browningCrust, {
    name: 'clouds', space: 'ground', dur, size, glow: 0,
    color: dust ? 'gold' : 'secondary', color2: dust ? 'gold' : 'primary', color3: dust ? 'gold' : 'accent',
    p: { ...form, cloud: 1, natural: dust ? 1 : 0,
      erode: (u: number) => bank * (1.9 * (1 - clamp01((u - 0.04) / 0.12)) + 1.9 * clamp01((dur * u / travel - 0.66) / 0.32)) },
  });

  // Loose dust rolls out of the advancing bank, then breaks into flecks above it.
  const looseDust = !fx.recoloured('billows');
  for (const side of [-1, 1]) {
    const width = size * puffSize / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'billows', sprite: 'puff', at: 0.12, emit: travel * 0.42,
      count: count * fx.intensity * 0.5, life: [0.52 * travel, 0.83 * travel],
      from: { shape: 'line', from: [0, -size * depth * 0.22], to: [0, size * depth * 0.22] },
      dir: side < 0 ? Math.PI : 0, spread: depth * 1.46, speed: [size * 1.1 / travel, size * 2.1 / travel],
      drag: 1.8 / travel, gravity: calm ? -0.24 : -0.78,
      size: [width * 0.46, width * 1.18], sizeOver: keys([0, 0], [0.24, 1], [0.52, 1.18], [1, 0]),
      rot: [0, TAU], spin: calm ? 0 : [-1.8, 1.8], alphaOver: fade(0.12, 0.48),
      color: looseDust ? 'gold' : 'secondary', glow: 0,
      each(p) {
        const shade = looseDust ? (0.48 + p.r[2] * 0.46) * (1 - p.u * 0.48) : 1 - p.u * 0.18;
        p.rgb[0] *= shade;
        p.rgb[1] *= shade * (looseDust ? 0.64 : 1);
        p.rgb[2] *= shade * (looseDust ? 0.56 : 1);
      },
    });
  }
  fx.sprites({
    name: 'crumbs', sprite: 'shard', at: 0.19, emit: travel * 0.66,
    count: count * fx.intensity, life: [0.36, 0.74], from: { shape: 'disc', r: size * 0.32 },
    speed: [size * 0.6, size * (calm ? 0.98 : 1.52)], drag: 1.75, gravity: 2.2,
    size: [size * 0.014, size * 0.036], aspect: [1, 1.7], spin: [-4, 4],
    color: fx.recoloured('crumbs') ? ['primary', 'accent', 'secondary'] : ['core', 'gold'],
    sizeOver: keys([0, 0.26], [0.16, 1], [0.6, 0.85], [1, 0]), glow: 0,
  });
  fx.sound('whoosh', { at: 0.09, pitch: 0.62, volume: 0.48 });
  fx.sound('heavy', { at: 0.24, pitch: 0.73, volume: 0.18 });
}

export default defineEffect({
  id: 'earth.crust-browning', title: 'Brown clouds darken the crust', category: 'earth',
  use: 'Place at the centre of a dry patch when a spreading brown cloud leaves the cracked crust dark behind it.',
  find: {
    en: ['brown clouds spread darkening crust', 'dust rolling across cracked clay', 'brown cloud stain', 'scorched earth spreading', 'crust browning'],
    zh: ['褐色云团扩散地壳变暗', '尘云掠过龟裂地面', '焦褐色地表', '泥土变暗'],
  },
  events: ['break.stone', 'land.heavy'], kind: 'vapour', objects: ['crust'],
  timing: 'once', duration: 2.6, extent: 2.8, extentMax: 3.8,
  params: {
    radius: { default: 2.48, min: 1.6, max: 3.2, about: 'Reach of the stained ground and its rolling clouds.' },
    depth: { default: 0.72, min: 0.46, max: 0.95, about: 'Front to back depth of the patch relative to its width.' },
    plates: { default: 3.3, min: 1.8, max: 5.5, about: 'Number of cracked clay plates along a radius.' },
    spread: { default: 1.48, min: 1, max: 1.76, about: 'Seconds for the clouds to roll past the edge.' },
    bank: { default: 0.21, min: 0.12, max: 0.31, about: 'Breadth of the cloudy leading edge.' },
    stain: { default: 0.88, min: 0.46, max: 1, about: 'Depth of the stain left behind the cloud.' },
    count: { default: 32, min: 14, max: 58, about: 'Number of loose billows and crumbs lifted from the crust.' },
    puffSize: { default: 0.19, min: 0.11, max: 0.27, about: 'Size of each billow relative to the patch.' },
  },
  variants: {
    burntClay: { about: 'A fast, broad rust cloud blackens coarse plates of fired clay.', colors: ['#ce6837', '#421d16', '#ffba65'], params: { plates: 2.2, spread: 1.05, bank: 0.3, stain: 1 } },
    ashFall: { about: 'Heavy grey clouds crawl over a deep bed of fine ash.', colors: ['#9b9290', '#342c3c', '#ede3cb'], params: { depth: 0.91, plates: 5, count: 54, spread: 1.74, puffSize: 0.25 } },
    sandVeil: { about: 'A low veil of ochre dust leaves a faint stain and no loose stones.', colors: ['#c78134', '#754321', '#ffdd95'], parts: { crumbs: { off: true } }, params: { depth: 0.48, count: 16, bank: 0.13, stain: 0.52 } },
    breadBrowning: { about: 'A warm golden crust browns outward from the centre with fine cracks and no loose dirt.', colors: ['#e0a45c', '#c47a2e', '#ffdfa0'], parts: { clouds: { off: true }, billows: { off: true }, crumbs: { off: true } }, params: { plates: 5, spread: 1.6, bank: 0.16, stain: 0.8, depth: 0.78 } },
  },
  build(fx) { spreadDust(fx, false); },
  reduced(fx) { spreadDust(fx, true); },
});
