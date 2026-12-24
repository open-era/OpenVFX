import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { clayBank, sunPatch } from '../../shapes/clay-tunnel-sunbeam.ts';

const duration = 1.65;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

function castRay(calm: boolean) {
  return (fx: Fx) => {
    const { reach, gap, depth, bounces, width, travel, pool, dust } = fx.p as Record<
      'reach' | 'gap' | 'depth' | 'bounces' | 'width' | 'travel' | 'pool' | 'dust', number>;
    const n = Math.round(bounces);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const span = reach * 0.5;
    const light = fx.rand.range(0.89, 1.1);
    const open = keys([0, 0], [0.1, 1], [0.73, 1], [0.85, 0.72], [0.96, 0]);
    const lamp = keys([0, 0], [0.09, 1], [0.23, 0.84], [0.56, 0.78], [0.75, 0]);
    for (const side of [-1, 1]) {
      fx.shape(clayBank, {
        name: 'clay', dur: duration, size: [u => span * ease.outCubic(clamp(open(u) * 1.65)), u => depth * open(u)],
        pos: u => [0, side * (gap + 0.73 * depth * open(u))],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { side, phase: fx.rand.range(1, 8), wear: fx.rand.range(0.65, 1) },
      });
    }

    const source: Vec2 = [-span * 0.93, gap * 0.65];
    const sun = (u: number) => 0.34 * lamp(u) * light * k;
    fx.shape(burst, { name: 'sun', pos: source, dur: duration, size: u => sun(u) * 1.65,
      rot: u => calm ? 0 : 0.48 * u, color: 'gold', color2: 'core', glow: 0.55,
      p: { inner: 0.36, sharp: 2.6, spikes: 12, jitter: 0.22 } });
    fx.shape(disc, { name: 'sun', pos: source, dur: duration, size: sun,
      color: 'gold', color2: 'core', glow: 0.65, p: { hole: -0.1, radius: 0.74 } });

    // The whole path shares one clock so the front arrives precisely as each footprint opens.
    const stops: Vec2[] = [source];
    for (let j = 0; j < n; j++) {
      const f = (j + 0.86) / (n + 0.38);
      stops.push([span * (1.91 * f - 0.93), (j % 2 ? 1 : -1) * gap]);
    }
    stops.push([span * 0.98, (n % 2 ? 1 : -1) * 0.12 * gap]);
    const time = (i: number) => 0.09 + travel * i / (n + 1);
    const release = (i: number) => 0.97 + 0.32 * i / (n + 1);
    for (let i = 0; i <= n; i++) {
      const [x, y] = stops[i]!;
      const [tx, ty] = stops[i + 1]!;
      const path = (s: number): Vec2 => [x + (tx - x) * s, y + (ty - y) * s];
      const head = (u: number) => calm ? 1 : clamp((u * duration - time(i)) / (time(i+1) - time(i)));
      const tail = (u: number) => calm ? 0 : clamp((u * duration - release(i)) / (release(i+1) - release(i)));
      const body = (u: number) => width * k * (1 - 0.22 * i / n) * (calm ? lamp(u) : 1);
      fx.ribbon({ name: 'shaft', dur: duration, path, head, tail, segments: 8,
        width: u => body(u) * (flat ? 1.85 : 2.65), taper: s => 0.55 + 0.67 * s,
        color: ['gold', 'primary', 'accent'], alpha: flat ? 1 : 0.69, glow: 0.24 });
      fx.ribbon({ name: 'ray', dur: duration, path, head, tail, segments: 8,
        width: u => body(u) * 0.78, taper: s => 1 - 0.16 * s,
        color: ['core', 'gold', 'core'], glow: 0.62 });
    }
    // Lay the contact patches over both adjoining segments, not under the outgoing ray.
    for (let i = 0; i < n; i++) {
      const [tx, ty] = stops[i + 1]!;
      const arrival = time(i + 1);
      const at = calm ? 0.08 : arrival;
      const life = (calm ? 1.34 : release(i + 1) + 0.2) - at;
      const foot = (u: number) => pool * k * (1 - 0.28 * i / n) * (calm ? lamp(u) :
        ease.outCubic(clamp(u * life / 0.1)) * (0.68 + 0.32 * Math.exp(-5 * u)) * clamp((1 - u) * life / 0.25));
      fx.shape(sunPatch, { name: 'reflection', pos: [tx, ty], at, dur: life,
        size: [u => foot(u) * 1.75, u => foot(u) * 1.1],
        color: 'accent', color2: 'core', color3: 'gold', glow: 0.6 });
      fx.sprites({ name: 'dust', at, count: dust * fx.intensity, emit: 0.12,
        from: { shape: 'point', at: [tx, ty] }, sprite: 'mote', dir: i % 2 ? -Math.PI / 2 : Math.PI / 2,
        spread: 1.28, speed: calm ? [0.1, 0.25] : [0.45, 1.9], drag: 2, gravity: 0.52,
        life: [0.32, 0.58], size: [0.038, 0.082], sizeOver: u => 1 - u*u,
        color: ['core', 'gold', 'primary'], glow: 0.46 });
      fx.sound('hit', { at: arrival, volume: 0.075 / (i + 1), pitch: 1.35 + 0.12 * i });
    }
  };
}

