import { defineEffect, TAU } from '../../core/index.ts';
import { barleyPatch, rotorShadow, tiltingRotor } from '../../shapes/propeller-swing.ts';

type Knob = 'radius' | 'span' | 'height' | 'tilt' | 'blades' | 'spins' | 'reach' | 'tufts' | 'chaff';

export default defineEffect({
  id: 'shadow.tilting-propeller',
  title: 'Swinging shadow from tilting propeller',
  category: 'shadow',
  use: 'Place on a barley field beneath a hovering propeller to rock its head and swing its long blade shadow across the crop.',
  find: {
    en: ['swinging shadow from tilting propeller', 'tilting propeller shadow', 'wobbling rotor shadow on barley', 'rocking propeller cast shadow', 'swinging blade shadow over crop'],
    zh: ['倾斜螺旋桨投下摆动的影子', '螺旋桨摆动阴影', '麦田上摇晃的螺旋桨影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 3.2, center: [0, 0.42], extentMax: 4.35,
  kind: 'shadow', objects: ['barley', 'propeller'],
  params: {
    radius: { default: 2.7, min: 2.0, max: 3.4, about: 'Half-width of the barley patch in world units.' },
    span: { default: 1.35, min: 1.0, max: 1.8, about: 'Half-span of the propeller blades.' },
    height: { default: 1.95, min: 1.4, max: 2.5, about: 'Height of the hovering propeller above the field.' },
    tilt: { default: 0.64, min: 0.24, max: 0.82, about: 'Largest tilt of the propeller disc in radians.' },
    blades: { default: 3, min: 2, max: 5, about: 'Number of blades on the propeller.' },
    spins: { default: 2, min: 1, max: 4, about: 'Turns of the propeller per cycle.' },
    reach: { default: 0.55, min: 0.34, max: 0.74, about: 'Cast shadow offset per unit of propeller height.' },
    tufts: { default: 8, min: 5, max: 12, about: 'Barley tufts per half-width of the patch.' },
    chaff: { default: 8, min: 0, max: 16, about: 'Loose barley motes per second; 0 for none.' },
  },
  variants: {
    wideTwo: {
      about: 'Two broad slow blades rock hard and swing a heavy shadow across a wider field.',
      params: { blades: 2, span: 1.6, tilt: 0.78, spins: 1, radius: 3.1 }, speed: 0.8,
    },
    highSun: {
      about: 'A tall, gently wobbling five-blade rotor casts a short shadow close beneath it.',
      params: { blades: 5, height: 2.4, reach: 0.34, tilt: 0.3, span: 1.1 }, speed: 1.25,
    },
    bareField: {
      about: 'A long clean swing with the rotor left to the game, only its shadow crossing the barley.',
      parts: { propeller: { off: true }, chaff: { off: true } }, params: { reach: 0.64, tilt: 0.74, spins: 1 },
    },
  },
  build(fx) {
    const { radius, span, height, tilt, blades, spins, reach, tufts, chaff } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const nb = Math.max(2, Math.round(blades));
    const R = radius * k, S = span * k, H = height * k;
    const hub = 0.19 * k, bladeW = 0.23 * k;
    const motion = fx.reduced ? 0.16 : 1;
    const turns = Math.max(1, Math.round(spins * (fx.reduced ? 0.25 : 1) * nb)) / nb;
    const phase = fx.rand.angle();
    const spinPhase = fx.rand.angle();
    const offset = fx.rand.range(0, 1);
    const sx = reach * 0.78, sy = -reach * 0.62;
    const theta = (u: number) => spinPhase + TAU * turns * u;
    const swing = (u: number) => 0.38 * S * motion * Math.sin(TAU * u + phase);
    const tau = (u: number) => tilt * motion * (0.55 + 0.45 * Math.abs(Math.sin(TAU * u + phase)));
    const psi = (u: number) => phase + 0.2 + 1.0 * motion * Math.sin(TAU * u + phase + 0.6);
    const cx = (u: number) => swing(u) + H * sx;
    const cy = H * sy;
    const close = { size: (u: number) => Math.max(0, 1 - u / 0.86) ** 2 };
    const solid = fx.look.solid > 0 ? 1 : 0;

    fx.shape(barleyPatch, {
      name: 'barley', space: 'ground', size: R, close, glow: 0,
      color: fx.recoloured('barley') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      p: { tufts: Math.round(tufts), offset, phase, sway: motion * 0.24 },
    });
    const recol = fx.recoloured('shadow');
    fx.shape(rotorShadow, {
      name: 'shadow', space: 'ground', size: R, close, glow: 0,
      color: recol ? 'primary' : 'dark', color2: 'secondary', color3: 'accent',
      p: { radius: R, span: S, hub, bladeW, sx, sy, angle: theta, tau, psi, blades: nb, cx, cy, solid,
        paint: recol ? 1 : 0 },
    });
    fx.sprites({
      name: 'chaff', sprite: 'shard', rate: chaff * fx.intensity, life: [0.5, 1],
      from: { shape: 'disc', at: [0, 0], r: R * 0.72 },
      flight: { from3d: { shape: 'sphere', at: [0, 0.35, 0], r: R * 0.5 }, tilt: 0.25, dragZ: 1 },
      dir: Math.PI / 2, spread: 1.5, speed: [0.5, 1.3], gravity: -1.1, drag: 0.8, spin: [-3, 3],
      size: [0.05, 0.1], aspect: 1.6, sizeOver: (u: number) => Math.min(1, u * 6) * (1 - u * 0.6),
      alphaOver: (u: number) => Math.min(1, u * 5) * Math.max(0, 1 - u * 1.1),
      color: ['accent', 'core'], glow: 0, close: { size: (u: number) => Math.max(0, 1 - 3.2 * u) },
    });
    fx.shape(tiltingRotor, {
      name: 'propeller', pos: (u: number) => [swing(u), H], size: S * 1.2, close, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { quad: S * 1.2, angle: theta, tau, psi, blades: nb, span: S, hub, bladeW, elev: 0.873 },
    });
    fx.sound('whoosh', { loop: true, volume: 0.09 + 0.05 * motion, pitch: 0.6 });
    fx.sound('wind', { loop: true, volume: 0.05, pitch: 0.7 });
  },
});
