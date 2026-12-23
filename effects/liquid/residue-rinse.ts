import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

function rinse(fx: Fx, calm: boolean) {
  const { radius, curl, washTime, stain, flow, bubbles } = fx.p as Record<'radius' | 'curl' | 'washTime' | 'stain' | 'flow' | 'bubbles', number>;
  const r = radius * Math.sqrt(fx.intensity);
  const phase = TAU * fx.rand.next();
  const spin = calm ? 0.14 : 1;
  const point = (a: number, d: number): Vec2 => [r * d * Math.cos(a), r * d * Math.sin(a)];
  const ground = { space: 'ground' } as const;

  // The thin end of each stain gets picked up before the broad end. Stretch
  // the same patch of pigment down the current instead of fading it in place.
  for (let i = 0; i < 3; i++) {
    const start = phase + i * TAU / 3 + fx.rand.next() * 0.22;
    const depth = 0.59 + fx.rand.next() * 0.15;
    const length = 0.85 + fx.rand.next() * 0.55;
    const dur = washTime * (0.86 + i * 0.065);
    const draw = (s: number, u: number, offset: number) => {
      const drag = smooth((u - 0.32 * (1 - s) - 0.06) / 0.62);
      const a = start + length * s + spin * curl * drag;
      const d = depth + 0.06 * Math.cos(s * 8 + i) - 0.09 * s + offset;
      return point(a, d * (1 - drag) + 0.025 * drag);
    };
    const mass = (u: number) => r * stain * (1 - smooth((u - 0.22) / 0.77));
    fx.ribbon({
      ...ground, name: 'pigment', dur, segments: 36,
      path: (s, u) => draw(s, u, 0), width: mass,
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.48) * (0.88 + 0.14 * Math.sin(s * 17 + i)),
      color: i === 1 ? ['secondary', 'primary', 'accent'] : ['secondary', 'accent', 'accent'],
    });
    fx.ribbon({
      ...ground, name: 'pigment', dur, segments: 18,
      path: (s, u) => draw(0.09 + s * 0.75, u, stain * 0.21),
      width: u => mass(u) * 0.21, taper: s => Math.sin(Math.PI * s), color: 'primary',
    });
    for (let j = 0; j < 3; j++) {
      const offset = j === 1 ? -0.19 : 0.11;
      const size = r * stain * (0.12 + fx.rand.next() * 0.16);
      fx.ribbon({
        ...ground, name: 'flecks', dur, segments: 5,
        path: (s, u) => draw(0.01 + j * 0.41 + s * 0.14, u, offset),
        width: u => size * (1 - smooth((u - 0.33) / 0.55)),
        taper: s => Math.sqrt(4 * s * (1 - s)), color: j === 1 ? 'accent' : 'secondary',
      });
    }
  }

  // Two fine banks enclose an unpainted channel: the scene shows through the rinse.
  for (let i = 0; i < 2; i++) {
    const at = 0.055 + i * 0.075;
    const dur = 1.43 - at;
    const end = (u: number) => smooth((u - 0.55) / 0.45);
    const current = (s: number, u: number, bank: number) => {
      const along = s * (0.16 + 0.84 * smooth(u / 0.43));
      const a = phase + Math.PI * i + spin * (3.8 * u + 1.1 * u * u) + curl * along;
      const d = (0.98 - 0.94 * along + bank * flow * Math.sin(Math.PI * along)) * (1 - end(u));
      return point(a, d);
    };
    const body = (u: number) => r * flow * smooth(u / 0.16) * (1 - end(u));
    fx.ribbon({
      ...ground, name: 'current', at, dur, segments: 54,
      path: (s, u) => current(s, u, 0), width: body,
      taper: s => Math.sin(Math.PI * Math.sqrt(s)), color: ['secondary', 'primary', 'primary', 'core'],
    });
    fx.ribbon({
      ...ground, name: 'reflections', at, dur, segments: 42,
      path: (s, u) => current(0.025 + 0.76 * s, u, 0.95), width: u => body(u) * 0.38,
      taper: s => Math.sin(Math.PI * s), color: ['primary', 'core', 'core'],
    });
    fx.ribbon({
      ...ground, name: 'reflections', at, dur, segments: 24,
      path: (s, u) => current(0.05 + 0.37 * s, u, -0.19), width: u => body(u) * 0.29,
      taper: s => Math.sin(Math.PI * s), color: 'core',
    });
  }

  fx.sprites({
    ...ground, name: 'bubbles', sprite: 'ring', count: bubbles * fx.intensity,
    at: 0.09, emit: 0.72, life: [0.48, 0.64], from: { shape: 'ring', r: 0.86 * r },
    speed: -1.36 * r, orbit: spin * curl,
    size: [0.035 * r, 0.084 * r], sizeOver: u => smooth(u / 0.21) * (1 - smooth((u - 0.46) / 0.54)),
    color: ['primary', 'core', 'primary'],
  });
  for (let i = 0; i < 2; i++) {
    fx.ribbon({
      ...ground, name: 'ripple', at: 1.19, dur: 0.49, segments: 28,
      path: (s, u) => point(phase + i * Math.PI + 2.96 * s, 0.04 + 0.39 * (1 - (1 - u) ** 3)),
      tail: u => smooth((u - 0.31) / 0.68),
      width: u => r * 0.076 * smooth(u / 0.19) * (1 - smooth((u - 0.28) / 0.68)),
      taper: s => Math.sin(Math.PI * s), color: ['primary', 'secondary', 'primary'],
    });
  }
  fx.sound('whoosh', { at: 0.08, volume: 0.4, pitch: 0.82 });
  fx.sound('pop', { at: 1.19, volume: 0.3, pitch: 1.32 });
}

