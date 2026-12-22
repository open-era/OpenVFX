import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { carriageTop, roofDrop } from '../../shapes/water-train-roof-drips.ts';

type Control = 'span' | 'count' | 'radius' | 'slide' | 'sweep' | 'track' | 'drop' | 'ribs';
const smooth = (t: number) => ease.smooth(clamp01(t));

function rain(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { span, count, radius, slide, sweep, track, drop, ribs } = fx.p as Record<Control, number>;
    const scale = Math.sqrt(fx.intensity);
    const w = span * scale;
    const reveal = (u: number) => 1.14 * w * smooth(u / 0.085) * smooth((0.98 - u) / 0.16);
    // Stand the window wall upright and hinge the ribbed roof deck backward from the gutter at y = 0.
    const zGutter = 0.28 * w;
    const roofTilt = 0.62;
    const roofSlope = Math.tan(roofTilt);
    const roofZ = (y: number): number => zGutter - Math.max(0, y) * roofSlope + 0.03;
    const roofNormal: Vec3 = [0, Math.sin(roofTilt), Math.cos(roofTilt)];
    fx.shape(carriageTop, {
      name: 'carriage', size: [reveal, u => 0.65 * reveal(u)], glow: 0,
      pos: [0, 0, zGutter], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', p: { ribs: Math.round(ribs), part: 1 },
    });
    fx.shape(carriageTop, {
      name: 'carriage', size: [reveal, u => 0.65 * reveal(u)], glow: 0,
      pos: [0, 0, zGutter - 0.03 * w], facing: roofNormal,
      color: 'primary', color2: 'secondary', color3: 'accent', p: { ribs: Math.round(ribs), part: 2 },
    });

    const n = Math.max(2, Math.min(10, Math.round(count * scale * (calm ? 0.65 : 1))));
    const wind = fx.look.wind;
    const floor = fx.look.floor;
    const flight = 0.56;
    const gravity = 2 * drop * w * fx.look.gravity * (calm ? 0.22 : 1) / (flight * flight) - fx.look.lift;
    const drift = sweep * w * (calm ? 0.2 : 1);
    const offset = fx.rand.range(0, 1);
    for (let i = 0; i < n; i++) {
      // Low-discrepancy delays scatter departures across the carriage instead of chasing one another.
      const phase = (1 + offset + i * 0.618 + fx.rand.range(-0.06, 0.06)) % 1;
      const at = 0.17 + 0.54 * phase;
      const run = slide * fx.rand.range(0.78, 1.03);
      const life = run + flight;
      const lane = ((i + fx.rand.range(0.32, 0.68)) / n - 0.5) * (1.52 - 0.52 * Math.abs(sweep));
      const start = w * fx.rand.range(0.23, 0.4) * (calm ? 0.5 : 1);
      const heavy = i % 2 === 0 && (n <= 8 || i < 8);
      const relativeRadius = Math.min(radius, 0.66 / n) * fx.rand.range(0.90, 1.12) * (heavy ? 1 : 0.74);
      const r = w * relativeRadius;
      const lean = drift * fx.rand.range(0.65, 1.05);
      const slip = fx.rand.range(0.15, 0.32);
      const travel = (t: number) => 0.19 * smooth(t / (run * slip)) + 0.81 * smooth((t / run - slip - 0.04) / (0.80 - slip));
      const path = (s: number): Vec3 => {
        const y = start * (1 - s * s);
        return [w * lane + lean * (0.53 - s), y, roofZ(y)];
      };
      const position = (t: number): Vec3 => {
        const [x, y] = path(travel(t));
        const air = Math.max(0, t - run);
        const sag = 0.82 * r * smooth((t / run - 0.82) / 0.18);
        const height = y - sag - 0.5 * gravity * air * air;
        const clampedY = floor && -sag >= floor.y ? Math.max(floor.y, height) : height;
        const z = height > 0 ? roofZ(height) + 0.035 : zGutter + 0.065;
        return [x - lean * air * 0.72 + 0.5 * wind * air * air, clampedY, z];
      };
      const neck = (t: number) => smooth((t / run - 0.72) / 0.28) * (0.35 + 0.65 * smooth((run + 0.18 - t) / 0.18));
      const size = (u: number) => r * smooth(u * life / 0.16) * smooth((1 - u) * life / 0.18);
      const wet = run + 0.16;
      if (heavy) fx.ribbon({
        name: 'tracks', at, dur: wet, segments: 16, path: s => path(s),
        head: u => travel(u * wet), tail: u => travel(u * wet - 0.46 * run),
        width: u => r * track * smooth(u / 0.24) * smooth((1 - u) / 0.31),
        taper: s => 0.24 + 0.76 * s, color: ['accent', 'primary', 'core'], glow: 0.06,
      });
      fx.shape(roofDrop, {
        name: 'beads', at, dur: life, pos: u => position(u * life), facing: 'camera',
        size: [u => size(u) * 1.12, u => size(u) * (1 + 0.71 * neck(u * life) + 0.28 * smooth((u * life - run) / 0.25))],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.04,
        p: { neck: u => neck(u * life), roll: u => 0.26 * Math.sin(5 * travel(u * life)) },
      });
      fx.sound('pop', { at: at + run, pitch: 1.72 - 4 * relativeRadius, volume: 0.18 / Math.sqrt(n) });
    }
  };
}

