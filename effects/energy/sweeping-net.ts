import { defineEffect, fall } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

export default defineEffect({
  id: 'energy.sweeping-net',
  title: 'Glowing net sweep',
  category: 'energy',
  use: 'Play at the caster’s hand to sweep a luminous capture net from left to right over a group of targets.',
  find: {
    en: ['glowing net sweeping wide arc', 'swing a light net', 'energy dragnet', 'sweeping capture mesh', 'magic cast net'],
    zh: ['发光的网大幅扫过', '弧形光网', '魔法捕网', '能量网横扫'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.16, extent: 3.35, extentMax: 4.65, center: [0, 0.6],
  elemental: true, kind: 'cord', objects: [],
  params: {
    radius: { default: 2.85, min: 2, max: 3.65, about: 'Reach of the weighted outer cord in units.' },
    arc: { default: 2.65, min: 1.65, max: 3.2, about: 'Angle swept by the net in radians.' },
    spread: { default: 1.48, min: 1.05, max: 1.85, about: 'Angle between the open sides in radians.' },
    count: { default: 7, min: 5, max: 10, about: 'Number of spaces between ties along the outer cord.' },
    thread: { default: 0.052, min: 0.035, max: 0.076, about: 'Width of each luminous strand in units.' },
    bow: { default: 0.26, min: 0.08, max: 0.46, about: 'How far the belly of the net trails its weights in radians.' },
    swing: { default: 0.72, min: 0.55, max: 0.84, about: 'Fraction of the play spent swinging before the catch.' },
    wake: { default: 0.25, min: 0.1, max: 0.42, about: 'How much of the swing the corner trails remember.' },
  },
  variants: {
    snare: { about: 'A small, fast trap with stout golden cords for catching a single target.',
      colors: ['#ffb931', '#fa5539', '#fff685'], speed: 1.35, params: { radius: 2.1, spread: 1.1, count: 5, thread: 0.07, arc: 1.85 } },
    trawl: { about: 'A slow turquoise dragnet with a deep pocket that sweeps a whole crowd.',
      colors: ['#38ffd9', '#257aff', '#ccff82'], speed: 0.8, params: { radius: 3.45, spread: 1.8, bow: 0.42, swing: 0.83, count: 9 } },
    silk: { about: 'Fine violet silk leaves long streaks behind a quick backhand cast.',
      colors: ['#d297ff', '#8055f7', '#ff85ca'], mirror: true, params: { thread: 0.036, count: 10, wake: 0.4, swing: 0.6 } },
    flashCatch: { about: 'A small, tight net snaps shut and flashes around one caught tool.',
      colors: ['#9eeaff', '#2f8fff', '#ffc93a'], scale: 0.78, speed: 1.55, intensity: 1.3, glow: 1.5,
      params: { radius: 2.05, arc: 1.65, spread: 1.05, count: 7, thread: 0.06, bow: 0.08, swing: 0.55, wake: 0.1 },
      parts: { wake: { off: true }, weights: { size: 1.35, glow: 1.4 }, glints: { size: 1.7, glow: 1.8 }, sparks: { size: 1.35, glow: 1.4 } } },
  },
  build(fx) {
    const { radius, arc, spread, count, thread, bow, swing, wake } = fx.p as Record<
      'radius' | 'arc' | 'spread' | 'count' | 'thread' | 'bow' | 'swing' | 'wake', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const n = Math.round(count);
    const rows = 4;
    const k = Math.sqrt(fx.intensity);
    const reach = radius * k;
    const gauge = thread * k * (fx.look.theme.pixel > 0 ? 1.5 : 1.36);
    const ribbon = { dur: fx.duration, head: (u: number) => smooth((0.95 - u) / 0.065) };
    const sweep = arc * (calm ? 0.23 : 1);
    const close = Math.max(0.7, swing);
    const open = (u: number) => smooth(u / 0.18) * smooth((0.96 - u) / (0.96 - close));
    const weight = (u: number) => smooth(u / 0.11) * smooth((0.95 - u) / (0.95 - close));

    // Map a rectangular piece of knotted mesh onto a fan. Its loose centre lags
    // behind the taut edges, then draws level as the leading weights stop.
    const net = (x: number, y: number, u: number): [number, number] => {
      const t = smooth(u / swing);
      const lift = open(u);
      const tension = Math.sin(Math.PI * y);
      const belly = bow * tension * (0.25 + 0.75 * Math.sin(Math.PI * t));
      const ripple = 0.032 * Math.sin(phase + 7 * x - 9 * u) * tension;
      const a = sweep * (t - 0.5) + spread * (x - 0.5) * (0.28 + 0.72 * lift) - belly + ripple;
      const scallop = 0.045 * y * y * Math.sin(Math.PI * n * x) ** 2;
      const r = reach * (0.32 + 0.68 * y - scallop) * (calm ? 1 : 0.6 + 0.4 * lift);
      return [r * Math.sin(a), r * Math.cos(a)];
    };

    // The lines behind the cast are the actual paths of the trailing ties.
    for (const y of [0.25, 0.75, 1]) {
      fx.ribbon({ name: 'wake', ...ribbon, segments: 24,
        path: (s, u) => net(0, y, u - (1 - s) * Math.min(Math.max(0, u - 0.18), wake * (calm ? 0.4 : 1))),
        width: u => gauge * (y === 1 ? 1.9 : 1) * smooth((u - 0.18) / 0.11) * smooth((swing + 0.1 - u) / 0.18),
        taper: s => s ** 0.8, color: ['secondary', 'primary', 'core'], glow: 0.8 });
    }

    // Clip the two families of diagonals at the same four hems, so every
    // strand ends exactly on a tie even when the mesh count changes.
    for (const sign of [-1, 1]) {
      for (let i = 1 - rows; i < n; i++) {
        const bottom = Math.max(0, -i);
        const top = Math.min(rows, n - i);
        fx.ribbon({ name: 'mesh', ...ribbon, segments: 2 * (top - bottom),
          path: (s, u) => {
            const y = bottom + (top - bottom) * s;
            const x = (i + y) / n;
            return net(sign > 0 ? x : 1 - x, y / rows, u);
          },
          width: u => gauge * 1.55 * weight(u), glow: 0.72,
          color: sign > 0 ? ['secondary', 'primary', 'core'] : ['secondary', 'accent', 'primary'] });
      }
    }
    for (const side of [0, 1]) {
      fx.ribbon({ name: 'rim', ...ribbon, segments: n * 6,
        path: (s, u) => net(s, side, u), width: u => gauge * (side ? 2 : 1.4) * weight(u),
        color: ['secondary', 'primary', 'accent'], glow: 0.85 });
      fx.ribbon({ name: 'rim', ...ribbon, segments: 18,
        path: (s, u) => net(side, s, u), width: u => gauge * (side ? 2.3 : 1.5) * weight(u),
        color: ['secondary', 'accent', 'core'], glow: 0.88 });
    }
    for (let i = 0; i <= n; i++) {
      const x = i / n;
      const corner = i === 0 || i === n;
      const size = gauge * (corner ? 3.8 : 2.2);
      fx.shape(disc, { name: 'weights', dur: fx.duration, pos: u => net(x, 1, u),
        size: u => 1.55 * size * weight(u), color: corner ? 'accent' : 'core', color2: 'primary',
        p: { radius: 0.45, hole: -0.1, bloom: 0.35 }, glow: 0.82 });
      if (corner) {
        fx.shape(burst, { name: 'glints', dur: fx.duration, pos: u => net(x, 1, u), rot: phase + x,
          size: u => size * weight(u) * (0.9 + 1.6 * smooth(1 - Math.abs(u - (x ? swing : 0.2)) / 0.16)),
          color: 'core', color2: 'accent', p: { spikes: 4, inner: 0.19, sharp: 2.5 }, glow: 1 });
      }
    }
    const catchAt = swing * fx.duration;
    fx.sprites({ name: 'sparks', at: catchAt, count: 10 * fx.intensity, sprite: 'spark',
      from: { shape: 'point', at: net(1, 1, swing) }, dir: -sweep / 2 - spread / 2, spread: 2.4,
      speed: [1, 3.4], drag: 4, gravity: 3, life: [0.09, Math.min(0.28, fx.duration - catchAt - 0.02)],
      size: [0.05, 0.085], aspect: [1.4, 2.7], sizeOver: fall(0.1), color: ['core', 'accent', 'secondary'], glow: 0.9 });
    fx.sound('hit', { at: catchAt, volume: 0.45 });
    fx.feel({ at: catchAt, shake: 0.07 });
  },
});
