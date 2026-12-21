import { defineEffect, fade, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.spine-spark-gather',
  title: 'Monster spine charge',
  category: 'light',
  use: 'Anchor at mid-back facing the head along +x as sparks collect on each dorsal plate before a monster attacks.',
  find: {
    en: ['sparks gathering along monster spine', 'dorsal plates charging', 'dragon back drawing in sparks', 'creature spine power up'],
    zh: ['火花沿怪兽脊背汇聚', '背鳍蓄力', '龙背吸收火星', '脊刺充能'],
  },
  events: ['charge.release', 'spell.cast'],
  timing: 'once', duration: 1.6, elemental: true,
  extent: 2.85, extentMax: 3.8,
  kind: 'spray', objects: ['plates'],
  params: {
    length: { default: 3.7, min: 2.6, max: 4.6, about: 'Length of the spine from tail to shoulders.' },
    arch: { default: 0.66, min: 0.22, max: 1.05, about: 'Height of the arched back above its ends.' },
    plates: { default: 8, min: 5, max: 10, about: 'Number of separate gathering points.' },
    height: { default: 0.58, min: 0.3, max: 0.87, about: 'Height of the largest swept dorsal spine.' },
    radius: { default: 1.32, min: 0.75, max: 1.85, about: 'Distance sparks travel in from either flank.' },
    count: { default: 7, min: 3, max: 13, about: 'Sparks drawn in from each side of a plate.' },
    size: { default: 0.055, min: 0.036, max: 0.078, about: 'Width of sparks and size of their contact stars.' },
    sweep: { default: 0.51, min: 0.23, max: 0.64, about: 'Seconds between the tail and the shoulders beginning to charge.' },
  },
  variants: {
    hatchling: { about: 'A short, quick ripple along five small spines.', params: { length: 2.6, plates: 5, height: 0.33, radius: 0.8, sweep: 0.28 }, speed: 1.28 },
    thunderLizard: { about: 'Tall blue fins gather a dense storm of fine electrical sparks.', colors: ['#36dfff', '#524aca', '#ffdb60'], params: { height: 0.86, count: 12, size: 0.043, radius: 1.7 } },
    molten: { about: 'Heavy coals sink slowly into a low red ridge.', colors: ['#ff661a', '#bc2035', '#ffd56c'], params: { size: 0.077, count: 4, arch: 0.3, sweep: 0.63 }, speed: 0.78 },
  },
  build(fx) {
    const { length, arch, plates, height, radius, count, size, sweep } = fx.p as Record<
      'length' | 'arch' | 'plates' | 'height' | 'radius' | 'count' | 'size' | 'sweep', number>;
    const n = Math.round(plates);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const gap = length / (n - 1);
    const back = (s: number) => arch * (Math.sin(Math.PI * s) - 0.62) + 0.42 * (s - 0.5);
    const ridge = (s: number): [number, number] => [length * (s - 0.5), back(s)];
    const hold = fade(0.13, 0.22);
    const vein = fade(0.12, 0.38);
    const current = fade(0.12, 0.28);
    const star = keys([0, 0], [0.18, 1], [0.39, 0.58], [0.65, 0.69], [1, 0]);
    fx.ribbon({ name: 'plates', dur: 1.49, path: ridge, segments: 32, taper: s => Math.sin(s * Math.PI) ** 0.45,
      width: u => 0.19 * k * hold(u), color: 'secondary' });

    const points = Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      const [x, y] = ridge(t);
      const at = t * sweep;
      const h = height * (0.43 + 0.57 * Math.sin(Math.PI * t)) * (0.88 + 0.24 * fx.rand.next());
      const w = Math.min(0.38, gap * 0.79);
      const lean = h * (0.38 + 0.35 * (1 - t));
      const catchX = x - lean * 0.32;
      const catchY = y + h * 0.45;
      return { x, y, t, at, h, w, lean, catchX, catchY };
    });
    // Trace the teeth as one comb. Between teeth a zero-width return joins tip to root.
    const tooth = (s: number) => Math.min(n - 1, Math.floor(s * n));
    const fraction = (s: number) => s * n - tooth(s);
    const profile = (s: number) => {
      const f = fraction(s);
      return f > 0.75 ? 0 : Math.min(1, f * 16) * (1 - f / 0.75) ** 0.8;
    };
    for (const lit of [false, true]) {
      fx.ribbon({ name: lit ? 'veins' : 'plates', dur: 1.49, segments: 16 * n,
        path: (s, u) => {
          const { x, y, w, h, lean, at } = points[tooth(s)]!;
          const f = Math.min(1, fraction(s) / 0.75);
          const growth = lit ? vein(Math.max(0, (u * 1.49 - at - 0.29) / (1.2 - at))) : hold(u);
          return [x + ((lit ? w * 0.2 * (1 - f) : 0) - lean * f * f) * growth, y + h * f * growth];
        },
        taper: profile, width: u => points[0]!.w * k * hold(u) * (lit ? 0.34 : 1),
        color: lit ? ['accent', 'core', 'accent'] : ['secondary', 'primary', 'secondary'], glow: lit ? 0.84 : 0.18 });
    }
    for (const { t, at, catchX, catchY } of points) {
      // Opposing banks fly toward the sagittal plane. Each ray spends its full depth by arrival.
      for (const side of [-1, 1]) {
        const distance = radius * (calm ? 0.34 : 1) * (0.78 + 0.22 * fx.rand.next());
        const a = (fx.rand.next() - 0.5) * 0.82 - (t - 0.5) * 0.48;
        const dx = Math.sin(a) * distance;
        const dy = side * Math.cos(a) * distance;
        const dz = side * distance * (0.35 + 0.55 * fx.rand.next());
        const life = 0.36 + 0.08 * fx.rand.next();
        fx.sprites({ name: 'sparks', at: at + fx.rand.next() * 0.055, count: count * fx.intensity,
          emit: 0.26, life, sprite: 'spark', from: { shape: 'disc', at: [catchX + dx, catchY + dy], r: distance * 0.44 },
          flight: { from3d: { shape: 'sphere', at: [catchX + dx, catchY + dy, dz], r: distance * 0.44 }, tilt: Math.atan2(-dz, distance) },
          dir: Math.atan2(-dy, -dx), spread: 0.24, speed: Math.hypot(distance, dz) / life,
          pull: { to: [catchX, catchY], over: u => u * u * u }, size: [size * 1.12, size * 1.94],
          aspect: calm ? 1.1 : [1.3, fx.look.theme.pixel ? 1.85 : 2.65], sizeOver: keys([0, 0], [0.16, 0.97], [0.66, 1.15], [1, 0]),
          color: ['secondary', 'accent', 'core'], glow: 0.88 });
      }
    }
    for (const { at, catchX, catchY } of points) {
      fx.shape(burst, { name: 'stars', at: at + 0.33, dur: 1.53 - at - 0.33, pos: [catchX, catchY],
        size: u => size * k * 5.8 * star(u),
        rot: fx.rand.angle(), color: 'accent', color2: 'core', p: { spikes: 5, sharp: 2.8, inner: 0.24, jitter: 0.17 }, glow: 0.92 });
    }
    fx.ribbon({ name: 'current', at: 0.34, dur: 1.19, path: ridge, segments: 40,
      head: u => Math.min(1, u * 1.19 / sweep), tail: u => Math.max(0, (u - 0.65) / 0.35),
      width: u => 0.078 * k * current(u), taper: s => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: ['accent', 'primary', 'core'], glow: 0.86 });
    fx.sound('charge', { volume: 0.52 });
    fx.sound('sparkle', { at: sweep + 0.39, volume: 0.43 });
  },
});
