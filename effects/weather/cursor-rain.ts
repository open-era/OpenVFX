import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'count' | 'radius' | 'speed' | 'length' | 'width' | 'wake' | 'recovery';
type Drop = {
  x: number; y: number; vx: number; vy: number; pace: number; weight: number;
  offset: number; slope: number; side: number; landed: boolean;
};

// The unbent column keeps travelling through the wake. Only its lateral
// displacement persists when the pointer leaves, so the gap fills from both sides.
function build(fx: Fx) {
  const { count, radius, speed, length, width, wake, recovery } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const drift = fx.rand.range(-0.55, 0.55);
  const pointerX = (t: number) => calm ? 0 : 1.65 * Math.sin(TAU * t / 4.5 + drift);
  const pointerY = (t: number) => calm ? 0 : 0.47 * Math.sin(TAU * t / 3);
  const half = 5;
  const top = 4.65;
  const layers = [
    { name: 'mistRain', role: 'secondary', share: 0.45, depth: 0.89, opacity: 0.76 },
    { name: 'rain', role: 'primary', share: 0.35, depth: 1, opacity: 0.85 },
    { name: 'heavyDrops', role: 'accent', share: 0.2, depth: 1.19, opacity: 0.9 },
  ] as const;
  for (const { name, role, share, depth, opacity } of layers) {
    const fall = speed * (calm ? 0.26 : depth);
    const n = Math.round(count * share * fx.intensity * (pixel ? 0.67 : 1));
    fx.sim<Drop[]>({
      name,
      init: rng => Array.from({ length: n }, () => ({
        x: rng.range(-half, half), y: rng.range(-top, top), vx: 0, vy: 0,
        pace: rng.range(0.85, 1.15), weight: rng.range(0.77, 1.2),
        offset: 0, slope: 0, side: 0, landed: false,
      })),
      step(drops, dt, t, rng, io) {
        const cx = io.input('cursorX', pointerX(t));
        const cy = io.input('cursorY', pointerY(t));
        const sign = io.gravity < 0 ? -1 : 1;
        const floor = io.floor;
        const active = Math.round(n * io.density);
        for (let i = 0; i < active; i++) {
          const d = drops[i]!;
          const terminal = fall * d.pace;
          d.vy += (fx.look.lift - 12 * (terminal * io.gravity + d.vy)) * dt;
          d.vx += (io.wind - 7 * d.vx) * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (floor && d.y < floor.y && d.vy < 0 && !d.landed) {
            d.y = floor.y;
            d.vy *= -floor.bounce;
            d.vx *= 1 - floor.friction;
            d.landed = true;
          }
          if (!io.stopped && (Math.abs(d.y) > top || Math.abs(d.x) > half || (floor && d.y < floor.y))) {
            if (Math.abs(d.x) > half) {
              d.x = -Math.sign(d.x) * half;
              d.y = rng.range(-top, top);
            } else {
              d.x = rng.range(-half, half);
              d.y = sign * top;
            }
            d.offset = d.slope = d.side = 0;
            d.landed = false;
          }
          // Funnel incoming drops outwards, lock the bank as they pass the
          // pointer, then let both banks taper back into their original lanes.
          const h = (d.y - cy) * sign;
          const span = radius * (h > 0 ? 1.48 : wake);
          const u = clamp01(Math.abs(h) / span);
          const bank = radius * (1 - u * u) ** 1.4;
          const dx = d.x - cx;
          if (!d.side || !bank || Math.abs(dx) > radius * 1.6) d.side = dx < 0 ? -1 : 1;
          // As a moving bank sweeps past a lane, carry it only to the end
          // of that arc. This avoids snapping the drop across the dry centre.
          const along = dx * d.side;
          const push = Math.max(0, bank - Math.max(0, along) * 0.88) - Math.min(0, along) * ease.smooth(clamp01(3 * (1 - u)));
          const target = d.side * push;
          const old = d.offset;
          // A new intrusion clears at once; the water draining off it takes time.
          const relax = 1 - Math.exp(-dt / recovery);
          d.offset = Math.abs(target) > Math.abs(old) || target * old < 0 ? target : old + (target - old) * relax;
          d.slope += (Math.max(-1.6, Math.min(1.6, (d.offset - old) / (dt * terminal))) - d.slope) * Math.min(1, dt * 36);
          if (!bank || (!push && Math.abs(d.offset) < 0.02)) d.side = 0;
        }
      },
      draw(drops, pen, _t, io) {
        const active = Math.round(n * io.density);
        const release = io.stopped ? clamp01(1 - io.sinceStop / 0.38) : 1;
        for (let i = 0; i < active; i++) {
          const d = drops[i]!;
          const x = d.x + d.offset;
          const margin = Math.min(half - Math.abs(x), top - Math.abs(d.y));
          const edge = ease.smooth(clamp01(margin / 0.79)) * release;
          if (edge > 0 && (!io.floor || d.y >= io.floor.y)) {
            const bending = clamp01(Math.abs(d.offset) / radius * 2);
            const size = width * depth * d.weight * (flat ? 0.76 : 1.65) * (calm ? 1.35 : 1) * Math.sqrt(edge);
            const stretch = length * depth * d.weight * (calm ? 0.85 : 1) * (1 + 0.42 * bending) * Math.min(1, Math.abs(d.vy) / fall);
            const arcLimit = radius * 0.34 + (1 - bending) * length;
            const reach = Math.min(stretch * Math.sqrt(release), arcLimit, margin, io.floor ? Math.max(0, d.y - io.floor.y) : top);
            pen.mark({
              x, y: d.y, size, color: role, sprite: 'disc',
              rot: Math.atan2(d.vy, d.vx + d.slope * fall * d.pace),
              aspect: Math.max(1, reach / size), alpha: flat ? 1 : Math.min(1, opacity + 0.28 * bending) * edge, glow: 0.32,
            });
          }
        }
      },
    });
  }
  fx.sound('rain', { loop: true, volume: Math.min(1, 0.004 * count) });
}

