import { clamp01, defineEffect, type Fx } from '../../core/index.ts';

type Params = 'radius' | 'depth' | 'count' | 'width' | 'lip' | 'spacing' | 'turn' | 'echo';
const tau = Math.PI * 2;

function build(fx: Fx<Params>) {
  const { radius, depth, count, width, lip, spacing, turn, echo } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const R = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, tau);
  const skew = calm ? 0 : fx.rand.range(0.035, 0.075);
  const n = calm ? 1 : Math.round(count);
  const run = fx.duration * 0.88;
  const travel = run - (n - 1) * spacing;
  const ground = { space: 'ground', head: 1, tail: 0, glow: 0 } as const;
  const full = () => 1;
  const bowlTime = fx.duration * 0.94;
  const envelope = (u: number) => Math.min(1, u * 12, (1 - u) * 6.6);

  // The front wall falls away below the waterline, leaving the surface open for the waves.
  fx.ribbon({ ...ground, name: 'bowl', segments: 28, dur: bowlTime,
    path: s => {
      const arc = Math.sin(Math.PI * s);
      return [R * Math.cos(Math.PI * s) * (1 - 0.17 * arc), -R * (depth + 0.31) * arc ** 0.88];
    },
    width: u => R * lip * 1.23 * envelope(u), taper: s => 0.38 + 0.62 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'secondary', 'accent', 'secondary'] });
  fx.ribbon({ ...ground, name: 'bowl', segments: 52, dur: bowlTime,
    path: s => [R * Math.cos(tau * s), R * depth * Math.sin(tau * s)],
    width: u => R * lip * envelope(u), taper: full,
    color: ['secondary', 'primary', 'accent', 'secondary', 'primary', 'secondary'] });
  for (const a of [0.34, 2.06, 3.65, 5.41]) {
    fx.ribbon({ ...ground, name: 'bowl', dur: bowlTime, segments: 6,
      path: s => [R * Math.cos(a + s * 0.53), R * depth * Math.sin(a + s * 0.53)],
      width: u => R * lip * 0.48 * envelope(u), taper: s => Math.sin(Math.PI * s), color: 'core' });
  }

  // Fold each ray's travel at its wall contact. The near side returns first,
  // while later crests are still travelling out through the reflected one.
  for (let i = n - 1; i >= 0; i--) {
    const at = spacing * i;
    const strength = 1 / (1 + 0.17 * i);
    const reach = (a: number, u: number) => {
      const hit = turn - skew * Math.cos(a - phase);
      const f = u < hit ? u / hit : (1 - u) / (1 - hit);
      const r = calm ? 0.57 + f * 0.34 : 0.025 + 0.975 * f;
      return R * (1 - lip * 0.46) * r;
    };
    const wave = (a: number, u: number) => {
      const r = reach(a, u);
      return [r * Math.cos(a), r * depth * Math.sin(a)] as const;
    };
    const weight = (u: number) => R * width * strength * Math.min(1, 15 * u, (1 - u) * 6)
      * (1 + (echo - 1) * clamp01((u - turn + 0.05) / 0.14));
    fx.ribbon({ ...ground, name: 'ripples', at, dur: travel, segments: 44,
      path: (s, u) => wave(tau * s, u), width: weight,
      taper: s => 0.78 + 0.22 * Math.cos(3 * tau * s + phase + i),
      color: ['primary', 'accent', 'primary', 'secondary', 'primary'], glow: 0.26 });
    for (let j = 0; j < 3; j++) {
      const start = phase + j * tau / 3 + i * 0.32;
      const arc = fx.rand.range(0.55, 1.38);
      fx.ribbon({ ...ground, name: 'highlights', at, dur: travel, segments: 8,
        path: (s, u) => wave(start + s * arc, u), width: u => weight(u) * 0.68,
        taper: s => Math.sin(Math.PI * s) ** 0.6, color: 'core', glow: 0.55 });
    }
  }

  // Short curls of light mark the first wave running up the lip.
  for (let i = 0; i < 6; i++) {
    const a = phase + i * tau / 6;
    const hit = travel * (turn - skew * Math.cos(a - phase));
    fx.ribbon({ ...ground, name: 'rimCatch', at: hit - 0.085, dur: 0.29, segments: 7,
      path: (s, u) => {
        const angle = a + (s - 0.5) * (0.3 + 0.63 * u);
        const r = R * (1 - lip * 0.25);
        return [r * Math.cos(angle), r * depth * Math.sin(angle)];
      },
      width: u => R * width * (calm ? 0.6 : 1.42) * Math.sin(Math.PI * u),
      taper: s => Math.sin(Math.PI * s), color: ['accent', 'core', 'accent'], glow: 0.52 });
  }
  // A short dimple as the returning crests meet, not another outgoing ring.
  if (!calm) {
    fx.ribbon({ ...ground, name: 'highlights', at: travel - 0.105, dur: run - travel + 0.24, segments: 32,
      path: (s, u) => {
        const a = tau * s + phase;
        const r = R * width * (0.42 + 0.36 * Math.sin(Math.PI * u * n) ** 2);
        return [r * Math.cos(a), depth * r * Math.sin(a)];
      },
      width: u => R * width * 0.86 * Math.sin(Math.PI * u), taper: full,
      color: ['primary', 'core', 'accent', 'primary'], glow: 0.34 });
  }
  fx.sound('hit', { volume: 0.17, pitch: 1.45 });
  fx.sound('hit', { at: travel * turn, volume: 0.11 * echo, pitch: 1.12 });
}

export default defineEffect({
  id: 'water.bowl-ripple-rebound', title: 'Ripples bouncing off a bowl rim', category: 'water',
  use: 'Center on a disturbed bowl of water to show ripples reflecting from the lip and meeting again in the middle.',
  find: {
    en: ['ripples bouncing off bowl rim', 'reflected water ripples', 'waves returning from a basin edge', 'inward water rings'],
    zh: ['水波碰到碗边后反弹', '碗中涟漪', '水盆边缘反射波', '向内收拢的水波'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.2, extent: 2.2, extentMax: 3.2,
  kind: 'rings', objects: ['bowl'], elemental: true,
  params: {
    radius: { default: 1.9, min: 1.25, max: 2.6, about: 'Waterline radius in units.' },
    depth: { default: 0.57, min: 0.38, max: 0.81, about: 'Front to back depth relative to the bowl width.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of crests in the wave train.' },
    width: { default: 0.092, min: 0.06, max: 0.12, about: 'Thickness of the leading crest in bowl radii.' },
    lip: { default: 0.082, min: 0.048, max: 0.13, about: 'Thickness of the bowl rim relative to the radius.' },
    spacing: { default: 0.17, min: 0.12, max: 0.24, about: 'Seconds between successive crests leaving the center.' },
    turn: { default: 0.44, min: 0.34, max: 0.58, about: 'Share of each round trip spent travelling outward.' },
    echo: { default: 0.87, min: 0.65, max: 1.2, about: 'Strength of each reflected crest compared to its outgoing wave.' },
  },
  variants: {
    teacup: { about: 'Two quick ripples cross a small, thick-rimmed cup.', params: { radius: 1.28, lip: 0.125, count: 2 }, speed: 1.35 },
    stillPool: { about: 'Slow fine crests reflect from a wide pool seen from above.', params: { radius: 2.3, depth: 0.8, width: 0.061, spacing: 0.23 }, speed: 0.75 },
    resonant: { about: 'Four strong crests cross in a shallow bowl with a pronounced echo.', params: { depth: 0.44, count: 4, echo: 1.17, spacing: 0.2, turn: 0.37 } },
  },
  build, reduced: build,
});
