import { defineEffect, ease } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'ui.ricochet-aim-fan',
  title: 'Ricochet aim fan',
  category: 'ui',
  use: 'Place at the predicted contact point to show a bank shot and the possible paths on either side of its reflection.',
  find: {
    en: ['ricochet aim lines fan out', 'bank shot trajectory preview', 'projected bounce paths', 'reflected shot aiming guide', 'ricochet spread indicator'],
    zh: ['跳弹瞄准线扇形展开', '反弹弹道预测', '反射路径指示', '弹射瞄准辅助线'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 1.5, extent: 2.35, extentMax: 3.15, center: [0.3, 1],
  kind: 'hud', objects: [],
  params: {
    pairs: { default: 2, min: 1, max: 3, about: 'Number of alternative paths on each side of the true reflection.' },
    spread: { default: 60, min: 38, max: 72, about: 'Full angle between the outside guides in degrees.' },
    angle: { default: 43, min: 39, max: 54, about: 'Angle of incidence above the surface in degrees.' },
    reach: { default: 2.55, min: 2, max: 3.15, about: 'Length of the reflected path in units.' },
    approach: { default: 2.25, min: 1.5, max: 2.95, about: 'Length of the incoming shot guide in units.' },
    weight: { default: 0.088, min: 0.065, max: 0.115, about: 'Width of a dashed guide in units.' },
    tip: { default: 0.19, min: 0.14, max: 0.26, about: 'Length of the arrowheads in units.' },
    contact: { default: 0.21, min: 0.15, max: 0.3, about: 'Radius of the contact reticle in units.' },
    drawTime: { default: 0.35, min: 0.19, max: 0.61, about: 'Seconds for the projected lines to extend after contact.' },
  },
  variants: {
    precision: { about: 'Three long, fine guides frame a tight bank shot.', params: { pairs: 1, spread: 38, reach: 3.1, weight: 0.067, contact: 0.16 } },
    scatter: { about: 'Seven widely separated arrows show a broad deflection cone.', params: { pairs: 3, spread: 72, angle: 52, drawTime: 0.5 }, hue: 84 },
    quickRead: { about: 'A short, heavy projection snaps open for a quick aim check.', params: { approach: 1.5, reach: 2, weight: 0.082, tip: 0.25, drawTime: 0.19 }, speed: 1.3, hue: -65 },
  },
  build(fx) {
    const { pairs, spread, angle, reach, approach, weight, tip, contact, drawTime } = fx.p as Record<
      'pairs' | 'spread' | 'angle' | 'reach' | 'approach' | 'weight' | 'tip' | 'contact' | 'drawTime', number>;
    const side = Math.round(pairs);
    const rad = Math.PI / 180;
    const dx = Math.cos(angle * rad), dy = Math.sin(angle * rad);
    const w = weight * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 0.16);
    const hit = 0.22;
    const close = (u: number) => 1 - clamp((u - 0.72) / 0.18) ** 2;
    const strike = (u: number) => clamp(u * 1.5 / hit);
    const lock = (u: number) => ease.outCubic(clamp((u * 1.5 - hit) / 0.14)) * close(u);

    // A short tangent under the pivot makes the change of direction legible without drawing scenery.
    for (const sign of [-1, 1]) {
      fx.ribbon({ alpha: close, name: 'surface', segments: 2, color: ['secondary', 'primary'],
        path: s => [sign * (0.8 - 0.68 * s), -contact * 0.52],
        width: u => w * 1.2 * ease.outCubic(strike(u)) * close(u), taper: s => 0.3 + 0.7 * s });
      for (let j = 0; j < 3; j++) {
        fx.ribbon({ alpha: close, name: 'surface', segments: 2, color: 'secondary',
          path: s => [sign * (0.26 + j * 0.17) - 0.1 * s, -contact * 0.52 - s * 0.12],
          width: u => w * 0.7 * strike(u) * close(u) });
      }
    }
    fx.ribbon({ alpha: close, name: 'approach', color: ['secondary', 'accent'], segments: 5,
      path: s => [-dx * approach * (1 - s), dy * approach * (1 - s)],
      head: strike, width: u => 1.6 * w * close(u), taper: s => 0.45 + 0.55 * s });
    fx.shape(disc, { name: 'shot', p: { radius: 0.52, hole: -0.1 }, color: 'core', glow: 0.65,
      pos: u => [-dx * approach * (1 - strike(u)), dy * approach * (1 - strike(u))],
      size: u => contact * (0.86 + 0.27 * Math.sin(Math.PI * strike(u))) * close(u) });

    for (let i = -side; i <= side; i++) {
      const central = i === 0;
      const offset = i / side;
      const a = (angle + offset * spread / 2) * rad;
      const x = Math.cos(a), y = Math.sin(a);
      const end = reach * (1 - 0.1 * Math.abs(offset));
      const arrow = Math.min(tip, end * spread * rad / (side * 2) * 0.68) * (central ? 1.3 : 1);
      const start = contact * 0.85;
      const run = end - arrow - start;
      const t = (u: number) => clamp((u * 1.5 - hit - 0.09 * Math.abs(offset)) / drawTime);
      const progress = (u: number) => 1 - (1 - t(u)) ** 2;
      const count = central ? 1 : 5;
      for (let j = 0; j < count; j++) {
        const from = start + run * j / count;
        const len = run * (central ? 1 : 0.68) / count;
        fx.ribbon({ alpha: close, name: central ? 'reflection' : 'alternatives', segments: central ? 6 : 2,
          path: s => [x * (from + s * len), y * (from + s * len)],
          head: u => clamp((progress(u) * run + start - from) / len),
          width: u => w * (central ? 1.5 : 1) * clamp((progress(u) * run + start - from) / 0.08) * close(u),
          taper: () => 1,
          color: central ? ['primary', 'core', 'primary'] : i < 0 ? 'secondary' : 'accent', glow: central ? 0.55 : 0.15 });
      }
      fx.ribbon({ alpha: close, name: 'arrowheads', segments: 3, color: central ? 'core' : 'primary',
        path: s => [x * (end - arrow * (1 - s)), y * (end - arrow * (1 - s))],
        width: u => arrow * 1.1 * ease.outCubic(clamp((progress(u) - 0.88) / 0.12)) * close(u), taper: s => 1 - s });
      if (central) {
        const travel = (u: number) => clamp((u * 1.5 - hit - drawTime - phase) / 0.46);
        fx.ribbon({ alpha: close, name: 'shot', color: ['accent', 'core'], segments: 4, glow: 0.65,
          path: s => [x * (start + s * run), y * (start + s * run)],
          head: travel, tail: u => clamp(travel(u) * 1.2 - 0.2),
          width: u => w * 2.7 * Math.sin(Math.PI * travel(u)) * close(u) });
      }
    }
    fx.shape(ring, { name: 'pivot', color: 'accent', p: { radius: 0.55, width: 0.15 },
      size: u => contact * 1.73 * lock(u) * (1 + 0.12 * Math.sin(2 * Math.PI * (u + phase))) });
    fx.sound('hit', { at: hit, volume: 0.22, pitch: 1.6 });
  },
});
