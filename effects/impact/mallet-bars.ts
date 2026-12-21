import { defineEffect, ease, fall, ramp } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { malletBar } from '../../shapes/mallet-bar.ts';

export default defineEffect({
  id: 'impact.mallet-bars',
  title: 'Mallet strikes make glowing bars',
  category: 'impact',
  use: 'Play at the centre of the strike line when a run of mallet hits should leave a row of luminous chimes below it.',
  find: {
    en: ['mallet hits create glowing bars', 'xylophone light bars', 'marimba strike', 'percussion light trail', 'mallet draws luminous chimes'],
    zh: ['琴槌敲出发光音条', '木琴敲击', '马林巴琴光条', '打击乐光效'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.6, extent: 2, extentMax: 2.7,
  center: [0, -0.22], elemental: true, kind: 'glow', objects: ['mallet'],
  params: {
    strikes: { default: 5, min: 3, max: 6, about: 'Number of successive hits and the bars they leave behind.' },
    spacing: { default: 0.58, min: 0.49, max: 0.73, about: 'Distance between neighbouring strikes in units.' },
    width: { default: 0.39, min: 0.24, max: 0.46, about: 'Width of the polished face of each chime.' },
    length: { default: 1.68, min: 1.12, max: 2.2, about: 'Length of the lowest note in units.' },
    run: { default: 0.72, min: 0.48, max: 0.87, about: 'Seconds between the first and last hits.' },
    bounce: { default: 0.46, min: 0.18, max: 0.68, about: 'Height of the mallet rebound between strikes.' },
    sparks: { default: 6, min: 2, max: 12, about: 'Glints kicked up by each contact.' },
  },
  variants: {
    bass: { about: 'Three broad, long notes ring out in amber.', colors: ['#ff9f25', '#d34028', '#fff58d'], params: { strikes: 3, width: 0.46, spacing: 0.71, length: 2.2, run: 0.62 } },
    glissando: { about: 'Six slim glass chimes in a fast blue run.', colors: ['#4adbff', '#3746e9', '#9cffee'], params: { strikes: 6, width: 0.27, run: 0.48, bounce: 0.25 } },
    staccato: { about: 'Short violet bars punctuated by high bounces and showers of glints.', colors: ['#d57bff', '#742cdc', '#ffda82'], params: { length: 1.12, bounce: 0.68, sparks: 12, run: 0.87 } },
  },
  build(fx) {
    const { strikes, spacing, width, length, run, bounce, sparks } = fx.p as Record<'strikes' | 'spacing' | 'width' | 'length' | 'run' | 'bounce' | 'sparks', number>;
    const n = Math.round(strikes);
    const step = run / (n - 1);
    const xAt = (i: number) => (i - (n - 1) / 2) * spacing;
    const first = 0.1;
    const calm = fx.reduced;
    const lift = bounce * (calm ? 0.2 : 1);
    const power = Math.sqrt(fx.intensity);
    const radius = width * 0.45;
    for (let i = 0; i < n; i++) {
      const at = first + i * step;
      const x = xAt(i);
      const note = i / (n - 1);
      const dur = 1.49 - at - (1 - note) * 0.19;
      const reach = length * (1 - 0.39 * note) * (0.96 + fx.rand.next() * 0.08);
      const close = fall((first + run + 0.14 - at + 0.16 * note) / dur, ease.inOut);
      const span = (u: number) => reach * close(u) * ease.outCubic(Math.min(1, u * dur / 0.14));
      const colour = i % 2 === 0 ? 'primary' : 'accent';
      // The top of each bar stays on the strike line while its far end unfolds, then retracts.
      const halfX = (u: number) => width * 1.45 / 1.46 * Math.sqrt(close(u));
      const halfY = (u: number) => span(u) * 1.32 / 1.88;
      const pad = width * 0.4;
      fx.shape(malletBar, {
        name: 'bars', at, dur, pos: u => [x, -span(u) / 2],
        size: [u => halfX(u) + pad, u => halfY(u) + pad],
        color: colour, color2: 'secondary', color3: 'core', glow: 0.42,
        p: { wave: ramp(0, 1.3, ease.out), heat: fall(0.1),
          faceX: u => halfX(u) / (halfX(u) + pad), faceY: u => halfY(u) / (halfY(u) + pad) },
      });
      fx.shape(ring, {
        name: 'ripples', at, dur: 0.26, pos: [x, 0], size: [width * 2.32, width * 0.992],
        color: colour, color2: 'core', glow: 0.8, alpha: fall(0.4),
        p: { radius: ramp(0.23 / 1.6, 0.89 / 1.6, ease.outCubic), width: ramp(0.2 / 1.6, 0.025 / 1.6) },
      });
      fx.shape(burst, {
        name: 'contact', at, dur: 0.15, pos: [x, 0], size: u => width * power * (1.25 - u) * fall(0.45)(u),
        rot: fx.rand.angle(), color: 'accent', color2: 'core', glow: 0.85,
        p: { spikes: 6, inner: 0.23, jitter: 0.26, sharp: 1.8 },
      });
      fx.sprites({
        name: 'glints', at, from: { shape: 'point', at: [x, 0] }, sprite: 'spark', count: sparks * fx.intensity,
        life: [0.17, 0.34], dir: Math.PI / 2, spread: 2.75, speed: [1.6, 3.9], drag: 4, gravity: 6,
        size: [0.056, 0.088], aspect: [1.35, 2.6], sizeOver: fall(0.3), color: ['core', colour, 'secondary'], glow: 0.9,
      });
      fx.sound('hit', { at, pitch: 0.96 + 0.64 * note, volume: 0.36 });
    }

    // A single head travels between the same contact points that start the bars and sounds.
    const dur = first + run + 0.24;
    const end = fall((first + run + 0.04) / dur, ease.inOut);
    const beat = (u: number) => (u * dur - first) / step;
    const headX = (u: number) => {
      const b = Math.max(0, Math.min(n - 1, beat(u)));
      return xAt(Math.floor(b) + ease.smooth(b % 1));
    };
    const height = (u: number) => {
      const t = u * dur - first;
      if (t < 0) return lift * (1 - (1 + t / first) ** 2);
      if (t >= run) return lift * ease.out(Math.min(1, (t - run) / 0.19));
      const f = beat(u) % 1;
      return 4 * f * (1 - f) * lift;
    };
    const headY = (u: number) => radius * end(u) + height(u);
    const angle = (u: number) => 1.13 - 0.36 * height(u) - 0.32 * u;
    fx.ribbon({
      name: 'mallet', dur, segments: 8, width: u => 0.094 * end(u), taper: s => 0.72 + 0.55 * s,
      path: (s, u) => [headX(u) - s * end(u) * Math.cos(angle(u)), headY(u) + s * end(u) * Math.sin(angle(u))],
      color: ['secondary', 'primary', 'core', 'accent'], glow: 0.12,
    });
    fx.shape(disc, {
      name: 'mallet', dur, pos: u => [headX(u), headY(u)], size: u => radius * 2 * end(u),
      color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.5, bloom: 0.35 }, glow: 0.16,
    });
    fx.shape(disc, {
      name: 'mallet', dur, pos: u => [headX(u) - 0.29 * radius * end(u), headY(u) + 0.35 * radius * end(u)],
      size: u => 0.86 * radius * end(u), color: 'primary', color2: 'core', p: { hole: -0.1, radius: 0.4, bloom: 0 }, glow: 0.6,
    });
  },
});
