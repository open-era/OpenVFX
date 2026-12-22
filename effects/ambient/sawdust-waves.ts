import { defineEffect, ease, TAU } from '../../core/index.ts';
import { joinersBench, sawdustDrift } from '../../shapes/sawdust-waves.ts';

export default defineEffect({
  id: 'ambient.sawdust-waves',
  title: 'Sawdust waves on a workbench',
  category: 'ambient',
  use: 'Centre on a woodworking bench as a draught pushes low ridges of sawdust across its top.',
  find: {
    en: ['drifting sawdust waves bench', 'wood shavings blowing across a workbench', 'rippling sawdust', 'carpentry shop dust', 'wood chips in a breeze'],
    zh: ['木工台上的锯末波浪', '随风飘动的木屑', '工作台上的锯屑', '木工车间粉尘'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 3, release: 0.64, attack: 0,
  extent: 2.65, extentMax: 3.38, kind: 'grains', objects: ['bench'],
  params: {
    span: { default: 2.54, min: 1.92, max: 3.24, about: 'Half width of the workbench and its bed of sawdust.' },
    height: { default: 0.46, min: 0.23, max: 0.66, about: 'Height of the rolling banks above the boards.' },
    waves: { default: 2.65, min: 1.65, max: 4.2, about: 'Number of ridges along the full width.' },
    grain: { default: 1.08, min: 0.72, max: 1.62, about: 'Coarseness of the sawdust and loose chips.' },
    scatter: { default: 1, min: 0.48, max: 1.6, about: 'Spread of the loose fibres around the ridges.' },
    count: { default: 49, min: 16, max: 86, about: 'Number of shavings lifted off the bench each second.' },
    speed: { default: 0.86, min: 0.46, max: 1.26, about: 'Speed of the breeze carrying loose shavings.' },
  },
  variants: {
    pine: { about: 'Pale pine flour creeps in shallow ripples over a long honey-coloured bench.', colors: ['#e6a24e', '#744329', '#ffd88c', '#fff0c0'], params: { span: 3.12, height: 0.27, grain: 0.76, waves: 3.7 }, speed: 0.73 },
    planer: { about: 'Thick curls from a hand plane pile into two coarse banks.', colors: ['#bc6c39', '#552b26', '#f5bc6d', '#ffebb5'], params: { grain: 1.55, waves: 1.89, height: 0.61, count: 24 } },
    gust: { about: 'A quick crosswind sends a thick spray of fine dust off the surface.', speed: 1.46, params: { speed: 1.24, count: 84, scatter: 1.55, grain: 0.85, height: 0.56 } },
  },
  build(fx) {
    const { span, height, waves, grain, scatter, count, speed } = fx.p as Record<'span' | 'height' | 'waves' | 'grain' | 'scatter' | 'count' | 'speed', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const size = [span * k, 1.6 * k] as const;
    const close = { size: (u: number) => 1 - ease.smooth(Math.min(1, u * 1.25)) };
    fx.shape(joinersBench, {
      name: 'bench', pos: [0, 0, -0.14], facing: 'upright', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { grain: phase }, close,
    });
    // Two staggered rows share a wind direction, with the back row running ahead of the front.
    for (const back of [true, false]) {
      fx.shape(sawdustDrift, {
        name: back ? 'drifts' : 'ridges', pos: [0, 0, back ? -0.02 : 0.26], facing: 'upright', size, close,
        color: back ? 'secondary' : 'primary', color2: back ? 'primary' : 'accent', color3: back ? 'accent' : 'core', glow: 0,
        p: {
          phase: phase + (back ? 2.15 : 0), pitch: waves, grain: grain * (back ? 0.8 : 1),
          height: height * (back ? 0.87 : 1), depth: scatter, bed: back ? 0.15 : -0.042,
          travel: u => calm ? 0.024 * Math.sin(TAU * u) : u + 0.026 * Math.sin(TAU * u + phase),
        },
      });
    }
    const air = (calm ? 0.24 : 1) * k;
    const chip = grain * k * (fx.look.theme.pixel > 0 ? 0.73 : 1);
    fx.sprites({
      name: 'shavings', sprite: 'shard', rate: count * fx.intensity, life: [0.58, 1],
      from: { shape: 'line', from: [-0.84 * span * k, 0.34 * k], to: [0.53 * span * k, 0.48 * k] },
      dir: 1.06, spread: 0.66, speed: [1.1 * speed * air, 2.58 * speed * air], gravity: 3.3 * speed * air,
      size: [0.026 * chip, 0.058 * chip], sizeOver: u => Math.sin(Math.PI * u) ** 0.65,
      rot: [-1.1, 1.1], aspect: [1.18, 2.35], spin: [-4 * air, 4 * air],
      color: ['primary', 'core', 'accent'], glow: 0, close: { size: u => Math.max(0, 1 - 3 * u) },
      depthOffset: p => (p.r[3] - 0.5) * 0.85 * (0.3 + 0.7 * p.u) + 0.08,
    });
    fx.sound('sweep', { loop: true, volume: 0.09, pitch: 0.72 });
  },
});
