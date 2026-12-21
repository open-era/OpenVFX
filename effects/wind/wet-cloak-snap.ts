import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { rainCowl, wetMantle } from '../../shapes/wet-mantle.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'wind.wet-cloak-snap', title: 'Wet cloak snapping in the wind', category: 'wind',
  use: 'Pin the clasp at the shoulders when a gust whips a soaked cloak to the right and flings water off its hem.',
  find: {
    en: ['snapping wet cloak wind', 'rain soaked cape whipping in a gust', 'water flying off a hooded cloak', 'billowing wet fabric'],
    zh: ['湿斗篷迎风甩动', '披风抖落水珠', '狂风掀起雨披', '湿布飘动'],
  },
  timing: 'once', duration: 1.4, center: [1.35, -0.82], extent: 2.65, extentMax: 3.45,
  events: ['dash'], kind: 'deform', objects: ['cloak', 'hood', 'clasp'],
  params: {
    length: { default: 2.65, min: 1.85, max: 3.18, about: 'Distance in units from the clasp to the trailing hem.' },
    breadth: { default: 0.49, min: 0.31, max: 0.63, about: 'How widely the skirt of the cloak fans out.' },
    folds: { default: 4, min: 2, max: 6, about: 'Number of gathered folds running down the cloak.' },
    swing: { default: 1.04, min: 0.65, max: 1.27, about: 'Angle in radians the gust lifts the hanging cloak.' },
    ripple: { default: 0.16, min: 0.06, max: 0.23, about: 'Depth of the wave moving down the cloth.' },
    snapTime: { default: 0.46, min: 0.34, max: 0.62, about: 'Seconds until the hem pulls taut and sheds its water.' },
    drops: { default: 30, min: 10, max: 56, about: 'Number of droplets flung off the whipping edge.' },
    throwSpeed: { default: 3.6, min: 1.8, max: 4.6, about: 'Fastest water beads in units per second.' },
  },
  variants: {
    squall: { about: 'A hard gust throws a broad navy cape high and scatters a dense sheet of spray.',
      colors: ['#316290', '#17233f', '#7eefff', '#d1ffff'], params: { swing: 1.25, breadth: 0.61, drops: 54, snapTime: 0.36, throwSpeed: 4.5 } },
    drizzle: { about: 'A short mossy rain cape droops under the weight of a few slow drips.',
      colors: ['#618e79', '#233f43', '#c1dcaf'], params: { length: 1.98, swing: 0.7, drops: 12, throwSpeed: 2, snapTime: 0.6, folds: 3 } },
    court: { about: 'A long crimson mantle with close gold pleats rolls out in a stately wave.',
      colors: ['#bf3452', '#511437', '#ffd174', '#fff7cf'], speed: 0.8, params: { length: 3.1, folds: 6, ripple: 0.09, breadth: 0.55 } },
  },
  build(fx) {
    const { length, breadth, folds, swing, ripple, snapTime, drops, throwSpeed } = fx.p as
      Record<'length' | 'breadth' | 'folds' | 'swing' | 'ripple' | 'snapTime' | 'drops' | 'throwSpeed', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.64, 0.64);
    const k = Math.sqrt(fx.intensity) / Math.sqrt(Math.max(1, fx.look.chunk) * Math.max(1, drops / 36));
    const size = length / 1.72;
    const snap = snapTime / fx.duration;
    const open = (u: number) => smooth(u / 0.14) * (1 - smooth((u - 0.72) / 0.24));
    const tension = (u: number) => smooth((u / snap - 0.34) / 0.66) * (1 - smooth((u - snap) / 0.39));
    const angle = (u: number) => (calm ? -0.98 : -1.28) + swing * tension(u) * (calm ? 0.31 : 1)
      + (calm ? 0 : 0.09 * Math.sin(21 * (u - snap)) * smooth((u - snap) / 0.12));
    const wave = (u: number) => phase + 6.1 + (u - snap) * (calm ? 4 : 17);
    const bend = (u: number) => ripple * (calm ? 0.32 : 1) * (1 - 0.57 * tension(u));
    const span = (u: number) => size * open(u);
    fx.shape(wetMantle, {
      name: 'cloak', size: span, rot: angle, glow: 0,
      pos: u => [0.86 * span(u) * Math.cos(angle(u)), 0.86 * span(u) * Math.sin(angle(u))],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { bend, phase: wave, breadth, folds: Math.round(folds), shine: u => 0.45 + 0.55 * tension(u) },
    });
    fx.shape(rainCowl, {
      name: 'hood', pos: u => [0, 0.22 * open(u)], size: u => 0.47 * open(u),
      rot: u => 0.13 * tension(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { curl: u => 0.08 + 0.17 * tension(u) },
    });
    fx.shape(disc, {
      name: 'clasp', size: u => 0.15 * open(u), pos: u => [-0.09 * open(u), -0.02 * open(u)],
      color: 'accent', color2: 'core', p: { radius: 0.85, hole: -0.1, bloom: 0 }, glow: 0.1,
    });

    // Sample five points on the rolled hem at their individual release times.
    // Once free, the beads are ballistic rather than attached to the cloth.
    for (let i = -2; i <= 2; i++) {
      const at = snapTime + i * 0.025;
      const u = at / fx.duration;
      const v = i * 0.37;
      const x = size * (1.65 - 0.19 * v * v + 0.045 * v);
      const w = 6.8 - wave(u);
      const y = size * (v * (0.105 + breadth * (0.92 + 0.08 * Math.cos(w))) + bend(u) * Math.sin(w));
      const a = angle(u);
      const speed = throwSpeed * (calm ? 0.45 : 1);
      fx.sprites({
        name: 'spray', at, count: drops * fx.intensity / 5, emit: 0.055,
        from: { shape: 'disc', at: [x * Math.cos(a) - y * Math.sin(a), y * Math.cos(a) + x * Math.sin(a)], r: 0.14 },
        sprite: 'disc', life: [0.32, 0.55], dir: 0.69 + i * 0.22, spread: 1.36, speed: [speed * 0.48, speed],
        gravity: 9, drag: 1.45, size: [0.045 * k, 0.082 * k], aspect: [1.05, 1.48], rot: 'velocity',
        velocityStretch: { amount: 0.25, max: 2.2 }, sizeOver: t => 1 - smooth((t - 0.2) / 0.78),
        color: ['core', 'core', 'accent', 'primary'], glow: 0.15,
      });
    }
    fx.sound('hit', { at: snapTime, volume: 0.38, pitch: 1.24 });
  },
});
