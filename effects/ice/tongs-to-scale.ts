import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { counterScale, frozenBlock, liftingTongs, weighPan } from '../../shapes/ice-tongs-to-scale.ts';

const phase = (u: number, a: number, b: number) => ease.smooth(clamp01((u - a) / (b - a)));

export default defineEffect({
  id: 'ice.tongs-to-scale', category: 'ice', title: 'Ice tongs swinging a block onto a scale',
  use: 'Place at the foot of a counter scale to grip a block of ice, swing it onto the pan and register its weight.',
  find: {
    en: ['tongs swinging ice onto scale', 'ice tongs lifting a block', 'weigh ice on a spring scale', 'ice block landing in weighing pan', 'ice clamp transfer'],
    zh: ['冰钳夹起冰块放上秤盘', '冰块称重', '冰夹摆动', '弹簧秤指针转动'],
  },
  events: ['pickup.item', 'ui.confirm'], kind: 'figure', objects: ['scale', 'pan', 'tongs'], elemental: true,
  timing: 'once', duration: 2.35, center: [-0.79, 2.1], extent: 2.55, extentMax: 3.24,
  params: {
    reach: { default: 2.32, min: 2.03, max: 2.78, about: 'Horizontal reach of the tongs at pickup.' },
    block: { default: 0.62, min: 0.47, max: 0.72, about: 'Half-size of the ice before beveling.' },
    lift: { default: 0.79, min: 0.49, max: 1.14, about: 'Height of the transfer arc above the pan.' },
    transfer: { default: 0.56, min: 0.46, max: 0.63, about: 'Fraction of play elapsed when the ice meets the pan.' },
    gauge: { default: 0.062, min: 0.044, max: 0.082, about: 'Thickness of the steel bows and grips.' },
    panWidth: { default: 1.12, min: 0.94, max: 1.36, about: 'Half span of the rolled weighing pan.' },
    weight: { default: 2.95, min: 1.4, max: 3.78, about: 'Dial travel in radians under the load.' },
    chips: { default: 17, min: 6, max: 32, about: 'Splinters shaken free at contact.' },
  },
  variants: {
    heavy: { about: 'A hefty block loads the wide pan to nearly full scale.', speed: 0.81, params: { block: 0.72, panWidth: 1.35, weight: 3.74, gauge: 0.08, chips: 30 } },
    sample: { about: 'Weigh a small sample in a quick, low pass.', speed: 1.22, params: { reach: 2.04, block: 0.47, lift: 0.5, weight: 1.42, chips: 7 } },
    highSwing: { about: 'Long reach and a tall arc bring the ice in from afar.', params: { reach: 2.76, lift: 1.13, transfer: 0.62, gauge: 0.05 }, hue: 38 },
  },
  build(fx) {
    const { reach, block, lift, transfer, gauge, panWidth, weight, chips } = fx.p as Record<
      'reach' | 'block' | 'lift' | 'transfer' | 'gauge' | 'panWidth' | 'weight' | 'chips', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const grain = fx.rand.next();
    const depth = fx.rand.range(0.36, 0.74) * (calm ? 0.15 : 1);
    const at = fx.duration * transfer;
    const enter = (u: number) => phase(u, 0, 0.084);
    const scale = (u: number) => k * enter(u) * (1 - phase(u, 0.81, 0.966));
    const settle = (u: number) => Math.max(0, u - transfer);
    const travel = (u: number) => phase(u, 0.132, transfer - 0.045);
    const press = (u: number) => {
      const t = settle(u);
      return (0.045 + weight * 0.012) * (phase(t, 0, 0.052) + (calm ? 0 : 1.15 * Math.sin(56 * t) * Math.exp(-20 * t)));
    };
    const panY = (u: number) => 1.4 - press(u);
    fx.shape(disc, { name: 'scale', space: 'ground', size: [u => 1.32 * scale(u), u => 0.32 * scale(u)],
      color: 'secondary', color2: 'primary', p: { radius: 0.62, hole: -0.1 } });
    fx.shape(counterScale, { name: 'scale', pos: u => [0, 0.68 * scale(u)], size: u => 0.84 * scale(u),
      color: 'accent', color2: 'secondary', color3: 'core',
      p: { reading: u => {
        const t = settle(u);
        return weight * (ease.outCubic(clamp01(t / 0.1)) - (calm ? 0 : 0.27 * Math.exp(-15 * t) * Math.sin(57 * t)));
      } } });
    fx.shape(weighPan, { name: 'pan', pos: u => [0, panY(u) * scale(u)],
      size: [u => panWidth * scale(u), u => 0.26 * scale(u)], color: 'primary', color2: 'secondary', color3: 'core' });

    // A half ellipse in the horizontal plane. Project depth into elevation and apparent size together,
    // using the same local frame for the ice and both tips until the jaws open.
    const arc = (u: number) => Math.sin(Math.PI * travel(u));
    const z = (u: number) => depth * arc(u);
    const view = (u: number) => 1 / (1 - z(u) * 0.125);
    const turn = (u: number) => (calm ? 0.025 : 0.24 + 0.08 * grain) * Math.sin(Math.PI * 2 * travel(u));
    const x = (u: number) => -reach * (calm ? 0.38 : 1) * (1 + Math.cos(Math.PI * travel(u))) * 0.5;
    const y = (u: number) => panY(u) + 0.13 + 0.78 * block - (calm ? 0 : 0.89) * (1 - phase(u, 0.12, transfer * 0.62))
      + (calm ? 0.14 : lift) * arc(u) - z(u) * 0.22 + 0.1 * (1 - phase(u, transfer - 0.07, transfer));
    const body = (u: number) => scale(u) * view(u);
    fx.shape(frozenBlock, { name: 'ice', pos: u => [x(u) * scale(u), y(u) * scale(u)], rot: turn,
      size: u => block * body(u), color: 'primary', color2: 'secondary', color3: 'core',
      p: { grain, yaw: u => 0.21 + 0.08 * grain + 0.16 * arc(u), shine: u => 0.4 * arc(u) - 0.18 } });
    const open = (u: number) => 1 - phase(u, 0.065, 0.145) + phase(u, transfer, transfer + 0.067);
    const retract = (u: number) => phase(u, transfer + 0.04, transfer + 0.2);
    const arm = (u: number) => (0.63 + 0.5 * block) * body(u);
    fx.shape(liftingTongs, { name: 'tongs', size: u => arm(u) * (1 - phase(u, transfer + 0.13, transfer + 0.235)),
      pos: u => [x(u) * scale(u) - 0.7 * arm(u) * Math.sin(turn(u)) - 0.25 * retract(u) * k,
        y(u) * scale(u) + 0.7 * arm(u) * Math.cos(turn(u)) + (calm ? 0.24 : 0.85) * retract(u) * k],
      rot: u => turn(u) + 0.12 * retract(u), color: 'accent', color2: 'secondary', color3: 'core',
      p: { gap: u => 0.85 * block / (0.63 + 0.5 * block) + 0.202 * open(u), gauge } });
    for (const sign of [-1, 1]) {
      fx.field({ name: 'chips', at, count: Math.ceil(chips * fx.intensity / 2), life: [0.21, 0.4], sprite: 'shard',
        from3d: { shape: 'sphere', at: [sign * block * 0.74 * k, 1.53 * k, 0], r: 0.064 * k },
        dir: sign > 0 ? 0.85 : Math.PI - 0.85, spread: 1.28, tilt: sign * depth * 0.55, speed: [1.6 * k, 4.2 * k],
        gravity: 12 * k, drag: 1.3, spin: [-9, 9], size: [0.066 * k, 0.13 * k], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.38 });
    }
    fx.signal('weighed', at);
    fx.sound('hit', { at: fx.duration * 0.14, pitch: 1.55, volume: 0.24 });
    fx.sound('whoosh', { at: at * 0.42, pitch: 1.25, volume: 0.28 });
    fx.sound('hit', { at, pitch: 1.13, volume: 0.58 });
    fx.sound('coin', { at: at + 0.22, volume: 0.25 });
  },
});
