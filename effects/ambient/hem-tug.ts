import { defineEffect, ease } from '../../core/index.ts';
import { pulledHem } from '../../shapes/pulled-hem.ts';

const CLOTH_HEIGHT = 1.8;
const CLOTH_INSET = CLOTH_HEIGHT * (2 - Math.sqrt(3));

function pleatedSlab(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  aspect: number,
  folds: number,
  phase: number,
  depth: number,
  segs: number,
  frontY: number,
  backBase: number,
): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  // Four vertices per column: front-bot, front-top, back-bot, back-top.
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const xn = x0 + (x1 - x0) * t;
    const x = xn * 0.68 * aspect;
    const fold = Math.PI * folds * (xn + 1) + phase;
    const ridge = 0.5 + 0.5 * Math.cos(fold);
    const fy = frontY + depth * 0.16 * (1 - ridge);
    const by = backBase + depth * (0.28 + 0.72 * ridge);
    positions.push(x, fy, z0, x, fy, z1, x, by, z0, x, by, z1);
  }
  const idx = (i: number, k: number) => i * 4 + k;
  for (let i = 0; i < segs; i++) {
    const fb0 = idx(i, 0), ft0 = idx(i, 1), bb0 = idx(i, 2), bt0 = idx(i, 3);
    const fb1 = idx(i + 1, 0), ft1 = idx(i + 1, 1), bb1 = idx(i + 1, 2), bt1 = idx(i + 1, 3);
    indices.push(fb0, fb1, ft1, fb0, ft1, ft0); // front (-y)
    indices.push(bb0, bt1, bb1, bb0, bt0, bt1); // back (+y)
    indices.push(ft0, ft1, bt1, ft0, bt1, bt0); // top (+z)
    indices.push(fb0, bb1, fb1, fb0, bb0, bb1); // bottom (-z)
  }
  // Left (-x) and right (+x) end caps.
  indices.push(idx(0, 0), idx(0, 1), idx(0, 3), idx(0, 0), idx(0, 3), idx(0, 2));
  indices.push(idx(segs, 0), idx(segs, 3), idx(segs, 1), idx(segs, 0), idx(segs, 2), idx(segs, 3));
  return { kind: 'custom', positions, indices };
}

