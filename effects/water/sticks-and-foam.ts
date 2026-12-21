import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { riverFroth, riverRipple, riverStick } from '../../shapes/sticks-and-foam.ts';

type Controls = 'count' | 'reach' | 'width' | 'length' | 'foam' | 'sway' | 'fork' | 'lace' | 'pace';

export default defineEffect({
  id: 'water.sticks-and-foam', title: 'Sticks and foam on current', category: 'water',
  use: 'Place on a river surface with positive X downstream to carry forked twigs and drifting patches of froth past the player.',
  find: {
    en: ['sticks and foam on current', 'drifting twigs and river foam', 'floating branches with froth', 'stream carrying driftwood', 'flotsam and foam patches', 'sticks floating downstream'],
    zh: ['水流中的树枝和泡沫', '顺流漂浮的树枝', '河面漂木与浮沫', '溪流中的泡沫团', '漂流的枯枝'],
  },
  events: ['weather.rain'], kind: 'liquid', objects: ['sticks'], elemental: true,
  timing: 'loop', duration: 4, attack: 0, release: 0.6, extent: 3.25, extentMax: 4.15,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of sticks and accompanying islands of foam in the current.' },
    reach: { default: 2.55, min: 1.85, max: 3.25, about: 'Distance from the centre to either end of the drift.' },
    width: { default: 3.6, min: 2.4, max: 4.4, about: 'Width of the stream carrying the debris.' },
    length: { default: 0.8, min: 0.53, max: 1.05, about: 'Half length of the longest floating sticks.' },
    foam: { default: 0.67, min: 0.42, max: 0.91, about: 'Radius of the broadest rafts of foam.' },
    sway: { default: 0.27, min: 0.08, max: 0.5, about: 'Sideways drift and turning as each stick crosses an eddy.' },
    fork: { default: 0.47, min: 0.24, max: 0.68, about: 'How far the little forks project from the main stems.' },
    lace: { default: 1, min: 0.48, max: 1.52, about: 'Diameter of clear bubble windows in the foam.' },
    pace: { default: 1, min: 0.6, max: 1.6, about: 'Speed through the centre of the channel relative to its ends.' },
  },
  variants: {
    freshet: { about: 'A fast spring torrent carries a dense run of sticks and churning foam.', speed: 1.55,
      params: { count: 7, foam: 0.88, sway: 0.44, pace: 1.4, length: 0.65 } },
    lazyCreek: { about: 'Long branches turn slowly in a narrow creek with very little froth.', speed: 0.64,
      params: { count: 3, width: 2.5, length: 1, fork: 0.62, sway: 0.11, foam: 0.45 } },
    driftwood: { about: 'Sunlit wood and pale bubble rafts drift on a wide green river.',
      colors: ['#249b98', '#135d72', '#d48b44', '#f5fff1'], params: { width: 4.3, lace: 1.4, length: 0.94, fork: 0.32 } },
  },
  build(fx) {
    const { count, reach, width, length, foam, sway, fork, lace, pace } = fx.p as Record<Controls, number>;
    const scale = Math.sqrt(fx.intensity);
    const n = Math.min(7, Math.max(2, Math.round(count * scale)));
    const calm = fx.reduced;
    const close = { size: keys([0, 1], [0.22, 0.76], [0.68, 0], [1, 0]) };
    const start = fx.rand.next();
    const ground = { space: 'ground' as const, close };
    // Batch the surface reflections below the independently turning debris.
    const radius = Math.max(reach + 0.7, width * 0.5 + sway + 0.32);
    fx.shape(riverRipple, { ...ground, name: 'current', color: 'secondary', color2: 'primary', glow: 0.06,
      size: scale * radius,
      p: { phase: u => calm ? 0 : u, start, lanes: n, span: reach, breadth: width, sway, pace, radius },
    });
    const twigs: (() => void)[] = [];
    for (let i = 0; i < n; i++) {
      const lane = width * ((i + 0.5) / n - 0.5);
      const phase = fx.rand.range(0, TAU);
      const offset = (start + i * 0.618 + fx.rand.range(-0.055, 0.055)) % 1;
      const side = i % 2 ? -1 : 1;
      const angle = side * fx.rand.range(0.18, 0.75);
      const stick = length * fx.rand.range(0.76, 1.05);
      const patch = foam * fx.rand.range(0.7, 1.07);
      const lead = fx.rand.range(0.27, 0.41);
      const time = (u: number, delta: number) => (offset + delta + (calm ? 0 : u)) % 1;
      const x = (t: number) => reach * (2 * t - 1 - (pace - 1) * Math.sin(TAU*t) / Math.PI);
      const y = (t: number) => lane + sway * Math.sin(phase + TAU*t);
      const envelope = (t: number) => ease.smooth(clamp01(Math.min(t, 1 - t) * 6));
      const drift = (u: number) => calm ? 0 : TAU*u;
      const tFoam = (u: number) => time(u, lead + 0.024 * Math.sin(phase + drift(u)));
      const tWood = (u: number) => time(u, 0);
      fx.shape(riverFroth, { ...ground, name: 'foam', color: 'primary', color2: 'core', color3: 'accent', glow: 0.12,
        pos: u => [scale*x(tFoam(u)), scale*(y(tFoam(u)) + 0.14*side)],
        rot: u => 0.23*Math.cos(phase + drift(u)),
        size: u => scale * patch * envelope(tFoam(u)), p: { seed: phase, drift, lace },
      });
      const bend = fx.rand.range(-0.13, 0.13);
      const girth = fx.rand.range(1.15, 1.52);
      twigs.push(() => fx.shape(riverStick, { ...ground, name: 'sticks', color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        size: u => 1.2 * scale * stick * envelope(tWood(u)),
        pos: u => [scale*x(tWood(u)), scale*y(tWood(u))],
        rot: u => angle + sway * 1.5 * Math.sin(phase + drift(u)),
        p: { bend, grain: phase, girth, fork: fork*side },
      }));
    }
    for (const draw of twigs) draw();
    fx.field({ ...ground, name: 'bubbles', sprite: 'mote', rate: 5 * count * fx.intensity, life: [0.45, 1],
      from3d: { shape: 'box', w: reach*1.45*scale, h: width*scale, d: 0.075*scale, at: [-0.42*scale, 0, 0.043*scale] },
      dir: 0, spread: 0.19, tilt: 0.015, speed: calm ? 0 : [0.75*scale, 1.32*scale],
      size: [0.05*foam*scale, 0.12*foam*scale], sizeOver: keys([0, 0], [0.25, 1], [0.72, 0.78], [1, 0]),
      color: ['primary', 'core', 'primary'], glow: 0.2,
    });
    fx.sound('water', { loop: true, volume: 0.34 });
  },
});
