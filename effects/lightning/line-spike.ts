import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'lightning.line-spike',
  title: 'Electric line spike',
  category: 'lightning',
  use: 'Play at the centre of a live wire or power meter when a sudden overload kicks the line into a sharp peak.',
  find: {
    en: ['sharp electric line spike', 'voltage surge', 'electric pulse waveform', 'lightning needle', 'power line jolt'],
    zh: ['尖锐电流脉冲', '电压尖峰', '电弧波形', '电力过载'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.68, elemental: true,
  extent: 2.35, extentMax: 3.15, center: [0, 0.45],
  kind: 'trace', objects: [],
  params: {
    height: { default: 1.85, min: 1.1, max: 2.45, about: 'Height of the needle above the line.' },
    span: { default: 2.1, min: 1.35, max: 2.8, about: 'Reach of the trace on either side of the surge.' },
    width: { default: 0.21, min: 0.13, max: 0.33, about: 'Thickness of the outer charged edge.' },
    foot: { default: 0.31, min: 0.18, max: 0.53, about: 'Half width between the feet of the spike.' },
    dip: { default: 0.65, min: 0, max: 1, about: 'Depth of the rebound, with 0 for a level return.' },
    attack: { default: 0.105, min: 0.07, max: 0.18, about: 'Seconds for the voltage to crest.' },
    fill: { default: 0.16, min: 0, max: 1, about: 'Thickness of the central ridge, with 0 for no ridge.' },
    count: { default: 16, min: 6, max: 44, about: 'Number of hot grains shed from the centre.' },
    scatter: { default: 1, min: 0.55, max: 1.45, about: 'Speed multiplier for the spray leaving the trace.' },
  },
  variants: {
    sand: {
      about: 'A thick ochre spike throws loose sand from its base for a dusty ground strike.',
      colors: ['#dc903c', '#925028', '#ffd588', '#fff2c5'], blend: 'normal',
      params: { foot: 0.51, dip: 0, width: 0.28, fill: 1, span: 1.42, count: 44, scatter: 1.25, attack: 0.16 },
      parts: { sparks: {}, filament: { off: true }, forks: { off: true } },
    },
    alarm: {
      about: 'A red double kick with a deep undershoot marks a critical overload.',
      colors: ['#ff3453', '#ab1249', '#ff942c', '#fff5ad'],
      params: { height: 2.32, dip: 1, foot: 0.42, width: 0.21, count: 26 },
    },
    pin: {
      about: 'A fast violet needle with a short quiet tail marks a small static shock.',
      colors: ['#a673ff', '#6031b6', '#52edff'], speed: 1.4,
      params: { span: 1.4, foot: 0.18, width: 0.13, dip: 0.25, count: 6, scatter: 0.6 },
    },
  },
  build(fx) {
    const p = fx.p, k = Math.sqrt(fx.intensity);
    const life = 0.54, crest = p.attack / life;
    const charge = keys([0, 0.04], [crest, 1], [crest + 0.14, 0.86], [0.73, 0.64], [1, 0]);
    const weight = keys([0, 0.24], [crest, 1], [crest + 0.2, 0.76], [0.8, 0.37], [1, 0]);
    const foot = p.foot, span = p.span;
    // Vertices carry their own stroke weight and 3D depth: both sides meet at a needle, not a rounded join.
    const bow = fx.rand.sign() * fx.rand.range(0.85, 1.15);
    const peakZ = 0.68 * bow;
    type Knot = [number, number, number, number];
    const trace: Knot[] = [
      [-span, 0, 0, 0], [-span * 0.58, 0, 0.63, 0.08 * bow], [-foot * 1.55, p.dip * 0.31, 0.55, -0.26 * bow],
      [-foot, -p.dip * 0.38, 1, 0.38 * bow], [foot * 0.14, p.height, 0.18, peakZ], [foot, -p.dip, 0.29, -0.48 * bow],
      [foot * 1.72, p.dip * 0.45, 0.61, 0.32 * bow], [span * 0.69, 0, 0.53, -0.1 * bow], [span, 0, 0, 0],
    ];
    const draw = (points: Knot[], name: string, color: 'primary' | 'secondary' | 'accent' | 'core', width: number, glow: number, zOff = 0) => {
      for (let i = 1; i < points.length; i++) {
        const [x, y, a, z] = points[i - 1]!, [xx, yy, b, zz] = points[i]!;
        fx.ribbon({
          name, dur: life, color, glow, segments: i === 5 ? 12 : 4,
          path: (s, u) => {
            const c = charge(u);
            return [(x + (xx - x) * s) * k, (y + (yy - y) * s) * c * k, ((z + (zz - z) * s) * c + zOff) * k];
          },
          width: u => p.width * k * width * weight(u) * (name === 'forks' ? 1.65 : 1),
          taper: s => a + (b - a) * s + (i === 5 ? 0.75 * Math.sin(Math.PI * s) : 0),
        });
      }
    };
    fx.ribbon({
      name: 'ridge', dur: life, segments: 6, color: ['secondary', 'accent', 'primary'], glow: 0.36,
      path: (s, u) => {
        const c = charge(u);
        return [s * foot * 0.14 * k, s * p.height * c * k, s * peakZ * c * k];
      },
      width: u => 2.05 * foot * k * p.fill * weight(u), taper: s => 1 - s,
    });
    draw(trace, 'sheath', 'secondary', 1.5, 0.28, -0.025);
    draw(trace, 'pulse', 'primary', 0.94, 0.82, 0);
    draw(trace, 'filament', fx.recoloured('filament', true) ? 'primary' : 'core', 0.34, 1, 0.025);
    draw([
      [-foot * 0.6, p.height * 0.28 - p.dip * 0.27, 0.62, 0.485 * bow], [-foot * 2.15, p.height * 0.47, 0.23, -0.22 * bow],
      [-foot * 1.73, p.height * 0.44, 0.43, -0.45 * bow], [-foot * 3, p.height * 0.72, 0, -0.88 * bow],
    ], 'forks', 'accent', 0.92, 0.8);
    draw([
      [foot * 0.57, (p.height - p.dip) * 0.5, 0.61, 0.1 * bow], [foot * 1.7, p.height * 0.47, 0.33, 0.48 * bow],
      [foot * 1.58, p.height * 0.34, 0.4, 0.36 * bow], [foot * 3.8, p.height * 0.54, 0, 0.92 * bow],
    ], 'forks', 'accent', 0.8, 0.8);
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'sparks', sprite: 'spark', count: p.count * fx.intensity * 0.5, at: p.attack * 0.74,
        emit: 0.045, life: [0.24, 0.42],
        dir: Math.PI / 2 - side * 1.03, spread: 1.25, gravity: 9 * k,
        speed: [4.8 * p.scatter * k, 8.6 * p.scatter * k], drag: 3.6,
        depthOffset: pt => (pt.r[3] - 0.5) * 1.45 * (0.25 + 0.75 * pt.u),
        size: [0.056 * k, 0.11 * k], aspect: [1.1, 2.7], sizeOver: keys([0, 0.55], [0.32, 1], [0.95, 0], [1, 0]),
        color: ['accent', 'primary', 'secondary'], glow: 0.78,
      });
    }
    fx.sound('zap', { at: p.attack * 0.55 });
    fx.feel({ shake: 0.08 });
  },
});
