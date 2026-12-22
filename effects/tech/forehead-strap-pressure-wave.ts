import { defineEffect } from '../../core/index.ts';

// In space the strap wraps a brow: a cylinder of radius BROW_RADIUS (temples at x = ±1)
// whose front bows toward the viewer (+z) and whose sides recede toward the temples.
const BROW_RADIUS = 1.24;
const BROW_ARC = 1.08;
const BROW_CENTER = 0.70;
const wrapZ = (x: number, k: number, span: number): number => {
  const a = BROW_ARC * Math.max(-1, Math.min(1, x));
  return k * span * (BROW_RADIUS * Math.cos(a) - BROW_CENTER);
};

export default defineEffect({
  id: 'tech.forehead-strap-pressure-wave',
  title: 'Forehead strap pressure wave',
  category: 'tech',
  use: 'Place at the middle of the brow when a headset tightens and pressure runs out to both temples.',
  find: {
    en: ['forehead strap pressure wave', 'headband tightening', 'headset squeeze', 'pressure pulse across the brow', 'temple compression'],
    zh: ['额带压力波', '头带收紧', '额头受压', '太阳穴脉冲', '头戴设备压迫感'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1, extent: 1.65, extentMax: 2.2,
  kind: 'pathpulse', objects: ['brow', 'strap', 'clasp'],
  params: {
    span: { default: 1.04, min: 0.8, max: 1.33, about: 'Half the distance between the temples.' },
    thickness: { default: 0.32, min: 0.21, max: 0.45, about: 'Width of the elastic webbing at the forehead.' },
    curve: { default: 0.24, min: 0.12, max: 0.37, about: 'Rise of the strap as it wraps back around the temples.' },
    squeeze: { default: 0.14, min: 0.05, max: 0.23, about: 'Depth of the moving dent beneath the pressure crest.' },
    travel: { default: 0.46, min: 0.33, max: 0.56, about: 'Seconds for pressure to cross from the clasp to each temple.' },
    reach: { default: 0.43, min: 0.23, max: 0.68, about: 'Distance the pressure ripples carry beyond the temples.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of curved pressure fronts escaping on each side.' },
  },
  variants: {
    snug: { about: 'A narrow band gives one short, shallow squeeze for a fit check.', params: { thickness: 0.21, squeeze: 0.055, reach: 0.24, count: 1, travel: 0.34 } },
    vise: { about: 'A thick restraint bites deep and releases three wide pulses.', params: { thickness: 0.44, squeeze: 0.23, reach: 0.65, count: 3, travel: 0.54 }, colors: ['#fa7849', '#9a2145', '#ffcd53'] },
    phantom: { about: 'A cool pressure trace runs across an existing helmet without drawing the headband.', objects: false, colors: ['#147ecb', '#6140d7', '#1ebbb9'], params: { curve: 0.35, count: 3, thickness: 0.43, reach: 0.58 } },
    hydraulic: { about: 'A thick steel arm flexes under a deep travelling dent with three fluid ripples, for a pressure wave running down a hydraulic cylinder.', colors: ['#6fb6d0', '#1c5670', '#ffb347'], parts: { brow: { off: true }, clasp: { off: true } }, params: { span: 1.12, thickness: 0.45, curve: 0.12, squeeze: 0.2, travel: 0.56, reach: 0.52, count: 3 }, glow: 0.85 },
  },
  reduced(fx) {
    const { span, thickness, curve, reach } = fx.p as Record<'span' | 'thickness' | 'curve' | 'reach', number>;
    const k = Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(-0.055, 0.055);
    const weight = (u: number) => Math.sin(Math.PI * u) ** 1.4;
    fx.ribbon({ name: 'brow', dur: 0.91, head: 1, tail: 0, segments: 44,
      path: s => {
        const a = (s - 0.5) * 3.98;
        const x = 0.94 * Math.sin(a);
        return [k * span * x, k * (0.98 * Math.cos(a) + tilt * x), k * span * (0.12 * Math.cos(a) - 0.03)];
      }, width: u => k * 0.095 * weight(u), taper: s => Math.sin(Math.PI * s) ** 0.32, color: 'secondary' });
    fx.ribbon({ name: 'strap', dur: 0.91, head: 1, tail: 0, segments: 32,
      path: s => {
        const x = 2 * s - 1;
        return [k * span * x, k * (tilt * x + curve * x * x), wrapZ(x, k, span)];
      }, width: u => k * thickness * weight(u), color: ['secondary', 'primary', 'secondary'] });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'compression', dur: 0.91, head: 1, tail: 0, segments: 18,
        path: s => {
          const x = side * (span + 0.38 * reach * Math.sin(Math.PI * s)) / span;
          return [side * k * (span + 0.38 * reach * Math.sin(Math.PI * s)),
            k * (curve + tilt * side + (s - 0.5) * (thickness + 0.36)), wrapZ(x, k, span) + k * span * 0.08];
        },
        width: u => 0.12 * k * weight(u), taper: s => Math.sin(Math.PI * s), color: 'accent' });
    }
    fx.sound('hit', { at: 0.09, volume: 0.36 });
  },
  build(fx) {
    const { span, thickness, curve, squeeze, travel, reach, count } = fx.p as Record<'span' | 'thickness' | 'curve' | 'squeeze' | 'travel' | 'reach' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(-0.055, 0.055);
    const sat = (x: number) => Math.max(0, Math.min(1, x));
    const ease = (x: number) => 1 - (1 - sat(x)) ** 2;
    const hold = (t: number) => ease(t / 0.12) * (1 - ease((t - 0.63) / 0.31));
    const front = (t: number) => sat((t - 0.09) / travel);
    const dent = (x: number, t: number) => {
      const z = (Math.abs(x) - front(t)) / 0.23;
      return squeeze * Math.exp(-z * z) * ease(t / 0.12) * (1 - ease((t - travel - 0.09) / 0.18));
    };
    const height = (x: number, t: number) => tilt * x + curve * x * x - dent(x, t);
    const point = (x: number, y: number, z: number): [number, number, number] => [k * span * x, k * y, z];

    // Leave the face open: just the crown, temples and a pair of tensed brows.
    fx.ribbon({ name: 'brow', dur: 0.94, head: t => 1 - 0.5 * ease((t - 0.69) / 0.17),
      tail: t => 0.5 * ease((t - 0.69) / 0.17), segments: 44,
      path: (s, t) => {
        const a = (s - 0.5) * 3.98;
        const x = 0.94 * Math.sin(a);
        return point(x, 0.98 * Math.cos(a) + tilt * x - 0.06 * dent(x, t),
          k * span * (0.12 * Math.cos(a) - 0.03));
      }, width: t => 0.095 * k * hold(t), taper: s => Math.sin(Math.PI * s) ** 0.32, color: ['secondary', 'primary', 'secondary'] });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'brow', dur: 0.94, head: 1, tail: 0, segments: 14,
        path: (s, t) => {
          const x = side * (0.13 + s * 0.66);
          return point(x, -0.27 - thickness * 0.5 + tilt * x + 0.12 * Math.sin(s * 2.6) - 0.54 * dent(x, t),
            wrapZ(x, k, span) - k * span * 0.07);
        }, width: t => 0.095 * k * hold(t), taper: s => (1 - s ** 2) * (0.72 + 0.28 * Math.sin(Math.PI * s)), color: 'secondary' });
    }
    // The raised seam and webbing share the same travelling deformation.
    for (const edge of [0, -1, 1]) {
      fx.ribbon({ name: 'strap', dur: 0.94, head: 1, tail: 0, segments: 56,
        path: (s, t) => {
          const x = 2 * s - 1;
          return point(x, height(x, t) + edge * thickness * 0.39 * (1 - 0.27 * x * x) * hold(t),
            wrapZ(x, k, span) + k * span * (edge ? -0.012 : 0.036));
        }, width: t => thickness * k * (edge ? 0.115 : 1) * hold(t),
        taper: s => 1 - 0.27 * (2 * s - 1) ** 2, color: edge ? 'primary' : 'secondary' });
    }
    for (const inset of [false, true]) {
      fx.ribbon({ name: 'clasp', dur: 0.94, head: 1, tail: 0, segments: 12,
        path: (s, t) => {
          const x = (s - 0.5) * (inset ? 0.18 : 0.4) * hold(t);
          const dome = 1 - (2 * s - 1) ** 2;
          return point(x, height(x, t), wrapZ(x, k, span)
            + k * span * ((inset ? 0.075 : 0.045) + (inset ? 0.035 : 0.03) * dome * hold(t)));
        }, width: t => k * thickness * (inset ? 0.34 : 1.29) * hold(t),
        taper: s => 1 - 0.28 * (2 * s - 1) ** 6, color: inset ? 'core' : 'accent', glow: inset ? 0.45 : 0 });
    }
    for (const side of [-1, 1]) {
      // Two bowed bars squeeze the webbing; a wider echo peels away into the air.
      for (const echo of [0, 1]) {
        const at = 0.085 + 0.084 * echo;
        const dur = travel + 0.085;
        fx.ribbon({ name: 'compression', at, dur, head: 1, tail: 0, segments: 18,
          path: (s, u) => {
            const t = at + dur * u;
            const h = 2 * s - 1;
            const x = side * (u * 1.06 + 0.105 * (1 - h * h));
            return point(x, height(x, t) + h * (thickness * 0.57 + 0.16) * Math.sin(Math.PI * u) ** 0.36,
              wrapZ(x, k, span) + k * span * ((echo ? 0.15 + 0.20 * u : 0.07) - 0.05 * h * h));
          }, width: u => (echo ? 0.09 : 0.165) * k * Math.sin(Math.PI * u) ** 0.62,
          taper: s => Math.sin(Math.PI * s) ** 0.55, color: echo ? 'primary' : ['accent', 'core', 'accent'], glow: 0.42 });
      }
      for (let i = 0; i < Math.round(count); ++i) {
        const at = 0.08 + 0.72 * travel + 0.09 * i;
        const dur = 0.93 - at;
        const arc = fx.rand.range(0.93, 1.07);
        fx.ribbon({ name: 'ripples', at, dur, head: 1, tail: 0, segments: 22,
          path: (s, u) => {
            const a = (s - 0.5) * 2.34;
            const r = reach * (1 - 0.14 * i) * ease(u);
            const x = side * (0.91 + (r + 0.11) * Math.cos(a) / span - 0.11 / span);
            return point(x, curve * 0.8 + tilt * side + arc * (0.18 + r) * Math.sin(a),
              wrapZ(x, k, span) + k * span * (0.22 + 0.14 * Math.cos(a)) * ease(u));
          }, width: u => k * 0.145 * (1 - 0.15 * i) * ease(u / 0.2) * (1 - u * u),
          taper: s => Math.sin(Math.PI * s) ** 0.55, color: i === 1 ? 'primary' : 'accent', glow: 0.32 });
      }
    }
    fx.feel({ shake: 0.055 });
    fx.sound('hit', { at: 0.09, volume: 0.36 });
  },
});
