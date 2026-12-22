import { defineEffect, keys } from '../../core/index.ts';
import { cloudHare, prismWake, rabbitFog } from '../../shapes/mist-rabbit-rainbow-jump.ts';

export default defineEffect({
  id: 'trail.mist-rabbit-rainbow-jump',
  title: 'Mist rabbit rainbow jump',
  category: 'trail',
  use: 'Place at takeoff facing the landing to send a mist rabbit over a gap with a rainbow streaming behind it.',
  find: {
    en: ['mist rabbit rainbow jump trails', 'bunny hop with rainbow tail', 'spectral hare leaping through fog', 'rainbow jump arc in clouds'],
    zh: ['雾兔跳跃彩虹拖尾', '小兔子彩虹跳', '穿雾跃起的灵兔', '云雾彩虹轨迹'],
  },
  events: ['jump'], timing: 'once', duration: 1.65,
  center: [2.1, 1.16], extent: 3.32, extentMax: 4.38,
  kind: 'trail', objects: ['rabbit'], elemental: true,
  params: {
    distance: { default: 4.2, min: 3.25, max: 4.95, about: 'Horizontal distance to the landing in units.' },
    height: { default: 1.96, min: 1.18, max: 2.64, about: 'Height of the leap above the fog.' },
    rabbit: { default: 0.87, min: 0.62, max: 1.06, about: 'Size of the rabbit from ears to paws.' },
    band: { default: 0.52, min: 0.32, max: 0.7, about: 'Full width of the rainbow at the rabbit.' },
    memory: { default: 0.84, min: 0.46, max: 1, about: 'Fraction of the flight traced by the tail.' },
    mist: { default: 0.64, min: 0.38, max: 0.88, about: 'Depth of the rolling clouds at both ends.' },
    count: { default: 14, min: 6, max: 24, about: 'Number of sparkling droplets shed on the way.' },
    flight: { default: 0.96, min: 0.74, max: 1.06, about: 'Time in seconds from leaving the mist to touchdown.' },
  },
  variants: {
    meadowSkip: { about: 'A small rabbit skips quickly across a shallow drift of mist.', speed: 1.18,
      params: { distance: 3.42, height: 1.22, memory: 0.53, rabbit: 0.68, mist: 0.42, count: 8 } },
    cloudVault: { about: 'A high, slow vault leaves a broad rainbow across two deep clouds.', speed: 0.81,
      params: { height: 2.6, distance: 4.84, memory: 1, mist: 0.86, band: 0.68, count: 22 } },
    moonHare: { about: 'A silver hare leaves a fine icy blue and violet streak for a night jump.',
      colors: ['#62d8ff', '#674bbc', '#ffc0ed', '#edffff'], params: { band: 0.34, rabbit: 1.05, mist: 0.54, count: 20 } },
  },
  build(fx) {
    const { distance, height, rabbit, band, memory, mist, count, flight } = fx.p as Record<
      'distance' | 'height' | 'rabbit' | 'band' | 'memory' | 'mist' | 'count' | 'flight', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const span = distance * (calm ? 0.54 : 1);
    const rise = height * (calm ? 0.53 : 1);
    const start = (distance - span) / 2;
    const size = rabbit * k;
    const base = 0.44 * size;
    const launch = 0.1;
    const land = launch + flight;
    const phase = fx.rand.range(0, Math.PI * 2);
    const point = (s: number): [number, number] => [start + span * s, base + 4 * rise * s * (1 - s)];
    const step = (t: number) => Math.max(0, Math.min(1, (t - launch) / flight));
    const swell = keys([0, 0], [0.24, 1], [0.52, 0.92], [1, 0]);
    fx.shape(rabbitFog, {
      name: 'mist', at: 0.06, dur: land + 0.25, pos: [distance / 2, -0.09], facing: 'floor',
      size: [u => span * 0.69 * Math.sqrt(swell(u)), u => mist * k * 0.74 * swell(u)],
      color: 'accent', color2: 'secondary', glow: 0.08, alpha: fx.look.solid ? 1 : u => 0.48 * swell(u),
      p: { roll: u => phase - (calm ? 0.25 : 1.7) * u, folds: 6.5 },
    });
    for (const side of [0, 1]) {
      const at = side ? land - 0.21 : 0;
      const dur = side ? 0.65 : 0.82;
      const x = start + span * side;
      fx.shape(rabbitFog, {
        name: 'mist', at, dur, pos: [x, 0.03], facing: 'floor',
        size: [u => mist * k * (1.42 + 0.6 * u) * Math.sqrt(swell(u)), u => mist * k * swell(u)],
        color: 'primary', color2: 'secondary', glow: 0.12, alpha: fx.look.solid ? 1 : u => 0.8 * swell(u),
        p: { roll: u => phase + (calm ? 0.2 : 1.1) * u, folds: fx.rand.range(3.4, 5.4) },
      });
    }

    const box = Math.max(span * 0.53, rise * 0.5 + 0.86 * k);
    const wake = flight + 0.27;
    fx.shape(prismWake, {
      name: 'rainbow', at: launch, dur: wake, size: box, pos: [distance / 2, base + rise * 0.5, -0.14 * size], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
      p: { span: span / (2 * box), rise: rise / box,
        band: u => band * k / (2 * box) * Math.min(1, (1 - u) * wake / 0.33),
        tuck: u => 0.39 * size / box * Math.max(0, Math.min(1, (flight + 0.13 - u * wake) / 0.21)),
        spectrum: fx.recoloured('rainbow') ? 0 : 0.94,
        head: u => Math.min(1, u * wake / flight),
        tail: u => Math.max(0, Math.min(1, (u * wake - flight * memory) / (wake - flight * memory))) },
    });

    const drops = Math.round(count);
    for (let i = 0; i < drops; i++) {
      const s = (i + fx.rand.range(0.1, 0.9)) / drops;
      const [x, y] = point(s);
      const offset = (i % 2 ? 1 : -1) * band * fx.rand.range(0.45, 0.96);
      fx.sprites({ name: 'dewdrops', at: launch + s * flight, count: 2 * fx.intensity,
        from: { shape: 'point', at: [x, y + offset] }, depthOffset: 0.3, sprite: i % 3 ? 'mote' : 'flare',
        speed: calm ? 0 : [0.22, 0.84], gravity: calm ? 0 : 2.4, drag: 1.3, life: [0.23, 0.41],
        size: [0.051, 0.105], sizeOver: swell, color: ['core', 'accent', 'primary'], glow: 0.68 });
    }

    const visible = land + 0.29;
    const pose = keys([0, 0.16], [launch / visible, 1], [land / visible, 1], [(land + 0.08) / visible, 0.91], [1, 0]);
    const stretch = (u: number) => Math.sin(Math.PI * step(u * visible));
    // A dark slice behind the leaping hare gives it body in depth, exactly behind its outline in 2D.
    const hareSize: [(u: number) => number, (u: number) => number] = [u => size * pose(u), u => size * pose(u) * (0.82 + 0.18 * stretch(u))];
    const hareRot = (u: number) => (calm ? 0.09 : 0.43) * Math.sin(2 * Math.PI * step(u * visible));
    fx.shape(cloudHare, {
      name: 'rabbit', dur: visible, pos: u => [...point(step(u * visible)), -0.18 * size] as [number, number, number], facing: 'upright',
      size: hareSize, rot: hareRot, color: 'dark', color2: 'dark', color3: 'dark', glow: 0,
      p: { reach: stretch, ears: u => 0.35 * stretch(u) },
    });
    fx.shape(cloudHare, {
      name: 'rabbit', dur: visible, pos: u => [...point(step(u * visible)), 0] as [number, number, number], facing: 'upright',
      size: hareSize,
      rot: hareRot,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.02,
      p: { reach: stretch, ears: u => 0.35 * stretch(u) },
    });
    fx.signal('land', land);
    fx.sound('wind', { at: launch, volume: 0.22 });
    fx.sound('hit', { at: land, volume: 0.16 });
  },
});
