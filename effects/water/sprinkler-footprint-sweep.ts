import { clamp01, defineEffect, ease, fade, ramp } from '../../core/index.ts';
import type { Pen, RngLike, SimIo } from '../../core/index.ts';
import { sprinklerPaving, sprinklerPrints } from '../../shapes/sprinkler-footprint-sweep.ts';

/** A turned pedestal head for the pop-up sprinkler standing at the near edge of the slab. */
const HEAD_PROFILE = [
  [0.23, 0], [0.21, 0.035], [0.105, 0.085], [0.08, 0.30], [0.10, 0.40],
  [0.165, 0.47], [0.17, 0.52], [0.12, 0.565], [0.05, 0.595], [0, 0.61],
] as const;
/** A short nozzle arm cut from an outline, turning with the sweep. */
const ARM_OUTLINE = [
  [-0.05, -0.045], [0.17, -0.05], [0.255, -0.09], [0.33, -0.09],
  [0.33, 0.09], [0.255, 0.09], [0.17, 0.05], [-0.05, 0.045],
] as const;

interface Drop {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number; size: number; aspect: number; rand: number;
}
interface Spray { drops: Drop[]; acc: number }

export default defineEffect({
  id: 'water.sprinkler-footprint-sweep',
  title: 'Sprinkler spray darkens wet footprints',
  category: 'water',
  use: 'Play over a paving slab marked with footprints as a sprinkler sweeps across and picks each print out as a dark wet mark when the water front passes.',
  find: {
    en: ['sprinkler spray darkens wet footprints', 'sprinkler picks out footprints', 'wet footprints on paving', 'water sweep over footprints', 'irrigation darkens prints on slab'],
    zh: ['洒水器喷出湿脚印', '喷水打湿石板上的脚印', '洒水扫过脚印变深', '水雾显出湿脚印'],
  },
  events: ['water.splash'],
  kind: 'spray', objects: ['slab', 'footprints', 'sprinkler'],
  timing: 'once', duration: 3.4,
  center: [0, 0.45], extent: 2.65, extentMax: 3.5,
  elemental: true,
  params: {
    span: { default: 2.3, min: 1.5, max: 2.8, about: 'Half length of the paved slab along the sweep.' },
    depth: { default: 1.15, min: 0.8, max: 1.4, about: 'Half depth of the slab across the sweep.' },
    prints: { default: 5, min: 2, max: 6, about: 'Number of footprints pressed into the slab.' },
    printSize: { default: 0.38, min: 0.26, max: 0.5, about: 'Half length of each footprint in units.' },
    height: { default: 1.45, min: 0.85, max: 2, about: 'Height of the water arcs above the nozzle.' },
    sweep: { default: 1.6, min: 1, max: 2.1, about: 'Seconds the nozzle takes to sweep across the slab.' },
    drops: { default: 12, min: 5, max: 24, about: 'Droplets thrown per second along the sweep.' },
    wet: { default: 0.72, min: 0.4, max: 0.92, about: 'How much darker soaked stone and prints become.' },
  },
  variants: {
    lightMist: {
      about: 'A slow, light pass of small droplets over a broad, gently damp slab.',
      params: { drops: 6, height: 1, sweep: 2.05, printSize: 0.42, wet: 0.48 },
    },
    drench: {
      about: 'A fast heavy drench that soaks deep dark footprints across a wide slab.',
      params: { drops: 22, height: 1.95, sweep: 1.05, wet: 0.91, span: 2.75, depth: 1.35 },
    },
    longStride: {
      about: 'A long trail of six large footprints picked out by a low quick spray.',
      params: { prints: 6, printSize: 0.47, height: 1.05, sweep: 1.35, wet: 0.8 },
    },
  },
  build(fx) {
    const { span, depth, prints, printSize, height, sweep, drops, wet } = fx.p as Record<
      'span' | 'depth' | 'prints' | 'printSize' | 'height' | 'sweep' | 'drops' | 'wet', number>;
    const D = fx.duration;
    const flight = 0.42;
    const turn = sweep;
    const end = turn + flight;
    const calm = fx.reduced === true;
    const grain = fx.rand.range(0, 12);
    const zN = 0.52;
    const yHead = -depth * 0.86;
    const yLand = depth * 0.05;
    const landReach = span * 0.82;
    const fadeStart = 2.85;
    const fadeEnd = D - 0.12;
    const fadeOut = (u: number) => 1 - ease.smooth(clamp01((u * D - fadeStart) / Math.max(fadeEnd - fadeStart, 0.05)));
    const aimX = (t: number) => -Math.cos(Math.PI * clamp01(t / turn));
    const frontAt = (t: number) => landReach * aimX(t - flight);
    const gravity = 8 * height / (flight * flight);
    const fan = 0.72 + 0.20 * height;
    const sway = 0.6 + 0.4 * height / 1.45;
    const spreadAz = 0.04 + 0.03 * height;
    const sizeK = 0.9 + 0.08 * height;

    // The slab: dry flagstones ahead of the wet front, dark gleaming wet stone behind it.
    fx.shape(sprinklerPaving, {
      name: 'slab', space: 'ground', dur: D, size: [span, depth], glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: fadeOut, p: { grain, wet, front: u => frontAt(u * D) },
    });

    // The footprints: dusty scuffs that turn into dark soaked prints with a glint rim and ring as the front reaches each.
    fx.shape(sprinklerPrints, {
      name: 'footprints', space: 'ground', dur: D, size: [span, depth], glow: 0.1,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: fadeOut,
      p: {
        grain, wet, count: Math.round(prints), ps: printSize, front: u => frontAt(u * D),
        turn, flight, reach: landReach,
      },
    });

    // The pop-up sprinkler: a turned pedestal head and a nozzle arm that turns with the sweep.
    fx.mesh({
      name: 'sprinkler', geometry: { kind: 'lathe', profile: HEAD_PROFILE, segments: 14 },
      pos: [0, yHead, 0], size: fadeOut, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.25, emissive: 0.10, fallback: 'none',
    });
    fx.mesh({
      name: 'sprinkler', geometry: { kind: 'extrude', outline: ARM_OUTLINE, depth: 0.12, bevel: 0.02 },
      pos: [0, yHead, 0.54], rot: u => Math.atan2(yLand - yHead, landReach * aimX(u * D)),
      size: fadeOut, color: 'primary', color2: 'accent', color3: 'core',
      rim: 0.30, emissive: 0.15, fallback: 'none',
    });

    // Three arcing streams in space: each point keeps the launch time it had, so the band sweeps from the nozzle to the landing.
    for (const j of [-1, 0, 1]) {
      const arcH = height * (1 - 0.10 * Math.abs(j));
      const yLandJ = yLand + j * depth * 0.16;
      const xOff = j * span * 0.05;
      fx.ribbon({
        name: 'jets', space: 'ground', dur: end, segments: 40,
        path: (s: number, u: number): readonly [number, number, number] => {
          const t = u * end - s * flight;
          const x = (landReach * aimX(t) + xOff) * s;
          const y = yHead + (yLandJ - yHead) * s;
          const z = zN * (1 - s) + 4 * arcH * s * (1 - s);
          return [x, y, z];
        },
        head: u => clamp01(u * end / flight),
        tail: u => clamp01((u * end - turn) / flight),
        width: u => 0.125 * fan * (j === 0 ? 1 : 0.62) * Math.sqrt(fx.intensity) * (1 + 0.10 * Math.sin(37 * u + grain + j)),
        taper: s => (1 - 0.58 * s) * (1 + 0.12 * sway * Math.sin(43 * s + grain + j * 2)),
        color: j === 0 ? ['core', 'primary', 'core'] : ['core', 'accent', 'core'], glow: 0.34,
      });
    }

    // The sweep itself: a continuous stream of droplets launched from the turning nozzle, falling under gravity onto the moving landing line.
    fx.sim({
      name: 'spray', space: 'ground',
      init: (): Spray => ({ drops: [], acc: 0 }),
      step(state: Spray, dt: number, t: number, rng: RngLike, io: SimIo) {
        const rate = drops * 6 / turn * io.intensity * io.density;
        if (!io.stopped && t < turn - 1e-9) {
          state.acc += rate * dt;
          while (state.acc >= 1) {
            state.acc -= 1;
            const aim = aimX(t);
            const xL = landReach * aim + rng.range(-0.08, 0.08);
            const yL = yLand + rng.range(-0.06, 0.06);
            const dx = xL;
            const dy = yL - yHead;
            const dh = Math.hypot(dx, dy);
            const az = Math.atan2(dy, dx) + rng.range(-spreadAz, spreadAz);
            const vh = dh / flight * rng.range(0.95, 1.05);
            const vz = (4 * height - zN) / flight * rng.range(0.96, 1.04);
            state.drops.push({
              x: rng.range(-0.02, 0.02), y: yHead + rng.range(-0.02, 0.02), z: zN + rng.range(-0.03, 0.03),
              vx: Math.cos(az) * vh, vy: Math.sin(az) * vh, vz,
              age: 0, life: flight * rng.range(0.9, 1.04), size: rng.range(0.034, 0.068) * sizeK,
              aspect: rng.range(1.4, 2.6), rand: rng.next(),
            });
          }
        }
        for (let i = state.drops.length - 1; i >= 0; i--) {
          const d = state.drops[i]!;
          d.age += dt;
          d.vx += io.wind * dt;
          d.vz -= gravity * io.gravity * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          if (d.age >= d.life || d.z <= -0.02) state.drops.splice(i, 1);
        }
      },
      draw(state: Spray, pen: Pen, _t: number, io: SimIo) {
        const k = Math.sqrt(io.intensity);
        for (const d of state.drops) {
          const u = d.age / d.life;
          const tail = u > 0.84 ? Math.max(0, 1 - (u - 0.84) / 0.16) : 1;
          if (tail > 0.02) {
            const color = u < 0.28 ? 'core' : u < 0.72 ? 'primary' : 'accent';
            pen.mark({
              x: d.x, y: d.y, z: d.z, size: d.size * k * (0.8 + 0.3 * Math.min(1, d.age * 6)) * tail,
              sprite: 'spark', color, rot: Math.atan2(d.vy, d.vx), aspect: d.aspect, glow: 0.32, rand: d.rand,
            });
          }
        }
      },
    });

    // Impact bursts across the landing line as the spray reaches it.
    const pulses = 6;
    const splashCount = Math.max(2, Math.round(drops * 1.1 * fx.intensity));
    for (let i = 0; i < pulses; i++) {
      const at = turn * i / (pulses - 1);
      const xL = landReach * aimX(at);
      const yL = yLand + fx.rand.range(-0.04, 0.04);
      fx.field({
        name: 'splashes', space: 'ground', at: at + flight, emit: 0.06, count: splashCount,
        sprite: 'mote', from3d: { shape: 'sphere', r: 0.1, at: [xL, yL, 0.04] },
        tilt: 0.78, speed: calm ? [0.45, 1.0] : [0.8, 1.85], gravityZ: -13, drag: 1.6,
        life: [0.13, 0.28], size: [0.04, 0.075], sizeOver: u => 1 - u * u,
        color: ['core', 'primary', 'accent'], glow: 0.24,
      });
    }

    // Light mist lifted along the landing line over the sweep.
    fx.field({
      name: 'mist', space: 'ground', at: 0, emit: turn, count: Math.max(1, Math.round(54 * fx.intensity)),
      sprite: 'puff', from3d: { shape: 'box', at: [0, yLand, 0.07], w: landReach * 1.9, h: 0.2, d: 0.12 },
      tilt: 0.95, speed: calm ? [0.05, 0.22] : [0.1, 0.42], drag: 1.8, gravityZ: 0.22,
      life: [0.4, 0.75], size: [0.08, 0.18], sizeOver: ramp(0.6, 1.15),
      alphaOver: fade(0.12, 0.42), color: ['primary', 'core', 'accent'], glow: 0.12,
    });

    fx.sound('water', { at: 0.08, volume: 0.42 });
    fx.sound('splash', { at: flight, volume: 0.32 });
  },
});
