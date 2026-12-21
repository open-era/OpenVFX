import { defineEffect } from '../../core/index.ts';
import { paperSpotBeam, paperSpotLens } from '../../shapes/flickering-paper-spotlight.ts';

const tau = Math.PI * 2;
const close = { size: (u: number) => Math.max(0, 1 - 1.6 * u * u) ** 2 };

// Unequally spaced voltage drops, including a weak second dip just after the first.
function dip(t: number, centre: number, width: number) {
  const distance = Math.abs(t - centre);
  const x = Math.min(1, Math.min(distance, 1 - distance) / width);
  return 1 - x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'light.flickering-paper-spotlight',
  title: 'Paper motes in a flickering spotlight',
  category: 'light',
  use: 'Centre the shaft over a stage or a deserted hall where torn paper drifts through an unsteady light.',
  find: {
    en: ['paper motes in flickering spotlight', 'fluttering scraps in a failing stage light', 'paper flakes tumbling in a flickering beam', 'confetti in a sputtering spotlight'],
    zh: ['闪烁聚光灯中的纸屑', '忽明忽暗的舞台光束', '灯光下翻飞的碎纸片', '聚光灯下飘落的彩纸'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 2.5, extentMax: 3.1,
  kind: 'lightcast', objects: [],
  params: {
    height: { default: 3.825, min: 2.9, max: 4.7, about: 'Distance from the lamp to the centre of the pool.' },
    radius: { default: 0.59, min: 0.42, max: 0.68, about: 'Spread of the fan relative to its half-frame.' },
    slant: { default: 0.52, min: -0.65, max: 0.65, about: 'Sideways reach of the beam relative to its half-frame.' },
    flicker: { default: 0.78, min: 0, max: 1, about: 'Depth of the dips in lamp power, 0 for steady light.' },
    count: { default: 58, min: 28, max: 95, about: 'Number of scraps passing across the shaft in four seconds.' },
    size: { default: 0.085, min: 0.055, max: 0.115, about: 'Half-width of the broadest unfolded scrap.' },
    flutter: { default: 1.1, min: 0.35, max: 1.8, about: 'Rate at which paper turns between face and edge.' },
    fall: { default: 0.86, min: 0.38, max: 1.3, about: 'Downward acceleration of the loose paper before drag.' },
  },
  variants: {
    coldStorage: { about: 'A narrow blue lamp sputters over sparse, slowly twisting shreds.', colors: ['#709cdd', '#294296', '#9eeaff'], params: { slant: -0.54, radius: 0.42, count: 32, flicker: 1, flutter: 0.53 } },
    curtainCall: { about: 'A warm wide light catches a flurry of fast spinning stage confetti.', colors: ['#ffa445', '#a9324b', '#fff39f'], params: { slant: 0, radius: 0.68, count: 90, flutter: 1.75, size: 0.069, flicker: 0.32 } },
    oldLibrary: { about: 'Large parchment scraps turn lazily in a low amber reading light.', colors: ['#d89956', '#824537', '#ffdc92'], params: { height: 3, slant: 0.64, size: 0.112, fall: 0.4, flutter: 0.4, count: 35 }, speed: 0.72 },
    rimPulse: { about: 'Only the floor pool and its bright rim remain, pulsing unevenly like a nervous stage light.', colors: ['#24124a', '#b23a7a', '#ffeeb0'], parts: { shaft: { off: true }, aperture: { off: true }, scraps: { off: true }, flecks: { off: true } }, params: { flicker: 1, radius: 0.68, slant: 0, height: 3.1 }, glow: 1.7 },
  },
  build(fx) {
    const { height, radius, slant, flicker, count, size, flutter, fall } = fx.p as Record<
      'height' | 'radius' | 'slant' | 'flicker' | 'count' | 'size' | 'flutter' | 'fall', number>;
    const span = height / 1.53;
    const phase = fx.rand.next();
    const depth = flicker * (fx.reduced ? 0.08 : 1);
    const power = (u: number) => {
      const t = (u + phase) % 1;
      return 1 - depth * (0.82 * dip(t, 0.15, 0.062) + 0.47 * dip(t, 0.26, 0.045)
        + 0.72 * dip(t, 0.61, 0.084) + 0.36 * dip(t, 0.9, 0.052));
    };
    const flat = fx.look.solid > 0;
    for (const inner of [0, 1]) {
      fx.shape(paperSpotBeam, {
        name: 'shaft', size: span, color: inner ? 'primary' : 'secondary', color2: inner ? 'accent' : 'primary',
        glow: 0.38, p: { radius, slant, power, inner }, close,
      });
    }
    fx.shape(paperSpotLens, {
      name: 'pool', size: span, color: 'primary', color2: 'accent', color3: 'core',
      glow: 0.44, p: { power, slant, radius, lamp: 0 }, close,
    });
    fx.shape(paperSpotLens, {
      name: 'aperture', size: span, color: 'accent', color2: 'core', color3: 'primary',
      glow: 0.7, p: { power, slant, radius, lamp: 1 }, close,
    });

    // Paper rolls around its long edge. Compress the short side without shortening the strip.
    for (const near of [false, true]) {
      const scale = size * (near ? 2.05 : 0.88) / (flat ? Math.sqrt(fx.look.chunk) : 1);
      const spin = flutter * (fx.reduced ? 0.2 : 1);
      fx.sprites({
        name: near ? 'scraps' : 'flecks', sprite: 'square', rate: count * fx.intensity * (near ? 0.1 : 0.15), life: 4,
        from: { shape: 'box', at: [-0.12 * slant * span, 0.36 * span], w: radius * span * 1.8, h: span * 1.17 },
        dir: slant < 0 ? Math.PI : 0, speed: [0.04, 0.26], spread: 0.28,
        gravity: fall * (fx.reduced ? 0.26 : 1), drag: 0.87, wobble: { amp: 0.14 * spin, freq: 0.8 * spin },
        rot: [-1.45, 1.45], spin: [-spin, spin], size: [scale * 0.6, scale], aspect: [1.28, 1.87],
        color: near ? ['accent', 'core', 'core', 'accent'] : ['secondary', 'accent', 'core', 'secondary'], glow: 0.06,
        alphaOver: u => Math.min(1, 7 * u, 6 * (1 - u)), close: { size: u => Math.max(0, 1 - 3 * u) },
        each(p) {
          const t = (0.79 - p.y / span) / 1.53;
          const x = p.x / span - (t - 0.69) * slant;
          const edge = 0.095 + t * (radius - 0.095) - Math.abs(x);
          p.alpha *= Math.max(0, Math.min(1, 11 * t, 12 * (1 - t), 10 * (edge + 0.09)));
          const roll = tau * (p.r[0] + p.age * spin * (0.43 + 0.31 * p.r[1]));
          const face = 0.16 + 0.84 * Math.abs(Math.cos(roll));
          p.size *= face;
          p.aspect /= face;
          p.rot += 0.55 * Math.sin(roll);
        },
      });
    }
    fx.sound('whoosh', { volume: 0.11, pitch: 0.88 });
  },
});
