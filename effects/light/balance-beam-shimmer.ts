import { defineEffect, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'light.balance-beam-shimmer',
  title: 'Trembling balance beam shimmer',
  category: 'light',
  use: 'Place at the midpoint of a gymnastics balance beam when a landing makes its edge quiver and catch the light.',
  find: {
    en: ['trembling balance beam shimmer', 'gymnastics beam wobble', 'shaking balance beam', 'quivering plank edge glint', 'unsteady footing'],
    zh: ['平衡木颤动闪光', '体操平衡木', '落地晃动', '木梁边缘微光'],
  },
  events: ['land', 'footstep'],
  timing: 'once', duration: 1.6, extent: 2.6, extentMax: 3.4,
  kind: 'pathpulse', objects: ['feet', 'beam', 'bindings'], elemental: true,
  params: {
    span: { default: 4.5, min: 3.2, max: 5.9, about: 'Length of the padded beam in units.' },
    width: { default: 0.36, min: 0.24, max: 0.5, about: 'Width of the walking surface in units.' },
    stance: { default: 0.64, min: 0.42, max: 0.88, about: 'Reach of each stabilising foot across the beam.' },
    tremor: { default: 0.18, min: 0.04, max: 0.32, about: 'Initial sideways deflection at the middle of the beam.' },
    frequency: { default: 4.6, min: 2.2, max: 6.2, about: 'Oscillations per second after the landing.' },
    streak: { default: 0.29, min: 0.14, max: 0.43, about: 'Fraction of the edge lit by the travelling reflection.' },
    glint: { default: 0.43, min: 0.26, max: 0.58, about: 'Reach of the pointed cross of light on the edge.' },
    chalk: { default: 15, min: 5, max: 30, about: 'Grains of chalk shaken loose at the landing.' },
  },
  variants: {
    practice: {
      about: 'A short low training beam with wide feet and a slow, slight wobble.',
      colors: ['#e8ac64', '#734641', '#ffdd91', '#fffde0'], params: { span: 3.3, width: 0.47, stance: 0.85, tremor: 0.06, frequency: 2.6, chalk: 6 },
    },
    nearMiss: {
      about: 'An off-centre landing sends a sharp shiver down a thin beam and scatters extra chalk.',
      colors: ['#ff7354', '#863059', '#ffb241', '#fff6cf'], params: { tremor: 0.31, frequency: 5.8, width: 0.27, glint: 0.45, chalk: 28 },
    },
    silverEdge: {
      about: 'A long, cool reflection glides across a competition beam without loose chalk.',
      colors: ['#87cfff', '#384980', '#a69bff', '#f3ffff'], params: { span: 5.6, streak: 0.42, glint: 0.38, tremor: 0.1 }, parts: { chalk: { off: true } }, speed: 0.82,
    },
  },
  build(fx) {
    const { span, width, stance, tremor, frequency, streak, glint, chalk } = fx.p as Record<
      'span' | 'width' | 'stance' | 'tremor' | 'frequency' | 'streak' | 'glint' | 'chalk', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.55, 0.55);
    const lean = fx.rand.range(0.17, 0.25);
    const strength = Math.sqrt(fx.intensity);
    const close = (u: number) => Math.min(1, Math.max(0, (0.93 - u) / 0.22));
    const plane = { space: 'ground', head: 1, tail: 0, taper: () => 1, glow: 0, alpha: close } as const;
    const beat = (u: number) => phase + TAU * u * fx.duration * (calm ? 1 : frequency);
    // Two nodes at the trestles. The short overhangs move against the middle of the beam.
    const point = (s: number, u: number, across: number): [number, number] => {
      const x = span * (s - 0.5);
      const flex = Math.cos((s - 0.5) * Math.PI / 0.76) * tremor * (calm ? 0.1 : 1)
        * Math.exp(-2.8 * u) * (Math.sin(beat(u)) + 0.22 * Math.sin(beat(u) * 1.7 + s * TAU));
      const y = across + flex;
      return [(x - lean * y) * close(u), (y + lean * x) * close(u)];
    };
    for (const anchor of [0.12, 0.88]) {
      fx.ribbon({ ...plane, name: 'feet', segments: 6, color: ['accent', 'secondary', 'secondary', 'accent'],
        path: (s, u) => point(anchor, u, (2 * s - 1) * stance), width: u => width * 0.58 * close(u),
        taper: s => 0.65 + 0.65 * Math.pow(2 * s - 1, 4) });
      for (const sign of [-1, 1]) {
        fx.ribbon({ ...plane, name: 'feet', segments: 2, color: 'secondary',
          path: (s, u) => point(anchor + (s - 0.5) * width / span, u, sign * stance), width: u => width * 0.32 * close(u) });
      }
    }
    fx.ribbon({ ...plane, name: 'beam', segments: 32, color: 'secondary',
      path: (s, u) => point(s, u, -0.12 * width), width: u => width * 1.26 * close(u) });
    fx.ribbon({ ...plane, name: 'beam', segments: 32, color: ['primary', 'accent', 'primary', 'primary', 'accent'],
      path: (s, u) => point(s, u, 0.09 * width), width: u => width * 0.8 * close(u) });
    for (const end of [0, 1]) {
      for (const inset of [0.025, 0.086]) {
        const cap = Math.abs(end - inset);
        fx.ribbon({ ...plane, name: 'bindings', segments: 3, color: inset < 0.05 ? 'secondary' : 'accent',
          path: (s, u) => point(cap, u, (s * 1.28 - 0.75) * width), width: u => span * (inset < 0.05 ? 0.05 : 0.023) * close(u) });
      }
    }
    fx.ribbon({ ...plane, name: 'edge', segments: 32, color: ['secondary', 'accent', 'secondary', 'accent', 'secondary'],
      path: (s, u) => point(s, u, -0.38 * width), width: u => width * 0.32 * close(u), glow: 0.1 });
    // The reflection and both sharp rays share a moving point on the same flexing edge.
    const travel = (u: number) => Math.min(1, Math.max(0, (u - 0.05) / 0.7));
    const centre = (u: number) => 0.5 - (calm ? 0.08 : 0.46 - streak / 2) * Math.cos(Math.PI * travel(u));
    const shine = (u: number) => strength * close(u) * (0.62 + 0.38 * Math.sin(Math.PI * travel(u)))
      * (1 + (calm ? 0 : 0.23) * Math.sin(beat(u) + 0.8));
    fx.ribbon({ ...plane, name: 'edge', segments: 20, color: ['primary', 'core', 'core', 'primary'], glow: 0.65,
      path: (s, u) => point(centre(u) + (s - 0.5) * streak, u, -0.38 * width),
      width: u => width * 0.49 * shine(u), taper: s => Math.sin(Math.PI * s) });
    for (const side of [false, true]) {
      fx.ribbon({ ...plane, name: 'glint', color: ['accent', 'core', 'core', 'accent'], segments: 12, glow: 0.78,
        path: (s, u) => {
          const r = glint * (2 * s - 1) * shine(u);
          return point(centre(u) + (side ? 0.74 : 0.18) * r / span, u, -0.38 * width + (side ? -0.13 : 1.3) * r);
        }, width: u => glint * 0.61 * shine(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 1.6 });
    }
    fx.field({ name: 'chalk', sprite: 'mote', count: chalk * fx.intensity, emit: 0.12, life: [0.28, 0.68],
      from3d: { shape: 'box', w: span * 0.31, h: 0.1, d: width * 0.78 }, dir: Math.PI / 2, spread: 2.45,
      speed: calm ? [0.55, 1.05] : [1.7, 3.35], drag: 1.2, gravity: 5.6, size: [0.045, 0.075],
      sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.26 });
    fx.sound('hit', { volume: 0.24, pitch: 1.3 });
  },
});