export default defineEffect({
  id: 'water.train-roof-drips', category: 'water', title: 'Droplets sliding off a train roof',
  use: 'Place at the middle of a train roof gutter to shed separate rain beads past the carriage windows.',
  find: {
    en: ['droplets sliding off train roof', 'rain beads rolling off a railcar', 'water dripping from carriage roof', 'train gutter runoff'],
    zh: ['水滴从火车车顶滑落', '列车车顶滴水', '雨珠滑过车厢边缘'],
  },
  kind: 'drops', objects: ['carriage'], events: ['water.splash'],
  timing: 'once', duration: 2.4, extent: 1.85, extentMax: 2.55,
  params: {
    span: { default: 1.75, min: 1.15, max: 2.2, about: 'Half the width of the carriage section in units.' },
    count: { default: 7, min: 3, max: 10, about: 'Number of separate beads on the roof.' },
    radius: { default: 0.083, min: 0.041, max: 0.096, about: 'Bead radius as a fraction of the roof span, limited by spacing.' },
    slide: { default: 0.88, min: 0.59, max: 1.04, about: 'Seconds for a slow bead to reach and let go of the gutter.' },
    sweep: { default: 0.21, min: -0.25, max: 0.32, about: 'Sideways slip along the coach in roof spans, positive to the left.' },
    track: { default: 0.66, min: 0.25, max: 1.18, about: 'Width of the wet streak behind each bead in bead radii.' },
    drop: { default: 0.86, min: 0.47, max: 1.05, about: 'Free fall distance in roof spans at normal gravity.' },
    ribs: { default: 5, min: 2, max: 8, about: 'Number of raised strips across the curved roof.' },
  },
  variants: {
    express: { about: 'A fast train sweeps fine rain back along the roof.', params: { sweep: 0.32, count: 10, radius: 0.046, slide: 0.62, track: 1.1 }, speed: 1.24 },
    lastDrops: { about: 'Three heavy drops cling to the gutter of a stopped train.', params: { sweep: 0.015, slide: 1.04, count: 3, radius: 0.096, ribs: 3 }, speed: 0.8 },
    nightTrain: { about: 'Bright rain reflects station lights on an indigo sleeping car.', parts: { carriage: { colors: ['#5374a4', '#1a2243', '#ffb75c'] }, beads: { colors: ['#63dcff', '#215ca2', '#fff8c2'] } }, params: { sweep: -0.2, drop: 1.02, count: 5 } },
  },
  build: rain(false), reduced: rain(true),
});
