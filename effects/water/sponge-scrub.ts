import { defineEffect } from '../../core/index.ts';
import { glazedTile, mineralScale, scouringPad, sudsEdge } from '../../shapes/sponge-scrub.ts';

const duration = 2.4;
function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'water.sponge-scrub',
  title: 'Sponge scrubbing away limescale',
  category: 'water',
  use: 'Play at the centre of a dirty tile as a sponge clears the hard-water deposits and the clean glaze shines through.',
  find: {
    en: ['sponge scrubbing away limescale', 'scrub chalky deposits off tile', 'remove hard water stains', 'soapy sponge wiping back and forth'],
    zh: ['海绵来回擦洗水垢', '清除瓷砖水渍', '泡沫海绵去污'],
  },
  events: ['water.splash'],
  kind: 'sweep', objects: ['tile', 'sponge'],
  timing: 'once', duration, extent: 1.96, extentMax: 2.48,
  params: {
    radius: { default: 1.68, min: 1.15, max: 1.95, about: 'Size of the tile and its cleaning path.' },
    pad: { default: 0.49, min: 0.4, max: 0.59, about: 'Size of the sponge relative to the tile.' },
    reach: { default: 0.49, min: 0.32, max: 0.58, about: 'Distance from the middle to each turn of the sponge.' },
    passes: { default: 3, min: 2, max: 5, about: 'Number of alternating strokes across the tile.' },
    crust: { default: 0.63, min: 0.34, max: 0.91, about: 'Coverage of the dried mineral deposits.' },
    pores: { default: 1, min: 0.63, max: 1.5, about: 'Fineness of the pits in the sponge.' },
    froth: { default: 1, min: 0.65, max: 1.23, about: 'Diameter of the soap bubbles along the edge.' },
    count: { default: 7, min: 3, max: 14, about: 'Droplets shaken loose on each half stroke.' },
  },
  variants: {
    quickWipe: { about: 'A small sponge makes two quick passes over a light stain.', scale: 0.78, speed: 1.28,
      params: { passes: 2, crust: 0.36, pad: 0.4, count: 3 } },
    deepClean: { about: 'Five broad, foamy strokes break through a heavy mineral crust.', speed: 0.76,
      params: { passes: 5, crust: 0.89, froth: 1.2, reach: 0.56, count: 12 } },
    lemon: { about: 'A chunky lemon sponge polishes a sea-green tile.', colors: ['#36cbbe', '#145672', '#ffcb37', '#fffad9'],
      params: { pad: 0.57, pores: 0.7, reach: 0.4, froth: 0.78 } },
  },
  build(fx) {
    const { radius, pad, reach, passes, crust, pores, froth, count } = fx.p as Record<
      'radius' | 'pad' | 'reach' | 'passes' | 'crust' | 'pores' | 'froth' | 'count', number>;
    const n = fx.reduced ? 2 : Math.round(passes);
    const span = fx.reduced ? 0.65 * reach : reach;
    const grain = fx.rand.range(0, 3);
    const angle = fx.rand.range(-0.08, 0.08);
    const size = (u: number) => radius * smooth(u / 0.09) * smooth((0.98 - u) / 0.15);
    const pass = (u: number) => Math.min(n - 0.00001, Math.max(0, (u - 0.12) * n / 0.6));
    const lane = (i: number) => 0.48 - (i + 0.5) * 0.96 / n;
    const dir = (i: number) => i % 2 === 0 ? 1 : -1;
    const head = (s: number) => -span * Math.cos(Math.PI * (Math.floor(s) + smooth((s % 1) / 0.84)));
    const row = (s: number) => lane(Math.floor(s)) - (s < n - 1 ? 0.96 / n * smooth((s % 1 - 0.84) / 0.16) : 0);
    const pos = (u: number): [number, number] => [radius * head(pass(u)), radius * row(pass(u))];
    const turn = (u: number) => angle - (fx.reduced ? 0.04 : 0.21) * Math.sin(pass(u) * Math.PI);
    const spongeSize = (u: number) => radius * pad * smooth((u - 0.055) / 0.085) * smooth((0.8 - u) / 0.085);

    fx.shape(glazedTile, { name: 'tile', space: 'ground', dur: duration, size,
      color: 'secondary', color2: 'primary', color3: 'core', p: { shine: u => smooth((u - 0.7) / 0.18) } });
    // The finish of each stroke becomes the upper boundary of the remaining crust.
    fx.shape(mineralScale, { name: 'limescale', space: 'ground', dur: duration, size,
      color: 'core', color2: 'primary', color3: 'secondary',
      p: { head: u => head(pass(u)) - span * smooth((0.13 - u) / 0.04), row: u => lane(Math.floor(pass(u))) - smooth((u - 0.705) / 0.04),
        direction: u => dir(Math.floor(pass(u))), band: 0.48 / n, reach: span, pad, grain, crust } });
    fx.shape(sudsEdge, { name: 'suds', space: 'ground', dur: duration, pos, rot: turn,
      size: u => 1.12 * spongeSize(u), color: 'core', color2: 'primary', color3: 'core', p: { froth } });
    fx.shape(scouringPad, { name: 'sponge', space: 'ground', dur: duration, pos, rot: turn,
      size: spongeSize, color: 'accent', color2: 'secondary', color3: 'core',
      p: { pores, squeeze: u => 0.065 * Math.abs(Math.sin(pass(u) * Math.PI)) } });

    for (let i = 0; i < n; i++) {
      const start = 0.12 + 0.6 * i / n;
      fx.sound('whoosh', { at: duration * start, pitch: 1.3 + i * 0.08, volume: 0.22 });
      for (const phase of [0.27, 0.63]) {
        const x = head(i + phase) + dir(i) * pad * 0.56;
        fx.field({ name: 'spray', space: 'ground', sprite: 'mote', at: duration * (start + 0.6 * phase / n),
          count: Math.round(count * fx.intensity), emit: 0.08, life: [0.16, 0.32],
          from3d: { shape: 'box', at: [radius * x, radius * lane(i), 0.035], w: 0.08, h: radius * pad, d: 0.055 },
          dir: dir(i) > 0 ? 0 : Math.PI, spread: 3.4, tilt: 0.65, speed: [0.53, 1.65], drag: 2, gravityZ: -5,
          size: [0.027, 0.068], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'], glow: 0.2 });
      }
    }
    fx.sound('sparkle', { at: duration * 0.74, volume: 0.38, pitch: 1.18 });
  },
});
