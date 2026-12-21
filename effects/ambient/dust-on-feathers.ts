import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { featherBed, featherCoat, featherContains, seatBank, seatCoat, seatContains } from '../../shapes/feather-settle.ts';

type Controls = 'count' | 'motes' | 'grain' | 'settle' | 'sway' | 'drift' | 'spread' | 'coat' | 'featherSize' | 'seats';

/** Half-size of the feather or seat quad in effect units at featherSize 1. */
const PATCH_SIZE = 2;
/** Vertical centre of the quad in effect units at featherSize 1. */
const PATCH_Y = 0.1;
/** Seconds: long enough for airborne dust to drift down and collect, short enough to stay ambient. */
const DURATION = 5.6;

/**
 * Shared builder for the normal and reduced-motion versions: a patch of feathers gains a coating of fine dust
 * while a deep cloud of motes drifts down through the light and grains land on the vanes. The stadium variant
 * swaps the feather patch for rows of stadium seats and settles the same dust onto them. Reduced motion calms
 * the eddy currents; the core thins the particle counts.
 */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { count, motes, grain, settle, sway, drift, spread, coat, featherSize, seats } = fx.p as Record<Controls, number>;
  const scale = featherSize;
  const size = PATCH_SIZE * scale;
  const posY = PATCH_Y * scale;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const eddy = fx.rand.angle();
  const seatMode = seats > 0.5;
  const contains = seatMode ? seatContains : featherContains;

  // Patch and its dust coating appear quickly, hold while the dust lands, then shrink away together at the end.
  const show = (u: number): number => ease.smooth(clamp01(u * 16)) * ease.smooth(clamp01((0.965 - u) / 0.07));
  const shapeSize: readonly [Curve, Curve] = [u => size * show(u), u => size * show(u)];
  const arrival = (u: number): number => ease.smooth(clamp01((u * DURATION - 0.4) / (DURATION * 0.72)));

  // 1. The target: a patch of feathers, or rows of stadium seats in the stadium variant.
  if (seatMode) {
    fx.shape(seatBank, {
      name: 'feathers', size: shapeSize, pos: [0, posY], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    });
    fx.shape(seatCoat, {
      name: 'coating', size: shapeSize, pos: [0, posY], color: 'core', color2: 'primary', color3: 'accent',
      glow: 0.16, p: { coverage: u => coat * 1.5 * arrival(u), grain },
    });
  } else {
    fx.shape(featherBed, {
      name: 'feathers', size: shapeSize, pos: [0, posY], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    });
    fx.shape(featherCoat, {
      name: 'coating', size: shapeSize, pos: [0, posY], color: 'core', color2: 'primary', color3: 'accent',
      glow: 0.16, p: { coverage: u => coat * 1.5 * arrival(u), grain },
    });
  }

  // 2. The dust shower: a deep 3D box above the patch. Grains fall under real gravity with air drag, wander on
  //    slow eddies in x and depth, and stick where they first touch a feather or seat, leaving a bright speck
  //    that sinks into the coating. Their depth is carried on the mark so 3D hosts show the cloud in space.
  const topY = 2.42 * scale;
  const columnHalf = 1.28 * spread * scale;
  const depthHalf = 0.95 * spread * scale;
  const fallTime = topY / Math.max(0.3, settle);
  const spawnShift = Math.max(-0.55 * scale, Math.min(0.55 * scale, -0.5 * drift * fallTime));
  const swayAmp = sway * (calm ? 0.35 : 1);
  const breeze = drift;
  const finish = 0.9;
  const yMin = posY - 0.98 * size;
  const yMax = posY + 0.96 * size;
  const amount = Math.round(count * fx.intensity);

  fx.sim({
    name: 'dust',
    init(rng) {
      return Array.from({ length: amount }, () => {
        const fine = rng.next() < 0.7;
        const resistance = fine ? 5 : 3.5;
        return {
          x: spawnShift + rng.range(-1, 1) * columnHalf,
          y: topY + rng.range(-0.72, 0.05) * scale,
          z: rng.range(-1, 1) * depthHalf,
          vx: 0,
          vy: 0,
          start: rng.range(0.05, DURATION * 0.42),
          contact: -1,
          phase: rng.angle(),
          mass: rng.range(0.9, 1.12),
          radius: grain * (fine ? rng.range(0.038, 0.066) : rng.range(0.07, 0.115)),
          resistance,
          weight: settle * resistance * (fine ? 0.95 : 1.28),
          tone: rng.next(),
          fine,
          aspect: fine ? 1 : rng.range(1.25, 1.6),
        };
      });
    },
    step(grains, dt, t, _rng, io) {
      const n = Math.round(grains.length * io.density);
      for (let i = 0; i < n; i++) {
        const g = grains[i]!;
        if (g.contact < 0) {
          if (t >= g.start) {
            const damping = 1 + g.resistance * dt;
            const air = 0.55 * Math.sin(eddy + 2.3 * t + g.y * 1.4) + 0.45 * Math.cos(g.phase + 3.1 * t * g.mass);
            const depthAir = Math.sin(eddy * 1.7 + 1.9 * t + g.phase * 0.5);
            g.vx = (g.vx + dt * (io.wind + (breeze + swayAmp * air * 1.2) * g.resistance)) / damping;
            g.vy = (g.vy + dt * (fx.look.lift - g.weight * g.mass * io.gravity)) / damping;
            g.z += dt * swayAmp * depthAir * 0.9 * 1.2;
            if (g.z > depthHalf) g.z = depthHalf;
            if (g.z < -depthHalf) g.z = -depthHalf;
            const prevY = g.y;
            g.x += dt * g.vx;
            g.y += dt * g.vy;
            const floor = io.floor;
            if (floor && prevY >= floor.y && g.y <= floor.y) {
              g.y = floor.y;
              g.vy = -g.vy * floor.bounce;
              g.vx *= 1 - floor.friction;
            } else if (prevY > g.y && g.y < yMax && g.y > yMin && contains(g.x / size, (g.y - posY) / size)) {
              g.contact = t;
            }
          }
        } else {
          // Settle onto the target's surface plane, so 3D hosts show the speck resting on the feather or seat.
          g.z += (0 - g.z) * Math.min(1, dt * 6);
        }
      }
    },
    draw(grains, pen, t, io) {
      const n = Math.round(grains.length * io.density);
      const u = t / DURATION;
      const endFade = ease.smooth(clamp01((finish - u) / 0.08));
      for (let i = 0; i < n; i++) {
        const g = grains[i]!;
        if (t >= g.start) {
          const age = t - g.start;
          const depthScale = 1 + 0.16 * (g.z / Math.max(0.4, depthHalf));
          if (g.contact >= 0) {
            const rest = t - g.contact;
            if (rest < 0.32) {
              const k = ease.outCubic(clamp01(rest / 0.32));
              const vis = (1 - k) * endFade;
              if (vis > 0.004) {
                pen.mark({
                  x: g.x, y: g.y, z: g.z * 0.008,
                  size: g.radius * (flat ? 0.95 : 1.6) * (1 - 0.75 * k) * (flat ? vis : 1) * depthScale,
                  sprite: 'mote',
                  color: g.tone < 0.6 ? 'core' : g.tone < 0.86 ? 'primary' : 'accent',
                  alpha: flat ? 1 : 0.95 * vis,
                  glow: soft ? 0.9 : 0.14,
                });
              }
            }
          } else {
            const sideVis = ease.smooth(clamp01((columnHalf + 0.1 * scale - Math.abs(g.x - spawnShift)) / (0.5 * scale)));
            const bottomVis = ease.smooth(clamp01((g.y - yMin + 0.12 * scale) / (0.4 * scale)));
            const birth = ease.smooth(clamp01(age / 0.24));
            const vis = sideVis * bottomVis * endFade * birth;
            if (vis > 0.004) {
              const twinkle = 0.82 + 0.18 * Math.cos(g.phase + age * 3.2 * (calm ? 0.5 : 1));
              const radius = g.radius * (flat ? 0.72 : g.fine ? 1.7 : 1.12) * (0.86 + 0.14 * twinkle) * depthScale;
              pen.mark({
                x: g.x, y: g.y, z: g.z * 0.008,
                size: radius * (flat ? vis : 1),
                sprite: g.fine ? 'mote' : 'disc',
                aspect: g.aspect,
                rot: g.fine ? 0 : g.phase + age * 0.6 * (calm ? 0.5 : 1),
                color: g.tone < 0.52 ? 'core' : g.tone < 0.84 ? 'primary' : 'accent',
                alpha: flat ? 1 : vis * (0.7 + 0.3 * twinkle),
                glow: soft ? 0.82 : 0.12,
              });
            }
          }
        }
      }
    },
  });

  // 3. Fine airborne motes hanging in the light: a 3D volume above the patch that drifts down and thins out.
  const airTop = topY * 0.82;
  const airDepth = depthHalf * 1.15;
  const fly = 0.16 + 0.35 * sway;
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.round(motes * fx.intensity), at: 0.1, emit: 1.5, life: [2.2, 3.6],
    from3d: { shape: 'box', at: [spawnShift, airTop, 0], w: columnHalf * 1.9, h: 0.8 * scale, d: airDepth },
    gravity: 0.32 * settle, drag: 2.4, dragZ: 1.5,
    flow: { strength: fly * (calm ? 0.3 : 1), scale: 0.62, scroll: 0.9, z: 0.12 * (calm ? 0.4 : 1) },
    size: [0.022 * grain, 0.052 * grain],
    sizeOver: keys([0, 0.2], [0.22, 1], [0.78, 0.85], [1, 0]),
    alpha: soft ? 0.8 : 1,
    alphaOver: keys([0, 0], [0.1, 1], [0.66, 0.86], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.7 : 0.05,
  });

  fx.sound('wind', { at: 0.06, volume: 0.17, pitch: 1.06 });
}