export default defineEffect({
  id: 'ambient.hem-tug', category: 'ambient', title: 'Cloth hem pulling straight down',
  use: 'Place at the resting lower edge of a garment or hanging cloth when a downward tug pulls the folds taut.',
  find: {
    en: ['cloth hem pulling straight down', 'tug skirt hem down', 'fabric pulled taut', 'straighten hanging drape', 'downward pull on a stitched edge'],
    zh: ['布料下摆向下拉直', '向下扯衣角', '拉紧裙摆', '布边绷直', '垂布褶皱拉平'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.5, extent: 1.65, extentMax: 2.15,
  center: [0, CLOTH_HEIGHT],
  kind: 'deform', objects: ['cloth'],
  params: {
    span: { default: 1.6, min: 1.05, max: 2.1, about: 'Half-width of the hanging fabric in units.' },
    length: { default: 1.55, min: 1.1, max: 2.05, about: 'Vertical scale of the panel and its travel.' },
    pull: { default: 0.73, min: 0.4, max: 0.86, about: 'Downward stroke as a fraction of the vertical scale.' },
    beat: { default: 0.34, min: 0.2, max: 0.47, about: 'Share of the play spent drawing the hem down.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of pleats across the cloth.' },
    slack: { default: 0.12, min: 0.055, max: 0.17, about: 'Depth of the loose scallops before tension reaches the corners.' },
    binding: { default: 0.18, min: 0.11, max: 0.24, about: 'Depth of the folded border relative to the panel scale.' },
    stitches: { default: 19, min: 10, max: 28, about: 'Number of visible running stitches along the binding.' },
  },
  variants: {
    linen: { about: 'A wide linen sheet straightens slowly in three broad folds.', colors: ['#e8d5ac', '#826451', '#af6046'], params: { span: 2.05, folds: 3, beat: 0.46, binding: 0.12 } },
    pennant: { about: 'A long narrow pennant snaps down with a heavy contrasting edge.', colors: ['#be3042', '#501938', '#f7b94c'], params: { span: 1.08, length: 2, binding: 0.21, beat: 0.22, pull: 0.85 } },
    pleated: { about: 'A short pleated skirt opens out of tight ripples with fine stitching.', colors: ['#428a9b', '#173a63', '#a7eadb'], params: { folds: 8, slack: 0.16, length: 1.18, stitches: 26, pull: 0.51 } },
  },
  build(fx) {
    const { span, length, pull, beat, folds, slack, binding, stitches } = fx.p as Record<
      'span' | 'length' | 'pull' | 'beat' | 'folds' | 'slack' | 'binding' | 'stitches', number>;
    const phase = fx.rand.angle();
    const skew = fx.rand.range(-0.12, 0.12);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const progress = (u: number) => Math.min(1, Math.max(0, (u - 0.095) / beat));
    const draw = (u: number) => calm ? 0.54 + 0.46 * ease.smooth(progress(u)) : ease.smooth(progress(u));
    const relax = (u: number) => Math.max(0, (u - 0.095 - beat) / 0.22);
    const settle = (u: number) => calm ? 0 : Math.sin(6.28 * relax(u)) * Math.exp(-3.2 * relax(u));
    const close = (u: number) => ease.smooth(Math.min(1, Math.max(0, (u - 0.71) / 0.265)));
    const foldCount = Math.round(folds);
    const sy = (u: number) => length * k * (1 - close(u));
    const sx = (u: number) => span * k * (1 - close(u) ** 3);
    const closeDrop = (u: number) => -pull * length * k * close(u);
    const meshAspect = (span / length) * 0.9;
    const basePos: [number, number, number] = [0, CLOTH_INSET, CLOTH_HEIGHT - pull * length * k];
    const meshCommon = {
      fallback: 'none' as const, rot: 0, tilt: 0, variation: 0,
      pos: basePos, rim: 0.45, emissive: fx.look.solid > 0 ? 0.02 : 0.05,
    };
    const clothTone = {
      ...meshCommon, name: 'cloth',
      color: 'primary' as const, color2: 'secondary' as const, color3: 'core' as const,
    };
    // Anchor at the lower seam so closing aligns with pulledHem; compensate gl2 0.866 squash on upper z0.
    const upperZ0 = pull * 1.155 + 0.14;
    fx.mesh({
      ...clothTone, size: sy,
      geometry: pleatedSlab(-0.92, 0.92, upperZ0, pull + 0.76, meshAspect, foldCount, phase, 0.24, 20, 0.025, 0.08),
    });
    const lowered = (u: number) => (draw(u) >= 0.82 ? sy(u) : 0);
    fx.mesh({
      ...clothTone, size: lowered,
      geometry: pleatedSlab(-0.92, 0.92, 0.06, upperZ0 + 0.04, meshAspect, foldCount, phase, 0.24, 20, 0.025, 0.08),
    });
    fx.mesh({
      ...meshCommon, name: 'binding', size: lowered,
      color: 'accent', color2: 'secondary', color3: 'primary',
      geometry: pleatedSlab(-0.92, 0.92, 0.02, Math.min(0.11, binding * 0.68), meshAspect, foldCount, phase, 0.26, 20, 0.01, 0.08),
    });
    // Close into the lower seam, not back up towards the fixed corners.
    const panel = (zOff: number) => ({
      size: [sx, sy] as const,
      pos: (u: number): [number, number, number] => [0, CLOTH_HEIGHT + closeDrop(u), zOff * sy(u) - CLOTH_INSET],
      facing: 'upright' as const,
      dur: fx.duration, glow: 0,
    });
    const p = {
      phase, skew, draw, settle, pull, folds: foldCount, slack, stitches: Math.round(stitches),
      binding: (u: number) => binding * (1 + 2.4 * close(u) ** 2),
    };
    fx.shape(pulledHem, { ...panel(0.012), name: 'cloth', color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, layer: 0 } });
    fx.shape(pulledHem, { ...panel(0.032), name: 'pleats', color: 'secondary', color2: 'primary', color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(pulledHem, { ...panel(0.052), name: 'binding', color: 'accent', color2: 'secondary', color3: 'primary', p: { ...p, layer: 2 } });
    fx.shape(pulledHem, { ...panel(0.07), name: 'stitches', color: 'core', color2: 'accent', p: { ...p, layer: 3 } });
    fx.sound('hit', { at: (0.095 + beat) * fx.duration, pitch: 0.85, volume: 0.12 });
  },
});
