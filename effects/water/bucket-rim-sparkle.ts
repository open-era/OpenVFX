import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'radius' | 'beads' | 'beadSize' | 'glints' | 'sparkle' | 'spray' | 'hop' | 'lip';

const D = 2.2;
const G = 6.2;
const fract = (x: number): number => x - Math.floor(x);

/** Rolled bucket wall and rim lip, revolved about the up axis: [radius, height], bottom to top. */
function bucketProfile(lip: number): Vec2[] {
  const lipOut = 0.5 + 0.075 * lip;
  const top = 0.64 + 0.02 * lip;
  return [
    [0, 0], [0.33, 0], [0.36, 0.03], [0.405, 0.18], [0.455, 0.4], [0.495, 0.555],
    [lipOut, 0.578], [lipOut, top - 0.02], [lipOut - 0.055, top], [0.43, top],
  ];
}

/** Water surface disc sitting just inside the rim. */
function waterProfile(lip: number): Vec2[] {
  const top = 0.64 + 0.02 * lip;
  return [[0, top + 0.002], [0.39, top + 0.002], [0.39, top + 0.014]];
}

/** Upright bail handle: a curved band cut from a flat outline. */
function handleOutline(cy: number, ro: number, ri: number, steps: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = Math.PI - (i / steps) * Math.PI;
    pts.push([Math.cos(a) * ro, cy + Math.sin(a) * ro]);
  }
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI;
    pts.push([Math.cos(a) * ri, cy + Math.sin(a) * ri]);
  }
  return pts;
}

type Bead = { a: number; r: number; h: number; s: number; born: number; life: number; phase: number; drift: number; keep: number };
type BeadState = { list: Bead[] };

type Glint = { a: number; r: number; h: number; t0: number; dur: number; s: number; rot: number; keep: number };
type GlintState = { list: Glint[] };

type Drop = { born: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; life: number };
type Splash = { x: number; y: number; z: number; born: number };
type SprayState = { queue: Drop[]; next: number; live: Drop[]; splashes: Splash[] };

