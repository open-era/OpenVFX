import { defineEffect, fall } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { balancePlume } from '../../shapes/balance-plume.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.feather-balance', title: 'Feather tipping glowing scales', category: 'light',
  use: 'Place the foot of the scales at a judgment or choice point when a single drifting feather decides the outcome.',
  find: {
    en: ['glowing scales tilt under feather', 'feather lands on balance pan', 'weighing a feather', 'scales of judgment', 'plume tips luminous scales'],
    zh: ['羽毛落在发光天平上', '羽毛压低秤盘', '审判天平', '羽毛称重'],
  },
  events: ['ui.confirm', 'reward.big'], timing: 'once', duration: 2.4,
  center: [0, 1.52], extent: 2.28, extentMax: 2.72, elemental: true,
  kind: 'glow', objects: ['pedestal', 'beam', 'pans'],
  params: {
    span: { default: 1.27, min: 0.99, max: 1.48, about: 'Distance from the pivot to either hook.' },
    pan: { default: 0.54, min: 0.43, max: 0.65, about: 'Radius of the suspended dishes.' },
    plume: { default: 0.65, min: 0.49, max: 0.78, about: 'Half-length of the feather including its quill.' },
    tilt: { default: 0.32, min: 0.17, max: 0.39, about: 'Angle in radians of the loaded balance.' },
    landing: { default: 1.04, min: 0.74, max: 1.26, about: 'Seconds until the feather touches down.' },
    drift: { default: 0.36, min: 0.12, max: 0.5, about: 'Sideways travel as the feather rocks through the air.' },
    sparks: { default: 14, min: 4, max: 30, about: 'Number of glints thrown out on contact.' },
  },
  variants: {
    verdict: { about: 'A large scarlet quill tips a brass beam sharply in a decisive ruling.', colors: ['#ffb338', '#aa4921', '#ff405c', '#fff3bd'], params: { tilt: 0.39, landing: 0.76, plume: 0.77, sparks: 28 } },
    whisper: { about: 'A small silver plume alights on narrow blue scales with barely a tremor.', colors: ['#8dd2ff', '#5652be', '#b6fff3'], speed: 0.8, params: { pan: 0.44, span: 1.04, tilt: 0.17, drift: 0.16, plume: 0.5, sparks: 5 } },
    oracle: { about: 'Wide violet bowls receive a slowly swaying green feather in a shower of sparks.', colors: ['#a257fb', '#5732ab', '#55ffaf'], params: { span: 1.47, pan: 0.64, landing: 1.23, drift: 0.5, sparks: 25 } },
  },
  build(fx) {
    const { span, pan, plume, tilt, landing, drift, sparks } = fx.p as Record<'span' | 'pan' | 'plume' | 'tilt' | 'landing' | 'drift' | 'sparks', number>;
    const dur = fx.duration, calm = fx.reduced, solid = fx.look.solid > 0;
    const phase = fx.rand.range(-0.6, 0.6), bend = fx.rand.range(0.12, 0.23);
    const k = Math.sqrt(fx.intensity), pivot = 1.88, chain = 0.96;
    const open = (u: number) => smooth(u / 0.095) * smooth((0.97 - u) / 0.22);
    const elapsed = (u: number) => Math.max(0, u * dur - landing);
    const flight = (u: number) => Math.min(1, u * dur / landing);
    const angle = (u: number) => {
      const t = elapsed(u);
      return tilt * (calm ? 0.65 * smooth(t / 0.46) : 1 - Math.exp(-6.6 * t) * (Math.cos(12 * t) + 0.55 * Math.sin(12 * t)));
    };
    const hookX = (u: number) => span * Math.cos(angle(u));
    const hookY = (side: number, u: number) => pivot - side * span * Math.sin(angle(u));
    const dishY = (side: number, u: number) => hookY(side, u) - chain;
    const pulse = (u: number) => Math.sin(Math.min(Math.PI, elapsed(u) * 7));
    const thick = (w: number) => (u: number) => w * open(u);
    const full = () => 1;

    // The base lies on the host's floor; the upright mechanism pivots above its centre.
    fx.shape(ring, { name: 'radiance', space: 'ground', dur, size: [u => (0.94 + 0.27 * pulse(u)) * open(u), u => (0.3 + 0.105 * pulse(u)) * open(u)],
      color: 'primary', color2: 'accent', p: { radius: 0.6, width: 0.06, bloom: 0.15 }, glow: 0.7 });
    fx.shape(disc, { name: 'pedestal', space: 'ground', dur, size: [thick(0.65), thick(0.19)], color: 'secondary', color2: 'primary', p: { hole: -0.1, radius: 0.63, bloom: 0.12 } });
    fx.ribbon({ name: 'pedestal', dur, alpha: open, path: s => [0, 0.03 + s * (pivot + 0.25)], width: thick(0.12),
      taper: s => 0.7 + 4.9 * (1 - s) ** 9 + 0.55 * s ** 6, segments: 24, color: ['primary', 'secondary', 'primary'] });
    fx.ribbon({ name: 'pedestal', dur, alpha: open, path: s => [-0.021, 0.12 + s * (pivot - 0.13)], width: thick(0.032),
      taper: full, color: 'core', glow: 0.45, segments: 2 });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'beam', dur, alpha: open, path: (s, u) => [side * s * hookX(u), pivot + s * (hookY(side, u) - pivot) + 0.095 * Math.sin(Math.PI * s)],
        width: thick(0.14), taper: s => 1.28 - 0.59 * Math.sin(Math.PI * s), segments: 16, color: ['accent', 'primary', 'core'], glow: 0.36 });
      fx.ribbon({ name: 'beam', dur, alpha: open, path: (s, u) => [side * hookX(u) + 0.075 * Math.cos(s * 2 * Math.PI), hookY(side, u) + 0.075 * Math.sin(s * 2 * Math.PI)],
        width: thick(0.04), taper: full, segments: 16, color: ['primary', 'core', 'primary'] });
      fx.ribbon({ name: 'pans', dur, alpha: open, path: (s, u) => [side * hookX(u) + (2 * s - 1) * pan * 0.95, hookY(side, u) - chain * Math.abs(2 * s - 1)],
        width: thick(0.056), taper: full, segments: 6, color: ['primary', 'accent', 'primary', 'accent', 'primary'], glow: 0.24 });
      fx.shape(disc, { name: 'pans', dur, pos: u => [side * hookX(u), dishY(side, u)], size: [thick(pan * 1.39), thick(pan * 0.29)],
        color: 'secondary', color2: 'primary', p: { radius: 0.73, hole: -0.1, bloom: 0.25 } });
      fx.ribbon({ name: 'pans', dur, alpha: open, path: (s, u) => [side * hookX(u) + pan * (2 * s - 1), dishY(side, u) - 0.23 * pan * Math.sin(Math.PI * s)],
        width: thick(0.15), taper: s => Math.sin(Math.PI * s) ** 0.68, color: ['secondary', 'primary', 'secondary'], segments: 20 });
    }
    fx.shape(disc, { name: 'beam', dur, pos: [0, pivot], size: thick(0.3), color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.63, bloom: 0.12 } });
    fx.shape(ring, { name: 'beam', dur, pos: [0, pivot], size: thick(0.29), color: 'accent', color2: 'core', p: { radius: 0.56, width: 0.13, bloom: 0.12 } });
    fx.shape(disc, { name: 'beam', dur, pos: [0, pivot], size: u => (0.11 + 0.064 * pulse(u)) * open(u), color: 'core', p: { hole: -0.1, radius: 0.63, bloom: 0.12 }, glow: 0.7 });

    // The quill rides the pan's coordinate frame so restyling wind affects only loose sparks.
    const rock = (u: number) => Math.sin(phase + flight(u) * 8.4) * (1 - flight(u)) * (calm ? 0.12 : 1);
    const place = (u: number): [number, number] => [
      hookX(u) + drift * (rock(u) - 0.52 * (1 - flight(u))),
      dishY(1, u) + plume * (0.32 + 0.8 * bend) + (calm ? 0.56 : 1.92) * (1 - flight(u)) + drift * rock(u) * 0.35,
    ];
    if (!solid) {
      fx.shape(glow, { name: 'radiance', dur, pos: place, size: u => plume * (1.12 + pulse(u) * 0.5) * open(u),
        color: 'accent', alpha: u => (0.26 + 0.4 * pulse(u)) * open(u), glow: 1 });
    }
    fx.shape(balancePlume, { name: 'feather', dur, pos: place, size: thick(plume), rot: u => 0.48 + 0.71 * rock(u) - 0.14 * pulse(u),
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.12, p: { bend, roll: u => 1 - Math.abs(rock(u)) * 0.43 } });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'radiance', dur, alpha: open, path: (s, u) => [side * hookX(u) + pan * (2 * s - 1), dishY(side, u) - pan * 0.11 * Math.sin(Math.PI * s)],
        width: u => open(u) * (0.054 + (side === 1 ? 0.06 * pulse(u) : 0)), taper: full, segments: 16,
        color: ['primary', 'core', 'accent'], glow: 0.82 });
    }
    fx.field({ name: 'glints', at: landing, from3d: { shape: 'sphere', at: [span, pivot - chain + 0.05, 0], r: 0.18 },
      sprite: 'spark', count: Math.round(sparks * fx.intensity), life: [0.36, 0.64], speed: [1.1, calm ? 1.35 : 2.85], drag: 2.35, dragZ: 1.35,
      gravity: 1.9, size: [0.048 * k, 0.083 * k], sizeOver: fall(0.09), color: ['core', 'accent', 'primary'], glow: 0.8 });
    fx.sound('sparkle', { at: landing, pitch: 1.14, volume: 0.48 });
    fx.sound('coin', { at: landing + 0.24, pitch: 0.78, volume: 0.24 });
  },
});
