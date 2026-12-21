import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { splitPod } from '../../shapes/nature-pod-grass-ripple.ts';

const phase = (t: number, start: number, span: number) => ease.smooth(clamp01((t - start) / span));
const duration = 2.65;

export default defineEffect({
  id: 'nature.pod-grass-ripple', title: 'Sprouting pods ripple through grass', category: 'nature',
  use: 'Place at the centre of a growth spell where three seed pods split and send a wave through green grass.',
  find: {
    en: ['sprouting pods rippling green grass', 'seed pods open in a meadow', 'grass wave from sprouts', 'germination ripple', 'pods bursting with pollen'],
    zh: ['种荚萌发草地泛起涟漪', '豆荚裂开', '绿草波浪', '草丛发芽', '生长法术'],
  },
  events: ['spell.cast'], kind: 'growth', objects: [],
  timing: 'once', duration, extent: 3.12, extentMax: 4.1, center: [0, 0.9],
  params: {
    radius: { default: 2.45, min: 1.75, max: 3.05, about: 'Half-width of the grass bed in units.' },
    blades: { default: 38, min: 20, max: 56, about: 'Number of grass blades across the two ranks.' },
    height: { default: 0.94, min: 0.55, max: 1.32, about: 'Height of the grass before the wave bends it.' },
    bend: { default: 0.81, min: 0.25, max: 1.15, about: 'How far the crest pushes the tips in blade lengths.' },
    travel: { default: 0.86, min: 0.48, max: 1.12, about: 'Seconds for the wave to reach the edge of the grass.' },
    stalk: { default: 1.54, min: 1.18, max: 2.05, about: 'Height of the central pod stalk in units.' },
    podSize: { default: 0.65, min: 0.46, max: 0.8, about: 'Scale of the split seed cases in units.' },
    pollen: { default: 12, min: 4, max: 22, about: 'Pollen grains released by each opening pod.' },
  },
  variants: {
    spring: { about: 'A dense green meadow with lime husks opens in a slow wave.', colors: ['#6ccf47', '#176548', '#c9ef56', '#fff5b1'], params: { blades: 54, travel: 1.11, height: 1.12 } },
    harvest: { about: 'Tall amber seed cases shed a shower of gold over short stubble.', colors: ['#e59e31', '#954427', '#ffcf4f', '#fff1b8'], params: { height: 0.6, stalk: 1.97, pollen: 22, blades: 26 } },
    moonGarden: { about: 'A small cluster of silver pods opens over a quick violet ripple.', colors: ['#a284f1', '#493290', '#78eadc', '#f6fffe'], params: { radius: 1.8, podSize: 0.52, travel: 0.52, bend: 1.12 }, speed: 1.25 },
  },
  build(fx) {
    const { radius, blades, height, bend, travel, stalk, podSize, pollen } = fx.p as Record<
      'radius' | 'blades' | 'height' | 'bend' | 'travel' | 'stalk' | 'podSize' | 'pollen', number>;
    const calm = fx.reduced ? 0.32 : 1;
    const count = Math.round(blades * Math.sqrt(fx.intensity));
    const launch = 0.52;
    // The outer lip of the ground wave reaches each root at its individual bend time.
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at: launch, dur: travel + 0.18,
      size: [radius * 1.2, radius * 0.38], color: 'accent', color2: 'good', glow: 0.32,
      p: { radius: u => Math.min(0.94, 0.04 + 0.83 * u * (travel + 0.18) / travel), width: u => 0.105 * (1 - u ** 4), bloom: 0.45 },
      alpha: u => 1 - phase(u, 0.8, 0.2),
    });
    for (let i = 0; i < count; i++) {
      const f = (i + fx.rand.range(0.14, 0.86)) * 2 / count - 1;
      const x = f * radius, outward = Math.sign(f), distance = Math.abs(f);
      const rear = i % 2 === 0;
      const length = height * fx.rand.range(0.78, 1.25) * (rear ? 1 : 0.74);
      const lean = fx.rand.range(-0.3, 0.3) + 0.12 * f;
      const root = fx.rand.range(-0.06, 0.02) + (rear ? 0.015 : -0.045);
      const start = distance * 0.28 + fx.rand.range(0, 0.09);
      const arrival = launch + travel * distance;
      const grassEnd = 2.53 - distance * 0.23;
      const grow = (t: number) => phase(t, start, 0.36) * (1 - phase(t, grassEnd - 0.46, 0.46));
      const width = fx.rand.range(0.155, 0.23) * Math.sqrt(radius / 2.45);
      fx.ribbon({
        name: 'grass', dur: grassEnd, segments: 7, width: u => width * grow(u * grassEnd),
        color: rear ? ['secondary', 'good', 'good', 'primary'] : ['primary', 'good', 'good', 'accent'],
        taper: s => (1 - s) * (1 + 1.32 * s),
        path: (s, u) => {
          const t = u * grassEnd, h = length * s * grow(t);
          const wave = (t - arrival) / 0.21;
          const kick = calm * bend * (Math.exp(-wave * wave) - 0.38 * Math.exp(-((wave - 1.58) ** 2)));
          return [x + h * s * (lean + outward * kick * (1.13 - 0.57 * distance)), root + h * (1 - s * 0.57 * kick * kick)];
        },
      });
    }
    for (const side of [-1, 1, 0]) {
      const outer = Math.abs(side), start = outer * (0.1 + 0.23 * travel);
      const x = side * radius * 0.37, bow = side * radius * 0.12 + fx.rand.range(-0.075, 0.075);
      const length = stalk * (1 - 0.25 * outer), size = podSize * (1 - 0.2 * outer);
      const plantEnd = 2.26 + outer * 0.13;
      const growth = (u: number) => phase(u * plantEnd, start, 0.52) * (1 - phase(u * plantEnd, plantEnd - 0.5, 0.5));
      const swell = (u: number) => size * phase(u * plantEnd, start + 0.09, 0.38) * (1 - phase(u * plantEnd, 1.7 + outer * 0.13, 0.42));
      const split = (u: number) => phase(u * plantEnd, start + launch, 0.35) * (1 - phase(u * plantEnd, 1.59 + outer * 0.13, 0.31));
      fx.ribbon({
        name: 'stalks', dur: plantEnd, segments: 9, color: ['secondary', 'good', 'primary'],
        path: (s, u) => [x + bow * s * s * growth(u), s * length * growth(u)],
        width: u => size * 0.22 * growth(u), taper: s => 1 - 0.53 * s,
      });
      for (const sign of [-1, 1]) {
        const base = sign === 1 ? 0.57 : 0.38;
        fx.ribbon({
          name: 'leaves', dur: plantEnd, segments: 10, color: ['secondary', 'good', 'accent'],
          width: u => 0.49 * swell(u), taper: s => Math.sin(Math.PI * s) * (1.2 - 0.45 * s),
          path: (s, u) => [x + bow * base * base * growth(u) + sign * s * swell(u) * (0.8 + 0.36 * split(u)),
            length * base * growth(u) + swell(u) * s * (1.4 - 0.74 * s - 0.31 * split(u) * s)],
        });
      }
      fx.shape(splitPod, {
        name: 'pods', dur: plantEnd, size: swell, pos: u => [x + bow * growth(u), length * growth(u) + 0.62 * swell(u)],
        color: 'accent', color2: 'primary', color3: 'core', p: { open: split },
      });
      fx.field({
        name: 'pollen', at: start + launch + 0.16, emit: 0.24, count: Math.round(pollen * fx.intensity),
        from3d: { shape: 'sphere', at: [x + bow, length + 0.8 * size, 0], r: 0.21 * size },
        sprite: 'mote', life: [0.45, 0.89], speed: [0.55 * calm, 1.85 * calm], drag: 1.6, gravity: -1.25 * calm,
        size: [0.038, 0.082], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.6,
      });
    }
    fx.sound('whoosh', { at: 0.08, volume: 0.32, pitch: 1.28 });
    fx.sound('sparkle', { at: launch, volume: 0.47, pitch: 1.15 });
  },
});