function build(fx: Fx<Params>, calm: boolean): void {
  const { radius, beads, beadSize, glints, sparkle, spray, hop, lip } = fx.p;
  const unit = radius;
  const k = fx.intensity;
  const lift = fx.look.lift;
  const topLocal = 0.64 + 0.02 * lip;
  const lipOut = 0.5 + 0.075 * lip;
  const waterY = (topLocal + 0.014) * unit;
  const open = keys([0, 0], [0.06, 1], [0.87, 1], [1, 0]);
  const sizeOf = (u: number): number => unit * open(u);

  // --- The bucket itself: a solid of revolution for wall and rolled rim, the water surface inside it and an
  // upright bail handle across the top. They stand on the ground at the origin.
  const bucket = { name: 'bucket', dur: D, size: sizeOf, fallback: 'none' as const };
  fx.mesh({
    ...bucket,
    geometry: { kind: 'lathe', profile: bucketProfile(lip), segments: 16 },
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.05,
  });
  fx.mesh({
    ...bucket,
    geometry: { kind: 'lathe', profile: waterProfile(lip), segments: 16 },
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.35, emissive: 0.06,
  });
  fx.mesh({
    ...bucket,
    geometry: { kind: 'extrude', outline: handleOutline(topLocal - 0.02, lipOut + 0.025, lipOut - 0.03, 8), depth: 0.05 },
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.16,
  });

  // --- Water beads clinging round the rim: a ring in space at the lip's height, each swelling in around the
  // circle, wobbling gently and shrinking away before the bucket closes.
  const beadCount = Math.max(1, Math.round(beads * k));
  const glintCount = Math.max(1, Math.round(glints * k));
  const sprayCount = Math.max(1, Math.round(spray * k));
  const beadR = (0.46 + 0.045 * lip) * unit;
  const beadY = (topLocal + 0.002) * unit;

  fx.sim({
    name: 'beads',
    init(rng): BeadState {
      const phase0 = rng.range(0, TAU);
      const list: Bead[] = [];
      for (let i = 0; i < beadCount; i += 1) {
        const frac = (i + rng.range(0.15, 0.85)) / beadCount;
        list.push({
          a: phase0 + TAU * frac,
          r: beadR + rng.range(-0.02, 0.02) * unit,
          h: beadY + rng.range(0, 0.018) * unit,
          s: rng.range(0.78, 1.18),
          born: 0.08 + 0.72 * frac,
          life: rng.range(0.78, 1.12),
          phase: rng.range(0, TAU),
          drift: rng.range(-0.14, 0.14) * (calm ? 0.25 : 1),
          keep: fract(i * 0.6180339887 + 0.173),
        });
      }
      return { list };
    },
    step(): void {},
    draw(state, pen, t, io) {
      if (t >= D) return;
      for (const b of state.list) {
        const age = t - b.born;
        if (b.keep < io.density && age >= 0 && age < b.life) {
          const u = age / b.life;
          const env = keys([0, 0], [0.14, 1], [0.82, 1], [1, 0])(u);
          const size = beadSize * unit * b.s * env;
          if (size > 0.0008) {
            const ang = b.a + b.drift * Math.sin(age * 1.7 + b.phase);
            const x = b.r * Math.cos(ang);
            const z = b.r * Math.sin(ang);
            const y = b.h + (calm ? 0 : 0.006 * Math.sin(age * 2.4 + b.phase) * unit);
            pen.mark({ x, y, z, size, sprite: 'mote', color: 'primary', glow: 0.3 });
            pen.mark({ x: x - size * 0.26, y: y + size * 0.34, z: z - size * 0.08, size: size * 0.42, sprite: 'disc', color: 'core', glow: 0.55 });
          }
        }
      }
    },
  });

  // --- Star sparkles winking along the rim, chasing round it in one sweep (scattered when motion is reduced).
  fx.sim({
    name: 'glints',
    init(rng): GlintState {
      const phase0 = rng.range(0, TAU);
      const list: Glint[] = [];
      for (let i = 0; i < glintCount; i += 1) {
        const frac = (i + rng.range(0.1, 0.9)) / glintCount;
        const start = calm ? 0.24 + 0.9 * rng.range(0, 1) : 0.12 + 1.44 * frac;
        list.push({
          a: phase0 + TAU * frac,
          r: (0.46 + 0.045 * lip + rng.range(-0.01, 0.035)) * unit,
          h: (topLocal + rng.range(0.005, 0.05)) * unit,
          t0: start,
          dur: rng.range(0.28, 0.44),
          s: rng.range(0.8, 1.25),
          rot: rng.range(0, TAU),
          keep: fract(i * 0.7548776662 + 0.061),
        });
      }
      return { list };
    },
    step(): void {},
    draw(state, pen, t, io) {
      if (t >= D) return;
      for (const g of state.list) {
        const age = t - g.t0;
        if (g.keep < io.density && age >= 0 && age < g.dur) {
          const u = age / g.dur;
          const env = keys([0, 0], [0.24, 1], [0.5, 0.78], [1, 0])(u);
          const size = sparkle * unit * g.s * env;
          if (size > 0.0008) {
            const x = g.r * Math.cos(g.a);
            const z = g.r * Math.sin(g.a);
            pen.mark({ x, y: g.h, z, size, sprite: 'flare', color: 'core', rot: g.rot + u * 0.5, glow: 1 });
            pen.mark({ x, y: g.h, z, size: size * 0.66, sprite: 'star', color: 'accent', rot: g.rot + Math.PI / 4 + u * 0.4, glow: 0.8 });
            pen.mark({ x, y: g.h, z, size: size * 0.3, sprite: 'disc', color: 'core', glow: 0.9 });
          }
        }
      }
    },
  });

  // --- Droplets leaping from the water just inside the rim: they arc above the lip, catch the light and fall
  // back in a small splash, or drop to the floor beside the bucket.
  const upCalm = calm ? 0.55 : 1;
  const baseUp = Math.sqrt(2 * G * hop * unit) * upCalm;
  const flight = (2 * baseUp) / G;
  const life = flight + 0.35;
  const firstBorn = 0.14;
  const lastBorn = Math.max(firstBorn + 0.06, 1.88 - life);

  fx.sim({
    name: 'spray',
    init(rng): SprayState {
      const queue: Drop[] = [];
      for (let i = 0; i < sprayCount; i += 1) {
        const frac = (i + rng.range(0.1, 0.9)) / sprayCount;
        const born = firstBorn + (lastBorn - firstBorn) * frac;
        const a = rng.range(0, TAU);
        const r0 = unit * rng.range(0.36, 0.47);
        const vOut = unit * hop * rng.range(-0.2, 0.62) * (calm ? 0.35 : 1);
        queue.push({
          born, x: r0 * Math.cos(a), y: waterY + 0.004, z: r0 * Math.sin(a),
          vx: vOut * Math.cos(a), vy: baseUp * rng.range(0.82, 1.12), vz: vOut * Math.sin(a),
          size: unit * rng.range(0.038, 0.062), life,
        });
      }
      return { queue, next: 0, live: [], splashes: [] };
    },
    step(state, dt, t, rng, io) {
      while (state.next < state.queue.length && state.queue[state.next]!.born <= t) {
        const d = state.queue[state.next]!;
        state.next += 1;
        if (!io.stopped && rng.next() < io.density) state.live.push({ ...d });
      }
      const accel = lift - G * io.gravity;
      state.splashes = state.splashes.filter(s => t - s.born < 0.22);
      for (const p of state.live) {
        if (p.life > 0) {
          p.vx += io.wind * dt;
          p.vy += accel * dt;
          const oldY = p.y;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const r = Math.hypot(p.x, p.z);
          if (p.vy < 0 && oldY >= waterY && p.y <= waterY && r <= 0.44 * unit) {
            state.splashes.push({ x: p.x, y: waterY + 0.006, z: p.z, born: t });
            p.life = 0;
          } else if (io.floor && oldY >= io.floor.y && p.y < io.floor.y) {
            p.y = io.floor.y;
            p.vy = -p.vy * io.floor.bounce;
            p.vx *= 1 - io.floor.friction;
            p.vz *= 1 - io.floor.friction;
            if (Math.abs(p.vy) < 0.35) {
              state.splashes.push({ x: p.x, y: io.floor.y + 0.006, z: p.z, born: t });
              p.life = 0;
            }
          } else if (p.y <= 0 && p.vy < 0) {
            state.splashes.push({ x: p.x, y: 0.006, z: p.z, born: t });
            p.life = 0;
          }
        }
      }
      state.live = state.live.filter(p => p.life > 0 && t - p.born < p.life);
    },
    draw(state, pen, t) {
      if (t >= D) return;
      for (const p of state.live) {
        const age = t - p.born;
        const env = clamp01(Math.min(age * 24, (p.life - age) * 16, 1));
        const size = p.size * env;
        if (size > 0.0008) {
          pen.mark({ x: p.x, y: p.y, z: p.z, size, sprite: 'mote', color: 'primary', glow: 0.3 });
          pen.mark({ x: p.x - size * 0.25, y: p.y + size * 0.32, z: p.z, size: size * 0.44, sprite: 'disc', color: 'core', glow: 0.6 });
        }
      }
      for (const s of state.splashes) {
        const u = clamp01((t - s.born) / 0.22);
        const env = keys([0, 0.2], [0.34, 1], [1, 0])(u);
        const size = (s.y > 0.12 * unit ? 0.07 : 0.09) * unit * env;
        if (size > 0.0008) {
          pen.mark({ x: s.x, y: s.y, z: s.z, size, sprite: 'ring', color: 'accent', glow: 0.35 });
          pen.mark({ x: s.x, y: s.y + 0.006 * unit, z: s.z, size: size * 0.58, sprite: 'star', color: 'core', glow: 0.9 });
        }
      }
    },
  });

  // --- Floor contact: a damp ring at the foot of the bucket, shrinking with it, and two low ripples spreading
  // out from its base as the water settles.
  fx.shape(ring, {
    name: 'ripples', dur: D, space: 'ground', pos: [0, 0, 0], size: u => unit * 0.66 * open(u),
    color: 'secondary', color2: 'primary', p: { radius: 0.6, width: 0.12 },
  });
  fx.shape(ring, {
    name: 'ripples', at: 0.32, dur: 1.55, space: 'ground', pos: [0, 0, 0], size: unit * 0.6,
    color: 'primary', color2: 'accent', glow: 0.25,
    p: { radius: u => 0.52 + 0.24 * ease.outCubic(u), width: u => 0.1 * keys([0, 0], [0.16, 1], [1, 0])(u) },
  });
  fx.shape(ring, {
    name: 'ripples', at: 0.84, dur: 1.0, space: 'ground', pos: [0, 0, 0], size: unit * 0.6,
    color: 'primary', color2: 'core', glow: 0.25,
    p: { radius: u => 0.56 + 0.2 * ease.outCubic(u), width: u => 0.085 * keys([0, 0], [0.16, 1], [1, 0])(u) },
  });

  fx.sound('drip', { at: 0.14, volume: 0.22, pitch: 1.35 });
  fx.sound('sparkle', { at: 0.45, volume: 0.28, pitch: 1.18 });
  fx.sound('drip', { at: 1.05, volume: 0.15, pitch: 1.6 });
}

