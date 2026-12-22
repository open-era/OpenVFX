import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { slackFlag } from '../../shapes/wind-flag-goes-limp.ts';

type Controls = 'length' | 'hoist' | 'flutter' | 'frequency' | 'folds' | 'lull' | 'gather' | 'poleWidth';

function build(fx: Fx<Controls>) {
  const { length, hoist, flutter, frequency, folds, lull, gather, poleWidth } = fx.p as Record<Controls, number>;
  const phase = fx.rand.next() * TAU;
  const crest = 3.65;
  const scale = (u: number) => ease.smooth(clamp01((0.99 - u) / 0.13));
  const settle = (u: number) => ease.smooth(clamp01((u - lull) / (fx.reduced ? 0.35 : 0.26)));
  const load = Math.min(1, Math.sqrt(Math.abs(fx.look.gravity)));
  const breeze = Math.tanh(fx.look.wind / 32);
  const angle = (u: number) => {
    const landing = (u - lull - 0.26) * 32;
    const sway = fx.reduced || landing < 0 ? 0 : 0.055 * Math.sin(landing) * Math.exp(-landing * 0.55);
    return load * (settle(u) * (1.536 - 0.24 * Math.max(0, breeze)) + sway);
  };
  const wave = (u: number) => phase + TAU * frequency * fx.duration * (fx.reduced ? 0.35 : 1) * Math.min(u, lull + 0.29);
  const amplitude = flutter * Math.sqrt(fx.intensity) * (fx.reduced ? 0.24 : 1) * (1 + 0.22 * breeze);
  const flat = fx.look.solid > 0;
  const position = (x: number, y: number, z = 0) => (u: number): Vec3 => [x * scale(u), y * scale(u), z * scale(u)];
  const pole = (s: number, u: number): Vec3 => [0, s * (crest + 0.16) * scale(u), 0];
  const finialR = 0.9 * poleWidth;
  const poleLathe = {
    kind: 'lathe' as const, segments: 14,
    profile: [
      [poleWidth * 0.58, 0], [poleWidth * 0.48, crest + 0.12],
      [finialR, crest + 0.18], [finialR * 0.72, crest + 0.18 + finialR * 0.7],
      [0, crest + 0.18 + finialR],
    ] as const,
  };
  fx.mesh({
    name: 'pole', geometry: poleLathe, pos: [0, 0, 0], size: scale,
    alpha: u => flat ? (scale(u) > 0.05 ? 1 : 0) : 0.85 * scale(u),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.48, emissive: 0.1,
    fallback: 'none',
  });
  fx.ribbon({ name: 'pole', taper: () => 1, alpha: u => flat ? (scale(u) > 0.05 ? 1 : 0) : scale(u), path: pole, width: u => poleWidth * scale(u), color: ['secondary', 'primary', 'secondary'], glow: 0 });
  fx.ribbon({ name: 'pole', taper: () => 1, alpha: u => flat ? (scale(u) > 0.05 ? 1 : 0) : scale(u), path: (s, u) => [-0.25 * poleWidth * scale(u), pole(s, u)[1], 0.36 * poleWidth * scale(u)],
    width: u => 0.24 * poleWidth * scale(u), color: 'core', glow: 0 });
  fx.shape(disc, { name: 'pole', facing: 'upright', pos: position(0, crest + 0.18, 0.12 * poleWidth), size: u => 1.32 * poleWidth * scale(u),
    color: 'accent', color2: 'core', glow: 0, p: { hole: -0.1, bloom: 0 } });

  const rippleAt = (u: number) => amplitude * (1 - settle(u));
  const surface = {
    facing: 'upright' as const,
    pos: position(1.4 + poleWidth * 0.36, crest - 1.45, 0), size: (u: number) => 2.15 * scale(u), glow: 0,
    p: { length, hoist, folds, gather, phase: wave, angle, ripple: rippleAt },
  };
  fx.shape(slackFlag, { ...surface, name: 'cloth', color: 'primary', color2: 'secondary', color3: 'core' });
  fx.shape(slackFlag, { ...surface, pos: position(1.4 + poleWidth * 0.36, crest - 1.45, 0.03), name: 'braid', color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...surface.p, trim: 1 } });

  // Match slackFlag's exact curve and add travelling 3D Z-billows that settle into hanging pleats when the wind drops.
  const waveShape = (x: number, u: number) => {
    const t = clamp01(x / length);
    const a = TAU * folds * t - wave(u);
    return rippleAt(u) * t * (Math.sin(a) + 0.29 * Math.sin(1.9 * a + 0.7) + 0.35);
  };
  const flagPoint = (t: number, v: number, u: number): Vec3 => {
    const ang = angle(u);
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const start = hoist * s;
    const along = t * length + v * start * (1 - 0.52 * s);
    const arc = 1 - Math.exp(-3 * Math.max(along, 0) / hoist);
    const top = waveShape(along, u) - hoist * gather * s * arc * (1 + 0.09 * Math.sin(5 * along));
    const bot = hoist * c + lerp(waveShape(along, u), waveShape(Math.max(0, along - start), u), 0.42);
    const across = lerp(top, bot, v);
    const xyX = c * along - s * across;
    const xyY = s * along + c * across;
    const sc = scale(u);
    const a = TAU * folds * t - wave(u);
    const pleat = 14 * v + 1.4 * t;
    const zBillow = (0.44 * t * (1 - 0.58 * s) + 0.16 * s * Math.sin(pleat) * Math.min(1, t * 2))
      * Math.sin(a + 0.45 * v);
    return [(poleWidth * 0.36 + xyX) * sc, (crest - xyY) * sc, zBillow * sc];
  };
  for (const v of [0.32, 0.68]) {
    fx.ribbon({
      name: 'cloth', segments: 29, head: 1, tail: 0, taper: () => 1,
      path: (s, u) => flagPoint(s * 0.96, v, u),
      width: u => Math.max(0.012, 0.055 * scale(u)),
      alpha: u => flat ? (scale(u) > 0.05 ? 1 : 0) : 0.34 * scale(u),
      color: ['secondary', 'primary', 'secondary'], glow: 0,
    });
  }
  for (const v of [0.115, 0.885]) {
    fx.ribbon({
      name: 'braid', segments: 29, head: 1, tail: 0, taper: () => 1,
      path: (s, u) => flagPoint(s * 0.96, v, u),
      width: u => Math.max(0.012, 0.052 * scale(u)),
      alpha: u => flat ? (scale(u) > 0.05 ? 1 : 0) : 0.68 * scale(u),
      color: ['accent', 'accent', 'accent'], glow: 0,
    });
  }
  for (const y of [crest - 0.055, crest - hoist + 0.055]) {
    fx.ribbon({ name: 'ties', taper: () => 1, alpha: u => flat ? (scale(u) > 0.05 ? 1 : 0) : scale(u),
      path: (s, u) => [(s - 0.4) * 2.1 * poleWidth * scale(u), y * scale(u), 0.55 * poleWidth * Math.sin(s * Math.PI) * scale(u)],
      width: u => 0.82 * poleWidth * scale(u), color: ['accent', 'core', 'accent'], glow: 0 });
  }
  fx.sound('whoosh', { volume: 0.19, pitch: 0.86 });
  fx.sound('whoosh', { at: lull * fx.duration, volume: 0.11, pitch: 0.62 });
}

