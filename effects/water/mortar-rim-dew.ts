import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'radius' | 'beads' | 'beadSize' | 'glints' | 'sparkle' | 'drips' | 'dropSize' | 'lip';

const D = 2.4;
const G = 6.4;
const fract = (x: number): number => x - Math.floor(x);

const rimTop = (lip: number): number => 0.84 + 0.05 * lip;
const rimCenter = (lip: number): number => 0.66 + 0.08 * lip;
const rimThick = (lip: number): number => 0.10 + 0.05 * lip;
const rimInner = (lip: number): number => Math.max(0.42, rimCenter(lip) - rimThick(lip) / 2);
const rimOuter = (lip: number): number => rimCenter(lip) + rimThick(lip) / 2;

/** Stone mortar bowl with a heavy foot and a thick rolled lip: [radius, height], bottom to top. */
function mortarProfile(lip: number): Vec2[] {
  const top = rimTop(lip);
  const ro = rimOuter(lip);
  const ri = rimInner(lip);
  const belly = ro * 0.9;
  return [
    [0, 0], [0.34, 0], [0.38, 0.03], [0.38, 0.08], [0.46, 0.14],
    [belly * 0.78, 0.36], [belly * 0.96, 0.58], [ro - 0.05, 0.74], [ro, 0.82],
    [ro + 0.012, top - 0.04], [ro - 0.02, top], [ri, top],
  ];
}

/** Shallow inner well sunk into the top of the bowl, capped just proud of the rim top. */
function wellProfile(lip: number): Vec2[] {
  const top = rimTop(lip);
  const ri = rimInner(lip);
  return [
    [0, top - 0.17], [ri * 0.26, top - 0.125], [ri * 0.6, top - 0.065],
    [ri * 0.9, top - 0.018], [ri, top + 0.004],
  ];
}

/** Stone pestle resting in the bowl and leaning out over the right of the lip: a rounded club outline. */
function pestleOutline(): Vec2[] {
  const ax = 0.36, ay = 0.70;
  const bx = 1.04, by = 1.44;
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy);
  const tx = dx / len, ty = dy / len;
  const nx = -ty, ny = tx;
  const club: [number, number][] = [
    [0, 0], [0.03, 0.08], [0.08, 0.128], [0.16, 0.14], [0.27, 0.122], [0.38, 0.086],
    [0.5, 0.064], [0.64, 0.066], [0.78, 0.082], [0.9, 0.094], [0.965, 0.072], [1, 0],
  ];
  const pts: Vec2[] = [];
  for (const [s, r] of club) pts.push([ax + tx * len * s + nx * r, ay + ty * len * s + ny * r]);
  for (let i = club.length - 2; i >= 1; i -= 1) {
    const [s, r] = club[i]!;
    pts.push([ax + tx * len * s - nx * r, ay + ty * len * s - ny * r]);
  }
  return pts;
}

type Bead = { a: number; r: number; h: number; s: number; born: number; life: number; phase: number; drift: number; keep: number };
type BeadState = { list: Bead[] };

type Glint = { a: number; r: number; h: number; t0: number; dur: number; s: number; rot: number; keep: number };
type GlintState = { list: Glint[] };

type Drop = { born: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; life: number };
type Splash = { x: number; y: number; z: number; born: number; size: number };
type DripState = { queue: Drop[]; next: number; live: Drop[]; splashes: Splash[] };

