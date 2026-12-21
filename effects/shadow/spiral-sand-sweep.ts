import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { spiralSandSweep } from '../../shapes/spiral-sand-sweep.ts';

type Param = 'radius' | 'arms' | 'twist' | 'band' | 'travel' | 'angle' | 'mosaic' | 'grains' | 'beam';

const DURATION = 2.8;

function cast(fx: Fx<Param>, calm: boolean): void {
  const { radius, arms, twist, band, travel, angle, mosaic, grains, beam } = fx.p;
  const scale = Math.sqrt(fx.intensity);
  const span = radius * scale;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const sweepAngle = angle + fx.rand.range(-0.14, 0.14);
  const armCount = Math.max(2, Math.round(arms));
  const tileCount = Math.max(3, Math.round(mosaic));
  const env = (u: number): number => {
    const enter = 0.78 + 0.22 * ease.outCubic(clamp01(u / 0.09));
    const exit = 1 - ease.inCubic(clamp01((u - 0.82) / 0.16));
    return enter * exit;
  };
  const size = (u: number): number => span * env(u);
  const progress = (u: number): number => ease.smooth(clamp01((u - 0.07) / travel));
  const sweepPos = (u: number): number => (calm ? 0.14 : -1.42 + 2.84 * progress(u));
  const turnSpan = 1.5 + 0.5 * twist;
  const turn = (u: number): number => (calm ? 0.5 : (progress(u) - 0.32) * turnSpan);
  const reach = (u: number): number => (calm ? 1 : 0.16 + 0.84 * ease.outCubic(clamp01((u - 0.05) / (travel * 0.82))));
  const shared = { phase, arms: armCount, twist, band, mosaic: tileCount, width: beam, angle: sweepAngle };

  fx.shape(spiralSandSweep, {
    name: 'sand', space: 'ground', dur: DURATION, size,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: 1, glow: soft ? 0.08 : 0.02,
    p: { ...shared, layer: 0, turn: 0, reach: 1, sweep: sweepPos, rays: 1 },
  });
  fx.shape(spiralSandSweep, {
    name: 'sweep', space: 'ground', dur: DURATION, size,
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: 1, glow: soft ? 0.72 : 0.16,
    p: { ...shared, layer: 2, turn: 0, reach: 1, sweep: sweepPos, rays: 1 },
  });
  fx.shape(spiralSandSweep, {
    name: 'shadow', space: 'ground', dur: DURATION, size,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1, glow: 0,
    p: { ...shared, layer: 1, turn, reach, sweep: sweepPos, rays: 0 },
  });

  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(grains * fx.intensity),
    at: 0.4, emit: travel * DURATION * 0.55, life: [0.42, 0.88],
    from3d: { shape: 'sphere', at: [0, span * 0.34, 0], r: span * 0.36 },
    from: { shape: 'disc', r: span * 0.5 },
    speed: calm ? [0.12, 0.4] : [0.25, 0.8], gravity: 2.4, drag: 1.0,
    size: [0.045, 0.09], sizeOver: (u: number) => 1 - 0.55 * u * u,
    aspect: [1, 1.7], spin: [-3, 3],
    color: ['core', 'accent', 'primary'],
    alphaOver: (u: number) => Math.min(1, u / 0.08) * (1 - clamp01((u - 0.45) / 0.55)),
    glow: soft ? 0.5 : 0.15,
  });

  fx.sound('sweep', { at: 0.12, volume: 0.22, pitch: 0.66 });
}

export default defineEffect({
  id: 'shadow.spiral-sand-sweep',
  title: 'Spiral sand shadow sweep',
  category: 'shadow',
  use: 'Place on a patch of carved desert sand to show a raking band of light sweep across the spiral mosaic while its shadow curls and stretches.',
  find: {
    en: ['sweeping spiral sand shadow', 'spiral shadow sweeping sand', 'curling shadow on carved sand', 'spiral sand mosaic light sweep', 'raking light across sand spiral'],
    zh: ['螺旋沙地扫影', '扫过沙地的螺旋影子', '沙地螺旋光扫', '沙纹螺旋光影', '沙地光影扫过'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  extentMax: 2.15,
  kind: 'sweep',
  objects: ['sand'],
  params: {
    radius: { default: 1.65, min: 1.15, max: 2.1, about: 'Half span of the spiral-carved sand clearing in world units.' },
    arms: { default: 3, min: 2, max: 5, about: 'Number of spiral ridges and shadow arms curling out from the centre.' },
    twist: { default: 1.15, min: 0.55, max: 1.9, about: 'How tightly the spiral ridges wind outward.' },
    band: { default: 0.34, min: 0.14, max: 0.55, about: 'Width of the curling cast shadow band relative to the clearing.' },
    travel: { default: 0.64, min: 0.4, max: 0.85, about: 'Share of the play the band of light takes to cross the clearing.' },
    angle: { default: 0.45, min: -0.6, max: 1.3, about: 'Direction of the sweeping light band in radians.' },
    mosaic: { default: 8, min: 5, max: 14, about: 'Number of concentric carved ring seams in the sand mosaic.' },
    grains: { default: 18, min: 8, max: 36, about: 'Sand grains lifted off the ridges by the sweep.' },
    beam: { default: 0.3, min: 0.18, max: 0.46, about: 'Half width of the sweeping light band as a share of the clearing.' },
  },
  variants: {
    nightSpiral: {
      about: 'Cool moonlight tightens the spiral into many slender turns with a deep blue shadow.',
      colors: ['#7f9fe0', '#232c52', '#d6f0ff'],
      params: { twist: 1.65, arms: 4, band: 0.44, mosaic: 11 },
    },
    redMesa: {
      about: 'Broad iron-red shadow arms sweep over coarse sandstone in the low sun.',
      colors: ['#e2733f', '#3b2238', '#ffc46b'],
      params: { radius: 2.02, band: 0.55, arms: 2, twist: 0.72, angle: 0.95, grains: 30, mosaic: 6 },
    },
    quickSheen: {
      about: 'A fast, shadowless flash of light races across fine pale sand.',
      colors: ['#ffe08a', '#5a4326', '#fff8e0'], speed: 1.55,
      parts: { shadow: { off: true } },
      params: { travel: 0.44, grains: 8, mosaic: 12, beam: 0.24 },
    },
    duskDust: {
      about: 'A slow violet-dusk band drags a thick shadow and lifts a lazy cloud of sand grains.',
      colors: ['#c8b0e0', '#3a2a5a', '#f2e6ff'], speed: 0.8,
      params: { travel: 0.82, grains: 36, radius: 1.92, band: 0.52, beam: 0.4 },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
