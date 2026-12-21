import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { spunThread, threadBead } from '../../shapes/rain-soaked-threads.ts';

export default defineEffect({
  id: 'weather.rain-soaked-threads',
  title: 'Rain-soaked threads',
  category: 'weather',
  use: 'Center on a hanging fringe when the first drops of a shower soak into the yarn.',
  find: {
    en: ['raindrops darkening hanging threads', 'rain soaking yarn', 'wet fringe', 'water wicking down fibers', 'damp strings'],
    zh: ['雨滴打湿垂线', '湿流苏', '雨水浸透纱线', '水沿纤维渗开'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.4, extent: 1.9, extentMax: 2.2,
  elemental: true, kind: 'drops', objects: ['threads'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of individual hanging threads.' },
    span: { default: 2.1, min: 1.35, max: 3.3, about: 'Distance between the outermost threads.' },
    thickness: { default: 0.145, min: 0.085, max: 0.17, about: 'Full thickness of the spun yarn.' },
    dropSize: { default: 0.17, min: 0.09, max: 0.22, about: 'Radius of a bead before it soaks in.' },
    spread: { default: 0.61, min: 0.29, max: 0.96, about: 'Downward reach of the damp mark as a fraction of the half length.' },
    soakTime: { default: 0.72, min: 0.35, max: 1.05, about: 'Seconds for the moisture to wick along a thread.' },
    shade: { default: 0.32, min: 0.16, max: 0.6, about: 'Fraction of the dry yarn brightness left in the wet patch.' },
    stagger: { default: 0.72, min: 0.22, max: 1, about: 'Time in seconds between the first and last impacts.' },
  },
  variants: {
    drizzle: { about: 'Small, widely spaced drops leave short marks on fine strings.',
      params: { count: 3, thickness: 0.1, dropSize: 0.13, spread: 0.31, stagger: 1 } },
    deluge: { about: 'Fat drops drench a dense curtain of yarn almost at once.',
      params: { count: 5, span: 1.85, thickness: 0.16, dropSize: 0.2, spread: 0.94, stagger: 0.28, soakTime: 0.4 } },
    indigo: { about: 'Dark dye creeps slowly down four thick cords under bright blue beads.',
      colors: ['#96b5ed', '#49388e', '#66ecfa', '#f0fdff'],
      params: { count: 4, thickness: 0.155, span: 2.18, soakTime: 1.05, shade: 0.21, spread: 0.86 } },
  },
  build(fx) {
    const { count, span, thickness, dropSize, spread, soakTime, shade, stagger } = fx.p as
      Record<'count' | 'span' | 'thickness' | 'dropSize' | 'spread' | 'soakTime' | 'shade' | 'stagger', number>;
    const n = Math.round(count);
    const weight = Math.sqrt(fx.intensity);
    const envelope = (s: number) => ease.smooth(clamp01(s / 0.2)) * ease.smooth(clamp01((2.28 - s) / 0.45));
    const flight = 0.35;
    const gravity = fx.look.gravity;
    const wind = fx.look.wind;
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = fx.rand.int(i + 1);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    // The threads hang as a curved curtain in depth: each card is fixed upright and turned outward around
    // the vertical axis, and its whole layer drifts a little in z. Drops fall toward the curtain from in
    // front of it, and the wet patch and beads ride the same thread's depth plane.
    const fan = 0.30;
    const zSlant = 0.55;
    const zArc = 0.26;
    const zSway = 0.05;
    const swayRate = 1.25;
    const zFront = 0.045;
    const zApproach = 0.7;
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5;
      const yaw = fan * (2 * t - 1);
      const facing: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
      const zRow = zSlant * (0.5 - t) + zArc * Math.sin(Math.PI * t);
      const x = span * (i / (n - 1) - 0.5) + fx.rand.range(-0.03, 0.03);
      const half = fx.rand.range(1.18, 1.55);
      const y = 1.43 - half;
      const phase = fx.rand.range(0, 6.28);
      const bend = fx.rand.range(0.27, 0.52);
      const width = thickness * fx.rand.range(0.86, 1.12) / 0.4;
      const hit = fx.rand.range(-0.27, 0.45);
      const at = 0.04 + stagger * order[i]! / (n - 1);
      const impact = at + flight;
      const radius = dropSize * weight * fx.rand.range(0.84, 1.12);
      const center = (h: number) => {
        const t = (1 - h) * 0.5;
        return x + 0.2 * bend * t * Math.sin(5 * t + phase);
      };
      const side = (i % 2 ? 1 : -1) * radius * 0.35;
      const height = y + half * hit;
      const reach = (s: number) => spread * Math.sqrt(ease.out(clamp01(s / soakTime)));
      const depthAt = (absTime: number) => zRow + zSway * Math.sin(phase + absTime * swayRate);
      fx.shape(spunThread, {
        name: 'threads', pos: u => [x, y, depthAt(u * 2.4)], facing, size: [0.2, half], dur: 2.4,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { phase, bend, width: u => width * envelope(u * 2.4) },
        alpha: u => envelope(u * 2.4),
      });
      fx.shape(spunThread, {
        name: 'wetPatches', pos: u => [x, y, depthAt(impact + u * (2.4 - impact)) + 0.02], facing, size: [0.2, half],
        at: impact, dur: 2.4 - impact,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { phase, bend, hit, wet: 1, shade, width: u => width * envelope(impact + u * (2.4 - impact)),
          reach: u => reach(u * (2.4 - impact)) },
        alpha: u => envelope(impact + u * (2.4 - impact)),
      });
      // Target the strand at contact even in a crosswind. The approach starts upwind of the impact.
      const travel = (fx.reduced ? 0.2 : 1) * Math.min(1.46 - height, 1.45 + height);
      fx.shape(threadBead, {
        name: 'raindrops', at, dur: flight,
        pos: u => [center(hit) + side - (1 - u * u) * (side * 2 + wind * flight * flight * 0.5),
          height + travel * gravity * (1 - u * u),
          depthAt(impact) + zFront + zApproach * (1 - u * u)],
        size: [u => radius * ease.out(clamp01(u * 4)), u => radius * (1.2 + 0.62 * u) * ease.out(clamp01(u * 4))],
        color: 'accent', color2: 'secondary', color3: 'core', p: { point: 0.63 }, glow: 0.12,
      });
      const life = Math.min(2.19 - impact, soakTime * 1.22);
      const bead = (u: number) => radius * (1 + 0.24 * Math.exp(-u * 12)) * (1 - ease.smooth(u));
      fx.shape(threadBead, {
        name: 'beads', at: impact, dur: life,
        pos: u => {
          const h = hit - reach(u * life) * 0.47 * u;
          return [center(h) + side * (1 - u), y + half * h, depthAt(impact + u * life) + zFront];
        },
        size: [bead, u => bead(u) * (0.75 + 0.75 * ease.out(clamp01(5 * u)))],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.08, p: { point: u => 0.5 * u },
      });
    }
    fx.sound('rain', { volume: 0.33 });
  },
});
