import { defineEffect } from '../../core/index.ts';

const period = 4;
const tau = 2 * Math.PI;

export default defineEffect({
  id: 'light.sunlit-glass-dust',
  title: 'Sunlit dust sparkling on glass',
  category: 'light',
  use: 'Centre on a window or display case to catch the sun on tiny grains stuck to the glass.',
  find: {
    en: ['sunlit dust sparkling on glass', 'dust specks on a window pane', 'sun glints on dusty glass', 'fine grime catching sunlight', 'stationary dust on a lens'],
    zh: ['阳光下玻璃上的灰尘闪闪发光', '窗玻璃上的尘点', '玻璃表面微尘反光', '镜片上的细小尘埃'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: period, release: 0.5,
  extent: 2.12, extentMax: 2.75,
  kind: 'motes', objects: ['pane'],
  params: {
    width: { default: 1.86, min: 1.25, max: 2.4, about: 'Half width of the glass in scene units.' },
    height: { default: 1.34, min: 0.84, max: 1.88, about: 'Half height of the glass.' },
    count: { default: 146, min: 60, max: 240, about: 'Number of dust grains on the face.' },
    grain: { default: 0.033, min: 0.022, max: 0.05, about: 'Radius of the coarser grains.' },
    slant: { default: 0.46, min: 0.16, max: 0.84, about: 'Slope of the reflected light across the pane.' },
    band: { default: 0.42, min: 0.22, max: 0.72, about: 'Width of the band of dust catching the sun.' },
    glint: { default: 1, min: 0.56, max: 1.6, about: 'Length of the brief slivers of reflected light.' },
    linger: { default: 0.45, min: 0.19, max: 0.83, about: 'Fraction of each glint cycle that holds the light.' },
  },
  variants: {
    morning: { about: 'A slow, wide wash of honey light softens a tall window.', colors: ['#ffc768', '#996d49', '#ffe8a7', '#fff9db'], speed: 0.68, params: { width: 1.39, height: 1.84, band: 0.7, linger: 0.78 } },
    skylight: { about: 'Silver flecks pick up a narrow streak of blue sky.', colors: ['#529ad4', '#264564', '#77bfea'], params: { slant: 0.81, count: 104, grain: 0.041, glint: 1.48, band: 0.32 } },
    dustyShelf: { about: 'Dense, coarse dust clings to a low strip of display glass.', params: { width: 2.32, height: 0.86, grain: 0.045, count: 222, slant: 0.22, glint: 0.67 } },
  },
  build(fx) {
    const { width, height, count, grain, slant, band, glint, linger } = fx.p as Record<
      'width' | 'height' | 'count' | 'grain' | 'slant' | 'band' | 'glint' | 'linger', number>;
    const soft = fx.look.solid === 0;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const sunlight = (t: number) => (calm ? 0.12 : 0.69) * Math.sin(tau * t / period + phase);
    // The glass recedes to the right and leans back slightly. These are surface
    // samples, not free particles: wind and lift must never move a speck off its glint.
    const point = (u: number, v: number) => ({
      x: width * u, y: height * v - 0.075 * width * u, z: 0.0025 * u + 0.001 * v,
    });
    const grains = Array.from({ length: Math.round(count * k) }, () => {
      const u = fx.rand.range(-0.965, 0.965);
      const v = fx.rand.range(-0.955, 0.955);
      return { ...point(u, v), across: u - slant * v, size: grain * fx.rand.range(0.41, 1.12),
        angle: fx.rand.range(-0.24, 0.16), offset: fx.rand.angle(), cycles: 2 + fx.rand.int(4), tint: fx.rand.next() };
    });
    const close = (s: number) => Math.max(0, 1 - 3 * s);
    const still = { init: () => 0, step() {} };
    fx.sim({ name: 'pane', ...still, draw(_, pen, t, io) {
      const fade = close(io.sinceStop);
      if (!fade) return;
      for (const side of [-1, 1]) {
        const sun = Math.exp(-5 * (side - sunlight(t)) ** 2);
        const edge = (soft ? 0.03 : 0.018) * fade;
        pen.mark({ ...point(0, side), sprite: 'square', size: edge, aspect: width * 1.003 / edge,
          rot: -0.075, color: side > 0 ? 'accent' : 'secondary', alpha: soft ? 0.36 + 0.51 * sun : 1 });
        pen.mark({ ...point(side, 0), sprite: 'square', size: edge, aspect: height / edge,
          rot: Math.PI / 2, color: side < 0 ? 'primary' : 'secondary', alpha: soft ? 0.48 : 1 });
      }
    } });
    fx.sim({ name: 'reflection', ...still, draw(_, pen, t, io) {
      const fade = close(io.sinceStop);
      if (!fade) return;
      const dx = slant * width, dy = height - 0.075 * dx;
      const span = Math.hypot(dx, dy);
      for (const shift of [-0.19, -0.1, 0.25]) {
        const centre = sunlight(t) + shift * band;
        const lo = Math.max(-0.97, (-0.97 - centre) / slant);
        const hi = Math.min(0.97, (0.97 - centre) / slant);
        const wide = shift === -0.19;
        const v = (lo + hi) / 2;
        const r = band * (wide ? (soft ? 0.24 : 0.12) : 0.035) * fade;
        pen.mark({ ...point(centre + v * slant, v), sprite: 'streak', size: r, aspect: span * (hi - lo) / (2 * r),
          rot: Math.atan2(dy, dx), color: wide ? 'gold' : 'accent', alpha: soft ? 0.51 : 1, glow: soft ? 0.32 : 0 });
      }
    } });
    for (const highlights of [false, true]) {
      fx.sim({ name: highlights ? 'glints' : 'dust', ...still, draw(_, pen, t, io) {
        const fade = close(io.sinceStop);
        const sun = sunlight(t);
        if (!fade) return;
        for (let i = 0; i < Math.round(grains.length * io.density); i++) {
          const { x, y, z, across, size, angle, offset, cycles, tint } = grains[i]!;
          const lit = Math.exp(-(((across - sun) / band) ** 2));
          const r = size * fade * (soft ? 1.24 : 1) * (calm ? 1.22 : 1);
          if (!highlights) {
            pen.mark({ x, y, z, sprite: 'disc', size: r * (0.85 + 0.45 * lit), aspect: 1.16, rot: angle,
              color: tint < 0.35 ? 'primary' : tint < 0.69 ? 'secondary' : 'accent', alpha: soft ? 0.62 + 0.38 * lit : 1, glow: soft ? 0.22 : 0 });
          } else {
            const wave = 0.5 + 0.5 * Math.cos(offset + (calm ? 1 : cycles) * tau * t / period);
            const flash = lit * Math.pow(wave, 1.8 / linger);
            if (flash >= 0.04) {
              if (soft) pen.mark({ x, y, z, sprite: 'glow', size: 4 * r * glint, color: 'gold', alpha: 0.58 * flash, glow: 1 });
              pen.mark({ x, y, z, sprite: 'streak', size: r * Math.sqrt(flash), rot: angle, aspect: 3.3 * glint,
                color: 'gold', glow: soft ? 0.82 : 0 });
              pen.mark({ x, y, z, sprite: 'disc', size: r * 1.25 * Math.sqrt(flash), color: 'core', glow: soft ? 0.72 : 0 });
            }
          }
        }
      } });
    }
    fx.sound('sparkle', { loop: true, volume: 0.07, pitch: 1.26 });
  },
});
