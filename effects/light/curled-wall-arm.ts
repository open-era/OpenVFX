import { defineEffect, keys } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

const duration = 1.8;

// The bracket stands off the wall (z = 0): the mounting plate lies on the wall, the forged stem bows out
// toward the viewer, and the volute curls on a leaning, slightly advancing coil plane so the scroll reads in depth.
function scroll(s: number, reach: number, radius: number, turns: number): [number, number, number] {
  const join = 0.34;
  if (s < join) {
    const t = s / join;
    const dip = 0.48 * radius;
    const slope = 0.8 * reach * 0.8 / (2 * Math.PI * turns);
    const ease = t * t * (3 - 2 * t);
    return [reach * t * (1.2 - 0.2 * t), -dip * ease - slope * t * t * (1 - t), 0.06 + 0.56 * ease];
  }
  const t = (s - join) / (1 - join);
  const a = 2 * Math.PI * turns * t;
  const r = radius * (1 - 0.8 * t);
  const lx = Math.sin(a) * r;
  const ly = -Math.cos(a) * r;
  const z = 0.62 + 0.32 * lx - 0.18 * (ly + radius) + 0.16 * (1 - Math.cos(Math.PI * t));
  return [reach + lx, 0.52 * radius + ly, z];
}

export default defineEffect({
  id: 'light.curled-wall-arm',
  title: 'Light tracing a curled wall arm',
  category: 'light',
  use: 'Place the origin on a wall fitting to send a light from the mounting plate into the curl of a sconce arm.',
  find: {
    en: ['light tracing curled wall arm', 'wall sconce scroll lights up', 'glint along a spiral bracket', 'wrought iron arm light sweep'],
    zh: ['光沿卷曲壁灯支架流动', '壁灯弯臂亮起', '铁艺螺旋托架流光'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, elemental: true,
  center: [1.15, 0.1], extent: 1.68, extentMax: 2.18,
  kind: 'sweep', objects: ['plate', 'arm'],
  params: {
    reach: { default: 1.66, min: 1.28, max: 2.02, about: 'Distance from the wall to the centre of the curl.' },
    radius: { default: 0.88, min: 0.62, max: 1.05, about: 'Outside radius of the scroll.' },
    turns: { default: 1.22, min: 0.88, max: 1.48, about: 'Turns of the arm around its tip.' },
    gauge: { default: 0.18, min: 0.12, max: 0.24, about: 'Thickness of the forged arm at the wall.' },
    plateHeight: { default: 1.86, min: 1.28, max: 2.46, about: 'Height of the pointed mounting plate.' },
    travel: { default: 1.12, min: 0.8, max: 1.28, about: 'Seconds for the glint to reach the inner tip.' },
    wake: { default: 0.32, min: 0.14, max: 0.65, about: 'Share of the path carrying the bright wake.' },
    flare: { default: 0.24, min: 0.15, max: 0.34, about: 'Radius of the star riding the light.' },
    count: { default: 5, min: 2, max: 8, about: 'Number of smaller reflections picked out along the bend.' },
  },
  variants: {
    filigree: { about: 'A slender, tightly curled arm catches a train of little reflections.', params: { gauge: 0.12, turns: 1.46, count: 8, wake: 0.18 }, hue: 52 },
    ironwork: { about: 'A heavy open hook lights up slowly along its broad edge.', params: { gauge: 0.24, turns: 0.91, plateHeight: 2.4, travel: 1.28, wake: 0.6 }, hue: -88 },
    wisp: { about: 'A bare, quick trace follows the scroll over an existing wall fitting.', objects: false, params: { travel: 0.82, flare: 0.3, wake: 0.48 }, speed: 1.2 },
  },
  build(fx) {
    const { reach, radius, turns, gauge, plateHeight, travel, wake, flare, count } = fx.p as Record<
      'reach' | 'radius' | 'turns' | 'gauge' | 'plateHeight' | 'travel' | 'wake' | 'flare' | 'count', number>;
    const calm = fx.reduced;
    const strength = Math.sqrt(fx.intensity);
    const rotation = Math.PI / 4 + fx.rand.range(-0.16, 0.16);
    const path = (s: number): [number, number, number] => scroll(s, reach, radius, turns);
    const lift = (p: [number, number, number], dz: number): [number, number, number] => [p[0], p[1], p[2] + dz];
    const body = keys([0, 0], [0.072, 1], [0.76, 1], [0.85, 0.62], [0.9, 0]);
    const taper = (s: number) => 1 - 0.38 * s + 0.18 * Math.pow(s, 12);
    const start = 0.12;
    const arrival = start + travel;
    const progress = (u: number) => (u * duration - start) / travel;
    const head = (u: number) => calm ? 1 : Math.max(0, Math.min(1, progress(u)));
    const close = keys([0, 0], [0.79, 0], [0.9, 1]);
    const fade = keys([0, 0], [0.05, 1], [0.82, 1], [0.9, 0]);
    const tail = (u: number) => Math.max(close(u), calm ? 0 : Math.min(1, progress(u) - wake));
    const shine = keys([0, 0], [start / duration, 0], [0.17, 1], [arrival / duration, 1], [0.89, 0]);

    // A pointed backplate, recessed centre and paired studs locate the wall even at small sizes.
    const plateZ = (s: number): number => 0.02 + 0.06 * Math.sin(Math.PI * s);
    const spine = (s: number, u: number): [number, number, number] => [0, (s - 0.5) * plateHeight * body(u), plateZ(s)];
    const profile = (s: number) => Math.pow(Math.sin(Math.PI * s), 0.55) * (0.84 - 0.16 * Math.cos(4 * Math.PI * s));
    fx.ribbon({ name: 'plate', dur: duration, path: spine, segments: 28, taper: profile, alpha: fade, head: u => 1 - 0.5 * close(u), tail: u => 0.5 * close(u),
      width: u => gauge * 2.3 * body(u), color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'plate', dur: duration, path: (s, u) => lift(spine(s, u), 0.06), segments: 28, taper: profile, alpha: fade, head: u => 1 - 0.5 * close(u), tail: u => 0.5 * close(u),
      width: u => gauge * 1.45 * body(u), color: ['accent', 'primary', 'accent'], glow: 0 });
    for (const s of [0.19, 0.81]) {
      fx.shape(disc, { name: 'plate', dur: duration, pos: u => lift(spine(s, u), 0.12), facing: [0, 0, 1],
        size: u => gauge * 0.59 * body(u), color: 'secondary', color2: 'core', p: { hole: -0.1, bloom: 0 } });
    }
    fx.ribbon({ name: 'arm', dur: duration, path, segments: 84, taper, alpha: fade, tail: close, width: u => gauge * body(u),
      color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'arm', dur: duration, path, segments: 84, taper, alpha: fade, tail: close, width: u => 0.49 * gauge * body(u),
      color: ['primary', 'secondary', 'primary'], glow: 0 });

    // A fine inlay remains lit behind the broader, shorter highlight.
    fx.ribbon({ name: 'inlay', dur: duration, path, segments: 84, head, taper, tail: close, alpha: fade,
      width: u => gauge * 0.44 * shine(u) * strength, color: 'primary', glow: 0.42 });
    fx.ribbon({ name: 'wake', dur: duration, path, segments: 60, head, tail, alpha: fade,
      width: u => gauge * 0.84 * shine(u) * strength, color: 'accent', glow: 0.58 });
    fx.ribbon({ name: 'wake', dur: duration, path, segments: 48, head, tail, alpha: fade,
      width: u => gauge * 0.29 * shine(u) * strength, color: 'core', glow: 0.85 });
    const pos = (u: number) => path(head(u));
    const size = (u: number) => flare * strength * shine(u) * (calm ? 0.8 : 1 + 0.42 * Math.exp(-90 * (duration * u - arrival) ** 2));
    if (fx.look.edge > 0.2) {
      fx.shape(glow, { name: 'glint', dur: duration, pos, size: u => 2.1 * size(u), color: 'primary', glow: 1 });
    }
    fx.shape(burst, { name: 'glint', dur: duration, pos, size, rot: u => rotation + (calm ? 0 : 0.48 * Math.sin(head(u) * Math.PI)),
      color: 'core', color2: 'accent', glow: 0.9, p: { spikes: 4, sharp: 2.4 - fx.look.solid, inner: 0.32 + 0.1 * fx.look.solid, jitter: 0 } });
    const n = Math.max(1, Math.round(count * strength));
    for (let i = 0; i < n; i++) {
      const s = (i + fx.rand.range(0.24, 0.76)) / n;
      const r = flare * fx.rand.range(0.36, 0.58);
      fx.shape(burst, { name: 'reflections', pos: path(s), at: start + travel * (calm ? 0.55 : s),
        dur: 0.31, size: u => r * Math.sin(Math.PI * u), rot: rotation + s * 2.4, color: 'accent', color2: 'core',
        p: { spikes: 4, inner: 0.24, sharp: 2.5, jitter: 0 }, glow: 0.7 });
    }
    fx.sound('sweep', { at: start, volume: 0.28, pitch: 1.1 / travel });
    fx.sound('sparkle', { at: arrival, volume: 0.4, pitch: 1.2 });
  },
});
