import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mossBank, mossSprigs } from '../../shapes/moss-ripples.ts';

type Param = 'radius' | 'count' | 'spacing' | 'width' | 'roughness' | 'sprigs' | 'leafSize' | 'spores';

function build(fx: Fx<Param>) {
  const { radius, count, spacing, width, roughness, sprigs, leafSize, spores } = fx.p as Record<Param, number>;
  const waves = Math.round(count);
  const reach = radius * Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const seed = fx.rand.angle();
  const swell = keys([0, 0], [0.14, 1], [0.38, 0.82], [0.55, 1], [0.74, 0.78], [0.94, 0]);
  for (let i = 0; i < waves; i++) {
    const fraction = i / (waves - 1);
    const at = fraction * spacing;
    const dur = 1.48 + 0.18 * fraction;
    const phase = fx.rand.range(1, 24);
    const rot = seed + i * 2.4;
    const end = reach * (1 - fraction * 0.55);
    const size = (u: number) => calm ? end * (0.86 + 0.14 * ease.out(u))
      : reach * 0.055 + (end - reach * 0.055) * (0.32 * u + 0.68 * ease.out(u));
    const alpha = (u: number) => fx.look.solid > 0 ? 1 : Math.min(1, swell(u) * 1.6);
    const natural = !fx.recoloured('moss') && !fx.look.element;
    const greenTips = !fx.recoloured('leaves') && !fx.look.element;
    fx.shape(mossBank, {
      name: 'moss', space: 'ground', at, dur: dur * 0.94, rot,
      size: u => size(u * 0.94), alpha: u => alpha(u * 0.94),
      color: natural ? 'good' : 'primary', color2: 'secondary', color3: natural ? 'good' : 'accent', glow: 0.04,
      p: { width: u => width * swell(u * 0.94), grain: 17 - 6 * fraction, rough: roughness, phase },
    });
    // Leaves follow the crest rather than drifting with the loose spores.
    fx.shape(mossSprigs, {
      name: 'leaves', space: 'ground', at: at + dur * 0.08, dur: dur * 0.81, rot,
      size: u => size(0.08 + u * 0.81), alpha: u => alpha(0.08 + u * 0.81),
      color: greenTips ? 'good' : 'primary', color2: greenTips ? 'primary' : 'accent', color3: 'core', glow: 0.12,
      p: { sites: Math.round(sprigs * (1 - fraction * 0.4)), phase,
        length: u => leafSize * Math.min(1, 5 * u, 4 * (1 - u)), spread: u => 0.32 + 0.3 * ease.out(u) },
    });
    fx.sprites({
      name: 'spores', space: 'ground', at: at + dur * 0.43, emit: dur * 0.17,
      from: { shape: 'ring', r: size(0.49) * 0.74 }, count: Math.round(spores * fx.intensity),
      sprite: 'mote', size: [end * 0.014, end * 0.031], sizeOver: keys([0, 0], [0.18, 1], [0.88, 0]),
      speed: calm ? end * 0.06 : [end * 0.42, end * 0.85], drag: 1.5, life: [0.34, 0.58],
      color: ['accent', 'core', 'primary'], glow: 0.4,
    });
    fx.sound('heal', { at, pitch: 0.76 + 0.44 * fraction, volume: 0.38 - fraction * 0.15 });
  }
}

export default defineEffect({
  id: 'nature.moss-ripples', title: 'Concentric moss ripples', category: 'nature',
  use: 'Place at the impact point of a heavy staff strike to send rings of fresh moss pulsing across the ground.',
  find: {
    en: ['concentric moss rings pulsing outward', 'moss ripples', 'expanding rings of greenery', 'forest healing pulse', 'waves of sprouting moss'],
    zh: ['向外脉动的同心苔藓圈', '青苔涟漪', '森林治愈波', '苔藓扩散'],
  },
  kind: 'rings', objects: [], events: ['hit.heavy'], elemental: true,
  timing: 'once', duration: 2.52, extent: 4.4, extentMax: 6,
  params: {
    radius: { default: 3.2, min: 2, max: 4.5, about: 'Outer size of the spreading moss carpet in units.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of successive rings of growth.' },
    spacing: { default: 0.69, min: 0.45, max: 0.86, about: 'Seconds between the first and last pulses.' },
    width: { default: 0.102, min: 0.06, max: 0.125, about: 'Thickness of the moss cushions relative to the wave.' },
    roughness: { default: 1, min: 0.38, max: 1.42, about: 'Variation in the heights and edges of the cushions.' },
    sprigs: { default: 16, min: 10, max: 22, about: 'Pairs of leaves on the largest crest.' },
    leafSize: { default: 0.217, min: 0.13, max: 0.235, about: 'Length of each opening leaf relative to its ring.' },
    spores: { default: 20, min: 8, max: 34, about: 'Loose spores thrown from each crest.' },
  },
  variants: {
    woodland: { about: 'Deep forest moss with broad cushions and long lime shoots for a lush grove.',
      colors: ['#75bd3c', '#185643', '#c0e960', '#fffab8'], params: { width: 0.104, leafSize: 0.2, sprigs: 15 } },
    frostLichen: { about: 'Two slow silver-blue lichen bands carry a fine spray of frozen spores.',
      colors: ['#7ad9de', '#33557b', '#e7fffb'], speed: 0.8, params: { count: 2, roughness: 1.4, spores: 32 } },
    fairyCircle: { about: 'A quick cluster of four small violet rings marks a fairy blessing.',
      colors: ['#b771dc', '#712a8c', '#ffbf72'], speed: 1.3, params: { radius: 2.2, count: 4, width: 0.061, spacing: 0.85 } },
    emberLichen: { about: 'Orange lichen rings with ragged glowing edges pulse outward from an impact in warm embers.',
      colors: ['#ff7f00', '#6b2404', '#ffc24a', '#ffe9b0'], glow: 1.35, params: { width: 0.08, roughness: 1.42, spores: 26, spacing: 0.74 } },
  },
  build, reduced: build,
});