export default defineEffect({
  id: 'liquid.residue-rinse',
  title: 'Residue rinse',
  category: 'liquid',
  use: 'Place at the drain or the centre of a stain to pull coloured residue into a clear swirling rinse.',
  find: {
    en: ['clear swirl flushes colored residue', 'rinse dye away', 'draining paint water', 'wash off a stain', 'cleansing whirlpool'],
    zh: ['清水旋涡冲走彩色残留', '冲洗颜料', '洗去污渍', '排水漩涡'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 1.72, extent: 1.78, extentMax: 2.42,
  kind: 'vortex', objects: [], elemental: true,
  params: {
    radius: { default: 1.6, min: 1, max: 2.15, about: 'Outer radius of the rinse in world units.' },
    curl: { default: 5.8, min: 3.9, max: 7.5, about: 'Angle in radians that a streak winds through on its way down.' },
    washTime: { default: 1.13, min: 0.78, max: 1.38, about: 'Seconds until the last patch of dye drains away.' },
    stain: { default: 0.32, min: 0.16, max: 0.45, about: 'Width of each pigment patch as a fraction of the radius.' },
    flow: { default: 0.115, min: 0.065, max: 0.18, about: 'Thickness and spacing of the two banks of water.' },
    bubbles: { default: 12, min: 5, max: 21, about: 'Number of air bubbles carried into the centre.' },
  },
  variants: {
    brushCup: { about: 'Thick violet paint trails linger in a small brush cup.', colors: ['#38cddd', '#462eb7', '#db388a'], params: { radius: 1.1, washTime: 1.35, stain: 0.44, flow: 0.08 } },
    quickFlush: { about: 'A strong foamy flush sweeps away a light stain in a hurry.', speed: 1.35, params: { flow: 0.17, washTime: 0.82, bubbles: 20, stain: 0.21 } },
    tidalPool: { about: 'A broad slow eddy rinses amber sand from a tidal pool.', speed: 0.77, colors: ['#57dec7', '#14579e', '#ed963f'], params: { radius: 2, curl: 4.15, bubbles: 7 } },
    cupSwirl: { about: 'Clear blue water swirls gently into a small cup with soft ripples and a light froth of bubbles.', speed: 0.85, colors: ['#8fe8ff', '#2a8fd8', '#d8fbff'], params: { radius: 1.15, curl: 7.2, washTime: 1, stain: 0.16, flow: 0.18, bubbles: 21 } },
    saltwaterTrickle: { about: 'Two thin pale threads of saltwater trickle slowly inward down the drain.', speed: 0.9, colors: ['#1fb8c9', '#6fe0ee', '#d2f7ff'], glow: 1.2, intensity: 1.2, stretch: [1, 0.55], parts: { pigment: { off: true }, flecks: { off: true } }, params: { radius: 1, curl: 3.9, washTime: 1.1, stain: 0.16, flow: 0.1, bubbles: 9 } },
    brushPaint: { about: 'Deep purple paint curls off a brush in thick violet streaks.', speed: 0.9, colors: ['#9800ff', '#6a1fb8', '#d18cff'], glow: 1.15, parts: { bubbles: { off: true }, ripple: { off: true } }, params: { radius: 1.35, curl: 7.5, washTime: 1.18, stain: 0.45, flow: 0.065, bubbles: 5 } },
  },
  build(fx) { rinse(fx, false); },
  reduced(fx) { rinse(fx, true); },
});
