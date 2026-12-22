import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { airTorus } from '../../shapes/dolphin-air-torus.ts';

export default defineEffect({
  id: 'water.rising-dolphin-bubble-ring',
  title: 'Rising dolphin bubble ring',
  category: 'water',
  use: 'Place at an underwater exhale to send a hollow, rolling ring of air up through the water.',
  find: {
    en: ['rising dolphin bubble ring', 'underwater air vortex', 'diver blowing bubble rings', 'rolling torus of air', 'bubble hoop rising'],
    zh: ['海豚吐泡泡圈', '水下气环', '上升的气泡环', '潜水员吐气圈', '空气涡环'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.6, center: [0, 1.04], extent: 1.95, extentMax: 3.05,
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    radius: { default: 1.28, min: 0.83, max: 1.56, about: 'Radius in units as the air ring reaches the top of its climb.' },
    rise: { default: 2.15, min: 1.35, max: 2.65, about: 'Distance in units the vortex travels up from the exhale.' },
    depth: { default: 0.43, min: 0.33, max: 0.63, about: 'Apparent depth of the opening, from grazing to nearly overhead.' },
    thickness: { default: 0.11, min: 0.075, max: 0.135, about: 'Thickness of the air tube relative to the ring.' },
    roll: { default: 1.55, min: 0.5, max: 2.5, about: 'Turns of the reflected bands around the tube during the climb.' },
    ripple: { default: 0.026, min: 0.008, max: 0.044, about: 'Size of the moving folds in the rim.' },
    count: { default: 18, min: 8, max: 30, about: 'Number of little bubbles that peel off the vortex.' },
  },
  variants: {
    diver: { about: 'A small, quick ring from a diver with a fine trail of bubbles.', speed: 1.3, params: { radius: 0.88, thickness: 0.085, count: 10, rise: 1.7 } },
    lagoon: { about: 'A broad turquoise ring viewed from above in still, shallow water.', colors: ['#42dfd3', '#1477ae', '#adfff0'], speed: 0.8, params: { depth: 0.62, radius: 1.48, roll: 0.65, rise: 1.4 } },
    froth: { about: 'A thick, restless exhale that sheds a crowd of bubbles.', params: { thickness: 0.135, ripple: 0.044, count: 30, roll: 2.3, depth: 0.36 }, particleSize: 1.25 },
    breathCloud: {
      about: 'A pale, slow cloud of loose bubbles drifts upward and spreads out as an underwater breath disperses.',
      colors: ['#e4fbff', '#7fd4e8', '#ffffff', '#f4feff'],
      speed: 0.85, intensity: 2.4, density: 2, particleSize: 2.1, glow: 2.4, gravity: 1.6, wind: 1.2,
      params: { count: 30, radius: 1.3, rise: 2.1, depth: 0.55, ripple: 0.044, roll: 1.2 },
      parts: { tube: { off: true }, reflections: { off: true } },
    },
  },
  build(fx) {
    const { radius, rise, depth, thickness, roll, ripple, count } = fx.p as Record<
      'radius' | 'rise' | 'depth' | 'thickness' | 'roll' | 'ripple' | 'count', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = TAU * fx.rand.next();
    const turn = (u: number) => TAU * roll * (calm ? 0.18 : 1) * u;
    const dip = (u: number) => depth + (calm ? 0 : 0.032 * Math.sin(phase + 6*u));
    const tilt = (u: number) => (calm ? 0.015 : 0.084) * Math.sin(phase + 5*u);
    const pos = (u: number): [number, number] => [
      (calm ? 0 : 0.09) * Math.sin(phase + 5*u) * ease.out(u),
      rise * (calm ? 0.46 : 1) * (0.7*u + 0.3*ease.out(u)),
    ];
    const span = (u: number) => radius * k * (0.14 + 0.49*ease.outCubic(Math.min(1, u/0.27)) + 0.37*ease.out(u)) / 0.76;
    const height = (u: number) => span(u) * (dip(u) + 0.21);
    const split = keys([0, 0], [0.66, 0], [0.79, 0.36], [0.9, 0.97], [0.98, 2.55]);
    const width = (u: number) => thickness * (1.07 - 0.23*u);
    const surface = { depth: dip, width, phase, turn, ripple: ripple * (calm ? 0.38 : 1), split };
    const dur = fx.duration * 0.93;
    fx.shape(airTorus, {
      name: 'tube', dur, pos, rot: tilt, size: [span, height], color: 'primary', color2: 'secondary', color3: 'accent',
      p: surface, glow: 0.04,
    });
    fx.shape(airTorus, {
      name: 'reflections', dur, pos, rot: tilt, size: [span, height], color: 'core', glow: 0.18,
      p: { ...surface, shine: 1 },
    });

    // Sample the inclined centreline only at release. Once free, the beads respond to buoyancy and wind.
    for (let i = 0; i < 8; i++) {
      const u = 0.04 + 0.104*i + 0.03*fx.rand.next();
      const a = phase + 2.4*i + 0.46*fx.rand.next();
      const localRoll = turn(u) + phase;
      const r = span(u) * (0.76 + surface.ripple * (Math.sin(3*a + localRoll) + 0.42*Math.sin(7*a - 0.7*localRoll)));
      const dx = r*Math.cos(a), dy = r*dip(u)*Math.sin(a);
      const [x, y] = pos(u);
      const c = Math.cos(tilt(u)), s = Math.sin(tilt(u));
      fx.sprites({
        name: 'bubbles', sprite: 'ring', at: dur*u, count: count*fx.intensity/8, emit: 0.09,
        from: { shape: 'disc', at: [x + c*dx - s*dy, y + s*dx + c*dy], r: 0.13*k },
        life: [0.39, 0.59], gravity: calm ? -0.8 : -2.9, drag: 1.2, speed: [0.23, 0.77],
        size: [0.064*k, 0.14*k], sizeOver: keys([0, 0.32], [0.25, 1], [0.68, 0.84], [1, 0]),
        color: ['accent', 'core', 'primary'], glow: 0.18,
      });
    }
    fx.sound('bubble', { volume: 0.55, pitch: 0.84 });
    fx.sound('bubble', { at: 0.78*dur, volume: 0.26, pitch: 1.24 });
  },
});
