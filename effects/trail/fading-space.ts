import { clamp01, defineEffect } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

function orbit(t: number, length: number, bend: number): [number, number] {
  return [length * (t - 1), -bend * (1 - t) * (0.92 + 1.38 * Math.sin(5.6 * t + 0.37))];
}

export default defineEffect({
  id: 'trail.fading-space',
  title: 'Green fading space trail',
  category: 'trail', kind: 'trail', objects: [],
  use: 'Place at the end of a friendly ship’s dash, aimed along its flight, to leave a green wake that breaks into starlight.',
  find: {
    en: ['green fading space trail', 'starship dash wake', 'vanishing comet tail', 'emerald stardust', 'orbital afterimage'],
    zh: ['绿色渐隐太空拖尾', '星舰冲刺尾迹', '彗星尾巴消散', '翠绿星尘', '星光残影'],
  },
  events: ['dash'], timing: 'once', duration: 1.3,
  center: [-1.85, -0.45], extent: 2.48, extentMax: 3.55,
  params: {
    length: { default: 4, min: 2.7, max: 5, about: 'Distance in units from the oldest trace to the dash endpoint.' },
    bend: { default: 0.8, min: 0.15, max: 1.25, about: 'Depth of the bank before the ship levels out.' },
    width: { default: 0.33, min: 0.16, max: 0.52, about: 'Thickness of the bright central wake.' },
    spread: { default: 0.46, min: 0.19, max: 0.85, about: 'Separation of the outer wisps and the dust they shed.' },
    travel: { default: 0.51, min: 0.3, max: 0.68, about: 'Seconds the leading star takes to reach the play point.' },
    count: { default: 21, min: 8, max: 35, about: 'Number of star grains left along the flight path.' },
    radius: { default: 0.4, min: 0.23, max: 0.54, about: 'Size of the leading star and the glints it leaves behind.' },
  },
  variants: {
    emerald: { about: 'A broad green aurora hangs behind a slow bank of the ship.', colors: ['#40ff82', '#098864', '#bdff83', '#e2ffed'], params: { width: 0.48, spread: 0.79, bend: 1.12, travel: 0.65 } },
    needle: { about: 'A fast blue interceptor leaves a narrow track with just a few specks.', colors: ['#50bcff', '#3544bd', '#7ffffc'], speed: 1.32, params: { bend: 0.18, count: 9, width: 0.18, radius: 0.26, spread: 0.22 } },
    starNursery: { about: 'A short violet arc dissolves slowly into a dense cloud of gold stars.', colors: ['#bd83ff', '#6033aa', '#ffce60'], speed: 0.82, params: { length: 2.85, count: 34, spread: 0.84, radius: 0.52 } },
    starArcs: { about: 'Long, deeply curved silver and gold arcs packed with bright star grains keep lengthening across the sky.', colors: ['#fff1c4', '#8fc9ff', '#ffffff', '#ffd166'], glow: 1.15, params: { length: 4.9, bend: 1.25, spread: 0.8, count: 35, radius: 0.52, width: 0.24, travel: 0.66 } },
  },
  build(fx) {
    const { length, bend, width, spread, travel, count, radius } = fx.p as Record<'length' | 'bend' | 'width' | 'spread' | 'travel' | 'count' | 'radius', number>;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const w = width * k;
    const duration = 1.13;
    const front = (u: number) => 1 - (1 - clamp01(u * duration / travel)) ** 1.28;
    const tail = (u: number) => clamp01((u * duration - travel * 0.56) / (duration - travel * 0.56)) ** 1.35;
    const energy = (u: number) => clamp01(u * 12) * (1 - clamp01((u * duration - travel) / (duration - travel))) ** 1.45;
    const path = (s: number, u: number) => orbit(tail(u) * (1 - s) + front(u) * s, length, bend);
    const taper = (s: number) => Math.pow(s, 0.73) * (1 - s ** 14);
    // Split the solar wind into two asymmetric streamers that meet at the nose.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'streamers', dur: duration, segments: 40,
        path: (s, u) => {
          const [x, y] = path(s, u);
          const lift = Math.sin(Math.PI * s) * (0.74 + 0.27 * Math.cos(7 * s + side + u * 4));
          return [x, y + side * spread * lift * energy(u)];
        },
        width: u => w * (side > 0 ? 0.36 : 0.51) * energy(u), taper: s => Math.sin(Math.PI * s) ** 0.8,
        color: side > 0 ? ['secondary', 'primary', 'good', 'good'] : ['secondary', 'good', 'good', 'accent'], glow: 0.54,
        alpha: flat ? 1 : u => 0.76 * energy(u),
      });
    }
    fx.ribbon({ name: 'wake', dur: duration, segments: 44, path, taper,
      width: u => w * (flat ? 1.9 : 2.4) * energy(u), color: ['secondary', 'secondary', 'secondary', 'primary'],
      alpha: flat ? 1 : u => 0.65 * energy(u), glow: 0.54 });
    fx.ribbon({ name: 'wake', dur: duration, segments: 44, path, taper,
      width: u => w * 1.27 * energy(u), color: ['good', 'good', 'good', 'good'], glow: 0.48 });
    fx.ribbon({ name: 'thread', dur: duration, segments: 44, path, taper: s => taper(s) * s,
      width: u => w * 0.69 * energy(u), color: ['good', 'accent', 'accent', 'core'], glow: 0.87 });
    // Deposit grains at the time the nose crosses each station; old ones die first.
    const grains = Math.round(count * fx.intensity);
    for (let i = 0; i < grains; i++) {
      const t = (i + fx.rand.range(0.15, 0.85)) / grains;
      const [x, y] = orbit(t, length, bend);
      const offset = spread * fx.rand.range(-1.24, 1.24) * (0.72 + 0.28 * Math.sin(Math.PI * t));
      const at = travel * (1 - (1 - t) ** (1 / 1.28));
      const r = radius * k * fx.rand.range(0.17, 0.37);
      const glint = i % 4 === 1;
      fx.sprites({
        name: 'stardust', at, life: fx.rand.range(0.32, 0.54), count: 1,
        from: { shape: 'point', at: [x, y + offset * 0.8] },
        sprite: glint ? 'flare' : 'mote', speed: [0.07, 0.45],
        size: r * (glint ? 1.68 : 0.83), sizeOver: u => Math.sin(Math.PI * u) ** 0.75,
        color: glint ? 'accent' : i % 3 ? 'good' : 'secondary',
        glow: 0.76, alphaOver: u => 1 - u * u,
      });
    }
    const nose = (u: number) => path(1, u);
    fx.shape(burst, { name: 'star', dur: duration, pos: nose,
      size: u => radius * k * 1.4 * energy(u), color: 'good', color2: 'core', glow: 0.88,
      p: { spikes: 4, inner: 0.27, sharp: 2.55, jitter: 0 } });
    fx.shape(disc, { name: 'star', dur: duration, pos: nose,
      size: u => radius * k * 0.72 * energy(u), color: 'core', color2: 'accent', glow: 0.84, p: { radius: 0.48, hole: -0.1, bloom: 0.14 } });
    fx.sound('zap');
  },
  reduced(fx) {
    const { length, bend, width, radius } = fx.p as Record<'length' | 'bend' | 'width' | 'radius', number>;
    const k = Math.sqrt(fx.intensity);
    const path = (s: number) => orbit(s, length, bend);
    const breathe = (u: number) => k * Math.sin(Math.PI * u) ** 1.35;
    fx.ribbon({ name: 'wake', dur: 1.12, path, taper: s => Math.sqrt(s) * (1 - s ** 15),
      width: u => width * 1.5 * breathe(u), color: ['secondary', 'primary', 'good', 'good'], glow: 0.42 });
    fx.ribbon({ name: 'thread', dur: 1.12, path, taper: s => s * (1 - s ** 15),
      width: u => width * 0.56 * breathe(u), color: ['good', 'accent', 'core'], glow: 0.68 });
    fx.shape(burst, { name: 'star', dur: 1.12, size: u => radius * breathe(u), color: 'good', color2: 'core',
      p: { spikes: 4, inner: 0.27, sharp: 2.55, jitter: 0 }, glow: 0.7 });
    fx.sound('zap');
  },
});
