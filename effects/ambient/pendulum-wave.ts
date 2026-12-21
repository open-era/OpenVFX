import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';

const period = 4;
const release = 0.45;

export default defineEffect({
  id: 'ambient.pendulum-wave',
  title: 'Rolling pendulum wave',
  category: 'ambient',
  use: 'Centre this looping row of suspended balls in a kinetic sculpture to send a rolling wave from one end to the other.',
  find: {
    en: ['swinging balls forming rolling wave', 'pendulum wave', 'out of phase pendulums', 'kinetic sculpture', 'hanging spheres swinging in sequence'],
    zh: ['摆球波浪', '波浪摆', '依次摆动的悬挂小球', '单摆阵列', '动态雕塑'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: period, attack: 0, release,
  extent: 3.35, extentMax: 4.25,
  kind: 'sweep', objects: ['rail', 'cords'],
  params: {
    count: { default: 12, min: 7, max: 16, about: 'Number of suspended balls along the rail.' },
    span: { default: 5.5, min: 4.2, max: 6.8, about: 'Distance between the outermost hinges.' },
    length: { default: 2.7, min: 2, max: 3.35, about: 'Length of each taut cord from hinge to ball centre.' },
    radius: { default: 0.18, min: 0.115, max: 0.3, about: 'Ball radius, limited by the spacing of the hinges.' },
    swing: { default: 0.69, min: 0.35, max: 0.91, about: 'Maximum swing angle on either side of vertical in radians.' },
    waves: { default: 1.22, min: 0.68, max: 1.85, about: 'Wavelengths carried across the row from left to right.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole swings in each four-second loop.' },
    gauge: { default: 0.055, min: 0.032, max: 0.08, about: 'Thickness of the suspension cords.' },
  },
  variants: {
    longSwell: { about: 'A slow, broad swell runs through seven heavy balls.', speed: 0.8,
      params: { count: 7, waves: 0.72, length: 3.25, radius: 0.3, cycles: 1, gauge: 0.05 } },
    ripples: { about: 'Two close ripples chase each other along a wide bank of fine beads.',
      params: { count: 16, span: 6.7, waves: 1.83, cycles: 3, length: 2.2, radius: 0.16, gauge: 0.036 } },
    highArc: { about: 'A compact row swings high on short cords.',
      params: { count: 9, span: 4.3, swing: 0.9, waves: 1, length: 2.35 }, hue: 95 },
  },
  build(fx) {
    const { count, span, length, radius, swing, waves, cycles, gauge } = fx.p as Record<
      'count' | 'span' | 'length' | 'radius' | 'swing' | 'waves' | 'cycles' | 'gauge', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(fx.reduced ? Math.max(6, count * 0.65) : count);
    const pitch = span * k / (n - 1);
    const r = Math.min(radius * k, pitch * 0.43);
    const reach = length * k;
    const pivot = reach * 0.52;
    const start = fx.rand.angle();
    const calm = fx.reduced;
    const amplitude = swing * (calm ? 0.33 : 1);
    const rate = TAU * (calm ? 1 : Math.round(cycles)) / period;
    const half = span * k / 2;
    const close = {
      size: (u: number) => 1 - ease.smooth(clamp01(u / 0.8)),
      alpha: (u: number) => 1 - ease.smooth(clamp01((u - 0.45) / 0.35)),
    };

    // A raised viewing angle makes the fore-and-aft travel legible in the flat projection.
    // Rotate the pendulum plane before projecting it, keeping each cord taut.
    const tilt = 0.56;
    const yaw = 0.125;
    const position = (i: number, t: number) => {
      const along = i / (n - 1);
      // A gentle phase ripple travels the rail once per loop without adding a swing.
      const drift = calm ? 0 : 0.22 * Math.sin(TAU * (t / period - along));
      const theta = amplitude * Math.sin(start + rate * t - TAU * waves * along + drift);
      const x = pitch * i - half;
      const side = reach * Math.sin(theta);
      const down = reach * Math.cos(theta);
      const dx = side * Math.sin(yaw);
      const dy = -down * Math.cos(tilt) - side * Math.cos(yaw) * Math.sin(tilt);
      // Foreshorten the view axis to keep the full arc inside the flat host's depth slab.
      const z = 0.008 * (side * Math.cos(yaw) * Math.cos(tilt) - down * Math.sin(tilt)) / reach;
      return { x, dx, dy, z, depth: side / reach };
    };

    for (const bevel of [false, true]) {
      fx.ribbon({ name: 'rail', width: (bevel ? 0.035 : 0.12) * k, segments: 4, close,
        path: s => [(2 * s - 1) * (half + 0.18 * k), pivot + (bevel ? 0.038 * k : 0)],
        color: bevel ? 'accent' : 'secondary', taper: () => 1, glow: 0 });
    }

    // The ribbon API takes the projection of the same arc as the spatial marks.
    for (let i = 0; i < n; ++i) {
      fx.ribbon({ name: 'cords', width: gauge * k, segments: 3, close,
        path: (s, u) => {
          const { x, dx, dy } = position(i, u * period);
          return [x + dx * s, pivot + dy * s];
        },
        taper: () => 1, color: ['accent', 'primary', 'primary'], glow: 0.1 });
    }
    for (const name of ['rail', 'balls', 'reflections'] as const) {
      fx.sim({ name, init: () => 0, step() {},
        draw(_, pen, t, io) {
          const weight = io.stopped ? close.size(io.sinceStop / release) : 1;
          if (weight <= 0) return;
          for (let i = 0; i < n; ++i) {
            const { x, dx, dy, z, depth } = position(i, t);
            const size = r * (1 + 0.15 * depth) * weight;
            const cx = x + dx;
            const cy = pivot + dy;
            if (name === 'rail') {
              pen.mark({ sprite: 'disc', color: 'accent', x, y: pivot, z: 0, size: 0.09 * k * weight, glow: 0 });
            } else if (name === 'balls') {
              pen.mark({ sprite: 'disc', color: 'secondary', x: cx, y: cy, z, size, glow: 0 });
              pen.mark({ sprite: 'disc', color: 'primary', x: cx - size * 0.09, y: cy + size * 0.13,
                z, size: size * 0.81, glow: 0 });
            } else {
              pen.mark({ sprite: 'disc', color: 'accent', x: cx - size * 0.24, y: cy + size * 0.32,
                z, size: size * 0.46, glow: 0.12 });
              pen.mark({ sprite: 'disc', color: 'core', x: cx - size * 0.32, y: cy + size * 0.43,
                z, size: size * 0.22, glow: 0.3 });
            }
          }
        },
      });
    }
    fx.sound('hum', { loop: true, volume: 0.12, pitch: 0.85 });
  },
});
