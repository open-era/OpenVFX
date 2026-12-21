import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { gritTracks } from '../../shapes/grit-tracks.ts';

export default defineEffect({
  id: 'earth.grit-track-fill',
  title: 'Dust filling parallel tracks',
  category: 'earth',
  use: 'Place between two fresh wheel ruts on loose ground as blowing grit fills the tread marks.',
  find: {
    en: ['parallel grit tracks filling dust', 'dust settling into twin grooves', 'sand burying tire tracks', 'wheel ruts filling with gravel'],
    zh: ['沙尘填平两道车辙', '砂砾覆盖平行轨迹', '风沙掩埋轮胎印', '积尘填满沟槽'],
  },
  events: ['footstep'],
  timing: 'once', duration: 2.6, extent: 2.45, extentMax: 3.15,
  kind: 'sweep', objects: ['ruts'],
  params: {
    radius: { default: 2.4, min: 1.7, max: 3.1, about: 'Half size of the ground patch containing the two ruts.' },
    gap: { default: 0.29, min: 0.23, max: 0.36, about: 'Distance from the middle to each wheel path in patch radii.' },
    breadth: { default: 0.13, min: 0.09, max: 0.17, about: 'Half width of each channel in patch radii.' },
    pitch: { default: 9, min: 5, max: 14, about: 'Number of tread impressions per patch radius.' },
    travel: { default: 1.48, min: 0.97, max: 1.76, about: 'Seconds for the dust front to cross the tracks.' },
    grains: { default: 94, min: 40, max: 164, about: 'Loose grains skipping ahead of the new deposit.' },
    puff: { default: 1, min: 0.55, max: 1.45, about: 'Size of the powder clumps rolling down each rut.' },
  },
  variants: {
    dunes: { about: 'A thick wave of golden sand buries widely spaced tracks.', colors: ['#e4a451', '#864b2d', '#ffe5a1'], params: { gap: 0.35, puff: 1.4, breadth: 0.16, grains: 151 } },
    frost: { about: 'Fine snow settles slowly in narrow runner grooves.', colors: ['#92c9e5', '#3d5882', '#e5ffff'], params: { breadth: 0.09, pitch: 5, travel: 1.76, puff: 0.69 } },
    gravel: { about: 'Coarse gravel quickly hides a short pair of closely spaced tire marks.', params: { radius: 1.75, gap: 0.24, pitch: 13, travel: 1, grains: 164 }, parts: { powder: { off: true } } },
  },
  build(fx) {
    const { radius, gap, breadth, pitch, travel, grains, puff } = fx.p as Record<
      'radius' | 'gap' | 'breadth' | 'pitch' | 'travel' | 'grains' | 'puff', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const drift = size * (fx.reduced ? 0.14 : 0.52);
    const phase = fx.rand.range(0, 7);
    const dur = 2.6;
    const start = 0.22;
    const patch = {
      gap, breadth, pitch, phase,
      front: (u: number) => -0.96 + 1.92 * Math.min(1, Math.max(0, (dur * u - start) / travel)),
      open: keys([0, 0], [0.065, 1], [0.76, 1], [0.96, 0]),
    };
    const footprint = (u: number) => size * (1 - ease.smooth(Math.max(0, (u - 0.955) / 0.045)));
    fx.shape(gritTracks, {
      name: 'ruts', space: 'ground', dur, size: footprint, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, p: { ...patch, cover: 0 },
    });
    fx.shape(gritTracks, {
      name: 'deposit', space: 'ground', dur, size: footprint, color: 'primary', color2: 'accent', color3: 'core',
      glow: 0, p: { ...patch, cover: 1 },
    });

    // Sample the advancing lip in the same rotated coordinates as the paired channels.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const x = -0.665 + i * 0.19;
        const y = side * gap;
        const t = start + travel * ((x + 0.31 * y + 0.96) / 1.92);
        const across = (offset: number): [number, number] => [
          size * (0.8660254 * x - 0.5 * (y + offset)), size * (0.5 * x + 0.8660254 * (y + offset)),
        ];
        const from = { shape: 'line' as const, from: across(-breadth), to: across(breadth) };
        fx.sprites({
          name: 'powder', sprite: 'puff', space: 'ground', from, at: t - 0.105, emit: travel * 0.1,
          count: 3 * fx.intensity, life: [0.26, 0.48], dir: Math.PI / 6, spread: 0.86,
          speed: [0.2 * drift, 0.72 * drift], gravity: -0.28 * drift, drag: 2.4,
          size: [0.4 * breadth * size * puff, 0.86 * breadth * size * puff], aspect: [1.1, 1.55],
          rot: [0.25, 0.76], spin: [-1, 1], sizeOver: keys([0, 0], [0.32, 1], [0.68, 0.84], [1, 0]),
          alpha: fx.look.solid > 0 ? 0.58 : 0.75, alphaOver: fade(0.14, 0.47), color: ['core', 'accent', 'primary'], glow: 0,
        });
        fx.sprites({
          name: 'grains', sprite: 'shard', space: 'ground', from, at: t - 0.095, emit: travel * 0.095,
          count: grains * fx.intensity / 16, life: [0.18, 0.39], dir: Math.PI / 6, spread: 2.65,
          speed: [0.52 * drift, 1.38 * drift], gravity: 1.1 * drift, drag: 2.8,
          size: [0.016 * size, 0.035 * size], aspect: [1, 1.45], spin: [-5, 5],
          sizeOver: keys([0, 0.25], [0.23, 1], [0.62, 0.8], [1, 0]), color: ['accent', 'core', 'secondary'], glow: 0,
        });
      }
    }
    fx.sound('whoosh', { at: start, pitch: 0.74, volume: 0.27 });
  },
});
