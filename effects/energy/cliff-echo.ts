import { defineEffect, keys, fall } from '../../core/index.ts';

// Left edge and width of the rock at successive heights, from scree to overhang.
const bluff = [
  [-0.36, 1.22], [-0.14, 1.06], [0.12, 0.75], [0.08, 0.69], [0.16, 0.58],
  [0, 0.8], [0.04, 0.62], [0.14, 0.52], [-0.12, 0.94], [-0.16, 1.08], [0.08, 0.81],
];
function section(s: number, axis: number) {
  const p = s * (bluff.length - 1);
  const i = Math.min(bluff.length - 2, Math.floor(p));
  return bluff[i]![axis]! + (bluff[i + 1]![axis]! - bluff[i]![axis]!) * (p - i);
}

function echo(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { count, radius, spread, thickness, interval, decay, height } = fx.p as Record<'count' | 'radius' | 'spread' | 'thickness' | 'interval' | 'decay' | 'height', number>;
    const weight = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const n = Math.round(count);
    const first = 0.4;
    const last = first + interval;
    const retire = keys([0, 0], [0.08, 1], [0.66, 1], [1, 0]);
    const cliffLife = last + 0.82;

    // Each slab has a straight spine so its squared ends form shelves, not a rounded column.
    for (const [x, width, bottom, top, lean, color] of [
      [0.48, 0.82, -1, 0.93, 0, 'secondary'],
      [0.34, 0.54, 0.61, 0.94, -0.08, 'primary'],
      [0.2, 0.38, -0.7, 0.65, -0.06, 'primary'],
      [0.08, 0.64, -1, -0.55, 0.18, 'primary'],
      [0.15, 0.24, 0.29, 0.66, 0.16, 'accent'],
      [0.29, 0.19, -0.59, -0.13, -0.12, 'accent'],
      [0.38, 0.12, 0.88, 0.93, 0.02, 'core'],
    ] as const) {
      fx.ribbon({
        name: 'cliff', dur: cliffLife, head: 1, tail: 0, color, glow: 0,
        path: (s, u) => [0.3 + (x - 0.3 + lean * s) * retire(u), height * (bottom + (top - bottom) * s) * retire(u)],
        width: u => width * retire(u),
        taper: s => bottom === -1 && top > 0 ? section(s, 1) : top > 0.9 ? 0.7 + 0.64 * s : 1.1 - s,
      });
    }

    for (let i = 0; i < n; i++) {
      const order = i / (n - 1);
      const delay = order * interval;
      const strength = 1 - 0.42 * order;
      for (const reflected of [false, true]) {
        const life = reflected ? 0.91 : first;
        const at = delay + (reflected ? first : 0);
        const envelope = (u: number) => reflected
          ? Math.min(1, u * 12) * Math.pow(1 - u, decay)
          : Math.min(1, u * 5, (1 - u) * 7);
        const path = (s: number, u: number): [number, number] => {
          const close = reflected && flat ? Math.min(1, (1 - u) * 4.5) : 1;
          const t = (2 * s - 1) * close;
          const travel = calm ? 0.14 + 0.52 * (1 - order) + 0.06 * u : reflected ? u * (1.22 - 0.22 * u) : 1 - u;
          const aperture = reflected ? 0.24 + 1.18 * travel : 0.79 - 0.56 * travel;
          const bow = reflected ? 0.65 * travel : -0.32 * aperture;
          return [-0.04 - radius * travel + bow * t * t, spread * aperture * t];
        };
        const width = (u: number) => thickness * strength * weight * (reflected ? 1.51 : 1.1) * Math.sqrt(envelope(u));
        const taper = (s: number) => Math.pow(Math.sin(Math.PI * s), 0.54);
        fx.ribbon({
          name: reflected ? 'echo' : 'call', at, dur: life, head: 1, tail: 0,
          path, width, taper, color: reflected ? ['accent', 'primary', 'accent'] : ['secondary', 'accent', 'secondary'],
          glow: 0.52, alpha: flat ? 1 : envelope,
        });
        fx.ribbon({
          name: reflected ? 'echo' : 'call', at, dur: life, head: 1, tail: 0,
          path, width: u => width(u) * 0.34, taper: s => taper(s) ** 3, color: 'core',
          glow: 0.72, alpha: flat ? 1 : envelope,
        });
      }
    }

    // Short vertical pressure seam at the reflection point, then a spray of loose grit.
    fx.ribbon({
      name: 'contact', at: first - 0.06, dur: interval + 0.29, head: 1, tail: 0,
      path: (s, u) => [0.035 + 0.42 * section(0.32 + s * 0.36, 0), (s - 0.5) * spread * (0.48 + u)],
      width: keys([0, 0], [0.22, 0.25 * weight], [0.65, 0.13 * weight], [1, 0]),
      taper: s => Math.sin(Math.PI * s), color: ['primary', 'core', 'primary'], glow: 0.85,
    });
    fx.sprites({
      name: 'grit', at: first, emit: interval, count: n * 4 * fx.intensity, sprite: 'shard',
      dir: Math.PI, spread: 1.26, speed: calm ? [0.2, 0.7] : [1.1, 3.4], gravity: -3.2, drag: 3,
      life: [0.22, 0.48], size: [0.035, 0.079], sizeOver: fall(0.21), aspect: [1, 1.75],
      color: ['core', 'accent', 'secondary'], glow: 0.32,
    });
    fx.sound('hit', { pitch: 1.2, volume: 0.58 });
    fx.sound('hit', { at: first, pitch: 0.88, volume: 0.32 });
    fx.sound('hit', { at: last + 0.25, pitch: 0.75, volume: 0.13 });
    fx.feel({ at: first, shake: 0.035 });
  };
}

