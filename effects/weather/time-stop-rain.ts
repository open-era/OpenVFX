import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Params = 'count' | 'span' | 'radius' | 'speed' | 'pause' | 'trail' | 'glint';

function shower(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const stop = 0.62;
  const resume = stop + p.pause;
  const top = 2.15;
  const flat = fx.look.solid > 0;
  const dropScale = p.radius * Math.pow(fx.intensity, 0.2);
  const flow = (t: number) => clamp01(Math.max((stop - t) / 0.12, (t - resume) / 0.14));

  // The three curtains have separate depths. Each bead keeps its momentum while the clock is stopped.
  function curtain(name: string, share: number, depth: number, tint: Role, inside: Role) {
    const count = Math.max(1, Math.round(p.count * share * fx.intensity));
    fx.sim({
      name,
      facing: 'upright',
      init(rng) {
        const offset = rng.next();
        return Array.from({ length: count }, (_, i) => {
          const z = depth * rng.range(0.82, 1.16);
          const speed = p.speed * (calm ? 0.26 : 1) * z;
          return {
            x: p.span * (2 * ((offset + i * 0.618034 + rng.range(0, 0.035)) % 1) - 1),
            y: rng.range(-top, top), vx: 0, vy: 0, speed, z, phase: rng.next(),
          };
        });
      },
      step(drops, dt, t, rng, io) {
        const h = dt * flow(t);
        if (!h) return;
        for (const d of drops) {
          d.vy -= (d.speed * io.gravity + d.vy) * 9 * h;
          d.vx += (io.wind - 3 * d.vx) * h;
          d.x += h * d.vx;
          d.y += h * d.vy;
          const floor = io.floor;
          if (floor && d.y < floor.y && d.vy < 0) {
            d.y = floor.y;
            d.vy *= -floor.bounce;
            d.vx *= 1 - floor.friction;
          }
          if (Math.abs(d.y) > top && !floor) {
            d.y -= Math.sign(d.y) * 2 * top;
            d.x = rng.range(-p.span, p.span);
          }
        }
      },
      draw(drops, pen, t, io) {
        const motion = flow(t);
        const envelope = clamp01(Math.min(t / 0.14, (fx.duration - 0.09 - t) / 0.32));
        const n = Math.round(drops.length * io.density);
        function paint(d: (typeof drops)[number]) {
          const r = dropScale * d.z * (1 + (flat ? 0.15 : 0.36) + (1 - motion) * 0.26)
            * envelope * clamp01((top - Math.abs(d.y)) / 0.32);
          if (r < 0.002) return;
          const v = Math.hypot(d.vx, d.vy);
          const stretch = motion * Math.min(v / 5, 1.35);
          const angle = v > 0.001 ? Math.atan2(-d.vy, -d.vx) : Math.PI / 2;
          const x = d.x, y = d.y;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const mz = (d.z - 0.94) * p.span * 1.05 + (d.phase - 0.5) * 0.45;
          const length = Math.min(r * p.trail * stretch, (2.52 - Math.abs(y)) * 0.47);
          if (length > 0.01) {
            pen.mark({ x: x + dx * length, y: y + dy * length, z: mz, sprite: 'streak', size: r * 0.28,
              aspect: 3.65 * length / r, rot: angle + Math.PI, color: tint, glow: 0.4 });
          }
          const elongation = 1.22 + 0.72 * stretch;
          pen.mark({ x, y, z: mz, size: r, aspect: elongation, rot: angle + Math.PI, sprite: 'drop', color: tint, glow: 0.14 });
          pen.mark({ x: x - dx * r * 0.2, y: y - dy * r * 0.2, z: mz + 0.008, size: r * 0.65,
            aspect: elongation * 0.92, rot: angle + Math.PI, sprite: 'drop', color: inside, glow: 0.37 });
          const sparkle = clamp01(1 - Math.abs((t - stop) / p.pause - (0.16 + d.phase * 0.62)) * 5);
          const shine = r * (0.26 + p.glint * sparkle * (calm ? 0.32 : 1));
          const sx = x - r * 0.34, sy = y + r * 0.24;
          if (!flat && sparkle > 0) {
            pen.mark({ x: sx, y: sy, z: mz + 0.014, sprite: 'glow', size: shine * 2.4, color: inside, glow: 1, alpha: 0.42 * sparkle });
          }
          pen.mark({ x: sx, y: sy, z: mz + 0.016, sprite: sparkle > 0 ? 'star' : 'disc', size: shine, color: 'core', glow: 0.75 });
        }
        for (let i = 0; i < n; ++i) paint(drops[i]!);
      },
    });
  }
  curtain('farRain', 0.42, 0.64, 'secondary', 'primary');
  curtain('rain', 0.38, 0.94, 'primary', 'secondary');
  curtain('nearDrops', 0.2, 1.28, 'accent', 'primary');
  fx.signal('freeze', stop);
  fx.signal('resume', resume);
  fx.sound('rain', { volume: 0.36 });
  fx.sound('sparkle', { at: stop, volume: 0.32, pitch: 1.25 });
  fx.sound('rain', { at: resume, volume: 0.44 });
}