export default defineEffect({
  id: 'light.clay-tunnel-sunbeam',
  title: 'Clay tunnel sunbeam',
  category: 'light',
  use: 'Place at the centre of a clay passage when a shaft of sunlight finds its way in from the left.',
  find: {
    en: ['sunbeam bounces down clay tunnel', 'sunlight reflecting off earthen walls', 'zigzag cave light', 'dust in a shaft of sunlight'],
    zh: ['阳光在黏土隧道中反射', '土洞里的光束', '洞穴折返光线', '阳光下的浮尘'],
  },
  events: ['spell.cast'], timing: 'once', duration, extent: 3.45, extentMax: 4.25,
  kind: 'lightcast', objects: ['clay'],
  params: {
    reach: { default: 6, min: 4.6, max: 7.5, about: 'Length of the passage from entrance to exit.' },
    gap: { default: 0.72, min: 0.48, max: 1.16, about: 'Distance from the centre line to either wall.' },
    depth: { default: 0.51, min: 0.29, max: 0.82, about: 'Thickness of the exposed clay banks.' },
    bounces: { default: 3, min: 2, max: 5, about: 'Number of alternating floor and ceiling reflections.' },
    width: { default: 0.15, min: 0.09, max: 0.26, about: 'Width of the incident sunlight before it fans out.' },
    travel: { default: 0.69, min: 0.42, max: 0.85, about: 'Seconds the ray takes to cross the passage.' },
    pool: { default: 0.54, min: 0.32, max: 0.78, about: 'Half length of each sunlit patch on the wall.' },
    dust: { default: 8, min: 3, max: 17, about: 'Dust grains caught in each patch of sunlight.' },
  },
  variants: {
    terracotta: { about: 'Warm clay and a broad golden shaft for a desert burrow.', colors: ['#eb914e', '#903b28', '#ffc15b', '#fff6cc'], params: { width: 0.23, depth: 0.71, bounces: 2 } },
    moonshaft: { about: 'A thin silver ray threads a tall, quiet passage at night.', colors: ['#859ede', '#343571', '#83dee8', '#e6fdff'], params: { gap: 1.1, width: 0.1, dust: 4, travel: 0.83 } },
    crawlspace: { about: 'Many quick reflections skim a low, dusty tunnel.', params: { bounces: 5, travel: 0.47, gap: 0.5, dust: 13, pool: 0.37 } },
    caveSpark: {
      about: 'A quick golden spark light bounces between the dark walls of a wide cave.',
      colors: ['#ffc24d', '#241f33', '#ffe08a', '#fffbe8'],
      params: { bounces: 4, gap: 0.96, depth: 0.74, width: 0.12, travel: 0.5, pool: 0.42, dust: 17 },
      parts: {
        dust: { density: 2, glow: 2.2, size: 2.4 },
        reflection: { glow: 1.35, size: 0.9 },
        sun: { glow: 1.4, size: 1.1 },
        ray: { glow: 1.4 },
      },
    },
  },
  build: castRay(false),
  reduced: castRay(true),
});
