import { defineEffect, ease } from '../../core/index.ts';

const duration = 2.65;
const unit = (v: number) => Math.max(0, Math.min(1, v));

export default defineEffect({
  id: 'ambient.yarn-dandelions',
  title: 'Dandelion seeds blowing off yarn',
  category: 'ambient',
  use: 'Place at the middle of a yarn strand when a passing breeze frees the dandelion fluff caught in its twist.',
  find: {
    en: ['dandelion seeds blowing off yarn', 'wind lifting seed parachutes from wool', 'tufted seeds caught on thread', 'dandelion fluff drifting away'],
    zh: ['蒲公英种子从毛线上吹走', '风吹散毛线上的蒲公英', '绒毛种子随风飘起'],
  },
  events: ['hit.light'], timing: 'once', duration,
  center: [0.42, 0.86], extent: 2.46, extentMax: 3.3,
  kind: 'motes', objects: ['yarn', 'twist'],
  params: {
    count: { default: 7, min: 3, max: 10, about: 'Number of seeds snagged along the yarn.' },
    span: { default: 3.5, min: 2.6, max: 4.3, about: 'Length of the strand between its frayed ends.' },
    thickness: { default: 0.17, min: 0.1, max: 0.25, about: 'Thickness of the twisted wool.' },
    sag: { default: 0.38, min: 0.12, max: 0.68, about: 'Height of the ends above the middle of the strand.' },
    tuft: { default: 1, min: 0.72, max: 1.35, about: 'Size of the silky fan and its hanging seed.' },
    breeze: { default: 1.06, min: 0.45, max: 1.55, about: 'Speed of the breeze carrying the tufts to the right.' },
    loft: { default: 2.1, min: 1.35, max: 2.65, about: 'Upward kick when each seed comes free.' },
    stagger: { default: 0.8, min: 0.36, max: 1.12, about: 'Seconds for the gust to travel along the wool.' },
  },
  variants: {
    looseWool: { about: 'Three broad seed fans lift lazily from a thick, slack strand.', speed: 0.78,
      params: { count: 3, tuft: 1.34, thickness: 0.24, sag: 0.66, breeze: 0.52 } },
    crosswind: { about: 'A brisk gust strips a taut fine thread almost all at once.', speed: 1.25,
      params: { count: 9, tuft: 0.79, sag: 0.13, thickness: 0.11, stagger: 0.39, breeze: 1.53, loft: 1.45 } },
    sunset: { about: 'Cream parachutes float high above a wine-red strand in evening light.',
      colors: ['#fb9661', '#943653', '#ffcf79', '#fff5d8'], params: { loft: 2.6, breeze: 0.68, stagger: 1.1, count: 5 } },
    fieldDrift: { about: 'Nine large pale tufts drift low and slow across an open field with no strand in sight.',
      colors: ['#f7d98b', '#6f8f4a', '#fff0c2', '#fffbe8'], speed: 0.92,
      params: { count: 9, span: 4.2, thickness: 0.1, sag: 0.38, tuft: 1.35, breeze: 0.95, loft: 1.35, stagger: 1.05 },
      parts: { yarn: { off: true }, twist: { off: true } } },
    greenDrift: { about: 'Bright green seed fluff floats gently by across an open field with no strand in sight.',
      colors: ['#2ee65c', '#1a8a3f', '#6bff8f', '#e6ffee'], speed: 0.9, glow: 1.8, brightness: 1.15,
      params: { count: 10, span: 4.1, thickness: 0.1, sag: 0.4, tuft: 1.22, breeze: 1.34, loft: 1.72, stagger: 0.96 },
      parts: { yarn: { off: true }, twist: { off: true } } },
    lightLift: { about: 'Glowing pale-gold fluff rises high off a bright strand as if lifted by a beam of light.',
      colors: ['#ffe49a', '#c79b56', '#fff3c4', '#fffdf0'], speed: 0.86, glow: 2.2, brightness: 1.1,
      params: { count: 8, tuft: 1.16, breeze: 0.52, loft: 2.64, stagger: 0.48 } },
  },
  build(fx) {
    const { count, span, thickness, sag, tuft, breeze, loft, stagger } = fx.p as Record<
      'count' | 'span' | 'thickness' | 'sag' | 'tuft' | 'breeze' | 'loft' | 'stagger', number>;
    const calm = fx.reduced ? 0.44 : 1;
    const phase = fx.rand.angle();
    const xAt = (s: number) => (s - 0.5) * span;
    const yAt = (s: number, t: number) => {
      const beat = (t - s * stagger) * 7;
      return sag * (2 * s - 1) ** 2 + 0.055 * Math.sin(7 * s + phase)
        + calm * 0.085 * Math.sin(Math.PI * s) * Math.sin(beat) * Math.exp(-0.85 * t);
    };
    const yarnTime = duration * 0.87;
    const thread = (u: number) => thickness * ease.smooth(unit((1 - u) * 0.87 / 0.23));
    const retract = (s: number, u: number) => 0.5 + (s - 0.5) * ease.smooth(unit((1 - u) * 0.87 / 0.18));
    const taper = (s: number) => Math.min(1, 22 * s, 22 * (1 - s));
    fx.ribbon({ name: 'yarn', dur: yarnTime, path: (s, u) => [xAt(retract(s, u)), yAt(retract(s, u), u * yarnTime)],
      segments: 56, width: thread, taper, color: 'secondary' });
    // One ply crosses the face of the cord and disappears behind it at each turn.
    for (let i = 0; i < 16; i++) {
      fx.ribbon({ name: 'twist', dur: yarnTime, segments: 7, color: ['secondary', 'primary', 'primary', 'accent'],
        path: (v, u) => {
          const s = retract((i + 0.12 + 0.76 * v) / 16, u);
          return [xAt(s), yAt(s, u * yarnTime) + thread(u) * 0.36 * Math.cos(Math.PI * v) * taper(s)];
        },
        taper: v => taper((i + v) / 16) * (0.32 + 0.68 * Math.sin(Math.PI * v)), width: u => thread(u) * 0.69 });
    }

    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    const fan = Math.max(0.72, Math.min(1, span / (n * tuft * 0.49)));
    const seeds = Array.from({ length: n }, (_, i) => {
      const s = 0.045 + 0.91 * (i + fx.rand.range(0.26, 0.74)) / n;
      const at = 0.22 + stagger * s + fx.rand.range(-0.09, 0.09);
      const y = yAt(s, at) + thickness * 0.46;
      const speed = breeze * fx.rand.range(0.82, 1.13) * (1.12 - 0.51 * s) * calm;
      const lift = (i % 2 ? 0.74 : 1.12) * fx.rand.range(0.9, 1.09);
      return { s, at, x: xAt(s), y, speed, vx: speed * 0.36, vy: loft * lift * calm,
        lean: fx.rand.range(-0.68, 0.68), angle: fx.rand.angle(), size: tuft * fx.rand.range(0.8, 1.16),
        end: 2.05 + s * 0.43 + fx.rand.range(-0.13, 0.09) };
    });
    // Keep the grain, stalk and hairs on one pivot as the wind catches the fan.
    fx.sim({
      name: 'seeds',
      init: () => seeds.map(seed => ({ ...seed })),
      step(state, dt, t, _rng, io) {
        state.forEach(a => {
          if (t < a.at || t >= a.end) return;
          const age = t - a.at;
          a.vx += dt * (2.7 * (a.speed - a.vx) + io.wind + calm * 0.76 * Math.sin(5 * age + a.angle));
          a.vy += dt * (-1.18 * a.vy - 0.46 * io.gravity + calm * 0.83 * Math.cos(5.6 * age + a.angle));
          a.x += dt * a.vx;
          a.y += dt * a.vy;
          if (io.floor && a.y < io.floor.y && a.vy < 0) {
            a.y = io.floor.y;
            a.vy *= -io.floor.bounce;
            a.vx *= 1 - io.floor.friction;
          }
        });
      },
      draw(state, pen, t, io) {
        state.forEach((a, i) => {
          if (t >= a.end || Math.round((i + 1) * io.density) === Math.round(i * io.density)) return;
          const age = Math.max(0, t - a.at);
          const free = ease.outCubic(unit(age / 0.43));
          const k = a.size * ease.smooth(unit((a.end - t) / 0.56));
          const x = a.x, y = age > 0 ? a.y : yAt(a.s, t) + thickness * 0.46;
          const tilt = a.lean * (1 - free) + calm * (0.17 * Math.sin(t * 5 + a.angle) + free * (0.4 + 0.38 * Math.sin(age * 4 + a.angle)));
          const axis = Math.PI / 2 - tilt;
          const dx = Math.cos(axis) * k, dy = Math.sin(axis) * k;
          const cx = x + dx * 0.38, cy = y + dy * 0.38;
          pen.mark({ x: x + dx * 0.21, y: y + dy * 0.21, size: k * 0.033, aspect: 6.1, rot: axis, sprite: 'disc', color: 'primary' });
          pen.mark({ x, y, size: k * 0.069, aspect: 1.88, rot: axis, sprite: 'petal', color: 'accent' });
          for (let j = -2; j <= 2; j++) {
            const angle = axis + j * (0.58 + 0.085 * free);
            const radius = (0.115 + 0.013 * Math.abs(j)) * (fan + (1 - fan) * free * 0.5);
            const r = k * radius;
            pen.mark({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle), size: 0.041 * k,
              aspect: radius / 0.041, rot: angle, sprite: 'disc', color: j % 2 ? 'core' : 'accent' });
          }
        });
      },
    });
    for (const a of seeds) {
      fx.sprites({ name: 'lint', at: a.at, from: { shape: 'point', at: [a.x, a.y] }, count: 2 * fx.intensity,
        sprite: 'mote', size: [0.024 * tuft, 0.05 * tuft], life: [0.42, 0.87], sizeOver: u => 1 - u * u,
        speed: [0.35 * calm, breeze * calm], dir: 0.84, spread: 1.2, gravity: -0.58 * calm, drag: 1.3,
        color: ['accent', 'primary'], alphaOver: u => 1 - u });
    }
    fx.sound('sweep', { at: 0.18, pitch: 1.24, volume: 0.18 });
  },
});