export default defineEffect({
  id: 'water.bucket-rim-sparkle',
  title: 'Droplets sparkling around bucket rim',
  category: 'water',
  use: 'Place on a standing pail of water when light catches the beads and droplets clustered round its rim.',
  find: {
    en: ['droplets sparkling around bucket rim', 'sparkling pail rim', 'water beads twinkling on a bucket lip', 'droplets glinting round a bucket top', 'rim sparkle over a pail'],
    zh: ['水桶边缘闪亮的水珠', '桶沿水滴闪光', '水桶口闪烁', '水珠在桶边闪耀', '水桶边缘的亮点'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: D,
  center: [0, 0.68],
  extent: 1.25,
  extentMax: 1.85,
  kind: 'glints',
  objects: ['bucket'],
  params: {
    radius: { default: 1, min: 0.78, max: 1.3, about: 'Overall size of the bucket and the ring of droplets around its rim.' },
    beads: { default: 16, min: 6, max: 26, about: 'Number of water beads clinging around the rim.' },
    beadSize: { default: 0.05, min: 0.03, max: 0.08, about: 'Half-width of each water bead.' },
    glints: { default: 20, min: 8, max: 32, about: 'Number of star sparkles winking along the rim.' },
    sparkle: { default: 0.2, min: 0.1, max: 0.28, about: 'Half-width of each sparkle star.' },
    spray: { default: 14, min: 4, max: 24, about: 'Number of droplets that leap and sparkle off the rim.' },
    hop: { default: 0.55, min: 0.24, max: 0.88, about: 'How high droplets leap above the rim, in units.' },
    lip: { default: 1, min: 0.45, max: 1.7, about: 'Thickness of the rolled rim lip around the bucket top.' },
  },
  variants: {
    cloudRim: {
      about: 'A broad gold-to-blue band of twinkling points with the bucket hidden, for sparkling along the rim of a cloud bank.',
      colors: { primary: '#ffd06a', secondary: '#2f7bff', accent: '#3f8dff', core: '#fff0b8' },
      scale: 1.4, glow: 2.2,
      parts: {
        bucket: { off: true }, ripples: { off: true },
        beads: { offset: [0, -0.2] }, glints: { offset: [0, -0.2] }, spray: { offset: [0, -0.2] },
      },
      params: { radius: 1.1, beads: 24, beadSize: 0.07, glints: 32, sparkle: 0.21, spray: 20, hop: 0.32 },
    },
    dripping: {
      about: 'Large slow beads crowd the lip while fat drops plop back into the pail and few sparkles wink.',
      colors: ['#8fd7ff', '#1d4f86', '#e6f8ff', '#ffffff'],
      speed: 0.72,
      params: { beads: 20, beadSize: 0.062, glints: 8, sparkle: 0.11, spray: 22, hop: 0.4 },
    },
    glitter: {
      about: 'A brisk storm of big golden sparkles races round the rim of a bright bucket.',
      colors: ['#fff6a6', '#ff8a2b', '#ffffff', '#ffd84e'],
      speed: 1.22, glow: 1.5,
      params: { beads: 10, glints: 28, sparkle: 0.21, spray: 16, hop: 0.8, lip: 0.7 },
    },
    tinyPail: {
      about: 'A small brass pail holding a quiet handful of beads and soft sparkles.',
      colors: ['#ffd27a', '#9a5a1c', '#fff0c0', '#ffb347'],
      scale: 0.72,
      params: { radius: 0.8, beads: 9, beadSize: 0.05, glints: 10, sparkle: 0.12, spray: 8, hop: 0.45 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