export default defineEffect({
  id: 'weather.time-stop-rain',
  title: 'Rain frozen in time',
  category: 'weather',
  use: 'Centre a shower on a time spell so the raindrops hang in midair, catch the light and resume falling.',
  find: {
    en: ['raindrops freeze then resume falling', 'time stop rain', 'rain suspended in midair', 'pause and unpause rainfall', 'bullet time water drops'],
    zh: ['雨滴静止后继续落下', '时间停止的雨', '悬停雨滴', '时间冻结', '雨水恢复下落'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.6, extent: 2.65, extentMax: 3.35,
  kind: 'drops', objects: [], elemental: true,
  params: {
    count: { default: 38, min: 18, max: 64, about: 'Number of drops across the three depths of the shower.' },
    span: { default: 2.04, min: 1.15, max: 2.8, about: 'Half the width of the rain curtain in units.' },
    radius: { default: 0.105, min: 0.072, max: 0.15, about: 'Radius of a middle-distance bead of water.' },
    speed: { default: 5.2, min: 2.8, max: 7, about: 'Fall speed of middle-distance rain in units per second.' },
    pause: { default: 0.91, min: 0.46, max: 1.22, about: 'Seconds for which every drop stays perfectly still.' },
    trail: { default: 1.7, min: 0.65, max: 2.45, about: 'Length of the moving streaks relative to the beads.' },
    glint: { default: 1.05, min: 0.35, max: 1.65, about: 'Size of the pinpoints that glint on suspended drops.' },
  },
  variants: {
    cloudburst: { about: 'A heavy shower with long fast streaks and a short interruption.', params: { count: 63, speed: 7, trail: 2.35, pause: 0.52, radius: 0.083 } },
    crystal: { about: 'Large, widely spaced blue jewels linger in a drawn-out time stop.', colors: ['#51c8ff', '#405fcf', '#87fff5'], params: { count: 19, radius: 0.148, pause: 1.21, glint: 1.57 }, speed: 0.8 },
    sunshower: { about: 'A narrow shaft of golden drizzle gleams against the sunset.', colors: ['#ffbf4c', '#de6525', '#fff1a3'], params: { span: 1.24, speed: 3.1, trail: 0.8, count: 26 } },
    pearl: { about: 'Round pearly beads swell and glint as they hang in a long, gentle time stop.', colors: ['#ffe6cf', '#cbb2ff', '#ffc1d9'], params: { count: 30, radius: 0.144, speed: 2.8, pause: 1.22, glint: 1.65, trail: 0.65 } },
    stutter: { about: 'The time stop breaks into a series of jerky stop-start steps as the shower resumes.', colors: ['#e8eeff', '#7b6ed6', '#ffffff'], fps: 4, params: { count: 46, radius: 0.115, speed: 6.2, pause: 0.62, trail: 2.2, glint: 1.45 } },
  },
  build(fx) { shower(fx, false); },
  reduced(fx) { shower(fx, true); },
});
