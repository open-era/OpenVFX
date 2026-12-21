import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'ambient.breathing-descent', title: 'Breathing descent', category: 'ambient',
  use: 'Play at the start of a gentle fall to let a sleeping light take two slow breaths on its way down.',
  find: {
    en: ['slow breathing while floating down', 'descending breathing glow', 'inhale and exhale while drifting down', 'sleeping wisp', 'soft pulsing fall'],
    zh: ['缓缓飘落时呼吸', '下沉的呼吸光', '随呼吸起伏的光团', '沉睡光灵'],
  },
  events: ['spawn'], timing: 'once', duration: 8, elemental: true,
  extent: 2.25, center: [0, -1.35], extentMax: 3.25, kind: 'glow', objects: [],
  params: {
    distance: { default: 2.7, min: 1.5, max: 3.55, about: 'Distance the light sinks in still air.' },
    radius: { default: 0.94, min: 0.68, max: 1.16, about: 'Reach of the open folds of light.' },
    depth: { default: 0.47, min: 0.24, max: 0.62, about: 'Fraction of the open width lost on each exhale.' },
    inhale: { default: 0.41, min: 0.3, max: 0.62, about: 'Share of each breath spent drawing air in.' },
    sway: { default: 0.32, min: 0.06, max: 0.56, about: 'Sideways drift in still air.' },
    curl: { default: 0.46, min: 0.15, max: 0.78, about: 'How far the tips of the side folds curl back in.' },
    count: { default: 7, min: 4, max: 11, about: 'Number of small lights carried in the breath.' },
    thickness: { default: 0.15, min: 0.1, max: 0.22, about: 'Thickness of the folds relative to their reach.' },
  },
  variants: {
    lullaby: { about: 'A small lavender light with a shallow breath for drifting to sleep.', colors: ['#cbb4ff', '#6966ce', '#ffd3ed'], params: { radius: 0.74, depth: 0.27, distance: 1.8, count: 4 }, speed: 0.8 },
    deepBreath: { about: 'Wide sea-green folds open slowly for a deliberate calming breath.', colors: ['#46efcb', '#1864b8', '#b8ffe0'], params: { depth: 0.61, radius: 1.14, inhale: 0.58, thickness: 0.2, sway: 0.1 } },
    ember: { about: 'A warm light glides farther down with a loose crown of embers.', colors: ['#ff9248', '#db4051', '#ffe699'], params: { distance: 3.45, sway: 0.53, count: 11, curl: 0.2, thickness: 0.11 } },
  },
  build(fx) {
    const { distance, radius, depth, inhale, sway, curl, count, thickness } = fx.p as Record<
      'distance' | 'radius' | 'depth' | 'inhale' | 'sway' | 'curl' | 'count' | 'thickness', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.7, 0.7);
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const r = radius * Math.sqrt(fx.intensity);
    const envelope = (u: number) => ease.smooth(clamp01(u / 0.065)) * ease.smooth(clamp01((0.98 - u) / 0.13));
    const breath = (u: number) => {
      const t = 2 * u - Math.floor(2 * u);
      const wave = ease.smooth(t < inhale ? t / inhale : (1 - t) / (1 - inhale));
      return calm ? 0.3 + 0.4 * wave : wave;
    };
    const span = (u: number) => r * envelope(u) * (1 - depth * (1 - breath(u)));
    // A full breath checks the descent without ever reversing it. All folds share this centre.
    const origin = (u: number): Vec2 => {
      const fall = u + (calm ? 0 : 0.026) * Math.sin(2 * TAU * u);
      const drift = side * sway * (calm ? 0.18 : 1) * Math.sin(1.18 * TAU * u + phase) * Math.min(1, 6 * u);
      return [drift + fx.look.wind * 0.018 * u * u, -distance * fx.look.gravity * fall * (calm ? 0.66 : 1)];
    };
    if (!fx.look.solid) {
      fx.shape(glow, { name: 'aura', pos: origin, size: u => 1.52 * span(u), color: 'primary',
        alpha: u => 0.32 + 0.38 * breath(u), p: { power: 2.4 }, glow: 0.65 });
    }
    const closeFold = (u: number) => ease.smooth(clamp01((0.98 - u) / 0.06));
    for (const sign of [-1, 1]) {
      fx.ribbon({ name: 'folds', segments: 32, color: ['accent', 'secondary', 'primary'],
        head: closeFold, alpha: closeFold,
        path: (s, u) => {
          const [x, y] = origin(u);
          const w = span(u);
          const a = (s - 0.5) * (1.85 + curl);
          return [x + sign * w * (0.92 * Math.cos(a) - 0.29 * (1 - s) + (0.52 - curl * 0.6) * s * s),
            y + w * (0.85 * Math.sin(a) + 0.25 * s * s + 0.16 * breath(u))];
        },
        width: u => thickness * span(u) * (fx.look.theme.pixel > 0 ? 1.3 : 1),
        taper: s => Math.sin(Math.PI * s) ** 0.62, glow: 0.4 });
      fx.ribbon({ name: 'cuppedLight', segments: 24, color: ['secondary', 'primary', 'accent'],
        head: closeFold, alpha: closeFold,
        path: (s, u) => {
          const [x, y] = origin(u);
          const w = span(u);
          return [x + sign * w * (0.04 + 0.53 * Math.sin(s * 2.18)),
            y + w * (-0.69 + 0.94 * s * s + 0.24 * breath(u) * s)];
        }, width: u => span(u) * thickness * 1.32, taper: s => Math.sin(Math.PI * s), glow: 0.48 });
    }
    fx.shape(disc, { name: 'heart', pos: origin,
      size: [u => span(u) * 0.59, u => r * envelope(u) * (0.54 + 0.31 * breath(u))],
      color: 'primary', color2: 'secondary', p: { hole: -0.2, radius: 0.59, bloom: 0 }, glow: 0.36 });
    fx.shape(disc, { name: 'heart', pos: origin,
      size: u => span(u) * (0.27 + 0.13 * breath(u)), color: 'core', color2: 'accent',
      p: { hole: -0.2, radius: 0.59, bloom: 0 }, glow: 0.6 });
    const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < n; i++) {
      const a = TAU * (i + fx.rand.range(-0.26, 0.26)) / n;
      const reach = fx.rand.range(1.04, 1.32);
      const size = fx.rand.range(0.073, 0.115) * r;
      fx.shape(disc, { name: 'motes', color: i % 2 ? 'accent' : 'primary', color2: 'secondary',
        pos: u => {
          const [x, y] = origin(u);
          const angle = a + (calm ? 0 : 0.32) * Math.sin(TAU * u + phase);
          const d = r * envelope(u) * (reach - 0.23 * breath(u));
          return [x + d * Math.cos(angle), y + d * Math.sin(angle) * 0.91];
        }, size: u => size * envelope(u) * (1.1 + 0.44 * Math.cos(a + 2 * TAU * u)),
        p: { hole: -0.25, radius: 0.59, bloom: 0 }, glow: 0.58 });
    }
    fx.sound('hum', { volume: 0.1, pitch: 0.84 });
    fx.sound('hum', { at: fx.duration / 2, volume: 0.08, pitch: 0.76 });
  },
});
