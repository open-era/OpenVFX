import { defineEffect, ease, TAU } from '../../core/index.ts';
import { flexBottle } from '../../shapes/bottle-glass-flex-ripple.ts';

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function smooth(t: number) {
  return ease.smooth(Math.min(1, Math.max(0, t)));
}

export default defineEffect({
  id: 'impact.bottle-glass-flex-ripple',
  title: 'Bottle glass flex ripple',
  category: 'impact',
  use: 'Centre on an empty bottle when an impact sends a flexing wave up its glass walls without breaking it.',
  find: {
    en: ['bottle glass flex ripple', 'glass bottle wall bends', 'elastic bottle wobble', 'ripple up the sides of a vial', 'glass bulges then springs back'],
    zh: ['玻璃瓶壁波动', '瓶身弹性变形', '玻璃瓶受击回弹', '瓶壁涟漪向上传递'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.65, extent: 2, extentMax: 2.55,
  kind: 'deform', objects: ['glass', 'reflections'], elemental: true,
  params: {
    radius: { default: 2, min: 1.45, max: 2.55, about: 'Half-height of the drawing in world units.' },
    breadth: { default: 0.42, min: 0.31, max: 0.56, about: 'Belly radius relative to the drawing half-height.' },
    neck: { default: 0.145, min: 0.105, max: 0.205, about: 'Half-width of the neck below the rolled lip.' },
    depth: { default: 0.135, min: 0.055, max: 0.19, about: 'How far the crest pushes the walls outward.' },
    span: { default: 0.68, min: 0.42, max: 0.98, about: 'Distance between folds along the bottle.' },
    travel: { default: 0.54, min: 0.36, max: 0.68, about: 'Fraction of the play the wave takes to reach the shoulder.' },
    bevel: { default: 0.045, min: 0.028, max: 0.068, about: 'Glass thickness at the rim and the moving ridge.' },
    shine: { default: 1, min: 0.52, max: 1.6, about: 'Width of the reflected streaks in the glass.' },
  },
  variants: {
    perfume: { about: 'A wide rose flacon ripples in one slow, deep swell.',
      colors: ['#ff86a9', '#633478', '#ffc885'], params: { breadth: 0.55, neck: 0.11, depth: 0.18, travel: 0.66, span: 0.95 } },
    tonic: { about: 'A narrow green medicine vial gives a quick, tight shiver.',
      colors: ['#4aeab1', '#106e71', '#cfff80'], params: { breadth: 0.315, radius: 1.52, span: 0.45, travel: 0.38, bevel: 0.034 } },
    heavyGlass: { about: 'A thick amber bottle resists the hit with a shallow roll and broad reflections.',
      colors: ['#ffb035', '#803315', '#ffe690'], params: { neck: 0.2, depth: 0.066, shine: 1.51, bevel: 0.066, radius: 2.38 } },
  },
  build(fx) {
    const { radius, breadth, neck, depth, span, travel, bevel, shine } = fx.p as Record<
      'radius' | 'breadth' | 'neck' | 'depth' | 'span' | 'travel' | 'bevel' | 'shine', number>;
    const calm = fx.reduced;
    const bias = fx.rand.range(-0.38, 0.38);
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * (0.7 + 0.3 * smooth(u / 0.09)) * (1 - smooth((u - 0.72) / 0.25));
    const progress = (u: number) => Math.max(0, Math.min(1, (u - 0.06) / travel));
    const p = {
      breadth, neck, bias, bevel, shine, span: calm ? span * 1.18 : span, depth: calm ? depth * 0.36 : depth,
      front: (u: number) => {
        const t = progress(u);
        return calm ? -0.29 + 0.22 * smooth(t) : -0.69 + 1.1 * t * (1.24 - 0.24 * t);
      },
      strength: (u: number) => smooth(progress(u) / 0.16) * (1 - smooth((progress(u) - 0.72) / 0.28)),
    };
    const soft = fx.look.edge > 0.2;
    const bottleR = (yUv: number, u: number): number => {
      const shoulder = smoothstep(0.16, 0.56, yUv);
      const body = breadth + (neck - breadth) * shoulder;
      const wave = (yUv - p.front(u)) / p.span;
      const env = Math.exp(-4.8 * wave * wave) * p.strength(u);
      const fold = Math.cos(TAU * wave) * env;
      const freeWall = smoothstep(-0.84, -0.60, yUv) * (1 - smoothstep(0.23, 0.56, yUv));
      return Math.max(0.05, body + p.depth * fold * freeWall);
    };
    const wallAt = (yUv: number, u: number) => {
      const shoulder = smoothstep(0.16, 0.56, yUv);
      const wave = (yUv - p.front(u)) / p.span;
      const env = Math.exp(-4.8 * wave * wave) * p.strength(u);
      const freeWall = smoothstep(-0.84, -0.60, yUv) * (1 - smoothstep(0.23, 0.56, yUv));
      return { r: bottleR(yUv, u), freeWall, shift: p.depth * Math.cos(TAU * wave) * env * freeWall * bias * (1 - 0.1 * shoulder) };
    };
    const ring = (name: string, yUv: number | ((u: number) => number), rad: (u: number) => number, xShift: (u: number) => number, widthK: number, colors: readonly [string, string, string], alpha: (u: number) => number, glow: number, tiltY: number, segs: number) => {
      fx.ribbon({
        name, dur: fx.duration, segments: segs,
        path: (s, u) => {
          const sc = size(u);
          const y0 = typeof yUv === 'function' ? yUv(u) : yUv;
          const r = rad(u) * sc;
          const ang = s * TAU;
          return [xShift(u) * sc + Math.cos(ang) * r, y0 * sc - Math.sin(ang) * r * tiltY, Math.sin(ang) * r];
        },
        width: u => Math.max(0.01, bevel * widthK * size(u)),
        taper: () => 1,
        color: colors as ['primary', 'secondary', 'accent'],
        alpha,
        glow,
      });
    };
    const zero = () => 0;
    fx.shape(flexBottle, { name: 'glass', pos: [0, 0, 0], facing: 'upright', size, dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, pass: 0 } });
    // 3D rolled lip mouth ring and heavy heel foot ring.
    ring('glass', 0.80, () => neck + 0.042, zero, 0.9, ['secondary', 'primary', 'accent'], u => size(u) > 0.04 ? (soft ? 0.72 : 1) : 0, soft ? 0.25 : 0, 0.08, 18);
    ring('glass', -0.81, () => breadth - 0.03, zero, 0.95, ['secondary', 'primary', 'accent'], u => size(u) > 0.04 ? (soft ? 0.65 : 1) : 0, soft ? 0.2 : 0, 0.05, 20);
    // Front and back YZ meridian profiles flexing outward in Z in lockstep with the shader cross-section.
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'glass', dur: fx.duration, segments: 20,
        path: (s, u) => {
          const sc = size(u);
          const yUv = -0.80 + 1.60 * s;
          const { r, shift } = wallAt(yUv, u);
          return [shift * sc, yUv * sc, side * r * sc];
        },
        width: u => Math.max(0.01, bevel * 0.95 * size(u)),
        taper: s => 0.72 + 0.28 * Math.sin(Math.PI * s),
        color: ['secondary', 'primary', 'accent'],
        alpha: u => size(u) > 0.04 ? (soft ? 0.42 : 0.9) : 0,
        glow: soft ? 0.22 : 0,
      });
    }
    fx.shape(flexBottle, { name: 'reflections', pos: [0, 0, 0.06], facing: 'upright', size, dur: fx.duration, color: 'core', color2: 'accent', glow: 0.22, p: { ...p, pass: 1 } });
    fx.shape(flexBottle, { name: 'ridge', pos: [0, 0, 0.02], facing: 'upright', size, dur: fx.duration, color: 'accent', color2: 'core', glow: 0.38, p: { ...p, pass: 2 } });
    // Travelling 3D caustic crest ring hugging the flexing bottle belly.
    ring('ridge', u => p.front(u), u => wallAt(p.front(u), u).r, u => wallAt(p.front(u), u).shift, 0.92, ['accent', 'core', 'accent'], u => {
      const f = p.front(u);
      const fw = smoothstep(-0.84, -0.60, f) * (1 - smoothstep(0.23, 0.56, f));
      const a = p.strength(u) * fw;
      return a > 0.04 && size(u) > 0.04 ? (soft ? 0.85 * a : 1) : 0;
    }, 0.42, 0.09, 24);
    fx.sound('hit', { at: 0.1, pitch: 1.65, volume: 0.46 });
  },
});
