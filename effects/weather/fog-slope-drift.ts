import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

function slope(fx: Fx, quiet: boolean) {
  const { steep, banks, tear, wind, puffs, puffSize, flashes, glare } = fx.p as Record<'steep' | 'banks' | 'tear' | 'wind' | 'puffs' | 'puffSize' | 'flashes' | 'glare', number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const shut = keys([0, 1], [0.5, 0]);
  const close = { size: shut, alpha: shut };
  const swell = (s: number) => Math.sin(Math.PI * s);
  // The hillside rises to the right; fog is blown up and along it.
  const ground = (s: number) => -1.0 + steep * (s * 2.0 + 0.06 * Math.sin(s * 7));
  const x = (s: number) => -2.6 + 5.2 * s;

  fx.ribbon({
    name: 'hill', segments: 24, color: ['secondary', 'accent'], glow: 0,
    path: (s, u) => [x(s), ground(s) - 0.5 + 0.03 * Math.sin(TAU * u + s * 5)],
    width: 1.1, taper: swell, alpha: flat ? 1 : 0.7, close,
  });
  fx.ribbon({
    name: 'ridgeLine', segments: 24, color: ['accent', 'core'], glow: 0,
    path: (s, u) => [x(s), ground(s) + 0.02 + 0.02 * Math.sin(TAU * u + s * 6)],
    width: 0.1 * glare, taper: swell, alpha: flat ? 1 : 0.8, close,
  });

  const count = Math.round(banks);
  for (let i = 0; i < count; i++) {
    const offset = fx.rand.next();
    const lane = (i + 0.5) / count;
    const lift = 0.15 + 0.7 * lane * steep;
    const rip = fx.rand.range(0.7, 1.3);
    fx.ribbon({
      name: 'fogBands', segments: 20, color: i % 3 === 0 ? ['primary', 'core'] : i % 3 === 1 ? ['accent', 'primary'] : ['core', 'accent'], glow: 0,
      path: (s, u) => {
        const t = TAU * (u + offset);
        const q = (s + 0.08 * Math.sin(t)) % 1;
        const along = x(q * 0.9 + 0.05);
        const base = ground(q * 0.9 + 0.05) + lift;
        // Ragged tears: the band breaks up by a sum of sines scaled by tear.
        return [along, base + tear * 0.16 * (Math.sin(q * 17 * rip + t) + 0.6 * Math.sin(q * 31 + 2 * t))
          * (quiet ? 0.3 : 1)];
      },
      width: (s) => (0.42 + 0.22 * lane) * k * Math.max(0.12, 1 - tear * 0.5 * Math.abs(Math.sin(s * 11 * rip + i))),
      taper: swell, alpha: flat ? 1 : 0.62, close,
    });
  }

  fx.sprites({
    name: 'wisps', rate: puffs * k, sprite: 'puff', life: [0.8, 1.6],
    from: { shape: 'box', w: 0.8, h: 0.9, at: [-1.9, ground(0.1) + 0.3] },
    dir: 0.35, spread: 0.3, speed: [2 * wind, 4 * wind],
    gravity: -0.15, wobble: { amp: 0.12 * tear, freq: 1.6 },
    size: [puffSize * 0.6, puffSize], aspect: [1.4, 2.8],
    color: ['core', 'primary', 'accent'], alpha: flat ? 1 : 0.4, glow: 0,
    sizeOver: keys([0, 0.3], [0.3, 1], [1, 0.2]), close,
  });

  if (flashes > 0 && !quiet) {
    fx.sprites({
      name: 'flashes', rate: flashes * k, sprite: 'flare', life: [0.07, 0.16],
      from: { shape: 'box', w: 4, h: 0.4, at: [0, ground(0.5) + 0.2] },
      speed: 0, size: [0.12 * glare, 0.3 * glare], color: ['core', 'accent', 'core'],
      alpha: 1, glow: 1.2, sizeOver: keys([0, 0.2], [0.3, 1], [1, 0]), close,
    });
  }
  fx.sound('whoosh', { loop: true, pitch: 0.6, volume: 0.2 * wind });
}

export default defineEffect({
  id: 'weather.fog-slope-drift',
  title: 'Torn fog blowing up a slope',
  category: 'weather',
  use: 'Place over a hillside or mountain scene to blow ragged, torn banks of fog up across the slope.',
  find: {
    en: ['torn fog blowing slope', 'fog blowing over a hillside', 'wind tearing mist on a mountain slope', 'ragged fog drifting up a hill', 'quick bright flashes on slope'],
    zh: ['山坡上被吹散的雾', '山坡薄雾飘动', '山坡闪光'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: 2,
  release: 0.48,
  extent: 3.4,
  extentMax: 7,
  kind: 'fog',
  objects: ['hill', 'ridgeLine'],
  params: {
    steep: { default: 1, min: 0.45, max: 1.5, about: 'How steeply the hillside climbs.' },
    banks: { default: 4, min: 2, max: 7, about: 'How many bands of fog drift across the slope.' },
    tear: { default: 1, min: 0.3, max: 1.6, about: 'How ragged and broken the fog bands are.' },
    wind: { default: 1, min: 0.5, max: 1.5, about: 'Speed of the wind that carries the fog.' },
    puffs: { default: 9, min: 3, max: 22, about: 'Wisps of fog torn off each second.' },
    puffSize: { default: 0.4, min: 0.24, max: 0.62, about: 'Half width of the largest wisps.' },
    flashes: { default: 0, min: 0, max: 12, about: 'Bright flashes per second on the slope (0 for none).' },
    glare: { default: 1, min: 0.6, max: 1.6, about: 'Size of each bright flash and thickness of the lit ridge line.' },
  },
  variants: {
    thinMist: { about: 'A few faint, long shreds of mist slide up a gentle hill.', params: { steep: 0.55, banks: 2, tear: 1.5, puffs: 4, wind: 0.6 } },
    galeTorn: { about: 'A hard gale shreds thick fog into streaming rags up a steep face.', params: { steep: 1.35, banks: 6, tear: 1.5, wind: 1.45, puffs: 20 } },
    flashes: { about: 'Quick bright flashes snap on across the hillside through drifting fog.', hue: 25, params: { flashes: 9, glare: 1.3, banks: 3, puffs: 6 } },
    duskFog: { about: 'Violet evening fog hangs in dense slow banks on the slope.', colors: ['#cdb8ff', '#4c3a7a', '#ffd9a0'], params: { banks: 6, wind: 0.55, puffSize: 0.58, puffs: 14 } },
    cloudBank: {
      about: 'A thick cold cloud bank settles over the lower slope and swallows its base while the upper ridge stays clear.',
      params: { steep: 1.05, banks: 7, tear: 1, wind: 0.55, puffs: 18, puffSize: 0.54 },
      parts: {
        fogBands: { offset: [0, -1.05], stretch: [1.05, 0.82], size: 1.1, colors: ['#e6eef8', '#b9c7dc', '#ffffff'] },
        wisps: { offset: [0, -0.45], size: 1.1, density: 1.2, colors: ['#f2f6fc', '#c6d2e4', '#ffffff'] },
      },
    },
  },
  build(fx) { slope(fx, false); },
  reduced(fx) { slope(fx, true); },
});
