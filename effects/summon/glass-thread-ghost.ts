import { defineEffect } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

// One half of the spun edge, from the crown past the sleeve to the last fold.
const edge: [number, number][] = [
  [0, 1.22], [0.33, 1.15], [0.58, 0.92], [0.68, 0.6], [0.71, 0.27],
  [0.85, 0.08], [1.14, 0.13], [1.08, -0.15], [0.91, -0.34], [0.75, -0.37],
  [0.8, -0.77], [0.93, -1.04], [0.66, -0.99], [0.43, -0.8], [0.24, -1.1], [0, -1.23],
];

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function spline(a: number, b: number, c: number, d: number, t: number) {
  return b + 0.5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b-c) + d-a)));
}

function contour(s: number): [number, number] {
  const last = edge.length - 1;
  const index = s * last;
  const i = Math.min(last - 1, Math.floor(index));
  const [x0, y0] = edge[Math.max(0, i - 1)]!;
  const [x1, y1] = edge[i]!;
  const [x2, y2] = edge[i + 1]!;
  const [x3, y3] = edge[Math.min(last, i + 2)]!;
  return [spline(x0, x1, x2, x3, index - i), spline(y0, y1, y2, y3, index - i)];
}

export default defineEffect({
  id: 'summon.glass-thread-ghost', title: 'Glass thread ghost', category: 'summon',
  use: 'Place at the centre of an apparition to trace a hollow ghost in glinting strands of spun glass.',
  find: {
    en: ['glinting glass threads ghost outline', 'spun glass apparition', 'sparkling ghost silhouette', 'crystal filament spirit'],
    zh: ['闪光玻璃丝勾勒幽灵轮廓', '水晶丝幽灵', '闪亮的鬼影', '玻璃纤维幻灵'],
  },
  events: ['spawn.enemy'], timing: 'once', duration: 2.4, extent: 1.65, extentMax: 2.25,
  kind: 'trace', objects: ['eyes'], elemental: true,
  params: {
    radius: { default: 1, min: 0.68, max: 1.28, about: 'Size of the floating silhouette and its reflections.' },
    breadth: { default: 1, min: 0.77, max: 1.16, about: 'Width of the hood and outstretched sleeves.' },
    width: { default: 0.066, min: 0.042, max: 0.095, about: 'Thickness of the main glass filament.' },
    spacing: { default: 0.1, min: 0.065, max: 0.16, about: 'Separation of the woven companion strands.' },
    weave: { default: 0.32, min: 0.19, max: 0.46, about: 'Fraction of the play spent tracing the rim.' },
    drift: { default: 0.13, min: 0.035, max: 0.22, about: 'Sideways sway of the trailing folds.' },
    count: { default: 6, min: 3, max: 10, about: 'Number of specular stars along the glass.' },
    glint: { default: 0.2, min: 0.12, max: 0.28, about: 'Reach of the four points of each glint.' },
    gaze: { default: 1, min: 0.65, max: 1.35, about: 'Size of the two floating eye lights.' },
  },
  variants: {
    frost: { about: 'A broad frost spirit spun from thick, widely separated strands.', hue: -32, params: { breadth: 1.15, width: 0.09, spacing: 0.155, count: 9 } },
    wisp: { about: 'A small, narrow spirit that flickers into view and slips away.', speed: 1.38, params: { radius: 0.72, breadth: 0.8, weave: 0.2, count: 3, drift: 0.21 } },
    hollow: { about: 'An eyeless phantom with slow golden glints for a haunted room.', parts: { eyes: { off: true } }, hue: 158, speed: 0.72, params: { weave: 0.44, glint: 0.27, count: 4 } },
  },
  build(fx) {
    const { radius, breadth, width, spacing, weave, drift, count, glint, gaze } = fx.p as Record<
      'radius' | 'breadth' | 'width' | 'spacing' | 'weave' | 'drift' | 'count' | 'glint' | 'gaze', number>;
    const k = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const stroke = k * width * (flat ? 1.85 : 1.35);
    const phase = fx.rand.next() * 2 * Math.PI;
    const motion = fx.reduced ? 0.14 : 1;
    const dur = fx.duration;
    const bob = (u: number) => motion * 0.075 * Math.sin(phase + 5.8*u);
    const reach = (u: number, delay: number) => smooth((u - delay) / weave) * smooth((0.97 - u - delay) / 0.26);
    const strength = (u: number) => smooth(u / 0.085) * smooth((0.97 - u) / 0.14);
    function point(side: number, s: number, u: number, strand: number): [number, number, number] {
      const [x, y] = contour(s);
      const wave = phase + 7*u + y*3.6;
      const skirt = smooth((0.4 - y) * 0.8);
      const join = smooth(Math.min(s, 1 - s) / 0.095);
      const split = strand * spacing * (0.68 + 0.55 * join * Math.cos(16*s + 5*u*motion));
      const lean = drift * motion * skirt * Math.sin(wave);
      // Gently recessed hood, forward-reaching sleeves, billowing skirt pleats, and braided companion threads in depth.
      const hood = -0.18 * smooth(x / 0.58) * smooth((y + 0.1) / 0.72);
      const sleeve = 0.34 * smooth((x - 0.68) / 0.36) * smooth((0.36 - Math.abs(y + 0.08)) / 0.36);
      const billow = skirt * (0.22 * join * Math.sin(s * 10) + drift * 1.15 * motion * Math.cos(wave));
      const braid = strand * spacing * 1.4 * join * Math.sin(16*s + 5*u*motion);
      return [k * (side * x * breadth * (1 + split) + lean),
        k * (y * (1 + split) + bob(u) + side*x*skirt*motion*0.09*Math.cos(wave)),
        k * (hood + sleeve + billow + braid)];
    }

    for (const side of [-1, 1]) {
      const path = (s: number, u: number) => point(side, s, u, 0);
      const head = (u: number) => reach(u, 0);
      const taper = (s: number) => 0.88 + 0.12 * Math.cos(s * 25);
      if (!flat) fx.ribbon({ name: 'rim', dur, path, head, tail: 0, taper, segments: 45,
        width: u => stroke * 3.3 * strength(u), color: 'secondary', glow: 0.72, alpha: 0.25 });
      for (const strand of [-1, 1]) {
        const delay = strand < 0 ? 0.065 : 0.033;
        fx.ribbon({ name: 'threads', dur, segments: 45, path: (s, u) => point(side, s, u, strand),
          head: u => reach(u, delay), tail: 0, taper,
          width: u => stroke * (flat ? 0.58 : 0.45) * strength(u),
          color: strand < 0 ? ['accent', 'secondary', 'accent'] : ['secondary', 'primary', 'secondary'], glow: 0.48 });
      }
      fx.ribbon({ name: 'rim', dur, path, head, tail: 0, taper, segments: 45,
        width: u => stroke * strength(u), color: ['primary', 'accent', 'primary', 'secondary', 'primary'], glow: 0.36 });
      fx.ribbon({ name: 'silvering', dur, path, head, tail: 0, segments: 45,
        taper: s => 0.58 + 0.42 * Math.sin(39*s + side), width: u => stroke * 0.55 * strength(u),
        color: ['core', 'primary', 'core', 'accent', 'core'], glow: 0.85 });

      const open = (u: number) => gaze * k * smooth((u - 0.42*weave) / 0.12) * smooth((0.84 - u) / 0.14);
      const pos = (u: number): [number, number, number] => [side * breadth * k * 0.225, k * (0.47 + bob(u)), 0.22 * k];
      fx.shape(disc, { name: 'eyes', facing: 'upright', dur, pos, size: [u => 0.17*open(u), u => 0.29*open(u)],
        rot: -side * 0.11, color: 'accent', color2: 'primary', p: { hole: -0.1, radius: 0.59, bloom: 0 }, glow: 0.46 });
      fx.shape(disc, { name: 'eyes', facing: 'upright', dur, pos, size: [u => 0.078*open(u), u => 0.19*open(u)],
        rot: -side * 0.11, color: 'core', color2: 'primary', p: { hole: -0.1, radius: 0.56, bloom: 0 }, glow: 0.88 });
    }

    // Reflections stay on the actual strand even while the hem is moving.
    const stars = Math.round(count);
    for (let i = 0; i < stars; i++) {
      const side = i % 2 ? 1 : -1;
      const s = 0.06 + 0.84 * (Math.floor(i / 2) + 0.24 + 0.5*fx.rand.next()) / Math.ceil(stars / 2);
      const peak = 0.24 + 0.46 * (i + 0.35*fx.rand.next()) / (stars - 0.5);
      const angle = (fx.rand.next() - 0.5) * 0.52;
      const span = flat ? 0.2 : 0.3;
      const timing = { at: (peak - span/2) * dur, dur: span * dur };
      const age = (t: number) => peak + (t - 0.5) * span;
      const along = (t: number) => s + 0.052 * motion * Math.sin((age(t) - peak) * 8);
      const pos = (t: number) => point(side, along(t), age(t), 0);
      const size = (t: number) => k * glint * smooth((reach(age(t), 0) - along(t)) / 0.08) *
        1.16 * Math.sin(Math.PI * t) ** (fx.reduced ? 1 : 1.6);
      if (flat) fx.shape(burst, { name: 'glints', facing: 'camera', ...timing, pos, size: [u => 1.07*size(u), u => 1.54*size(u)], rot: angle,
        color: 'secondary', color2: 'accent', p: { spikes: 4, inner: 0.29, sharp: 2.4, jitter: 0, radius: 0.8 } });
      fx.shape(burst, { name: 'glints', facing: 'camera', ...timing, pos, size: [u => 0.92*size(u), u => 1.34*size(u)], rot: angle,
        color: 'core', color2: 'accent', glow: 0.86, p: { spikes: 4, inner: 0.25, sharp: 2.4, jitter: 0, radius: 0.8 } });
    }
    fx.sound('sparkle', { at: 0.08, volume: 0.36, pitch: 1.26 });
    fx.sound('sparkle', { at: weave * dur, volume: 0.24, pitch: 1.58 });
  },
});