function build(fx: Fx<Params>, calm: boolean): void {
  const { radius, beads, beadSize, glints, sparkle, drips, dropSize, lip } = fx.p;
  const unit = radius;
  const k = fx.intensity;
  const lift = fx.look.lift;
  const topLocal = rimTop(lip);
  const cLocal = rimCenter(lip);
  const open = keys([0, 0], [0.06, 1], [0.87, 1], [1, 0]);
  const sizeOf = (u: number): number => unit * open(u);
  const topY = (topLocal + 0.004) * unit;

  // --- The stone mortar itself: revolved bowl and rolled lip, a recessed inner well and a pestle leaning out
  // of the bowl. They stand on the ground at the origin.
  const bowl = { name: 'mortar', dur: D, size: sizeOf, fallback: 'none' as const };
  fx.mesh({
    ...bowl,
    geometry: { kind: 'lathe', profile: mortarProfile(lip), segments: 20 },
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.05,
  });
  fx.mesh({
    ...bowl,
    geometry: { kind: 'lathe', profile: wellProfile(lip), segments: 18 },
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.24, emissive: 0.04,
  });
  fx.mesh({
    name: 'pestle', dur: D, size: sizeOf, fallback: 'none' as const,
    geometry: { kind: 'extrude', outline: pestleOutline(), depth: 0.2, bevel: 0.03 },
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.12,
  });

  // --- Dew beads seated all the way round the flat top of the circular lip, swelling in as the light reaches
  // them, wobbling a little and drying away before the mortar closes.
  const beadCount = Math.max(1, Math.round(beads * k));
  const glintCount = Math.max(1, Math.round(glints * k));
  const dripCount = Math.max(1, Math.round(drips * k));
  const lipR = cLocal * unit;

  fx.sim({
    name: 'beads',
    init(rng): BeadState {
      const phase0 = rng.range(0, TAU);
      const list: Bead[] = [];
      for (let i = 0; i < beadCount; i += 1) {
        const frac = (i + rng.range(0.15, 0.85)) / beadCount;
        list.push({
          a: phase0 + TAU * frac,
          r: lipR + rng.range(-0.04, 0.04) * unit,
          h: topY + (beadSize * 0.72 + rng.range(0.004, 0.02)) * unit,
          s: rng.range(0.76, 1.2),
          born: 0.05 + 0.64 * frac,
          life: rng.range(0.86, 1.24),
          phase: rng.range(0, TAU),
          drift: rng.range(-0.13, 0.13) * (calm ? 0.25 : 1),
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
            pen.mark({ x, y, z, size, sprite: 'mote', color: 'accent', glow: 0.3 });
            pen.mark({ x: x - size * 0.26, y: y + size * 0.34, z: z - size * 0.08, size: size * 0.44, sprite: 'disc', color: 'core', glow: 0.55 });
          }
        }
      }
    },
  });

  // --- Star glints winking along the dew-covered lip, chasing once round the circle (scattered when motion is
  // reduced), hovering just above the beads so the 3D view shows them in front of and behind the rim.
  fx.sim({
    name: 'glints',
    init(rng): GlintState {
      const phase0 = rng.range(0, TAU);
      const list: Glint[] = [];
      for (let i = 0; i < glintCount; i += 1) {
        const frac = (i + rng.range(0.1, 0.9)) / glintCount;
        const start = calm ? 0.2 + 1.5 * rng.range(0, 1) : 0.12 + 1.46 * frac;
        list.push({
          a: phase0 + TAU * frac,
          r: lipR + rng.range(-0.035, 0.05) * unit,
          h: (topLocal + rng.range(0.04, 0.12)) * unit,
          t0: start,
          dur: rng.range(0.28, 0.44),
          s: rng.range(0.78, 1.26),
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
            pen.mark({ x, y: g.h, z, size, sprite: 'star', color: 'core', rot: g.rot + u * 0.5, glow: 0.85 });
            pen.mark({ x, y: g.h, z, size: size * 0.66, sprite: 'cross', color: 'accent', rot: g.rot + Math.PI / 4 + u * 0.4, glow: 0.5 });
            pen.mark({ x, y: g.h, z, size: size * 0.28, sprite: 'disc', color: 'core', glow: 0.9 });
          }
        }
      }
    },
  });

  // --- Fat droplets gathering on the outer lip, rolling off and falling to the floor with a small splash.
  const upCalm = calm ? 0.5 : 1;
  const firstBorn = 0.16;
  const fallTime = Math.sqrt((2 * (topLocal + 0.03) * unit) / G);
  const lastBorn = Math.max(firstBorn + 0.06, D - 0.14 - 0.26 - fallTime);
  const dropLife = fallTime + 0.38;

  fx.sim({
    name: 'drips',
    init(rng): DripState {
      const queue: Drop[] = [];
      for (let i = 0; i < dripCount; i += 1) {
        const frac = (i + rng.range(0.1, 0.9)) / dripCount;
        const born = firstBorn + (lastBorn - firstBorn) * frac;
        const a = rng.range(0, TAU);
        const r0 = (cLocal + rng.range(-0.01, 0.055)) * unit;
        const vOut = unit * rng.range(0.04, 0.32) * (calm ? 0.35 : 1);
        queue.push({
          born, x: r0 * Math.cos(a), y: topY + 0.01 * unit, z: r0 * Math.sin(a),
          vx: vOut * Math.cos(a), vy: unit * rng.range(-0.12, 0.2) * upCalm, vz: vOut * Math.sin(a),
          size: unit * dropSize * rng.range(0.72, 1.18), life: dropLife,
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
          if (io.floor && oldY >= io.floor.y && p.y < io.floor.y) {
            p.y = io.floor.y;
            p.vy = -p.vy * io.floor.bounce;
            p.vx *= 1 - io.floor.friction;
            p.vz *= 1 - io.floor.friction;
            if (Math.abs(p.vy) < 0.38) {
              state.splashes.push({ x: p.x, y: io.floor.y + 0.008, z: p.z, born: t, size: p.size });
              p.life = 0;
            }
          } else if (p.y <= 0 && p.vy < 0) {
            state.splashes.push({ x: p.x, y: 0.008, z: p.z, born: t, size: p.size });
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
        const env = clamp01(Math.min(age * 22, (p.life - age) * 15, 1));
        const size = p.size * env;
        if (size > 0.0008) {
          pen.mark({ x: p.x, y: p.y, z: p.z, size, sprite: 'mote', color: 'accent', glow: 0.3 });
          pen.mark({ x: p.x - size * 0.25, y: p.y + size * 0.32, z: p.z, size: size * 0.44, sprite: 'disc', color: 'core', glow: 0.6 });
        }
      }
      for (const s of state.splashes) {
        const u = clamp01((t - s.born) / 0.22);
        const env = keys([0, 0.2], [0.34, 1], [1, 0])(u);
        const size = (0.095 * unit + s.size * 0.9) * env;
        if (size > 0.0008) {
          pen.mark({ x: s.x, y: s.y, z: s.z, size, sprite: 'ring', color: 'accent', glow: 0.35 });
          pen.mark({ x: s.x, y: s.y + 0.006 * unit, z: s.z, size: size * 0.56, sprite: 'star', color: 'core', glow: 0.9 });
        }
      }
    },
  });

  // --- Floor contact: a damp ring at the foot of the mortar, shrinking with it, and a low ripple spreading out
  // as the runoff gathers on the stone floor.
  fx.shape(ring, {
    name: 'damp', dur: D, space: 'ground', pos: [0, 0, 0], size: u => unit * 0.66 * open(u),
    color: 'secondary', color2: 'primary', p: { radius: 0.62, width: 0.13 },
  });
  fx.shape(ring, {
    name: 'damp', at: 0.42, dur: 1.7, space: 'ground', pos: [0, 0, 0], size: unit * 0.62,
    color: 'primary', color2: 'accent', glow: 0.25,
    p: { radius: u => 0.5 + 0.26 * ease.outCubic(u), width: u => 0.1 * keys([0, 0], [0.15, 1], [1, 0])(u) },
  });

  fx.sound('drip', { at: 0.18, volume: 0.2, pitch: 1.5 });
  fx.sound('sparkle', { at: 0.55, volume: 0.3, pitch: 1.1 });
  fx.sound('drip', { at: 1.15, volume: 0.14, pitch: 1.75 });
}

export default defineEffect({
  id: 'water.mortar-rim-dew',
  title: 'Dewdrops glinting around mortar rim',
  category: 'water',
  use: 'Place on a stone mortar standing on the ground when morning light catches the dew beaded around its circular lip.',
  find: {
    en: ['dewdrops glinting around mortar rim', 'dew beads sparkling on a stone mortar lip', 'morning dew on a mortar bowl rim', 'drops glinting round a mortar edge', 'wet stone mortar rim sparkle'],
    zh: ['研钵边缘闪光的露珠', '石臼口露珠闪烁', '研钵沿的露水反光', '晨露在研钵边缘闪耀', '研钵边缘的水珠'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: D,
  center: [0, 0.5],
  extent: 1.16,
  extentMax: 1.75,
  kind: 'glints',
  objects: ['mortar', 'pestle'],
  params: {
    radius: { default: 1, min: 0.78, max: 1.35, about: 'Overall size of the mortar, pestle and ring of dew around the rim.' },
    beads: { default: 16, min: 8, max: 28, about: 'Number of dew beads seated round the lip.' },
    beadSize: { default: 0.058, min: 0.034, max: 0.085, about: 'Half-width of each dew bead.' },
    glints: { default: 20, min: 8, max: 30, about: 'Number of star glints winking round the rim.' },
    sparkle: { default: 0.13, min: 0.08, max: 0.2, about: 'Half-width of each glint sparkle.' },
    drips: { default: 12, min: 4, max: 22, about: 'Number of droplets that roll off the lip and splash on the floor.' },
    dropSize: { default: 0.058, min: 0.034, max: 0.08, about: 'Half-width of each falling droplet.' },
    lip: { default: 1, min: 0.5, max: 1.6, about: 'Thickness and reach of the stone rim lip and how wide the dew ring sits.' },
  },
  variants: {
    morningGold: {
      about: 'Warm gold morning light sets the rim ablaze with more and larger star sparkles.',
      colors: ['#ffd27a', '#a3601c', '#fff0b8', '#fffbe8'],
      speed: 0.9,
      params: { beads: 20, beadSize: 0.06, glints: 28, sparkle: 0.18 },
    },
    mistBlue: {
      about: 'Fine cool beads crowd the lip while small glints barely shimmer in soft misty light.',
      colors: ['#8fd7ff', '#1d4f86', '#e6f8ff', '#ffffff'],
      speed: 0.72,
      params: { beads: 28, beadSize: 0.035, glints: 10, sparkle: 0.085, drips: 16, dropSize: 0.036 },
    },
    jadeBowl: {
      about: 'A thick jade-green stone lip holds heavy beads under broad, slow-moving sparkles.',
      colors: ['#8fe3b0', '#1f5d43', '#e5fff2', '#f4fff8'],
      speed: 0.85,
      scale: 1.05,
      params: { radius: 1.12, lip: 1.6, beads: 14, beadSize: 0.07, sparkle: 0.18, drips: 6 },
    },
    heavyRunoff: {
      about: 'Plump drops bead steadily off the lip and splash below while sparkles hurry round the rim.',
      colors: ['#b9d4e6', '#28425c', '#eef8ff', '#ffffff'],
      speed: 1.3,
      params: { beads: 12, glints: 12, sparkle: 0.11, drips: 22, dropSize: 0.075 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
