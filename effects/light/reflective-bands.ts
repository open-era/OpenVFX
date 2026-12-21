import { defineEffect, keys } from '../../core/index.ts';
import { floodPool, reflector } from '../../shapes/reflective-bands.ts';

export default defineEffect({
  id: 'light.reflective-bands',
  title: 'Reflective bands flashing in floodlight',
  category: 'light',
  use: 'Place on reflective safety strips across a crossing or landing pad when a floodlight sweeps over them.',
  find: {
    en: ['reflective bands flashing in floodlight', 'retroreflective safety tape', 'reflector stripes catching headlights', 'searchlight glint on road markings'],
    zh: ['泛光灯下闪亮的反光条', '反光安全带', '车灯扫过反光标线', '探照灯下的反光贴'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: 1.2, extent: 2.3, extentMax: 3,
  kind: 'sweep', objects: ['tape'],
  params: {
    bands: { default: 3, min: 2, max: 4, about: 'Number of parallel reflective strips.' },
    length: { default: 3, min: 1.9, max: 4, about: 'End to end span of each strip.' },
    width: { default: 0.32, min: 0.2, max: 0.43, about: 'Width of the prism tape including its selvage.' },
    gap: { default: 0.24, min: 0.12, max: 0.38, about: 'Bare ground between adjacent strips.' },
    aperture: { default: 0.42, min: 0.24, max: 0.66, about: 'Width of the floodlight return relative to a strip.' },
    sweep: { default: 0.62, min: 0.4, max: 0.8, about: 'Share of the play occupied by the light crossing the tape.' },
    glare: { default: 0.47, min: 0.26, max: 0.68, about: 'Reach of the diffraction rays at peak reflection.' },
  },
  variants: {
    roadworks: { about: 'Two broad amber warning bands catch a slow headlight pass.', colors: ['#ffb52c', '#97501a', '#ffea91'], params: { bands: 2, width: 0.43, sweep: 0.8 } },
    runway: { about: 'Four long closely spaced strips shine under a broad landing light.', params: { bands: 4, length: 4, gap: 0.14, width: 0.23, aperture: 0.62 } },
    quickGlance: { about: 'A narrow moving glint on short tape marks a brief sighting.', speed: 1.4, params: { length: 2.1, sweep: 0.42, aperture: 0.25, glare: 0.29 } },
  },
  build(fx) {
    const { bands, length, width, gap, aperture, sweep, glare } = fx.p as Record<
      'bands' | 'length' | 'width' | 'gap' | 'aperture' | 'sweep' | 'glare', number>;
    const n = Math.round(bands);
    const half = length / 2;
    const span = (n - 1) * (width + gap) / 2;
    const angle = fx.rand.range(0.075, 0.19);
    const c = Math.cos(angle), s = Math.sin(angle);
    const ground = (x: number, y: number): [number, number] => [x * c - y * s, y * c + x * s];
    const strength = Math.sqrt(fx.intensity);
    const visible = keys([0, 0], [0.13, 1], [0.68, 1], [0.78, 0.8], [0.93, 0]);
    const calm = fx.reduced;
    const travel = (u: number) => Math.max(-1.8, Math.min(1.8, (u - 0.45) * (calm ? 0.48 : 3.2) / sweep));
    const poolHeight = span + 0.95;
    const poolWidth = half * 1.38;
    fx.shape(floodPool, {
      name: 'floodlight', space: 'ground', size: [poolWidth, poolHeight], rot: angle,
      color: 'primary', color2: 'core', glow: 0.68,
      alpha: u => visible(u) * Math.max(0, 1 - (travel(u) / 1.15) ** 2),
      p: { sweep: u => travel(u) * half / poolWidth, aperture: aperture * 0.94 },
    });
    fx.light({ name: 'floodlight', color: 'primary', radius: half, intensity: u => strength * visible(u) * Math.exp(-3 * travel(u) ** 2) });

    for (let i = 0; i < n; i++) {
      const y = span - i * (gap + width);
      const seed = fx.rand.range(0, 16);
      const bend = fx.rand.range(0.09, 0.22);
      const beam = (u: number) => travel(u) + 0.22 * y * poolWidth / (half * poolHeight);
      const tape = {
        space: 'ground' as const, pos: ground(0, y), rot: angle,
        size: [half, (u: number) => width * 0.64 * visible(u)] as const,
        p: { sweep: beam, aperture, seed, bend },
      };
      fx.shape(reflector, { ...tape, name: 'tape', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0 });
      fx.shape(reflector, { ...tape, name: 'return', color: 'accent', color2: 'core', glow: calm ? 0.18 : 0.88,
        p: { ...tape.p, reflection: 1 } });

      // The brightest facet on each strip sends a crossed pair of tapered rays back to the lamp.
      const site = fx.rand.range(-0.26, 0.26);
      const x = half * site;
      const peakY = y - width * 0.64 * bend * (site * site - 0.3);
      const glintEnd = 0.93;
      const peak = (u: number) => {
        const time = u * glintEnd;
        return visible(time) * Math.exp(-(((beam(time) - site) / (aperture * 0.62)) ** 2));
      };
      for (const across of [true, false]) {
        const reach = glare * strength * (across ? 1.28 : 1.12) * (calm ? 0.5 : 1);
        fx.ribbon({ name: 'glints', space: 'ground', dur: fx.duration * glintEnd, segments: 10, head: 1, tail: 0,
          path: (t, u) => {
            const d = (2 * t - 1) * reach * peak(u);
            return ground(x + (across ? d : d * 0.23), peakY + (across ? -0.08 * d : d));
          },
          width: u => width * 0.52 * peak(u), taper: t => (1 - Math.abs(2 * t - 1)) ** 1.5,
          color: ['accent', 'core', 'accent'], glow: 1,
        });
      }
    }
    fx.field({ name: 'dust', space: 'ground', sprite: 'mote', count: Math.round(22 * fx.intensity),
      at: 0.18, emit: 0.42, life: [0.24, 0.46], from3d: { shape: 'box', w: length * 0.8, h: 2 * span + 0.55, d: 0.65, at: [0, 0, 0.39] },
      size: [0.021, 0.054], sizeOver: u => Math.sin(Math.PI * u), speed: [0.05, 0.24], drag: 1,
      color: ['secondary', 'core', 'accent'], glow: 0.72 });
    fx.sound('hit', { at: 0.45 * fx.duration, pitch: 1.85, volume: 0.075 });
  },
});
