import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

const period = 3;
const release = 0.55;

export default defineEffect({
  id: 'beam.dust-helix',
  title: 'Dust spiraling up a laser',
  category: 'beam', kind: 'vortex', objects: [],
  use: 'Place at the foot of an upright laser to show dust caught in its rising air current.',
  find: {
    en: ['dust swirling up laser beam', 'dust spiraling around a laser', 'rising motes in a narrow light shaft', 'laser dust vortex'],
    zh: ['激光束周围螺旋上升的尘埃', '激光吸起灰尘', '光柱中的浮尘', '尘粒旋涡'],
  },
  events: ['ambient.dust', 'charge.gather'], elemental: true,
  timing: 'sustained', duration: period, release, attack: 0.12,
  center: [0, 2.1], extent: 2.45, extentMax: 3.55,
  params: {
    height: { default: 4.2, min: 2.9, max: 5.4, about: 'Height of the shaft above the floor.' },
    width: { default: 0.13, min: 0.075, max: 0.24, about: 'Width of the laser including its coloured edges.' },
    radius: { default: 0.59, min: 0.32, max: 0.98, about: 'Radius of the current winding around the laser.' },
    turns: { default: 2.35, min: 1.3, max: 3.6, about: 'Number of coils from the floor to the tip.' },
    speed: { default: 1, min: 0.5, max: 1.6, about: 'Rate of ascent relative to one climb in three seconds.' },
    count: { default: 96, min: 44, max: 155, about: 'Number of grains carried by the spiral.' },
    grain: { default: 0.062, min: 0.042, max: 0.09, about: 'Size of the sunlit faces of the dust grains.' },
    scatter: { default: 0.22, min: 0.07, max: 0.5, about: 'How far the grains stray from the main current.' },
  },
  variants: {
    tripwire: { about: 'A fine red security laser picks out a sparse, tightly wound thread of dust.', colors: '#ff3838', params: { width: 0.08, count: 55, radius: 0.35, turns: 3.2 } },
    sandLift: { about: 'Coarse amber grit rises slowly in a wide, loose coil.', colors: ['#f7a137', '#be5826', '#ffdf83'], params: { turns: 1.5, speed: 0.58, radius: 0.93, grain: 0.086, scatter: 0.42 } },
    ionDrill: { about: 'A bright violet mining beam whips fine debris into a dense corkscrew.', colors: ['#935bff', '#5544cc', '#65fff6'], params: { count: 150, speed: 1.5, turns: 3.5, width: 0.21, scatter: 0.12 } },
    rainColumn: {
      about: 'Cool blue rain winds in tight coils around a solid grey stone pillar.',
      colors: ['#8fd8ff', '#2478f0', '#d6f2ff'],
      params: { height: 4.5, width: 0.235, radius: 0.7, turns: 2.9, speed: 1.18, count: 150, grain: 0.064, scatter: 0.08 },
      parts: {
        filament: { off: true },
        shaft: { colors: ['#5d646a', '#3e4449'], glow: 0.16, size: 1.35, brightness: 0.78 },
        foot: { colors: ['#7cc8ff', '#2478f0'] },
      },
    },
  },
  build(fx) {
    const { height, width, radius, turns, speed, count, grain, scatter } = fx.p as Record<
      'height' | 'width' | 'radius' | 'turns' | 'speed' | 'count' | 'grain' | 'scatter', number>;
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.angle();
    const weight = Math.sqrt(fx.intensity);
    const line = width * weight * (1 + 0.2 * fx.look.solid);
    const breathe = (u: number) => 1 + (calm ? 0.02 : 0.09) * Math.sin(TAU * u + phase);
    const pinch = keys([0, 1], [0.18, 0.72], [0.55, 0]);
    const close = { size: pinch };

    // A shallow footprint gathers the loose grains before they enter the current.
    fx.shape(soft ? glow : disc, {
      name: 'foot', space: 'ground', size: [u => radius * 1.45 * breathe(u), radius * 0.34],
      p: soft ? { radius: 1, power: 2 } : { radius: 0.85, hole: -0.1, bloom: 0 },
      color: 'secondary', glow: 0.55, close: soft ? { alpha: pinch } : close,
    });
    fx.shape(disc, {
      name: 'foot', space: 'ground', size: [radius * 0.95, line * 1.28],
      p: { radius: 0.6, hole: -0.1, bloom: 0 }, color: 'accent', glow: 0.6, close,
    });
    if (soft) {
      fx.shape(glow, {
        name: 'shaft', pos: [0, height / 2], size: [u => line * 4.5 * breathe(u), height * 0.54],
        color: 'primary', p: { radius: 1, power: 2 }, alpha: 0.48, glow: 0.8,
        close: { alpha: pinch },
      });
    }
    const axis = (s: number): [number, number] => [0, s * height];
    const tip = (s: number) => Math.min(1, (1 - s) * 13);
    const beamClose = { size: pinch, alpha: pinch };
    fx.ribbon({ name: 'shaft', path: axis, taper: tip, segments: 24,
      width: u => line * 1.55 * breathe(u), color: 'secondary', glow: 0.32, close: beamClose });
    fx.ribbon({ name: 'shaft', path: axis, taper: tip, segments: 24,
      width: line, color: 'primary', glow: 0.65, close: beamClose });
    const dim = keys([0, 1], [0.63, 0]);
    fx.ribbon({ name: 'filament', path: axis, taper: tip, segments: 24,
      width: u => line * 0.39 * breathe(2 * u), color: 'core', glow: 0.9, close: { size: dim, alpha: dim } });

    // A shared updraft carries a stratified column. The outer eddies trail the faster centre.
    // Project the circular cross section into x and a small vertical depth offset.
    const drift = (calm ? 0.11 : 1) * speed / period;
    const grains = Array.from({ length: Math.ceil(count * fx.intensity) }, (_, i) => {
      const loose = i % 4 === 0;
      return {
        start: (i * 0.618034 + fx.rand.range(-0.018, 0.018) + 1) % 1,
        offset: loose ? fx.rand.angle() : fx.rand.range(-scatter, scatter),
        orbit: 1 + fx.rand.range(-scatter, scatter) * (loose ? 1.8 : 0.72),
        size: grain * fx.rand.range(0.55, loose ? 1.05 : 1.45),
        tilt: fx.rand.angle(), loose,
      };
    });
    fx.sim({
      name: 'dust',
      init: () => ({ rise: 0, vy: 0, x: 0, vx: 0 }),
      step(state, dt, t, _rng, io) {
        // Start at terminal velocity, then balance buoyancy and drag under live gravity.
        if (t <= dt) state.vy = drift * io.gravity;
        state.vy += (drift * io.gravity - state.vy) * 6 * dt;
        state.rise = (state.rise + state.vy * dt + 1) % 1;
        state.vx += (io.wind - 12 * state.x - 5 * state.vx) * dt;
        state.x += state.vx * dt;
      },
      draw(state, pen, t, io) {
        const strength = clamp01(t / 0.17);
        const closing = io.stopped ? io.sinceStop / release : 0;
        const n = Math.round(grains.length * io.density);
        for (let i = 0; i < n; i++) {
          const g = grains[i]!;
          const h = (g.start + state.rise) % 1;
          const a = phase + g.offset + TAU * (turns * h - (calm ? 0 : t / period));
          const z = Math.sin(a);
          const r = radius * g.orbit * (0.78 + 0.64 * (1 - h) ** 5 + 0.16 * h);
          const x = r * Math.cos(a) + state.x * h;
          const edge = clamp01(Math.min(h, 1 - h) * 11);
          const y = h * height + z * r * 0.21 * edge;
          // Retire stray specks first, even on grids where tiny marks snap up to one pixel.
          const remaining = clamp01(1 - closing / ((soft ? 0.42 : 0.12) + (g.loose ? 0.1 : 0.24) * g.tilt / TAU));
          const visible = z < 0 ? clamp01((Math.abs(x) - line * 0.48) / g.size) : 1;
          const size = g.size * strength * remaining * edge * visible * (0.88 + 0.22 * z) * (soft ? 1.28 : 0.82);
          if (size > 0 && (!io.floor || y >= io.floor.y)) {
            pen.mark({ x, y, size, sprite: 'mote', rot: g.tilt + a, aspect: g.loose ? 1 : 1.27,
              color: g.loose ? 'primary' : z < -0.32 ? 'secondary' : 'accent', glow: soft ? 0.56 : 0 });
          }
        }
      },
    });
    fx.sound('charge', { loop: true, volume: 0.27, pitch: 1.24 });
  },
});
