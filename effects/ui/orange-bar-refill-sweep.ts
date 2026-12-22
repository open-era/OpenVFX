import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { refillGauge } from '../../shapes/refill-gauge.ts';

type Param = 'length' | 'height' | 'start' | 'sweepTime' | 'divisions' | 'band' | 'softness';
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const LIFT = 1.05;
const AWAY = (2 - Math.sqrt(3)) * LIFT;

// Exact slanted chamfered housing matching shapes/refill-gauge.ts in world units (inset for gl2).
function buildGaugeOutline(length: number, h: number): readonly Vec2[] {
  const hw = length * 0.89 - 0.04 * h;
  const hh = 0.59 * h;
  const c = 0.17 * h;
  const raw: readonly Vec2[] = [
    [-hw + c, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c],
    [hw - c, hh], [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c],
  ];
  return raw.map(([qx, qy]) => [qx + 0.24 * qy, qy]);
}

function draw(fx: Fx<Param>, calm: boolean) {
  const { length, height, start, sweepTime, divisions, band, softness } = fx.p;
  const finish = 0.09 + sweepTime / fx.duration;
  const begin = calm ? 0.72 + start * 0.25 : start;
  const progress = (u: number) => clamp((u - 0.09) / (finish - 0.09));
  const level = (u: number) => {
    const t = progress(u);
    return begin + (1 - begin) * (0.36 * t + 0.64 * ease.smooth(t));
  };
  const open = (u: number) => ease.outCubic(clamp(u / 0.105)) * ease.smooth(clamp((0.96 - u) / 0.18));
  const settle = (u: number) => calm ? 0 : Math.sin(Math.PI * clamp((u - finish) / 0.13));
  const h = height * Math.pow(fx.intensity, 0.25);
  const meshSize = (u: number) => open(u) * (1 + 0.15 * settle(u));
  const size = [(u: number) => length * (0.66 + 0.34 * open(u)),
    (u: number) => h * meshSize(u)] as const;
  const shared = { aspect: length / h, level, divisions: Math.round(divisions) };
  const shine = fx.rand.range(0.83, 1.08);
  const warm = !fx.recoloured('charge');
  const planeZ = -AWAY;
  const faceZ = (front: number) => (u: number): Vec3 => [0, LIFT, planeZ + front * meshSize(u)];
  const depth = 0.24;

  // 1. Chunky beveled 3D slanted gauge housing behind the painted track/charge/sweep planes.
  fx.mesh({
    name: 'track', dur: fx.duration,
    geometry: { kind: 'extrude' as const, depth, bevel: 0.015, outline: buildGaugeOutline(length, h) },
    pos: [0, AWAY, LIFT], size: open,
    variation: 0, rot: 0, color: 'secondary', color2: 'accent', color3: 'core',
    emissive: 0, rim: 0.24,
    fallback: {
      shape: refillGauge,
      spec: { size, color: 'secondary', color2: 'accent', color3: 'core', glow: 0, p: { ...shared, layer: 0 } },
    },
  });

  // 2. Depth-layered upright track, enamel charge fill, and traveling light sweep.
  fx.shape(refillGauge, {
    name: 'track', pos: faceZ(depth * 0.5 + 0.008), facing: 'upright', size,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
    p: { ...shared, layer: 0 },
  });
  fx.shape(refillGauge, {
    name: 'charge', pos: faceZ(depth * 0.5 + 0.026), facing: 'upright', size,
    color: warm ? 'gold' : 'primary', color2: warm ? 'bad' : 'secondary',
    color3: warm ? 'core' : 'accent', glow: 0, p: { ...shared, layer: 1 },
  });
  const sweepAlpha = (u: number) => (calm ? 0.5 : 1) * ease.smooth(clamp(u / 0.13)) * ease.smooth(clamp((finish + 0.115 - u) / 0.13));
  fx.shape(refillGauge, {
    name: 'sweep', pos: faceZ(depth * 0.5 + 0.048), facing: 'upright', size,
    color: fx.recoloured('sweep') ? 'primary' : 'gold', color2: 'core', color3: 'accent',
    glow: calm ? 0 : 0.23,
    p: { ...shared, layer: 2, band, softness: calm ? 1 : softness, gleam: shine, strength: sweepAlpha },
  });
  fx.sound('sweep', { at: 0.09 * fx.duration, volume: 0.32 });
  fx.sound('sparkle', { at: finish * fx.duration, volume: 0.38, pitch: 1.25 });
  fx.signal('full', finish * fx.duration);
}

export default defineEffect({
  id: 'ui.orange-bar-refill-sweep',
  title: 'Orange bar refill sweep',
  category: 'ui',
  use: 'Center this gauge over a character or HUD slot when a pickup restores energy to full.',
  find: {
    en: ['orange bar refill sweep', 'energy meter recharge', 'stamina bar filling up', 'health bar restoration', 'progress bar light sweep'],
    zh: ['橙色进度条回满', '能量条补充', '体力槽恢复', '血条扫光'],
  },
  events: ['pickup.powerup', 'pickup.health'],
  timing: 'once', duration: 1.4, center: [0, LIFT], extent: 2.6, extentMax: 3.4,
  kind: 'sweep', objects: ['track'],
  params: {
    length: { default: 2.5, min: 1.9, max: 3.3, about: 'Half-length of the gauge including end clearance.' },
    height: { default: 0.41, min: 0.27, max: 0.55, about: 'Half-height of the gauge including room for the glint.' },
    start: { default: 0.16, min: 0.04, max: 0.55, about: 'Fraction of the charge already in the bar.' },
    sweepTime: { default: 0.79, min: 0.44, max: 0.91, about: 'Seconds for the moving edge to reach full charge.' },
    divisions: { default: 8, min: 3, max: 12, about: 'Number of intervals indicated by the notches on the rail.' },
    band: { default: 0.19, min: 0.085, max: 0.42, about: 'Width of the bright wake as a fraction of the gauge.' },
    softness: { default: 0.17, min: 0.03, max: 1, about: 'Spread the narrow leading blade into a diffuse patch.' },
  },
  variants: {
    palePatch: {
      about: 'A soft pool of pearl light washes across a cool, pale refill for gentle recovery.',
      colors: ['#abd9e6', '#507997', '#a4c5dc', '#fffef1'],
      params: { band: 0.37, softness: 1, sweepTime: 0.91, divisions: 4, height: 0.46 },
    },
    quickBoost: {
      about: 'A short, thick lime gauge snaps from half charge to full for a small power-up.',
      colors: ['#b1f956', '#298452', '#75cb59', '#ffffb0'], speed: 1.3,
      params: { length: 1.9, height: 0.52, start: 0.5, divisions: 3, sweepTime: 0.45 },
    },
    fineMeter: {
      about: 'A slim violet meter with close ticks and a narrow highlight for a precise cooldown.',
      colors: ['#b788ff', '#54359c', '#f293ff', '#fff1ff'],
      params: { height: 0.27, band: 0.09, divisions: 12, start: 0.06 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
