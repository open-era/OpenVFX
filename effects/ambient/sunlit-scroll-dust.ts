import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { archiveSun, paperDust, scrollLeaf } from '../../shapes/sunlit-scroll-dust.ts';

const duration = 5.4;

export default defineEffect({
  id: 'ambient.sunlit-scroll-dust', category: 'ambient', title: 'Sunlit dust settling on scrolls',
  use: 'Place at the centre of an open scroll when a shaft of sunlight reveals dust settling on the curled parchment.',
  find: {
    en: ['sunlit dust settling on scrolls', 'dust motes on parchment', 'sunbeam over an ancient manuscript', 'library dust falling on paper'],
    zh: ['阳光下落在卷轴上的灰尘', '羊皮纸上的微尘', '古卷上的光束', '藏书室落尘'],
  },
  events: ['pickup.key'], timing: 'once', duration, kind: 'motes', objects: ['scroll'],
  extent: 2.15, center: [0, 0.76], extentMax: 2.8,
  params: {
    span: { default: 1.94, min: 1.35, max: 2.5, about: 'Half span of the unrolled manuscript in units.' },
    curl: { default: 0.125, min: 0.085, max: 0.16, about: 'Radius of each curled end relative to the page span.' },
    count: { default: 104, min: 36, max: 175, about: 'Number of dust grains drifting onto the parchment.' },
    grain: { default: 0.053, min: 0.033, max: 0.078, about: 'Typical radius of a sunlit grain in units.' },
    settle: { default: 0.82, min: 0.55, max: 1.25, about: 'Terminal settling speed in units per second.' },
    draft: { default: 0.21, min: 0.05, max: 0.42, about: 'Sideways drift speed of the eddies in the light.' },
    shaft: { default: 0.38, min: 0.2, max: 0.48, about: 'Width of the band of window light relative to the manuscript.' },
    height: { default: 2.42, min: 1.6, max: 3.05, about: 'Height of the sunlit air above the scroll.' },
  },
  variants: {
    candle: { about: 'A small scroll in a narrow amber shaft with a few bright specks.', colors: ['#f8b653', '#873821', '#ffdb87', '#fff1cd'], params: { span: 1.5, shaft: 0.21, count: 45, grain: 0.065 } },
    attic: { about: 'A thick fall of coarse dust on tightly rolled paper in a draughty loft.', params: { count: 170, grain: 0.072, settle: 1.16, curl: 0.15, draft: 0.4 }, speed: 1.16 },
    moonlight: { about: 'Fine silver grains sink slowly across a wide manuscript at night.', colors: ['#95bbdf', '#303968', '#81d7ff', '#f1fdff'], params: { span: 2.33, curl: 0.09, draft: 0.07, settle: 0.59, shaft: 0.46 }, speed: 0.8 },
  },
  build(fx) {
    const { span, curl, count, grain, settle, draft, shaft, height } = fx.p as Record<
      'span' | 'curl' | 'count' | 'grain' | 'settle' | 'draft' | 'shaft' | 'height', number>;
    const flat = fx.look.solid > 0;
    const slant = fx.rand.range(0.055, 0.12);
    const phase = fx.rand.angle();
    const slope = fx.rand.range(0.45, 0.65);
    const drift = draft * (fx.reduced ? 0.2 : 1);
    const reach = fx.reduced ? height * 0.6 : height;
    const size = grain * (flat ? 1.03 : 1.18);
    const depth = span * 0.58;
    const show = (u: number) => ease.smooth(clamp01(u * 12)) * ease.smooth(clamp01((0.98 - u) / 0.13));
    const sun = keys([0, 0], [0.17, 1], [0.56, 0.88], [0.75, 0.94], [0.93, 0]);

    fx.shape(archiveSun, {
      name: 'sunbeam', size: [u => span * show(u), u => reach * 0.62 * show(u)], pos: [-span * 0.11, reach * 0.48],
      color: 'secondary', color2: 'gold', glow: 0.35, p: { slope, breadth: shaft, strength: sun },
    });
    fx.shape(scrollLeaf, {
      name: 'scroll', space: 'ground', size: [u => span * show(u), u => depth * show(u)],
      color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
      p: { slant, curl, sun },
    });
    fx.shape(paperDust, {
      name: 'powder', space: 'ground', size: [u => span * show(u), u => depth * show(u)],
      color: 'core', color2: 'secondary', glow: 0.08,
      p: { slant, curl, grain: grain * 3.9, coat: u => Math.min(1.2, count * fx.intensity / 105) * ease.smooth(clamp01((u - 0.12) * settle * 2.3)) },
    });
    fx.light({ name: 'sunbeam', color: 'primary', pos: [0, depth * 0.4], radius: span * shaft * 1.6, intensity: u => sun(u) * 0.32 });

    // The finest motes stay suspended above the falling grains, in a box as deep as the page.
    fx.field({
      name: 'floatingDust', sprite: 'mote', count: count * 0.72 * fx.intensity, emit: 2.3, life: [1.22, 2.08],
      from3d: { shape: 'box', at: [-0.2 * span, reach * 0.66, 0], w: 2.1 * shaft * span, h: reach * 0.61, d: depth },
      speed: [0.015, 0.062], drag: 2, gravity: 0.28 * settle, flow: { strength: drift * 0.36, z: 0.07, scale: 0.7 },
      size: [size * 0.52, size * 0.96], sizeOver: fade(0.17, 0.3), color: ['accent', 'core', 'primary'], glow: 0.6,
    });

    // A stepped collision is needed: a grain can meet the crown of a roll before it reaches the sheet.
    fx.sim({
      name: 'settlingDust',
      init(rng) {
        return Array.from({ length: Math.round(count * fx.intensity) }, (_, i) => ({
          x: (((i * 0.618034 + rng.range(0, 0.09)) % 1) - 0.5) * 1.55 * span,
          y: (0.22 + 0.78 * ((i * 0.414214 + rng.range(0, 0.12)) % 1)) * reach,
          z: rng.range(-0.48, 0.48) * depth,
          vx: 0, vy: 0, vz: 0, start: rng.range(0.05, 1.78), landed: -1, phase: rng.angle(),
          weight: rng.range(0.8, 1.3), radius: size * rng.range(0.65, 1.32), tone: rng.next(),
        }));
      },
      step(grains, dt, t, _rng, io) {
        const active = Math.round(grains.length * io.density);
        grains.forEach((g, i) => {
          if (i >= active || t < g.start || g.landed >= 0) return;
          const eddy = Math.sin(phase + g.y * 2.1 + t * 2) + 0.68 * Math.cos(g.phase + t * 3);
          const drag = 1 + dt * 4;
          g.vx = (g.vx + dt * (io.wind + drift * 4 * eddy)) / drag;
          g.vy = (g.vy + dt * (fx.look.lift - settle * 4 * g.weight * io.gravity)) / drag;
          g.vz = (g.vz + dt * drift * 1.4 * Math.sin(t * 2.3 + g.phase)) / drag;
          const previous = g.y;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          g.z += g.vz * dt;
          const x = Math.abs(g.x / span - slant * g.z / depth);
          const roll = (x - 0.72) / curl;
          const surface = span * (0.017 + 0.065 * Math.pow(Math.min(x / 0.72, 1), 3)
            + (Math.abs(roll) < 1 ? curl * (0.6 + Math.sqrt(1 - roll * roll)) : 0));
          const onPage = x < 0.72 + curl && Math.abs(g.z) < 0.63 * depth;
          if (io.floor && previous >= io.floor.y && g.y <= io.floor.y && (!onPage || io.floor.y > surface)) {
            g.y = io.floor.y;
            g.vy *= -io.floor.bounce;
            g.vx *= 1 - io.floor.friction;
            g.vz *= 1 - io.floor.friction;
          } else if (onPage && g.vy < 0 && g.y <= surface && previous >= 0) {
            g.y = surface;
            g.landed = t;
          }
        });
      },
      draw(grains, pen, t, io) {
        const close = show(t / duration);
        const active = Math.round(grains.length * io.density);
        grains.forEach((g, i) => {
          if (i >= active || t <= g.start || close <= 0 || g.y < -depth || Math.abs(g.x) > span) return;
          const rest = g.landed < 0 ? 0 : clamp01((t - g.landed) * 4);
          const edge = clamp01((span - Math.abs(g.x)) * 5) * clamp01((g.y + depth) * 4);
          const shine = 0.8 + 0.2 * Math.sin(g.phase + (g.landed < 0 ? t : g.landed) * 4);
          const radius = g.radius * clamp01((t - g.start) * 4) * close * edge * (shine + (0.72 - shine) * rest);
          pen.mark({ x: g.x * close, y: g.y * close, z: g.z * close, size: radius, sprite: flat ? 'mote' : 'disc',
            color: rest > 0.65 ? (g.tone < 0.5 ? 'secondary' : 'core') : g.tone < 0.32 ? 'accent' : 'core',
            glow: 0.6 * (1 - rest), rand: g.tone });
        });
      },
    });
    fx.sound('sweep', { at: 0.12, pitch: 0.62, volume: 0.055 });
  },
});
