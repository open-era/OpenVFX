import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { regulatorTicks, regulatorWeight } from '../../shapes/ambient-brass-pendulum-freeze.ts';
import { pendulumShadow } from '../../shapes/ambient-brass-pendulum-freeze-depth.ts';

const duration = 2.4;
// The pendulum hangs over a floor through the effect origin: lifting the mechanism keeps the bob and the graduated
// scale's lowest tick clear of the floor at every parameter value, so it floats above its cast shadow and floor catch
// ring. The effect's centre rises with it, so the 2D projection frames as before.
const RIDE = 1.75;
const CENTER_Y = 1.43;

export default defineEffect({
  id: 'ambient.brass-pendulum-freeze',
  title: 'Brass pendulum freezes mid swing',
  category: 'ambient',
  use: 'Place the pivot at a clock suspension point to show time stopping with the brass bob caught off vertical.',
  find: {
    en: ['brass pendulum freezes mid swing', 'clock pendulum stops at an angle', 'time freeze', 'pendulum arrested in midair', 'clockwork pause'],
    zh: ['黄铜钟摆在摆动中定格', '钟摆突然停在半空', '时间静止', '摆钟暂停'],
  },
  events: ['checkpoint', 'ui.confirm'],
  timing: 'once', duration, center: [0, CENTER_Y], extent: 2.85, extentMax: 3.9,
  kind: 'sweep', objects: ['pivot', 'shaft', 'weight', 'scaleMarks'],
  params: {
    length: { default: 2.55, min: 1.95, max: 3.05, about: 'Distance from the bearing to the centre of the bob.' },
    radius: { default: 0.57, min: 0.39, max: 0.72, about: 'Radius of the turned brass weight.' },
    gauge: { default: 0.17, min: 0.11, max: 0.23, about: 'Width of the suspension rod and its polished edge.' },
    swing: { default: 0.84, min: 0.54, max: 1.02, about: 'Maximum arc to either side of vertical in radians.' },
    catchPoint: { default: 0.68, min: 0.38, max: 0.85, about: 'Fraction of the arc reached when time stops.' },
    freezeAt: { default: 1.18, min: 0.82, max: 1.52, about: 'Seconds of free swing before the mechanism locks.' },
    divisions: { default: 7, min: 4, max: 10, about: 'Number of engraved intervals on each side of the centre line.' },
  },
  variants: {
    pocket: { about: 'A short, quick movement for a miniature clock.', params: { length: 1.98, radius: 0.41, freezeAt: 0.84, divisions: 4 }, speed: 1.2 },
    regulator: { about: 'A heavy long-case weight swings slowly and catches high on the return.', params: { length: 3, radius: 0.7, gauge: 0.18, swing: 1, catchPoint: 0.84, freezeAt: 1.5 } },
    moonSilver: { about: 'A silver weight hangs in a narrow arc without the engraved scale.', colors: ['#b9d8f0', '#244068', '#68cfea', '#f6fdff'], parts: { scaleMarks: { off: true } }, params: { swing: 0.57, gauge: 0.11 } },
  },
  build(fx) {
    const { length, radius, gauge, swing, catchPoint, freezeAt, divisions } = fx.p as Record<
      'length' | 'radius' | 'gauge' | 'swing' | 'catchPoint' | 'freezeAt' | 'divisions', number>;
    const calm = fx.reduced;
    const side = fx.rand.sign();
    const phase = fx.rand.range(0.18, 0.59);
    const brush = fx.rand.range(-0.4, 0.4);
    const stop = side * swing * catchPoint;
    const travel = Math.PI + Math.acos(-catchPoint) - phase;
    const angle = (t: number) => {
      if (t >= freezeAt) return stop;
      const v = clamp01(t / freezeAt);
      return calm ? stop * (0.56 + v * 0.44) : side * swing * Math.cos(phase + travel * v);
    };
    const visible = (u: number) => {
      const exit = clamp01((0.95 - u) / 0.16);
      return ease.outCubic(clamp01(u / 0.08)) * exit * exit * (3 - 2 * exit);
    };
    const ribbonEnd = (u: number) => clamp01((0.95 - u) / 0.05);
    const outer = length + 1.16 * radius;
    // Height of the pivot above the floor through the effect origin: the lowest scale tick clears the floor.
    const lift = length + RIDE * radius;
    const point = (a: number, d: number, offset = 0): Vec2 => [
      d * Math.sin(a) + offset * Math.cos(a), lift - d * Math.cos(a) + offset * Math.sin(a),
    ];
    const bob = (u: number) => point(angle(u * duration), length);
    const metal = fx.recoloured('weight') ? 'primary' : 'gold';
    const ticks = Math.round(divisions);
    const arc = swing + 0.06;
    const weight = Math.sqrt(fx.intensity);
    // How high the bob rides on its arc above the floor, 0 at the bottom and 1 at the pivot height.
    const aloft = (u: number) => clamp01(bob(u)[1] / lift);

    const plane = (xy: Vec2, z: number): Vec3 => [xy[0], xy[1], z];
    const back = -0.45 * radius;
    const scale = outer + radius * 0.54;
    const upper = outer * Math.cos(arc) - 0.12;
    const mid = (scale + upper) / 2;
    const band = (scale - upper) / 2;
    // A fixed graduated arc gives a reference for both the passage and the sudden stop.
    fx.ribbon({ name: 'scaleMarks', dur: duration, alpha: ribbonEnd, segments: 40,
      path: s => plane(point((2 * s - 1) * arc, outer), back), width: u => 0.07 * visible(u),
      color: ['secondary', 'gold', 'secondary'], glow: 0 });
    fx.shape(regulatorTicks, { name: 'scaleMarks', dur: duration, alpha: ribbonEnd,
      facing: 'upright', pos: [0, lift - mid, back], size: [scale * Math.sin(arc) + 0.09, band], color: 'accent', color2: 'gold', glow: 0,
      p: { divisions: ticks, arc, reach: outer, radius, mid, band, reveal: visible } });

    // Both edges of the wake trace the actual recent arc, not a straight chord.
    for (const edge of [-1, 1]) {
      fx.ribbon({ name: 'sweep', dur: duration, alpha: ribbonEnd, segments: 25,
        path: (s, u) => plane(point(angle(u * duration - (1 - s) * freezeAt * 0.16), length + radius * edge * 0.63),
          -radius * (0.26 - 0.18 * s)),
        width: u => radius * (calm ? 0.09 : 0.18) * visible(u) * weight * clamp01((freezeAt + 0.15 - u * duration) / 0.15),
        taper: s => s, color: ['secondary', 'accent', 'core'], glow: 0.36 });
    }
    for (const [offset, width, color] of [[0, 1, 'secondary'], [0, 0.72, 'gold'], [-0.2, 0.18, 'core']] as const) {
      fx.ribbon({ name: 'shaft', dur: duration, alpha: ribbonEnd, segments: 3,
        path: (s, u) => plane(point(angle(u * duration), s * length, gauge * offset), gauge * (0.44 - width * 0.5)),
        width: u => gauge * width * visible(u), color, glow: 0 });
    }
    fx.shape(disc, { name: 'pivot', facing: 'upright', pos: [0, lift, gauge * 0.55], dur: duration, size: u => (0.18 + gauge) * visible(u),
      color: 'gold', color2: 'secondary', p: { radius: 0.92, hole: -0.1, bloom: 0 }, glow: 0 });
    fx.shape(disc, { name: 'pivot', facing: 'upright', pos: [0, lift, gauge * 0.8], dur: duration, size: u => (0.09 + gauge * 0.35) * visible(u),
      color: 'secondary', color2: 'core', p: { radius: 0.88, hole: -0.1, bloom: 0 }, glow: 0 });
    // A turned mounting boss behind the pivot disc gives the bearing real thickness in space while the flat disc
    // carries its art in every host.
    fx.mesh({
      name: 'pivot', geometry: 'dome', count: 1, variation: 0, pos: [0, 0, lift],
      rot: Math.PI / 2, tilt: Math.PI / 2, size: u => (0.18 + gauge) * 0.88 * visible(u),
      color: 'gold', color2: 'gold', color3: 'accent', emissive: 0.24, rim: 0.75, fallback: 'none',
    });
    const reach = (u: number) => radius * visible(u);
    fx.shape(disc, { name: 'weight', dur: duration, facing: 'upright',
      pos: u => plane(bob(u), -0.21 * reach(u)), size: reach, color: metal, color2: 'secondary',
      p: { radius: 0.89, hole: -0.1, bloom: 0 }, glow: 0 });
    // The rolled edge follows the same arc as the two faces, including the lock and exit.
    fx.ribbon({ name: 'weight', dur: duration, alpha: ribbonEnd, segments: 48,
      path: (s, u) => {
        const [x, y] = bob(u), a = 2 * Math.PI * s, r = reach(u) * 0.8;
        return [x + r * Math.cos(a), y + r * Math.sin(a), 0];
      }, width: u => 0.26 * reach(u), taper: () => 1, color: ['secondary', metal, 'secondary'], glow: 0 });
    fx.shape(regulatorWeight, { name: 'weight', dur: duration, facing: 'upright',
      pos: u => plane(bob(u), 0.21 * reach(u)), size: reach,
      color: metal, color2: 'accent', color3: 'secondary', glow: 0,
      p: { tilt: u => brush + angle(u * duration), facets: ticks * 3,
        lock: u => clamp01((u * duration - freezeAt) / 0.04) } });
    // Floor contact under the weight: its cast shadow stays on the floor through the origin while the bob rides above
    // it along the arc, widening and softening as it climbs.
    fx.shape(pendulumShadow, {
      name: 'weight', space: 'ground',
      pos: u => {
        const [x, y] = bob(u);
        const high = clamp01(y / lift);
        return [x + 0.09 * radius * high, 0.06 * radius * high];
      },
      size: [u => radius * (1.16 + 0.16 * aloft(u)) * visible(u), u => radius * (0.98 + 0.14 * aloft(u)) * visible(u)],
      color: 'secondary', color2: 'secondary', glow: 0,
      p: { soft: u => 0.34 + 0.52 * aloft(u), dense: u => 0.9 - 0.42 * aloft(u) },
    });

    const catchPos = point(stop, length);
    fx.shape(ring, { name: 'catchRing', at: freezeAt, dur: 0.36, facing: 'upright', pos: plane(catchPos, 0.23 * radius),
      size: radius * (calm ? 1.34 : 1.92), color: 'accent', color2: 'core', glow: 0.32,
      p: { radius: u => (calm ? 0.74 : 0.5) + (calm ? 0.17 : 0.42) * ease.outCubic(u),
        width: u => 0.12 * (1 - u) * weight, bloom: 0.45 }, alpha: u => 1 - u * u });
    // The catch ring's contact mark: a brass torus laid on the floor beneath the caught bob, swelling outward as the
    // mechanism locks. Every host without 3D meshes draws the same floor-space ring shape instead.
    const ringSize = radius * (calm ? 1.34 : 1.92);
    const swell = (u: number) => (calm ? 0.74 : 0.5) + (calm ? 0.17 : 0.42) * ease.outCubic(u);
    // Flat styles have no see-through paint: keep the torus solid and let it close inward instead of fading by alpha.
    const flatStyle = fx.look.solid > 0;
    const closeAt = (u: number) => (flatStyle ? 1 - ease.smooth(clamp01((u - 0.55) / 0.45)) : 1);
    fx.mesh({
      name: 'catchRing', geometry: 'ring3', at: freezeAt, dur: 0.36, count: 1, variation: 0,
      pos: [catchPos[0], 0, 0.065], size: u => ringSize * swell(u) * 1.045 * closeAt(u),
      alpha: flatStyle ? 1 : u => 1 - u * u,
      color: 'accent', color2: 'core', color3: 'secondary', emissive: 0.55, rim: 0.72,
      fallback: {
        shape: ring,
        spec: {
          at: freezeAt, dur: 0.36, space: 'ground', pos: [catchPos[0], 0], size: ringSize,
          color: 'accent', color2: 'core', glow: 0.32,
          p: { radius: swell, width: u => 0.12 * (1 - u) * weight, bloom: 0.45 }, alpha: u => 1 - u * u,
        },
      },
    });
    fx.sound('coin', { at: freezeAt, volume: 0.52, pitch: 0.76 });
    fx.signal('freeze', freezeAt);
  },
});
