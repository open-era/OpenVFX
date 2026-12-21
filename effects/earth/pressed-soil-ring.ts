import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { soilPress } from '../../shapes/pressed-soil-ring.ts';

export default defineEffect({
  id: 'earth.pressed-soil-ring',
  title: 'Pressed soil ring closing',
  category: 'earth',
  use: 'Play on the ground over a burrow or planting hole as the packed earth squeezes shut.',
  find: {
    en: ['pressed soil ring closing', 'compacted earth closing in', 'dirt rim sealing a burrow', 'soil ring contracting', 'tamp a planting hole shut'],
    zh: ['压实的土环收拢', '泥土环闭合', '土圈向内收缩', '夯土封洞'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.55, extent: 1.85, extentMax: 2.55,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 1.8, min: 1.16, max: 2.48, about: 'Radius of the disturbed ground in units.' },
    thickness: { default: 0.23, min: 0.15, max: 0.32, about: 'Initial width of the packed rim as a share of the radius.' },
    depth: { default: 0.72, min: 0.46, max: 1, about: 'Apparent depth of the ground plane relative to its width.' },
    roughness: { default: 0.074, min: 0.025, max: 0.13, about: 'How deeply the clods notch the rim.' },
    splits: { default: 15, min: 7, max: 26, about: 'Number of compression cracks around the outer edge.' },
    closeTime: { default: 0.94, min: 0.65, max: 1.12, about: 'Seconds from the first impression to the final seal.' },
    count: { default: 28, min: 10, max: 54, about: 'Loose crumbs displaced by the first press and the final pinch.' },
  },
  variants: {
    redClay: { about: 'A broad brick-red lip slowly packs down into smooth wet clay.', colors: ['#bb5834', '#55281f', '#f39961'], params: { thickness: 0.31, splits: 8, roughness: 0.029, count: 12, closeTime: 1.1 } },
    sandTrap: { about: 'A thin crumbling ochre ring snaps shut in loose sand.', colors: ['#dca452', '#80532b', '#ffe5a6'], params: { thickness: 0.16, count: 54, splits: 25, roughness: 0.125, closeTime: 0.67 } },
    moleHole: { about: 'A small round patch of dark loam seals a tunnel seen from above.', colors: ['#815234', '#39241d', '#c99158'], params: { radius: 1.22, depth: 1, thickness: 0.28, splits: 10 } },
  },
  build(fx) {
    const { radius, thickness, depth, roughness, splits, closeTime, count } = fx.p as Record<
      'radius' | 'thickness' | 'depth' | 'roughness' | 'splits' | 'closeTime' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const salt = fx.rand.range(1, 32);
    const seconds = fx.duration;
    const squeeze = (u: number) => ease.smooth(clamp01((u * seconds - 0.11) / (closeTime - 0.11)));
    const reach = (u: number) => r * (1 - ease.smooth(clamp01((u - 0.74) / 0.23)));
    const start = (0.73 - thickness) * (fx.reduced ? 0.68 : 1);
    const opening = (u: number) => start - (start + 0.09) * squeeze(u);
    const band = (u: number) => thickness * (0.18 + 0.82 * ease.smooth(clamp01(u / 0.09))) + 0.094 * squeeze(u);
    for (const scrape of [1, 0]) {
      fx.shape(soilPress, {
        name: scrape ? 'furrow' : 'packedRim', space: 'ground', dur: seconds,
        size: [reach, u => depth * reach(u)], glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { opening, band, rough: roughness, splits: Math.round(splits), salt, scrape },
      });
    }
    // Short lateral kicks of loose dirt; the packed lip itself stays attached to the ground.
    for (const pinch of [false, true]) {
      const at = pinch ? closeTime * 0.87 : 0.055;
      const distance = pinch ? thickness + 0.055 : start + thickness * 0.84;
      const speed = r * (fx.reduced ? 0.17 : 0.62);
      const total = Math.round(count * (pinch ? 0.54 : 1));
      const rotation = fx.rand.range(0, Math.PI * 2);
      const sites = Math.min(8, total);
      for (let i = 0; i < sites; i++) {
        const dir = rotation + (i + fx.rand.range(-0.24, 0.24)) * Math.PI * 2 / sites;
        const x = Math.cos(dir) * distance * r;
        const y = Math.sin(dir) * distance * r * depth;
        const pieces = Math.floor(total / sites) + (i < total % sites ? 1 : 0);
        fx.sprites({
          name: 'crumbs', sprite: 'shard', space: 'ground', at, emit: 0.065,
          count: pieces * fx.intensity, life: [0.16, 0.34],
          from: { shape: 'point', at: [x, y] }, dir, spread: 1.36,
          speed: [speed * 0.32, speed], drag: 3.5,
          spin: [-6, 6], size: [0.014 * r, 0.041 * r], sizeOver: u => 1 - u * u,
          color: ['accent', 'primary', 'secondary'], glow: 0,
        });
      }
      fx.sound('hit', { at, volume: pinch ? 0.52 : 0.29, pitch: pinch ? 0.54 : 0.77 });
    }
    fx.feel({ at: closeTime * 0.87, shake: 0.085 });
  },
});
