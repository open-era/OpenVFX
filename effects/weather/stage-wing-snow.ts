import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { packedSnow, snowSupport } from '../../shapes/stage-wing-snow.ts';

const duration = 4;
const smooth = (u: number) => ease.smooth(clamp01(u));

export default defineEffect({
  id: 'weather.stage-wing-snow',
  title: 'Snow piling against a stage wing',
  category: 'weather',
  use: 'Centre on a winter stage as falling snow builds a bank against the right wing, or mirror for the left.',
  find: {
    en: ['snow piling against stage wing', 'snow bank against curtain', 'stage snow accumulation', 'snowdrift against a wall'],
    zh: ['舞台侧幕积雪', '雪堆靠着幕布', '舞台飘雪', '墙根堆雪'],
  },
  events: ['level.start'],
  timing: 'once', duration, extent: 2.55, extentMax: 3.2,
  kind: 'growth', objects: ['support'],
  params: {
    span: { default: 2.45, min: 1.75, max: 3.1, about: 'Half width of the scene in world units.' },
    fence: { default: 0, min: 0, max: 1, about: 'Use the theatre wing at 0 or a two-rail fence above 0.5.' },
    edge: { default: 0.43, min: 0.32, max: 0.55, about: 'Position of the inside hem in half widths from centre.' },
    depth: { default: 0.89, min: 0.45, max: 1.12, about: 'Amount of snow held against the wing or on the rails.' },
    reach: { default: 1.25, min: 0.84, max: 1.43, about: 'How far the drift spreads across the open floor.' },
    settle: { default: 0.72, min: 0.39, max: 0.82, about: 'Fraction of the scene before the last powder settles.' },
    flakes: { default: 155, min: 65, max: 250, about: 'Number of snowflakes crossing the opening.' },
    size: { default: 0.028, min: 0.016, max: 0.043, about: 'Radius of a large flake relative to the half width.' },
  },
  variants: {
    fence: {
      about: 'Soft snowcaps build up on the two wooden rails and the cut ends of the posts.',
      params: { fence: 1, depth: 1.05, flakes: 208 },
      colors: { primary: '#85bee5', secondary: '#477faa', accent: '#b4dafa', core: '#f6fdff' },
      parts: { support: { colors: ['#aa6545', '#5e3542', '#ffc085'] } },
    },
    matinee: {
      about: 'A light dusting of big flakes settles beside a red velvet wing with gold braid.',
      params: { flakes: 78, size: 0.041, edge: 0.33, depth: 0.52, reach: 0.98, settle: 0.52 },
      colors: { primary: '#93d2ef', secondary: '#507fb8', accent: '#bfdfff', core: '#fffaff' },
      parts: { support: { colors: ['#c63754', '#530e39', '#ffbf58'] } },
    },
    blizzard: {
      about: 'A dense flurry fills the opening and packs a deep ridge across the stage.',
      params: { flakes: 246, size: 0.034, edge: 0.52, depth: 1.12, reach: 1.42, settle: 0.45 },
      speed: 1.22, colors: ['#65a8f0', '#2b437a', '#b4ceff', '#ecffff'],
    },
  },
  build(fx) {
    const { span, fence, edge, depth, reach, settle, flakes, size } = fx.p as Record<
      'span' | 'fence' | 'edge' | 'depth' | 'reach' | 'settle' | 'flakes' | 'size', number>;
    const k = span * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const rails = fence > 0.5;
    const width = Math.min(reach, edge + 0.89);
    const frame = (u: number) => k * (1 - smooth((u - 0.82) / 0.16));
    const load = (u: number) => 0.02 + 0.98 * smooth((u - 0.025) / settle);

    // Flakes spread in 3D depth across the stage opening while keeping their 2D curtain separation.
    const left = -0.855;
    const right = rails ? 0.84 : edge - 0.04;
    for (let i = 0; i < 2; i++) {
      const near = i === 1;
      const r = k * size * (near ? 1 : 0.62) * (1 + 0.59 * fx.look.edge);
      fx.sprites({
        name: near ? 'flakes' : 'flurry', sprite: 'mote',
        from: { shape: 'box', w: (right - left) * k, h: (rails ? 0.35 : 0.26) * k,
          at: [(left + right) * 0.5 * k, (rails ? 0.72 : 0.55) * k] },
        depthOffset: (pt) => k * (near ? -0.06 + pt.r[3] * 0.42 : -0.78 + pt.r[3] * 0.66),
        count: flakes * fx.intensity * (near ? 0.42 : 0.58), emit: 2.25,
        life: [1.03, 1.19], gravity: (fx.reduced ? 2.26 : 3.02) * k,
        dir: 0, spread: 0.45, speed: [0.015 * k, (rails ? 0.08 : 0.19) * k],
        size: [r * 0.58, r], sizeOver: u => smooth(u * 8) * (1 - smooth((u - 0.8) * 5)),
        color: near ? 'core' : 'primary', glow: 0.09,
        each(p) { p.alpha *= smooth((p.y / k + 0.72) * 12); },
      });
    }
    // Depth framing behind the upright support builds a 3D stage box (or thick fence) without altering 2D.
    const supportAlpha = (u: number) => 1 - smooth((u - 0.82) / 0.16);
    const beam = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number) => {
      fx.ribbon({
        name: 'support', segments: 1,
        path: (s, u) => {
          const f = frame(u);
          return [f * (x0 + (x1 - x0) * s), f * (y0 + (y1 - y0) * s), f * (z0 + (z1 - z0) * s)];
        },
        width: u => w * frame(u),
        taper: () => 1,
        color: 'secondary', alpha: u => 0.82 * supportAlpha(u), glow: 0,
      });
    };
    if (rails) {
      beam(-0.88, -0.40, -0.18, 0.88, -0.40, -0.18, 0.11);
      beam(-0.88, 0.09, -0.18, 0.88, 0.09, -0.18, 0.11);
      beam(-0.68, -0.71, -0.18, -0.68, 0.44, -0.18, 0.13);
      beam(0.68, -0.71, -0.18, 0.68, 0.44, -0.18, 0.13);
    } else {
      beam(-0.91, -0.766, -0.72, 0.91, -0.766, -0.72, 0.1);
      beam(-0.91, -0.766, 0, -0.91, -0.766, -0.72, 0.1);
      beam(0.91, -0.766, 0, 0.91, -0.766, -0.72, 0.1);
      beam(-0.88, 0.79, -0.52, 0.88, 0.79, -0.52, 0.09);
      beam(-0.88, 0.79, 0, -0.88, 0.79, -0.52, 0.09);
      beam(0.88, 0.79, 0, 0.88, 0.79, -0.52, 0.09);
      beam(0.84, -0.72, -0.52, 0.84, 0.79, -0.52, 0.12);
    }
    const snowSlices = rails ? ([-0.14, -0.07] as const) : ([-0.36, -0.18] as const);
    for (const sliceZ of snowSlices) {
      fx.shape(packedSnow, {
        name: 'snow', facing: 'upright', pos: u => [0, 0, sliceZ * frame(u)], size: frame,
        color: 'primary', color2: 'secondary', color3: 'secondary',
        p: { fence, edge, depth, reach: width, load, phase }, glow: 0,
      });
    }
    fx.shape(snowSupport, { name: 'support', facing: 'upright', pos: [0, 0, 0], size: frame, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { fence, edge }, glow: 0 });
    fx.shape(packedSnow, { name: 'snow', facing: 'upright', pos: u => [0, 0, 0.045 * frame(u)], size: frame, color: 'core', color2: 'primary', color3: 'secondary',
      p: { fence, edge, depth, reach: width, load, phase }, glow: 0 });
    fx.sound('sweep', { at: 0.1, volume: 0.21, pitch: 0.74 });
    fx.sound('sweep', { at: settle * duration * 0.7, volume: 0.14, pitch: 0.9 });
  },
});