export default defineEffect({
  id: 'energy.cliff-echo',
  title: 'Fading sound waves off a cliff',
  category: 'energy',
  use: 'Place at the point on a cliff where a call from the left strikes the rock and echoes back across the gorge.',
  find: {
    en: ['fading sound waves off cliff', 'mountain echo', 'canyon shout', 'sound reflecting off a rock wall', 'returning acoustic pulses'],
    zh: ['悬崖回声', '逐渐消散的声波', '山谷回响', '岩壁反射声波'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.7,
  center: [-1.08, 0], extent: 2.18, extentMax: 2.86,
  kind: 'rings', objects: ['cliff'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of crests in the call and its return.' },
    radius: { default: 3, min: 2.3, max: 3.75, about: 'Distance the sound covers away from the face.' },
    spread: { default: 1.2, min: 0.75, max: 1.68, about: 'How wide the sound fans out into the valley.' },
    thickness: { default: 0.18, min: 0.12, max: 0.26, about: 'Width of each crest at full pressure.' },
    interval: { default: 0.25, min: 0.18, max: 0.34, about: 'Seconds separating the first and last reflection.' },
    decay: { default: 0.85, min: 0.5, max: 1.6, about: 'How quickly the returning waves lose strength.' },
    height: { default: 1.55, min: 1.05, max: 1.92, about: 'Height of the cliff above and below the contact point.' },
  },
  variants: {
    canyon: { about: 'A broad, low call rolls slowly across a deep sandstone gorge.', colors: ['#f99c51', '#934147', '#ffe99e'], speed: 0.76, params: { radius: 3.7, height: 1.9, spread: 1.56, decay: 0.55 } },
    whistle: { about: 'Two narrow, closely spaced notes bounce off ice and die away quickly.', colors: ['#77edff', '#5063ba', '#f4fffa'], speed: 1.32, params: { count: 2, thickness: 0.13, spread: 0.8, interval: 0.18, decay: 1.38 } },
    thunder: { about: 'A heavy peal breaks into five wide violet echoes and shakes grit loose.', colors: ['#bb8afc', '#6447bb', '#fb78af'], params: { count: 5, interval: 0.34, thickness: 0.24, spread: 1.46 }, pitch: 0.7 },
    gridBounce: { about: 'Thin cyan pulses rebound sharply off a tall grid edge and travel back across it.', colors: ['#38f5d0', '#2a63d8', '#d8ff5a'], speed: 1.18, params: { count: 5, radius: 3.35, spread: 1.6, thickness: 0.15, interval: 0.2, decay: 0.92, height: 1.9 }, parts: { grit: { off: true } } },
    absorbed: { about: 'Sound crests sink slowly into the rock face and fade out with no echo coming back.', colors: ['#d8c7b4', '#6b5f58', '#f5efe6'], speed: 0.78, params: { radius: 2.7, spread: 0.95, thickness: 0.17, interval: 0.3, decay: 1.4, height: 1.72 }, parts: { echo: { off: true }, grit: { off: true } } },
  },
  build: echo(false),
  reduced: echo(true),
});
