import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { blueprint } from '../../shapes/blueprint-reveal.ts';

const LIFT = 1.6;
const AWAY = (2 - Math.sqrt(3)) * LIFT;

export default defineEffect({
  id: 'ambient.blueprint-reveal',
  title: 'Blueprint reveal',
  category: 'ambient',
  use: 'Place at the centre of a newly unlocked building plan to develop a blank sheet into a blueprint.',
  find: {
    en: ['paper turning blue revealing lines', 'blueprint reveal', 'cyanotype developing', 'architectural drawing appearing on paper', 'building plan unlock'],
    zh: ['纸张变蓝显出线条', '蓝图显影', '晒蓝图', '建筑图纸浮现', '解锁建筑设计图'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.4,
  center: [0, LIFT],
  extent: 2.24, extentMax: 2.95,
  kind: 'creep', objects: ['paper', 'fold'],
  params: {
    size: { default: 2, min: 1.35, max: 2.6, about: 'Half-width of the drawing surface in units, including the margin.' },
    height: { default: 0.71, min: 0.57, max: 0.86, about: 'Height of the sheet as a fraction of its width.' },
    fold: { default: 0.24, min: 0.13, max: 0.35, about: 'Length of the turned corner relative to the page half-width.' },
    develop: { default: 0.53, min: 0.32, max: 0.65, about: 'Fraction of the play spent developing the print.' },
    ripple: { default: 0.16, min: 0.035, max: 0.32, about: 'Depth of the uneven leading edge of the dye.' },
    divisions: { default: 12, min: 7, max: 18, about: 'Number of drafting grid columns across the print.' },
    pen: { default: 0.028, min: 0.021, max: 0.045, about: 'Weight of the main construction lines relative to the page half-width.' },
  },
  variants: {
    cyanotype: {
      about: 'A slow indigo exposure brings up fine ivory lines on a dense grid.',
      colors: { primary: '#1674bc', secondary: '#0b2666', accent: '#48c9e9', core: '#fcf6e5' },
      params: { divisions: 16, pen: 0.021, develop: 0.64, ripple: 0.28 }, speed: 0.83,
    },
    pocketPlan: {
      about: 'A small, boldly ruled plan develops quickly for a construction menu.',
      params: { size: 1.46, height: 0.81, fold: 0.34, pen: 0.041, divisions: 8, develop: 0.34 }, speed: 1.28,
    },
    sepia: {
      about: 'A wide brown print with a nearly straight wash recalls an archived plan.',
      colors: { primary: '#bc773f', secondary: '#612a19', accent: '#efb96a', core: '#ffefd1' },
      params: { height: 0.6, ripple: 0.045, fold: 0.14, divisions: 10, pen: 0.032 },
    },
  },
  build(fx) {
    const { size, height, fold, develop, ripple, divisions, pen } = fx.p as Record<
      'size' | 'height' | 'fold' | 'develop' | 'ripple' | 'divisions' | 'pen', number>;
    const phase = fx.rand.range(0, 6.28);
    const lean = fx.rand.range(-0.11, -0.035);
    const calm = fx.reduced;
    const span = size * Math.pow(fx.intensity, 0.28);
    const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));
    const open = (u: number) => smooth(u / 0.13);
    const close = (u: number) => 1 - smooth((u - 0.76) / 0.21);
    const rotAt = (u: number) => lean + (calm ? 0 : (1 - open(u)) * 0.105);
    const sizeAt = (u: number) => span * (calm ? 1 : 0.7 + 0.3 * open(u)) * close(u);
    const common = {
      size: sizeAt,
      rot: rotAt,
      facing: 'upright' as const,
      glow: 0,
    };
    const h = height * 0.96;
    const f = Math.max(0.08, fold - 0.02);
    const paperSlab = {
      kind: 'extrude' as const,
      depth: 0.08,
      bevel: 0.018,
      outline: [
        [-0.925, -h], [0.925, -h], [0.925, h - f], [0.925 - f, h], [-0.925, h],
      ] as readonly Vec2[],
    };
    const flapSlab = {
      kind: 'extrude' as const,
      depth: 0.028,
      bevel: 0.007,
      outline: [
        [0.91 - f, h - 0.012], [0.91 - f, h - f - 0.012], [0.91, h - f - 0.012],
      ] as readonly Vec2[],
    };
    const customPaper = fx.recoloured('paper');
    const flatDye = fx.look.solid > 0 && !fx.recoloured('dye');
    const p = {
      lift: fx.look.backdrop === 'light' ? 1 : 0,
      height, fold, phase, ripple: calm ? ripple * 0.2 : ripple, pen, divisions: Math.round(divisions),
      front: (u: number) => -1.45 + 3.25 * smooth((u - 0.085) / develop),
    };
    const planeZ = -AWAY;
    const posAt = (front: number): Vec3 => [0, LIFT, planeZ + front * span];
    fx.mesh({
      name: 'paper', geometry: paperSlab, pos: [0, AWAY, LIFT], size: sizeAt, tilt: (u: number) => -rotAt(u),
      variation: 0, rot: 0, color: customPaper ? 'accent' : 'core', color2: 'primary', color3: 'secondary',
      emissive: 0, rim: 0.22,
      fallback: { shape: blueprint, spec: { size: sizeAt, rot: rotAt, glow: 0, color: customPaper ? 'accent' : 'core', color2: 'primary', color3: 'secondary', p: { ...p, pass: 0, lift: customPaper ? 0 : p.lift } } },
    });
    fx.mesh({
      name: 'fold', geometry: flapSlab, pos: [0, AWAY - 0.048 * span, LIFT], size: sizeAt, tilt: (u: number) => -rotAt(u),
      variation: 0, rot: 0, color: 'primary', color2: 'core', color3: 'secondary',
      emissive: 0, rim: 0.24,
      fallback: { shape: blueprint, spec: { size: sizeAt, rot: rotAt, glow: 0, color: 'primary', color2: 'core', color3: 'secondary', p: { ...p, pass: 4 } } },
    });
    fx.shape(blueprint, { ...common, name: 'paper', pos: posAt(0.045), color: customPaper ? 'accent' : 'core', color2: 'primary', color3: 'secondary',
      p: { ...p, pass: 0, lift: customPaper ? 0 : p.lift } });
    fx.shape(blueprint, { ...common, name: 'dye', pos: posAt(0.05), color: flatDye ? 'accent' : 'secondary', color2: flatDye ? 'accent' : 'primary', color3: flatDye ? 'core' : 'accent', p: { ...p, pass: 1 } });
    fx.shape(blueprint, { ...common, name: 'grid', pos: posAt(0.056), color: 'accent', color2: 'primary', color3: 'secondary', p: { ...p, pass: 2 } });
    fx.shape(blueprint, { ...common, name: 'drawing', pos: posAt(0.066), color: 'core', color2: 'primary', color3: 'accent', p: { ...p, pass: 3 } });
    fx.shape(blueprint, { ...common, name: 'fold', pos: posAt(0.072), color: 'primary', color2: 'core', color3: 'secondary', p: { ...p, pass: 4 } });
    fx.sound('sweep', { at: 0.22, volume: 0.19, pitch: 0.92 });
    fx.signal('developed', (0.085 + develop) * fx.duration);
  },
});