export default defineEffect({
  id: 'wind.flag-goes-limp', title: 'Flag goes limp', category: 'wind',
  use: 'Place the foot of the pole at a windswept outpost as the last gust dies and the flag falls slack.',
  find: {
    en: ['flag fluttering then going limp', 'wind dies down', 'flag droops against pole', 'banner falls slack', 'becalmed flag'],
    zh: ['旗帜飘动后垂下', '风停旗落', '旗子无力下垂', '风息旗帜垂在杆边'],
  },
  events: ['game.over'], timing: 'once', duration: 3.2, kind: 'strips', objects: ['pole', 'ties'],
  center: [1.23, 1.98], extent: 2.24, extentMax: 2.48,
  params: {
    length: { default: 2.6, min: 1.65, max: 2.78, about: 'Reach of the free edge in a full breeze.' },
    hoist: { default: 1.22, min: 0.82, max: 1.38, about: 'Height of cloth held by the two ties.' },
    flutter: { default: 0.2, min: 0.08, max: 0.29, about: 'Depth of the travelling ripple at the free edge.' },
    frequency: { default: 2.05, min: 0.85, max: 3.1, about: 'Number of waves passing a tie each second.' },
    folds: { default: 1.32, min: 0.7, max: 2.1, about: 'Number of billows along the extended flag.' },
    lull: { default: 0.36, min: 0.21, max: 0.48, about: 'Fraction of the play before the wind cuts out.' },
    gather: { default: 0.4, min: 0.23, max: 0.54, about: 'Width of the hanging folds relative to the hoist.' },
    poleWidth: { default: 0.105, min: 0.075, max: 0.16, about: 'Thickness of the staff, finial and ties.' },
  },
  variants: {
    signal: { about: 'A short bright signal flag snaps twice and drops early.', colors: ['#ef4531', '#891b37', '#ffda6e'], params: { length: 1.72, frequency: 3, lull: 0.23 } },
    silk: { about: 'A narrow silk streamer rides a long gust before gathering in fine folds.', params: { hoist: 0.84, folds: 1.95, gather: 0.27, lull: 0.47 }, colors: ['#33cdbd', '#13417d', '#f8efd5'] },
    canvas: { about: 'A broad plain canvas standard sags in a single heavy fold.', params: { hoist: 1.38, flutter: 0.09, folds: 0.72, frequency: 0.92, gather: 0.53, poleWidth: 0.15 }, parts: { braid: { off: true } } },
  },
  build, reduced: build,
});
