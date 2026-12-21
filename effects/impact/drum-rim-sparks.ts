import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { rimDrum } from '../../shapes/rim-drum.ts';

export default defineEffect({
  id: 'impact.drum-rim-sparks',
  title: 'Drum rim sparks',
  category: 'impact',
  use: 'Play at the centre of a drumhead for a roll that throws sparks from successive points around the hoop.',
  find: {
    en: ['sequential drum rim sparks', 'snare rimshot sparks', 'drum roll spark chase', 'percussion hits around a drum', 'rhythm combo rim strikes'],
    zh: ['鼓边依次迸出火花', '小军鼓滚奏', '鼓圈火花追逐', '连续敲击鼓沿', '节奏连击'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.55, extent: 2.35, extentMax: 3.1,
  kind: 'spray', objects: ['drum'], elemental: true,
  params: {
    radius: { default: 1.16, min: 0.78, max: 1.46, about: 'Radius of the hoop and the path of the strikes in units.' },
    tilt: { default: 0.46, min: 0.32, max: 0.64, about: 'Visible depth of the drumhead as a fraction of its width.' },
    depth: { default: 0.64, min: 0.42, max: 0.76, about: 'Shell height in drum radii.' },
    beats: { default: 6, min: 3, max: 9, about: 'Number of evenly spaced rimshots in one circuit.' },
    roll: { default: 0.95, min: 0.66, max: 1.04, about: 'Seconds from the first strike to the final accent.' },
    count: { default: 10, min: 5, max: 19, about: 'Spark streaks in each rimshot.' },
    speed: { default: 7, min: 4, max: 9, about: 'Launch speed of the sparks in units per second.' },
    spread: { default: 1.44, min: 0.55, max: 2.6, about: 'Opening angle in radians of each outward spark fan.' },
    glint: { default: 0.43, min: 0.25, max: 0.63, about: 'Size of the star at the point of contact.' },
  },
  variants: {
    triplet: { about: 'Three widely spaced accents sweep a deep marching drum.', params: { beats: 3, depth: 0.76, glint: 0.61, count: 17, spread: 2.35 } },
    buzzRoll: { about: 'A rapid roll of fine, tight sparks on a shallow snare.', params: { beats: 9, roll: 0.72, depth: 0.42, tilt: 0.33, spread: 0.66, count: 6 }, speed: 1.14 },
    cinder: { about: 'A broad copper hoop showers long amber sparks for a finishing flourish.', colors: ['#ed7741', '#722445', '#ffd54d', '#fff5c6'], params: { radius: 1.38, speed: 8.8, tilt: 0.6, count: 15, beats: 5 } },
  },
  build(fx) {
    const { radius, tilt, depth, beats, roll, count, speed, spread, glint } = fx.p as Record<
      'radius' | 'tilt' | 'depth' | 'beats' | 'roll' | 'count' | 'speed' | 'spread' | 'glint', number>;
    const n = Math.round(beats);
    const k = Math.sqrt(fx.intensity);
    const start = Math.PI + (fx.rand.next() - 0.5) * 0.58;
    const calm = fx.reduced;
    const end = roll + 0.43;
    const envelope = keys([0, 0.75], [0.055 / end, 1], [1 - 0.18 / end, 1], [1, 0]);
    fx.shape(rimDrum, {
      name: 'drum', dur: end, size: u => 1.45 * radius * k * ease.smooth(envelope(u)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { tilt, depth, phase: (fx.rand.next() - 0.5) * 0.26 },
    });

    for (let i = 0; i < n; i++) {
      const at = 0.06 + roll * i / (n - 1);
      const angle = start - TAU * i / n;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const pos: [number, number] = [0.95 * radius * k * cos, 0.95 * radius * k * tilt * sin];
      const weight = (i === n - 1 ? 1.18 : 0.88 + 0.16 * fx.rand.next()) * (calm ? 0.68 : 1);
      const rot = angle + fx.rand.next() * 0.48;
      // The hot arc hugs the rolled edge even when the game supplies its own drum.
      fx.ribbon({
        name: 'rimEcho', at, dur: i === n - 1 ? 0.19 : 0.26, color: ['secondary', 'accent', 'core', 'accent', 'secondary'],
        width: u => 0.1 * k * weight * (1 - u * u), glow: 0.66,
        path(s, u) {
          const a = angle + (s - 0.5) * (0.23 + 1.25 * ease.outCubic(u) * weight);
          return [0.95 * radius * k * Math.cos(a), 0.95 * radius * k * tilt * Math.sin(a)];
        },
        taper: s => Math.sin(s * Math.PI),
      });
      fx.shape(burst, {
        name: 'glint', at, dur: 0.17, pos, rot, size: u => glint * k * weight * (1 - u * u),
        color: 'accent', color2: 'core', glow: 0.8,
        p: { spikes: 5, sharp: 2.5, inner: 0.24, jitter: 0.28 },
      });
      const dir = Math.atan2(sin + 0.26, cos);
      const width = fx.look.theme.pixel > 0 ? 0.041 : 0.062;
      const flight = speed * weight;
      fx.sprites({
        name: 'sparks', at, from: { shape: 'point', at: pos }, sprite: 'spark',
        count: count * fx.intensity, life: [0.15, 0.29], dir, spread,
        speed: [0.62 * flight, flight], drag: 5.5, gravity: 6,
        size: [0.74 * width, 1.24 * width], aspect: [2.6, 4.7], sizeOver: u => 1 - u ** 1.5,
        color: ['core', 'primary', 'accent'], glow: 0.92,
      });
      fx.sprites({
        name: 'embers', sprite: 'spark', at: at + 0.018, from: { shape: 'point', at: pos },
        count: Math.ceil(count * 0.52) * fx.intensity, life: [0.23, 0.39], dir, spread: spread * 1.25,
        speed: [speed * weight * 0.43, speed * weight * 0.9], gravity: 5, drag: 4.6,
        size: [0.046, 0.079], aspect: [1.5, 3.3], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
      });
      fx.sound('hit', { at, volume: i === n - 1 ? 0.48 : 0.3, pitch: 1.18 + i * 0.055 });
    }
    fx.feel({ at: roll + 0.06, shake: 0.07 });
  },
});
