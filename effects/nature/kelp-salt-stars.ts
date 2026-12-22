import { defineEffect } from '../../core/index.ts';
import { kelpHalite } from '../../shapes/kelp-halite.ts';

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'nature.kelp-salt-stars',
  title: 'Salt stars on seaweed',
  category: 'nature',
  use: 'Play at the centre of a kelp tuft as drying brine leaves star-shaped salt crystals on its blades.',
  find: {
    en: ['salt stars forming on seaweed', 'star-shaped salt crystals growing on kelp', 'brine crystallizing on fronds', 'sea salt bloom'],
    zh: ['海藻上长出星形盐晶', '海带上的盐花', '海水蒸发结晶'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 3, extent: 1.85, extentMax: 2.35,
  kind: 'growth', objects: ['kelp', 'midribs'], elemental: true,
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of salt stars spaced along the blades.' },
    radius: { default: 0.34, min: 0.23, max: 0.44, about: 'Half span of the largest salt star.' },
    breadth: { default: 0.4, min: 0.29, max: 0.54, about: 'Width of the facets between crystal tips.' },
    spread: { default: 1.18, min: 0.86, max: 1.5, about: 'Distance the side fronds fan out from the root.' },
    blade: { default: 0.49, min: 0.32, max: 0.64, about: 'Width of the ruffled seaweed blades.' },
    curl: { default: 0.15, min: 0.06, max: 0.23, about: 'Depth of the bends along each frond.' },
    stagger: { default: 0.96, min: 0.42, max: 1.26, about: 'Seconds between the first and last seeds taking hold.' },
  },
  variants: {
    rockSalt: { about: 'Three broad crystals mature slowly on thick blades.', speed: 0.78, params: { count: 3, radius: 0.44, breadth: 0.53, blade: 0.62 } },
    fineCrust: { about: 'Small sharp stars set almost together on a wide fan of kelp.', params: { count: 9, radius: 0.24, spread: 1.48, stagger: 0.44, breadth: 0.32 } },
    tidePool: { about: 'Pale sea salt catches the light on tightly curled green ribbons.', colors: ['#52bb87', '#124a48', '#acdeda', '#fff8e7'], params: { spread: 0.93, curl: 0.22, blade: 0.39 } },
  },
  build(fx) {
    const { count, radius, breadth, spread, blade, curl, stagger } = fx.p as Record<
      'count' | 'radius' | 'breadth' | 'spread' | 'blade' | 'curl' | 'stagger', number>;
    const n = Math.min(12, Math.max(1, Math.round(count * fx.intensity)));
    const bends = [fx.rand.angle(), fx.rand.angle(), fx.rand.angle()];
    const sway = fx.reduced ? 0 : 0.46;
    const close = (u: number) => smooth((0.985 - u) / 0.18);
    const zFan = [-0.68, 0.28, 0.62];
    const frond = (i: number, s: number, u: number, lift = 0): [number, number, number] => {
      const side = i - 1;
      const wave = Math.sin(9 * s + bends[i]! + sway * Math.sin(6.28 * u));
      const waveZ = Math.cos(7.5 * s + bends[i]! + sway * Math.cos(6.28 * u));
      return [side * spread * s + curl * wave * Math.min(1, s * 4),
        -1.42 + s * (2.97 - 0.52 * Math.abs(side) + 0.16 * side),
        zFan[i]! * spread * s + curl * 1.45 * waveZ * Math.min(1, s * 3) + lift];
    };
    for (const i of [0, 2, 1]) {
      const path = (s: number, u: number) => frond(i, s, u);
      const ribPath = (s: number, u: number) => frond(i, s, u, 0.03);
      const head = (u: number) => (0.06 + 0.94 * smooth(u / 0.21)) * close(u);
      const taper = (s: number) => (0.17 + 0.83 * Math.sin(Math.PI * s) ** 0.62)
        * (1 + 0.16 * Math.sin(24 * s + bends[i]!)) * smooth((1 - s) * 8);
      fx.ribbon({ name: 'kelp', dur: 3, path, head, segments: 42, taper,
        width: u => blade * close(u), color: ['secondary', 'secondary', 'primary'], glow: 0 });
      fx.ribbon({ name: 'midribs', dur: 3, path: ribPath, head, segments: 36,
        taper: s => (1 - s) ** 0.55, width: u => blade * 0.19 * close(u),
        color: ['primary', 'accent', 'accent'], glow: 0.04 });
    }

    const grains: { i: number; t: number; chip: number; start: number; gone: (u: number) => number }[] = [];
    // Distribute one rank at a time so a thinner crust still covers the fan.
    for (let j = 0; j < n; j++) {
      const i = (j + 1) % 3;
      const rank = Math.floor(j / 3);
      const s = [0.54, 0.82, 0.32, 0.68][rank]! + (i - 1) * 0.056
        - (rank === 2 && i === 1 ? 0.105 : 0) + 0.042 * (fx.rand.next() - 0.5);
      const start = (0.46 + stagger * j / Math.max(1, n - 1)) / 3;
      const r = radius * (j === 0 ? 1 : 0.72 + 0.26 * fx.rand.next()) * (rank >= 2 ? 0.78 : 1);
      const turn = fx.rand.angle();
      const growth = (u: number) => smooth((u - start - 0.04) / 0.16);
      const gone = (u: number) => smooth((0.9 - 0.052 * s - u) / 0.125);
      fx.shape(kelpHalite, {
        name: 'saltStars', dur: 3, pos: u => frond(i, s, u, 0.06), rot: turn,
        size: u => r * smooth((u - start) / 0.08) * gone(u),
        color: 'core', color2: 'accent', color3: 'core', glow: 0.14,
        p: { breadth, growth, gleam: u => smooth((u - start - 0.15) / 0.115) },
      });
      for (const sign of [-1, 1]) {
        const t = Math.min(0.966, s + sign * r * 0.41);
        const chip = r * (0.24 + 0.12 * fx.rand.next());
        grains.push({ i, t, chip, start, gone });
      }
    }
    // Short diamond bands share a ribbon batch rather than a quad per grain.
    for (const { i, t, chip, start, gone } of grains) {
      fx.ribbon({
        name: 'grains', dur: 2.7, segments: 4,
        path: (v, u) => frond(i, t + (v - 0.5) * chip * 0.49 * gone(0.9 * u), 0.9 * u, 0.05),
        width: u => chip * 1.28 * smooth((0.9 * u - start - 0.075) / 0.08) * gone(0.9 * u),
        taper: v => 1 - Math.abs(2 * v - 1),
        color: ['accent', 'accent', 'core'], glow: 0.08,
      });
    }
    fx.sound('hit', { at: 0.88, volume: 0.16, pitch: 1.7 });
  },
});
