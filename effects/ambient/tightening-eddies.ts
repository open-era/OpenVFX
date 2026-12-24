import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'radius' | 'spread' | 'turns' | 'pinch' | 'width' | 'count' | 'mist' | 'drift';

function eddies(fx: Fx<Param>) {
  const { radius, spread, turns, pinch, width, count, mist, drift } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const pace = calm ? 0.22 : 1;
  const warm = fx.recoloured('haze') ? 'secondary' : 'gold';
  const bank = fx.rand.next() * 0.18 - 0.09;
  // Successive pockets shear away from the same draft, alternating near and far.
  const pockets = [
    [-0.68, 0.21, -0.32, 1, 1, 0.04],
    [0.65, -0.28, 0.38, 0.83, -1, 0.28],
    [0.47, 0.76, -0.17, 0.51, 1, 0.58],
  ] as const;
  for (const [x, y, z, scale, hand, at] of pockets) {
    const cx = x * spread;
    const cy = y * spread + bank * hand;
    const reach = radius * scale;
    const phase = (hand > 0 ? -1.14 : 2.33) + (fx.rand.next() - 0.5) * 0.85;
    const dur = 2.38 - at * 0.55;
    const puff = mist * scale * (flat ? 0.53 : 1.35);
    // A low, continuous amber veil fills the gaps between the smaller wisps.
    if (!flat) {
      fx.sprites({
        name: 'haze', sprite: 'glow', at, count: count * 0.48 * scale * fx.intensity,
        emit: dur * 0.21, life: [dur * 0.55, dur * 0.75],
        from: { shape: 'disc', at: [cx, cy], r: reach * 0.68 },
        flight: { from3d: { shape: 'sphere', at: [cx, cy, z * spread], r: reach * 0.74 }, flowZ: 0.12 * pace },
        speed: 0.05 * pace, gravity: -0.14 * drift * pace, drag: 1.5,
        size: [puff * 1.1, puff * 1.85], sizeOver: keys([0, 0], [0.32, 1], [0.68, 0.85], [1, 0]),
        alpha: 0.16, glow: 0.38, color: [warm, warm, 'accent'],
      });
    }
    fx.sprites({
      name: 'haze', sprite: 'puff', at, count: count * scale * fx.intensity,
      emit: dur * 0.28, life: [dur * 0.41, dur * 0.68],
      from: { shape: 'disc', at: [cx, cy], r: reach * 0.89 },
      flight: { from3d: { shape: 'sphere', at: [cx, cy, z * spread], r: reach * 0.94 }, flowZ: 0.2 * pace },
      speed: [0.015 * pace, 0.11 * pace], drag: 1.35, gravity: -0.18 * drift * pace,
      wobble: { amp: reach * 0.17 * pace, freq: 0.52 },
      pull: { to: [cx, cy], over: u => pinch * u * u * pace },
      size: [puff * 0.45, puff], sizeOver: keys([0, 0], [0.34, 1], [0.65, 0.82], [1, 0]),
      rot: [0, TAU], spin: hand * pace, alpha: flat ? 0.44 : 0.21, glow: 0.26,
      color: fx.recoloured('haze') ? ['primary', 'primary', 'accent', 'secondary'] : ['gold', 'gold', 'gold', 'core'],
    });
    // The outer lip feeds the eye. The inner turn accelerates as its radius falls.
    const roll = (s: number, u: number, lip: number): [number, number] => {
      const t = calm ? 0.32 + 0.2 * u : u;
      const fold = t * t * (3 - 2 * t);
      const a = phase + hand * (TAU * s * (turns + 0.48 * fold) + 2.6 * fold + lip * 0.19);
      const r = reach * (1 - pinch * fold) * (1.03 - 0.96 * s + lip * 0.135);
      const bend = r * (1 + 0.085 * Math.sin(3 * a + phase));
      return [cx + bend * Math.cos(a) + hand * drift * (t - 0.45) * 0.23,
        cy + 0.85 * bend * Math.sin(a) + drift * (t - 0.42) * 0.39 + bank * Math.cos(a) * r];
    };
    const breathe = keys([0, 0], [0.19, 1], [0.43, 0.96], [0.72, 0.58], [0.96, 0], [1, 0]);
    const body = width * scale * k * (flat ? 1.53 : 1.28);
    fx.ribbon({
      name: 'eddies', at, dur, segments: 76, path: (s, u) => roll(s, u, 0),
      head: u => calm ? 1 : Math.min(1, 0.46 + 1.9 * u), tail: u => 0.54 * u ** 3,
      width: u => body * breathe(u), taper: s => Math.sin(Math.PI * s) ** 0.65 * (1.2 - 0.64 * s),
      color: fx.recoloured('eddies') ? ['secondary', 'primary', 'accent', 'core'] : ['accent', 'gold', 'gold', 'core'],
      alpha: flat ? 1 : 0.82, glow: 0.38,
    });
    fx.ribbon({
      name: 'crests', at: at + 0.07, dur: dur - 0.07, segments: 56,
      path: (s, u) => roll(s * 0.72, u, 1), head: 1, tail: u => 0.7 * u * u,
      width: u => body * 0.39 * breathe(u), taper: s => Math.sin(Math.PI * s),
      color: fx.recoloured('crests') ? ['primary', 'accent', 'secondary'] : ['gold', 'core', 'gold'],
      glow: 0.38, alpha: flat ? 1 : 0.64,
    });
  }
  fx.sound('rain', { volume: 0.09 * k, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.tightening-eddies', title: 'Tightening eddies in warm haze', category: 'ambient',
  use: 'Place in a pocket of heated air as loose wisps gather into three tight curls and disperse.',
  find: {
    en: ['tightening eddies in warm haze', 'contracting vapor spirals', 'swirling golden mist', 'hot air curls'],
    zh: ['暖雾中收紧的涡流', '热气漩涡', '金色薄雾', '旋转收拢的蒸汽'],
  },
  kind: 'vortex', objects: [], events: ['charge.release'], elemental: true,
  timing: 'once', duration: 2.7, extent: 2.08, extentMax: 2.82,
  params: {
    radius: { default: 0.89, min: 0.64, max: 1.1, about: 'Outer radius of the largest loose curl.' },
    spread: { default: 1, min: 0.78, max: 1.38, about: 'Separation of the three pockets of warm air.' },
    turns: { default: 1.29, min: 0.92, max: 1.68, about: 'Initial winding of the vapour around each eye.' },
    pinch: { default: 0.67, min: 0.36, max: 0.83, about: 'Fraction of the radius drawn into the eye.' },
    width: { default: 0.18, min: 0.11, max: 0.24, about: 'Thickness of the folded vapour.' },
    count: { default: 28, min: 12, max: 48, about: 'Number of puffs around the largest curl.' },
    mist: { default: 0.38, min: 0.21, max: 0.54, about: 'Size of the individual clouds of haze.' },
    drift: { default: 1, min: 0.4, max: 1.55, about: 'Travel of each pocket in the warm draft.' },
  },
  variants: {
    furnace: { about: 'A dense copper draft pulls sharply inward over a hot vent.', colors: ['#ff923a', '#bc4323', '#ffdc79'],
      speed: 1.28, params: { pinch: 0.82, turns: 1.6, count: 44, mist: 0.49 } },
    morningMist: { about: 'Wide pale curls hang in cool morning air.', colors: ['#a0d7ee', '#6987b5', '#fff4d7'],
      speed: 0.73, params: { spread: 1.3, turns: 1, pinch: 0.41, drift: 0.5 } },
    incense: { about: 'Thin, closely spaced threads of smoke twist in a narrow draft.',
      params: { width: 0.12, spread: 0.79, radius: 0.67, count: 13, drift: 1.5 }, parts: { crests: { off: true } } },
    brownWash: { about: 'Broad brown clouds drift loosely across neon-lit air like a slow warm wash.',
      colors: ['#9c6636', '#5e3a1f', '#e0b07a'], speed: 0.72, glow: 0.8,
      params: { radius: 1.08, spread: 1.36, turns: 0.94, pinch: 0.36, width: 0.24, count: 42, mist: 0.54, drift: 0.55 },
      parts: { eddies: { off: true }, crests: { off: true } } },
  },
  build: eddies, reduced: eddies,
});