export default defineEffect({
  id: 'weather.cursor-rain', title: 'Rain parts around cursor', category: 'weather',
  use: 'Centre the shower on the play area and set cursorX and cursorY in local units (y up) to steer the dry gap, or omit both for a drifting pointer.',
  find: {
    en: ['rain parts around cursor', 'pointer repels raindrops', 'interactive rain', 'rain bends around mouse', 'dry wake in rainfall'],
    zh: ['雨滴绕开鼠标', '光标避雨', '交互式下雨', '指针排开雨水', '雨幕分流'],
  },
  kind: 'drops', objects: [], events: ['weather.rain', 'weather.storm'],
  timing: 'reactive', duration: 3, release: 0.5, extent: 5.2,
  params: {
    count: { default: 189, min: 100, max: 285, about: 'Number of drops suspended in the shower at full density.' },
    radius: { default: 1.38, min: 0.8, max: 1.8, about: 'Half-width of the dry pocket around the pointer.' },
    speed: { default: 7.6, min: 4.5, max: 11, about: 'Fall speed of the middle sheet in units per second.' },
    length: { default: 0.32, min: 0.16, max: 0.5, about: 'Half-length of a moving rain streak.' },
    width: { default: 0.049, min: 0.036, max: 0.073, about: 'Half-width of a raindrop in the middle sheet.' },
    wake: { default: 1.48, min: 1.08, max: 2.2, about: 'Distance in pocket radii before the split rejoins downstream.' },
    recovery: { default: 0.085, min: 0.035, max: 0.19, about: 'Seconds for displaced rain to settle most of the way back.' },
  },
  variants: {
    drizzle: { about: 'Fine short drops wrap a small fingertip-sized gap.', params: { count: 158, radius: 0.93, width: 0.046, length: 0.25, speed: 5 } },
    downpour: { about: 'Fast streaks stream along the sides of a broad shelter.', params: { count: 253, speed: 10.3, radius: 1.75, length: 0.43 } },
    silverBeads: { about: 'Round silver beads spring back into place just below the pointer.', colors: ['#83cefc', '#5676b2', '#d8fcff'], params: { width: 0.072, length: 0.16, wake: 1.1, recovery: 0.038 } },
  },
  build, reduced: build,
});
