import { clamp01, defineEffect, fall, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

// Interpolate the elbows by index so every full stroke samples the original corners.
function channel(points: Vec2[], s: number): Vec2 {
  const t = clamp01(s) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(t));
  const [x, y] = points[i]!;
  const [endX, endY] = points[i + 1]!;
  return [x + (endX - x) * (t - i), y + (endY - y) * (t - i)];
}

export default defineEffect({
  id: 'lightning.crosshair-echoes',
  title: 'Lightning afterimages at the crosshair',
  category: 'lightning',
  use: 'Play at the aiming point when repeated lightning hits leave a stack of bolt silhouettes on a locked target.',
  find: {
    en: ['lightning afterimages stacking at crosshair', 'overlapping bolt silhouettes', 'electric reticle', 'stacking lightning echoes', 'target lock lightning strike'],
    zh: ['准星处叠加闪电残影', '闪电重影', '电击瞄准器', '锁定目标雷击'],
  },
  events: ['strike.lightning'],
  timing: 'once', duration: 1.15, elemental: true,
  extent: 2.12, center: [0, 1.03], extentMax: 2.78,
  kind: 'echo', objects: ['crosshair'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of strokes that build the stack.' },
    height: { default: 2.94, min: 2.1, max: 3.58, about: 'Height of the leading bolt above the aim point.' },
    spread: { default: 1.24, min: 0.52, max: 1.92, about: 'Distance between the outermost afterimages at the crown.' },
    width: { default: 0.16, min: 0.1, max: 0.21, about: 'Thickness of the charged channel.' },
    kink: { default: 0.55, min: 0.34, max: 0.75, about: 'Sideways reach of each broken step in the bolt.' },
    cadence: { default: 0.39, min: 0.24, max: 0.51, about: 'Seconds from the first stroke to the last.' },
    radius: { default: 0.72, min: 0.48, max: 0.93, about: 'Reach of the four crosshair bars.' },
    sparks: { default: 12, min: 4, max: 23, about: 'Count of sparks kicked out by the final contact.' },
  },
  variants: {
    doubleTap: { about: 'Two close strokes for a quick follow-up hit.', speed: 1.28, params: { count: 2, cadence: 0.24, spread: 0.66, radius: 0.54 } },
    stormFan: { about: 'A broad six-stroke fan for a fully charged attack.', params: { count: 6, spread: 1.92, height: 3.4, cadence: 0.5, sparks: 22 }, hue: 52 },
    precision: { about: 'Fine narrow bolts and a large sight for a precision shot.', params: { width: 0.1, radius: 0.92, kink: 0.35, height: 2.24, count: 3 }, parts: { sparks: { off: true } } },
  },
  build(fx) {
    const { count, height, spread, width, kink, cadence, radius, sparks } = fx.p as Record<
      'count' | 'height' | 'spread' | 'width' | 'kink' | 'cadence' | 'radius' | 'sparks', number>;
    const calm = !!fx.reduced;
    const flat = fx.look.solid > 0;
    const weight = Math.sqrt(fx.intensity) * (flat ? 1.14 : 1);
    const n = Math.round(count);
    const lean = fx.rand.range(0.1, 0.24);
    const elbow = fx.rand.range(0.53, 0.62);
    const rise = fx.rand.range(0.035, 0.078);
    const start = 0.045;
    const travel = calm ? 0.14 : 0.075;
    const impact = start + cadence + travel;
    const filamentFade = fall(0.52);
    const sight = keys([0, calm ? 0.9 : 1.28], [0.13, 1], [0.74, 1], [1, 0]);
    const thickness = weight * width;

    fx.shape(ring, {
      name: 'crosshair', dur: 1.04, size: u => radius * 0.82 * sight(u),
      color: 'secondary', color2: 'primary', glow: 0.36,
      p: { radius: 0.73, width: 0.13, bloom: flat ? 0 : 0.38 },
    });

    // Every snapshot holds its own geometry. Only the hot filament travels;
    // traces wait until the whole stack has landed before draining tip-first.
    for (let i = 0; i < n; i++) {
      const index = i / (n - 1);
      const at = start + index * cadence;
      const dur = 0.84 + 0.18 * index - at;
      const dx = (index - 0.5) * spread;
      const h = height * (0.91 + 0.09 * index);
      const off = fx.rand.range(-0.045, 0.045);
      const point = (x: number, y: number): Vec2 => [
        x * kink + lean * y * h + dx * (0.48 * y + 0.52 * Math.sqrt(y)), y * h,
      ];
      const bend = elbow + (0.5 - index) * 0.16;
      const points: Vec2[] = [
        point(0.62, 1), point(0.12, 0.88), point(0.31, 0.89 + rise),
        point(-0.84 + off, bend), point(0.64, bend + rise),
        point(-0.45, 0.29 + off), point(0.32, 0.33 + off), [0, 0],
      ];
      const path = (s: number): Vec2 => channel(points, s);
      const taper = (s: number): number => 0.24 + 0.76 * Math.sin(Math.PI * s) ** 0.54;
      const life = calm ? 0.26 : 0.19;
      const drain = (u: number): number => clamp01(1 - (1 - u) * dur / 0.245);
      fx.ribbon({
        name: 'afterimages', at, dur, path, segments: 35, taper,
        head: u => clamp01(u * dur / travel), tail: drain,
        width: u => thickness * (0.72 + 0.42 * index) * (1 - 0.6 * drain(u)),
        color: i % 2 ? ['primary', 'accent', 'primary'] : ['secondary', 'primary', 'secondary'],
        alpha: flat ? 1 : u => (0.98 - 0.29 * u) * (1 - drain(u)), glow: 0.56,
      });
      fx.ribbon({
        name: 'filament', at, dur: life, path, segments: 35, taper,
        head: u => clamp01(u * life / travel), tail: 0,
        width: u => thickness * (calm ? 0.44 : 0.62) * filamentFade(u),
        color: ['accent', 'core', 'core'], glow: 0.95,
      });
    }

    // Emit from the sight's inner gap so the aim point stays legible at full charge.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: impact, count: sparks * fx.intensity,
      from: { shape: 'ring', r: radius * 0.27 }, emit: 0.044, life: [0.16, 0.32],
      speed: calm ? [0.65, 1.3] : [2.2, 4.2], drag: 5, size: [0.036, 0.063],
      aspect: [1.8, 3.4], color: ['accent', 'primary', 'secondary'], glow: 0.68,
      sizeOver: fall(0.14),
    });
    for (let j = 0; j < 4; j++) {
      const angle = j * Math.PI / 2;
      fx.ribbon({
        name: 'crosshair', dur: 1.04, head: 1, tail: 0, segments: 4,
        path: (s, u) => {
          const r = radius * (0.27 + 0.73 * s) * sight(u);
          return [Math.cos(angle) * r, Math.sin(angle) * r];
        },
        width: u => 0.105 * weight * sight(u), taper: s => 0.6 + 0.4 * s,
        color: ['core', 'accent', 'primary'], glow: 0.52,
      });
    }
    fx.shape(disc, {
      name: 'contact', dur: 1.06, size: keys([0, 0.05], [0.12, 0.104], [impact / 1.06, 0.18], [0.74, 0.1], [1, 0]),
      color: 'core', color2: 'accent', glow: 0.84, p: { radius: 0.65, hole: -0.1 },
    });
    fx.sound('zap', { at: start + travel, volume: 0.46, pitch: 1.22 });
    fx.sound('zap', { at: impact, volume: 0.72, pitch: 0.85 });
  },
});
