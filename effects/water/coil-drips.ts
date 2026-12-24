import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.coil-drips',
  title: 'Rain dripping from a spring',
  category: 'water',
  use: 'Centre on a horizontal metal spring after a shower to shed beads of water from each turn.',
  find: {
    en: ['rainwater dripping off shiny coils', 'wet chrome spring', 'droplets hanging from coiled wire', 'rain dripping from metal loops'],
    zh: ['雨水从闪亮的线圈上滴落', '湿润的金属弹簧', '螺旋钢丝挂水珠', '弹簧滴水'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.25, extent: 2.22, extentMax: 3.12,
  center: [0, -0.64], kind: 'drops', objects: ['spring', 'polish'], elemental: true,
  params: {
    turns: { default: 5, min: 3, max: 7, about: 'Number of turns that collect and shed water.' },
    span: { default: 3.36, min: 2.75, max: 4.6, about: 'Length of the spring along its axis.' },
    radius: { default: 0.72, min: 0.48, max: 0.94, about: 'Radius of each loop of wire.' },
    gauge: { default: 0.18, min: 0.12, max: 0.24, about: 'Thickness of the polished wire.' },
    bead: { default: 0.146, min: 0.1, max: 0.18, about: 'Radius of the pendant water beads.' },
    gather: { default: 0.42, min: 0.28, max: 0.58, about: 'Seconds each bead spends gathering on the wire.' },
    pull: { default: 11, min: 6, max: 15, about: 'Downward acceleration of detached drops in units per second squared.' },
  },
  variants: {
    copper: { about: 'Warm copper tubing holds large drops after a downpour.', colors: ['#df8c54', '#633839', '#ffcd86'],
      parts: { drops: { colors: '#59bfee' }, beads: { colors: '#59bfee' } }, params: { turns: 4, gauge: 0.24, bead: 0.155 } },
    watchSpring: { about: 'A small, tightly wound spring sheds a fine, quick shower.', scale: 0.74, speed: 1.25,
      params: { turns: 7, radius: 0.5, gauge: 0.12, bead: 0.1, gather: 0.3 } },
    silver: { about: 'Three broad silver loops release slow beads of condensation.', colors: ['#a1c5dd', '#344756', '#ebf9ff'],
      params: { turns: 3, radius: 0.93, span: 3.8, gather: 0.58, pull: 7 }, speed: 0.8 },
    wetRope: { about: 'A thick coiled rope hangs soaked and lets slow drops fall from each loop.', colors: ['#b89c6c', '#5c4a30', '#e8d9b0'],
      parts: { drops: { colors: '#6fc8e8' }, beads: { colors: '#6fc8e8' } },
      params: { turns: 3, gauge: 0.24, radius: 0.88, bead: 0.168, gather: 0.52, pull: 9 }, speed: 0.9 },
  },
  build(fx) {
    const { turns, span, radius, gauge, bead, gather, pull } = fx.p as Record<
      'turns' | 'span' | 'radius' | 'gauge' | 'bead' | 'gather' | 'pull', number>;
    const n = Math.round(turns);
    const pitch = span / n;
    const lean = Math.max(pitch * 0.46, Math.min(radius * 0.54, pitch * 0.61));
    const wire = gauge * Math.pow(fx.intensity, 0.18);
    const wireLife = fx.duration * 0.91;
    const show = keys([0, 0], [0.077, 1], [0.86, 1], [1, 0]);
    const reach = keys([0, 0], [0.061, 1], [0.87, 1], [1, 0]);
    const water = fx.look.solid > 0 ? 'accent' : 'primary';
    const phase = fx.rand.range(-0.16, 0.16);
    // Project a helix onto the view. Lay in every return before the near faces.
    for (const front of [false, true]) {
      for (let i = 0; i < n; i++) {
        const start = i + (front ? 0 : 0.5);
        const curve = (s: number, u: number, shift = 0): [number, number] => {
          const t = start + s * 0.5;
          const a = Math.PI * 2 * t;
          const scale = reach(u);
          return [scale * (pitch * (t - n / 2) + lean * Math.sin(a)) - shift, scale * radius * Math.cos(a) + shift];
        };
        const thickness = wire * (front ? 1 : 0.87);
        fx.ribbon({ name: 'spring', dur: wireLife, segments: 14, path: (s, u) => curve(s, u), taper: () => 1,
          width: u => thickness * show(u), glow: 0,
          color: front ? ['secondary', 'primary', 'secondary', 'primary', 'secondary'] : ['secondary', 'accent', 'secondary'] });
        fx.ribbon({ name: 'polish', dur: wireLife, segments: 14, path: (s, u) => curve(s, u, thickness * 0.17 * show(u)),
          width: u => thickness * (front ? 0.42 : 0.21) * show(u), taper: s => 0.2 + 0.8 * Math.sin(Math.PI * s),
          color: front ? ['primary', 'core', 'accent', 'core', 'primary'] : ['secondary', 'primary', 'secondary'], glow: 0.08 });
        if (front) {
          const glint = (u: number) => 0.21 + 0.46 * u + phase + 0.06 * Math.sin(i * 1.3);
          fx.ribbon({ name: 'polish', dur: wireLife, segments: 5, path: (s, u) => curve(glint(u) + 0.13 * s, u),
            width: u => wire * 0.84 * show(u), taper: s => Math.sin(Math.PI * s), color: 'core', glow: 0.32 });
        }
      }
    }

    // Each neck narrows just before its bead becomes a free, wind-blown drop.
    for (let i = 0; i < n; i++) {
      const x = pitch * (i + 0.5 - n / 2);
      const y = -radius - wire * 0.31;
      const r = bead * fx.rand.range(0.79, 1.14) * Math.pow(fx.intensity, 0.25);
      const release = 0.68 + (i * 0.83) / (n - 1) + fx.rand.range(-0.065, 0.065);
      const swelling = keys([0, 0], [0.28, 0.65], [0.8, 1], [1, 0.93]);
      const hang = (u: number) => r * (0.55 * u + 1.16 * u ** 5);
      const at = Math.max(0.13, release - gather);
      const forming = release - at;
      fx.ribbon({ name: 'beads', at, dur: forming, segments: 5,
        path: (s, u) => [x, y - s * hang(u)], width: u => r * swelling(u) * (1.5 - 1.48 * u ** 5),
        taper: s => 1.35 - 0.7 * Math.sin(Math.PI * s), color: ['accent', 'primary'], glow: 0 });
      fx.shape(disc, { name: 'beads', at, dur: forming, pos: u => [x, y - hang(u)],
        size: [u => 1.88 * r * swelling(u), u => 1.88 * r * swelling(u) * (1 + 0.34 * u)],
        p: { radius: 0.5, hole: -0.5, bloom: 0 }, color: water, color2: water, glow: 0 });
      fx.shape(disc, { name: 'beads', at, dur: forming, pos: u => [x - r * 0.3, y - hang(u) + 0.28 * r],
        size: u => 0.67 * r * swelling(u), p: { radius: 0.5, hole: -0.5, bloom: 0 }, color: 'core', color2: 'core', glow: 0.16 });
      fx.sprites({ name: 'drops', at: release, count: 1, sprite: 'drop', life: 0.57,
        from: { shape: 'point', at: [x, y - hang(1)] }, speed: 0, gravity: pull * (fx.reduced ? 0.5 : 1),
        size: 1.74 * r / fx.look.chunk, aspect: 1.09, sizeOver: keys([0, 1], [0.48, 1.04], [0.78, 0.96], [1, 0]),
        color: [water, water, 'core'], glow: 0.09 });
      fx.sprites({ name: 'spray', at: release + 0.055, sprite: 'mote', count: 2 * fx.intensity,
        from: { shape: 'point', at: [x, y] }, life: [0.26, 0.44], speed: [0.16, 0.55],
        gravity: pull, size: [r * 0.22, r * 0.46], sizeOver: u => 1 - u * u, color: ['core', 'primary'], glow: 0.15 });
      if (i % 2 === 0) fx.sound('drip', { at: release, volume: 0.22 });
    }
  },
});
