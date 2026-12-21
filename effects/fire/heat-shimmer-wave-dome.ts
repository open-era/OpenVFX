import { defineEffect, ease, keys } from '../../core/index.ts';
import { mirageCap, thermalDome } from '../../shapes/heat-shimmer-wave-dome.ts';

export default defineEffect({
  id: 'fire.heat-shimmer-wave-dome', title: 'Heat shimmer wave dome', category: 'fire',
  use: 'Play at the ground centre of a sudden heat release to send a dome of refracting hot air outwards.',
  find: {
    en: ['heat shimmer wave dome', 'expanding heat haze', 'hemispherical thermal shockwave', 'hot air distortion pulse', 'mirage dome'],
    zh: ['半球形热浪', '热气折射', '高温空气扭曲', '向外扩散的热浪穹顶'],
  },
  kind: 'shimmer', objects: [], needs: ['scene-image'], elemental: true, events: ['hit.heavy'],
  timing: 'once', duration: 1.15, extent: 2.85, extentMax: 4.05, center: [0, 0.72],
  params: {
    radius: { default: 2.25, min: 1.3, max: 3.1, about: 'Distance the hot front travels along the floor.' },
    height: { default: 0.87, min: 0.52, max: 1.13, about: 'Height of the dome in radii.' },
    depth: { default: 0.21, min: 0.11, max: 0.34, about: 'Foreshortened depth of the near and far lips.' },
    expansion: { default: 0.77, min: 0.46, max: 1, about: 'Fraction of the pulse spent spreading out.' },
    count: { default: 7, min: 4, max: 11, about: 'Number of heat folds visible through the dome.' },
    strength: { default: 0.72, min: 0.18, max: 1.1, about: 'Refraction and waviness of the shell and its folds.' },
    width: { default: 0.053, min: 0.03, max: 0.075, about: 'Thickness of the leading edge and the reflected streaks in radii.' },
    speed: { default: 2.35, min: 0.7, max: 3.7, about: 'Oscillations of the heated air over the pulse.' },
  },
  variants: {
    groundRush: { about: 'A flat, fast thermal wave spreads out along hot ground.', speed: 1.42, params: { height: 0.53, radius: 3, expansion: 0.49, count: 5 } },
    furnace: { about: 'A tall, turbulent orange front rolls out of a furnace.', colors: ['#ff8928', '#cf3817', '#ffd557'], params: { height: 1.1, strength: 1.08, count: 10, width: 0.073 } },
    mirage: { about: 'A slow copper mirage shimmers over sunbaked sand.', colors: ['#c46729', '#983649', '#eaa036'], speed: 0.7, params: { radius: 2.12, strength: 0.33, width: 0.059, speed: 1.1, expansion: 0.86 } },
  },
  build(fx) {
    const { radius, height, depth, expansion, count, strength, width, speed } = fx.p as
      Record<'radius' | 'height' | 'depth' | 'expansion' | 'count' | 'strength' | 'width' | 'speed', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const maxR = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.angle();
    const phase = (u: number) => seed + u * speed * Math.PI * (calm ? 0.25 : 2);
    const front = (u: number) => maxR * (calm ? 0.72 + 0.17 * ease.out(u) : 0.045 + 0.955 * ease.out(Math.min(1, u / expansion)));
    const life = keys([0, 0], [0.1, 1], [0.42, 1], [0.7, 0.6], [0.94, 0], [1, 0]);
    const bend = strength * (calm ? 0.26 : 1);
    const weight = width * (flat ? 1.54 : 1.12);
    fx.post(thermalDome, {
      name: 'shimmer', anchored: true, fallback: 'none', dur: fx.duration,
      p: { radius: front, height, depth, phase, strength: u => maxR * 0.086 * bend * life(u) },
    });
    fx.shape(mirageCap, {
      name: 'crest', dur: fx.duration, size: [u => front(u) / 0.8, u => front(u) * height / 0.8],
      color: 'primary', color2: 'secondary', color3: 'core', alpha: life, glow: 0.48,
      p: { width: weight, phase, bend: bend * 0.025, erosion: keys([0, 0], [0.51, 0], [0.94, 1.28]) },
    });
    // Draw the receding and approaching halves separately so the near lip carries more light.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'footprint', segments: 64, dur: fx.duration,
        head: keys([0, 1], [0.72, 1], [0.88, 0.5]), tail: keys([0, 0], [0.72, 0], [0.88, 0.5]),
        path: (s, u) => {
          const a = Math.PI * s;
          const r = front(u) * (1 + 0.018 * bend * Math.sin(15 * a + phase(u)) * Math.sin(a));
          return [r * Math.cos(a), side * depth * r * Math.sin(a)];
        },
        width: u => front(u) * weight * life(u) * (side < 0 ? 1.12 : 0.54),
        taper: s => 0.46 + 0.54 * Math.sin(s * Math.PI),
        color: side < 0 ? ['primary', 'accent', 'core', 'accent', 'primary'] : ['secondary', 'primary', 'secondary'],
        alpha: flat ? 1 : u => life(u) * (side < 0 ? 1 : 0.62), glow: 0.52,
      });
    }
    // Stagger the folds on opposite sides. Each path remains inside the moving silhouette.
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const offset = fx.rand.angle();
      const level = 0.12 + 0.69 * (i + fx.rand.range(0.18, 0.82)) / n;
      const span = fx.rand.range(0.65, 1.12);
      const start = (i % 2 ? 0.85 - span : -0.85) + fx.rand.range(-0.05, 0.05);
      const delay = 0.03 + level * 0.14;
      const end = fx.rand.range(0.64, 0.79);
      const time = (u: number) => delay + (end - delay) * u;
      fx.ribbon({
        name: 'shimmer', at: delay * fx.duration, dur: (end - delay) * fx.duration, segments: 24,
        path: (s, u) => {
          const t = time(u), r = front(t), a = phase(t) + offset;
          const x = (start + s * span) * Math.sqrt(1 - level * level);
          const wave = Math.sin(10 * x + a) + 0.42 * Math.sin(19 * x - 1.3 * a);
          const y = level - 0.085 * (1 - x * x) + bend * (0.039 * wave + 0.047 * Math.sin(a));
          return [x * r, y * r * height];
        },
        width: u => weight * front(time(u)) * 0.78 * Math.sin(Math.PI * u) ** 0.75,
        taper: s => Math.sin(s * Math.PI) ** 0.72,
        color: i % 2 ? ['secondary', 'accent', 'primary'] : ['primary', 'secondary', 'accent'],
        alpha: flat ? 1 : 0.81, glow: 0.42,
      });
    }
    fx.sound('sweep', { volume: 0.56, pitch: 0.78 });
  },
});