export default defineEffect({
  id: 'ambient.dust-on-feathers',
  title: 'Dust settling on feathers',
  category: 'ambient',
  use: 'Play centred on a patch of feathers or a wing on the ground when fine dust drifts down through still air and collects on the vanes.',
  find: {
    en: ['dust settling on feathers', 'fine dust falling onto feathers', 'powder collecting on plumage', 'dusty feathers in still air', 'down dust settling'],
    zh: ['灰尘落在羽毛上', '细尘飘落羽毛', '羽毛积灰', '羽绒上的浮尘', '尘埃落满羽毛'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.36],
  extent: 2.45,
  extentMax: 3.05,
  kind: 'motes',
  objects: ['feathers'],
  params: {
    count: { default: 420, min: 160, max: 720, about: 'Number of dust grains drifting down through the air.' },
    motes: { default: 560, min: 160, max: 920, about: 'Fine floating motes that hang in the light above the feathers.' },
    grain: { default: 1, min: 0.6, max: 1.6, about: 'Size of each airborne grain, settled speck and powder dot.' },
    settle: { default: 0.9, min: 0.62, max: 1.5, about: 'Settling speed of the dust in still air, in units per second.' },
    sway: { default: 0.38, min: 0.04, max: 0.74, about: 'Strength of the slow eddies that carry the falling dust sideways.' },
    drift: { default: 0.14, min: -0.4, max: 0.4, about: 'Steady breeze in units per second; negative blows the dust to the left.' },
    spread: { default: 1, min: 0.55, max: 1.35, about: 'Width and depth of the falling dust column relative to the feather patch.' },
    coat: { default: 0.75, min: 0.2, max: 1.15, about: 'How thickly dust collects on the feathers or seats.' },
    featherSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the feather patch or seat bank relative to the default.' },
    seats: { default: 0, min: 0, max: 1, about: '0 shows the feather patch and 1 swaps it for rows of stadium seats under the same dust.' },
  },
  variants: {
    stadiumSeats: {
      about: 'Fine dust drifts down from a lit cloud and settles into rows of empty stadium seats.',
      colors: ['#c85c3f', '#5c2d2b', '#f4d39b', '#fff6e4'],
      params: { seats: 1, count: 380, motes: 640, coat: 0.88, spread: 1.08, settle: 0.94 },
    },
    pollenGold: {
      about: 'Warm golden pollen drifts lazily down and dusts a cool blue-grey feather patch.',
      colors: ['#8fb4d9', '#3f5d86', '#f2c14e', '#fff6cf'],
      params: { count: 240, motes: 720, grain: 1.3, settle: 0.72, sway: 0.26, coat: 0.95, spread: 0.9 },
    },
    breeze: {
      about: 'A steady side breeze sweeps the dust across the feathers from the left, leaving a light even coat.',
      params: { drift: -0.36, sway: 0.62, spread: 1.3, count: 400, coat: 0.48, grain: 0.84, settle: 1.04 },
    },
    coarseAsh: {
      about: 'Coarse grey ash falls fast in a dense column and heaps a thick coat on the feathers.',
      colors: ['#9aa0a8', '#3d4350', '#d8d3c4', '#f6f3e8'],
      params: { count: 560, motes: 360, grain: 1.45, settle: 1.36, sway: 0.22, coat: 1.08, spread: 1.12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
