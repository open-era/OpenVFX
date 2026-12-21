import { defineEffect, ease } from '../../core/index.ts';
import { humpTread, roadSocket } from '../../shapes/rising-speed-bump.ts';

const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'tech.rising-speed-bump',
  title: 'Rising speed bump',
  category: 'tech',
  use: 'Place across a traffic lane at road level when a retractable speed bump lifts, locks and sinks flush again.',
  find: {
    en: ['speed bump lifts from road', 'retractable speed hump', 'pop up traffic bump', 'striped road obstacle', 'hydraulic speed breaker'],
    zh: ['路面升起减速带', '伸缩减速带', '液压减速丘', '道路障碍升起'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.8,
  extent: 2.35, extentMax: 3.05,
  kind: 'deform', objects: ['road'],
  params: {
    span: { default: 2.2, min: 1.65, max: 2.9, about: 'Half the width of the road in units.' },
    height: { default: 0.62, min: 0.32, max: 0.94, about: 'Height of the crown above its recessed track.' },
    depth: { default: 0.34, min: 0.22, max: 0.48, about: 'Distance from the centre to the approach lip.' },
    bands: { default: 5, min: 3, max: 8, about: 'Number of repeating hazard bands along the tread.' },
    stripe: { default: 0.54, min: 0.32, max: 0.74, about: 'Painted fraction of each rubber segment.' },
    rise: { default: 0.38, min: 0.22, max: 0.65, about: 'Seconds for the pistons to extend and lock.' },
    grit: { default: 26, min: 8, max: 52, about: 'Loose grains kicked out when the seal opens.' },
  },
  variants: {
    schoolZone: { about: 'A broad low bump with bright yellow bars for a slow crossing.',
      colors: ['#ffbd18', '#374254', '#ffe87c', '#fff9d9'], params: { height: 0.37, depth: 0.48, bands: 7, rise: 0.63 } },
    checkpoint: { about: 'A tall red stop ridge snaps up across a narrow checkpoint lane.',
      colors: ['#ff4736', '#36334a', '#ffa541', '#fff1dc'], params: { span: 1.8, height: 0.92, bands: 3, rise: 0.23, grit: 48 } },
    expressLane: { about: 'A long low-profile insert with narrow, closely spaced reflectors.',
      params: { span: 2.86, bands: 8, stripe: 0.33, depth: 0.23, height: 0.46 }, parts: { grit: { off: true } } },
  },
  build(fx) {
    const { span, height, depth, bands, stripe, rise, grit } = fx.p as Record<
      'span' | 'height' | 'depth' | 'bands' | 'stripe' | 'rise' | 'grit', number>;
    const k = Math.sqrt(fx.intensity);
    const wear = fx.rand.range(1, 48);
    const count = Math.round(bands);
    const calm = fx.reduced;
    const travel = calm ? 0.64 : rise;
    const lock = 0.18 + travel;
    const show = (u: number) => smooth(u / 0.095) * smooth((0.963 - u) / 0.16);
    const lift = (u: number) => {
      const t = u * 1.8 - 0.18;
      const seat = calm ? 0 : 0.085 * Math.sin(Math.PI * smooth((t - travel + 0.06) / 0.19));
      return (smooth(t / travel) + seat) * smooth((1.43 - t) / 0.34);
    };
    const half = (u: number) => k * show(u) * (depth * 0.48 + height * lift(u) * 0.5);
    const width = (u: number) => k * span * 0.89 * show(u);
    const roadLength = 1.46;
    fx.shape(roadSocket, {
      name: 'road', space: 'ground', size: [u => span * k * show(u), u => k * roadLength * show(u)],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { grain: wear, depth: (depth + 0.116) / roadLength, open: lift, reveal: show },
    });
    // Separate foot and crown let the game substitute its own pavement without losing the contact edge.
    fx.shape(humpTread, {
      name: 'sill', space: 'ground', size: [width, u => depth * k * show(u) * (1 - 0.48 * lift(u))],
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
      p: { bands: count, stripe, wear, lift },
    });
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count - 0.5) * span * 1.48;
      fx.mesh({ name: 'jacks', geometry: 'column', pos: [x * k, 0, 0],
        size: u => height * k * lift(u), color: 'accent', color2: 'secondary', color3: 'core',
        rim: 0.35, emissive: 0.05, fallback: 'none' });
    }
    fx.shape(humpTread, {
      name: 'tread', size: [width, half], pos: u => [0, half(u) - depth * 0.62 * k * show(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { bands: count, stripe, wear, lift },
    });
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.42 * span * k;
      const r = depth * 0.44 * k;
      fx.sprites({ name: 'grit', sprite: 'shard', at: fx.rand.range(0.17, 0.23), emit: 0.12,
        count: grit * fx.intensity / 4, from: { shape: 'disc', at: [x, 0.08 * k], r },
        flight: { from3d: { shape: 'sphere', at: [x, 0.08 * k, depth * k * 0.58], r }, tilt: 0.22 },
        dir: Math.PI / 2, spread: 1.5, speed: [1.15 * k, (calm ? 1.45 : 2.75) * k], gravity: 8.6 * k,
        drag: 1.1, life: [0.26, 0.55], size: [0.037 * k, 0.072 * k], sizeOver: u => 1 - u * u,
        spin: [-5, 5], color: ['core', 'accent', 'secondary'], glow: 0.08 });
    }
    fx.signal('raised', lock);
    fx.sound('hit', { at: lock, pitch: 0.74, volume: 0.55 });
    fx.feel({ at: lock, shake: 0.075 });
  },
});
