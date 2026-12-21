import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';

const duration = 2.8;

// The rail carries the last light a little longer than the glass above it.
function dim(u: number, start: number, span: number): number {
  return 1 - ease.smooth(clamp01((u - start) / span));
}

export default defineEffect({
  id: 'light.spiral-stair-lamps',
  title: 'Spiral stair lamps fading out',
  category: 'light',
  use: 'Place at the foot of a spiral staircase when a power cut darkens the lamps from the bottom up.',
  find: {
    en: ['spiral stair lamps fading out', 'winding staircase lights shutting off', 'tower stairwell blackout', 'lanterns dim in sequence'],
    zh: ['旋转楼梯灯逐盏熄灭', '螺旋楼梯灯渐暗', '塔楼停电', '阶梯灯依次熄灭'],
  },
  events: ['game.over', 'level.complete'],
  timing: 'once', duration, extent: 3.1, extentMax: 4.05, center: [0, 2.45],
  kind: 'glow', objects: ['treads', 'handrail', 'lanterns'],
  params: {
    count: { default: 10, min: 7, max: 12, about: 'Number of lamps, one on every second tread.' },
    radius: { default: 1.65, min: 1.1, max: 2.1, about: 'Radius of the winding handrail.' },
    height: { default: 4.2, min: 3.55, max: 4.75, about: 'Rise from the first tread to the landing.' },
    turns: { default: 1.32, min: 0.92, max: 1.65, about: 'Turns around the central post.' },
    glass: { default: 0.145, min: 0.1, max: 0.18, about: 'Half width of the lantern glass.' },
    spread: { default: 0.5, min: 0.31, max: 0.72, about: 'Reach of the light around each lantern.' },
    stagger: { default: 0.61, min: 0.28, max: 0.69, about: 'Fraction of the play between the first and last lamps starting to dim.' },
    rail: { default: 0.46, min: 0.32, max: 0.64, about: 'Height of the rail above each tread.' },
  },
  variants: {
    watchtower: { about: 'A narrow high stair winds tightly around a watchtower.', params: { count: 12, radius: 1.12, height: 4.7, turns: 1.63, glass: 0.11 } },
    ballroom: { about: 'Large golden lanterns fade slowly around a broad ballroom stair.', colors: ['#ffb449', '#863855', '#f77e32', '#fff5c4'], speed: 0.75, params: { count: 7, radius: 2.05, glass: 0.18, turns: 0.96, spread: 0.7 } },
    emergency: { about: 'Red emergency lamps lose power almost together in a brief outage.', colors: ['#ff4026', '#952046', '#ff8742'], speed: 1.6, params: { stagger: 0.29, spread: 0.35, height: 3.6 } },
  },
  build(fx) {
    const { count, radius, height, turns, glass, spread, stagger, rail } = fx.p as Record<
      'count' | 'radius' | 'height' | 'turns' | 'glass' | 'spread' | 'stagger' | 'rail', number>;
    const n = Math.round(count);
    const phase = fx.rand.range(-0.35, 0.15);
    const flat = fx.look.solid > 0;
    const power = Math.sqrt(fx.intensity);
    const span = 0.85 - stagger;
    // Project the helix into the view's shallow depth interval for fixed artwork.
    // Keep the full positions for free motes as each light cuts out.
    const point = (s: number, r: number, up: number) => {
      const a = phase + s * turns * TAU;
      const depth = r * Math.sin(a);
      return { x: r * Math.cos(a), y: height * s + up - depth * 0.075, z: depth * 0.002 };
    };
    const steps = Array.from({ length: 2 * n - 1 }, (_, i) => {
      const s = i / (2 * n - 2);
      const base = point(s, radius, 0);
      const start = 0.025 + stagger * s;
      return { s, base, start, weight: fx.rand.range(0.91, 1.08), lamp: i % 2 === 0 };
    }).sort((a, b) => a.base.z - b.base.z);
    const lamps = steps.filter(step => step.lamp);
    const frame = (u: number, s: number) => dim(u, 0.55 + s * 0.23, 0.18);
    const fixed = { init: () => null, step: () => {} };
    fx.sim({ name: 'treads', ...fixed, draw(_, pen, t) {
      const u = t / duration;
      const post = dim(u, 0.69, 0.22);
      if (post > 0) pen.mark({ x: 0, y: height / 2, z: 0, size: 0.065 * post, aspect: height / 0.13,
        rot: Math.PI / 2, sprite: 'square', color: 'secondary', alpha: 0.8 });
      for (const { s, base, start } of steps) {
        const f = frame(u, s);
        if (f > 0) {
          const lit = dim(u, start, span);
          const half = Math.max(0.065, Math.abs(base.x) / 2);
          const p = { x: base.x / 2, y: base.y, z: base.z / 2 };
          pen.mark({ ...p, sprite: 'square', size: 0.065 * f, aspect: half / 0.065, color: 'secondary', alpha: 0.91 });
          if (lit > 0) pen.mark({ ...p, y: p.y + 0.048, sprite: 'square', size: 0.033 * lit,
            aspect: half / 0.033, color: 'accent', alpha: 0.9 * lit, glow: 0.25 });
        }
      }
    } });
    fx.sim({ name: 'handrail', ...fixed, draw(_, pen, t, io) {
      const u = t / duration;
      const samples = Math.ceil(io.density * (turns * TAU * radius + height) / 0.044);
      for (let i = 0; i < samples; i++) {
        const s = i / Math.max(1, samples - 1);
        const f = frame(u, s);
        if (f > 0) pen.mark({ ...point(s, radius, rail), size: 0.044 * f, sprite: 'disc', color: 'accent', alpha: 0.94 });
      }
      for (const { s, base } of lamps) {
        const f = frame(u, s);
        if (f > 0) pen.mark({ ...base, y: base.y + rail / 2, size: 0.034 * f, aspect: rail / 0.068,
          rot: Math.PI / 2, sprite: 'square', color: 'secondary' });
      }
    } });
    fx.sim({ name: 'lanterns', ...fixed, draw(_, pen, t) {
      for (const { s, base } of lamps) {
        const f = frame(t / duration, s);
        if (f > 0) {
          const y = base.y + rail + glass;
          pen.mark({ ...base, y, size: glass * f, aspect: 1.24, rot: Math.PI / 2, sprite: 'square', color: 'secondary' });
          pen.mark({ ...base, y: y + glass * f * 1.29, size: 0.48 * glass * f, aspect: 2.95, rot: Math.PI / 2,
            sprite: 'triangle', color: 'accent' });
        }
      }
    } });
    fx.sim({ name: 'halos', ...fixed, draw(_, pen, t) {
      for (const { base, start, weight } of lamps) {
        const light = dim(t / duration, start, span * 0.82);
        if (light > 0) pen.mark({ ...base, y: base.y + rail + glass, size: spread * weight * power * Math.sqrt(light) * (flat ? 0.61 : 1.16),
          sprite: flat ? 'star' : 'glow', color: 'primary', alpha: light * (flat ? 1 : 0.91), glow: flat ? 0 : 0.95 });
      }
    } });
    fx.sim({ name: 'filaments', ...fixed, draw(_, pen, t) {
      for (const { base, start, weight } of lamps) {
        const light = dim(t / duration, start, span);
        if (light > 0) {
          const p = { ...base, y: base.y + rail + glass };
          const r = glass * weight * power * Math.sqrt(light);
          pen.mark({ ...p, size: r * 0.87, aspect: 1.23, rot: Math.PI / 2, sprite: 'square', color: 'accent', alpha: light, glow: 0.4 });
          pen.mark({ ...p, size: r * 0.55, aspect: 1.55, rot: Math.PI / 2, sprite: 'disc', color: 'core', alpha: light, glow: 0.8 });
        }
      }
    } });
    for (const { s, base, start } of lamps) {
      const depth = radius * Math.sin(phase + s * turns * TAU);
      fx.field({ name: 'motes', sprite: 'mote', at: duration * (start + span * 0.5),
        from3d: { shape: 'sphere', at: [base.x, base.y + rail + glass, depth], r: glass * 0.62 },
        count: Math.round(4 * fx.intensity), life: [0.18, 0.36], speed: [0.25, 0.82], drag: 2, gravity: -0.8,
        size: [0.034, 0.059], sizeOver: u => 1 - u * u, alphaOver: u => 1 - u,
        color: ['core', 'primary', 'accent'], glow: 0.55 });
    }
    fx.sound('hit', { at: 0.06, pitch: 0.65, volume: 0.18 });
  },
});
