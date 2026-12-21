import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { gelHeap, gelPool, seedSpoon } from '../../shapes/seed-gel-spoon-trail.ts';

type Knob =
  | 'strands'
  | 'thickness'
  | 'reach'
  | 'sway'
  | 'seeds'
  | 'seedSize'
  | 'poolRadius'
  | 'beadSize'
  | 'gloss'
  | 'mound';

const PERIOD = 2;
const RELEASE = 0.55;
const ATTACK = 0.24;
/** Perspective focus distance for projecting the 3D strand design into the 2D view. */
const FOCUS = 4.6;
/** Finite difference step along a strand for tangents and highlights. */
const EPS = 0.012;
const SPOON_HALF = 0.88;
/** Bowl centre in the spoon shape's own uv space (y up). */
const BOWL_U = -0.34;
const BOWL_V = -0.26;
const MOUND_UV = 0.86;

interface SeedSpec {
  t: number;
  side: number;
  rot: number;
  size: number;
  aspect: number;
}

interface PoolSeed {
  x: number;
  y: number;
  rot: number;
  size: number;
  aspect: number;
}

interface Strand {
  ax: number;
  ay: number;
  az: number;
  fx: number;
  fy: number;
  fz: number;
  bend: number;
  bow: number;
  waveA: number;
  waveN: number;
  swayA: number;
  phase: number;
  phase2: number;
  curl: number;
  neckT: number;
  drip: number;
  width: number;
  pinch: number;
  body: readonly ['primary' | 'secondary' | 'accent', 'primary' | 'secondary' | 'accent', 'primary' | 'secondary' | 'accent'];
  seeds: SeedSpec[];
}

function make(fx: Fx<Knob>, calm: boolean): void {
  const { strands, thickness, reach, sway, seeds, seedSize, poolRadius, beadSize, gloss, mound } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const n = Math.max(3, Math.round(strands));
  const poolR = poolRadius * (calm ? 0.94 : 1);
  const poolQuad = poolR / MOUND_UV;
  const moundR = poolR * mound * 0.92 * k;
  const swayAmt = sway * (calm ? 0.5 : 1);
  const sw = swayAmt;

  // The spoon lifts and bobs gently above the gel pool. Its bowl centre is derived from the same numbers the
  // spoon shape layer is drawn with, so the gel strands always stay attached under the bowl.
  const lift = 0.34 * (reach - 1);
  const spoonX = 0.70 + 0.05 * (reach - 1);
  const spoonY = 1.84 + lift;
  const bobAmp = 0.032 * (calm ? 0.35 : 1);
  const bob = (u: number): number => bobAmp * Math.sin(TAU * u + 0.6);
  const bowlAt = (u: number): Vec2 => [spoonX + BOWL_U * SPOON_HALF, spoonY + BOWL_V * SPOON_HALF + bob(u)];

  // 3D design in world units (x right, y up, z toward the viewer), projected into the 2D view with perspective.
  const project = (x: number, y: number, z: number): Vec2 => {
    const persp = FOCUS / Math.max(1.6, FOCUS - z);
    return [x * persp, y * persp];
  };

  // Build the stringy gel strands in space: each one hangs from the underside of the spoon bowl to a foot
  // pressed into the gel mound, bowing toward the viewer and swaying in its own phase.
  const list: Strand[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0.5;
    const drip = (((i + 0.25 + 0.5 * fx.rand.next()) / n) % 1 + 1) % 1;
    list.push({
      ax: (frac - 0.5) * 0.44 + fx.rand.range(-0.03, 0.03),
      ay: -0.17 + 0.05 * Math.abs(frac - 0.55) + fx.rand.range(-0.015, 0.015),
      az: fx.rand.range(-0.20, 0.20),
      fx: lerp(-0.30, 0.80, frac) + fx.rand.range(-0.12, 0.12),
      fy: fx.rand.range(0.15, 0.27),
      fz: fx.rand.range(-0.36, 0.36),
      bend: (frac - 0.5) * 0.26 + fx.rand.range(-0.09, 0.09),
      bow: fx.rand.range(0.10, 0.52),
      waveA: fx.rand.range(0.35, 1.0),
      waveN: fx.rand.range(0.85, 1.65),
      swayA: fx.rand.range(0.55, 1.0),
      phase: fx.rand.range(0, TAU),
      phase2: fx.rand.range(0, TAU),
      curl: fx.rand.range(-0.14, 0.14),
      neckT: fx.rand.range(0.60, 0.76),
      drip,
      width: fx.rand.range(0.74, 1.12),
      pinch: fx.rand.range(0.34, 0.52),
      body: i % 3 === 2 ? ['accent', 'accent', 'secondary'] : i % 2 === 0 ? ['primary', 'primary', 'secondary'] : ['secondary', 'primary', 'secondary'],
      seeds: [],
    });
  }

  // Distribute the seeds: most float inside the pool, the rest sit suspended along the gel strands.
  const totalSeeds = Math.max(6, Math.round(seeds));
  const poolSeedN = Math.max(2, Math.min(totalSeeds - n, Math.round(totalSeeds * 0.45)));
  const strandSeedN = Math.max(n, totalSeeds - poolSeedN);
  const basePer = Math.floor(strandSeedN / n);
  const extra = strandSeedN - basePer * n;
  for (let i = 0; i < n; i++) {
    const st = list[i] as Strand;
    const count = basePer + (i < extra ? 1 : 0);
    for (let j = 0; j < count; j++) {
      const slot = (j + 0.5) / count;
      st.seeds.push({
        t: clamp01(0.20 + slot * 0.64 + fx.rand.range(-0.04, 0.04)),
        side: fx.rand.range(-0.30, 0.30),
        rot: fx.rand.range(-0.55, 0.55),
        size: fx.rand.range(0.76, 1.12),
        aspect: fx.rand.range(1.12, 1.52),
      });
    }
  }
  const poolSeeds: PoolSeed[] = [];
  for (let j = 0; j < poolSeedN; j++) {
    const ang = fx.rand.range(0, TAU);
    const rad = poolR * (0.14 + 0.68 * Math.sqrt(fx.rand.next()));
    poolSeeds.push({
      x: Math.cos(ang) * rad,
      y: Math.sin(ang) * rad,
      rot: fx.rand.range(0, TAU),
      size: fx.rand.range(0.76, 1.14),
      aspect: fx.rand.range(1.12, 1.5),
    });
  }

  // One point on a strand in 3D, t = 0 under the bowl, t = 1 at its foot in the gel mound.
  const strandAt = (st: Strand, t: number, u: number, bowl: Vec2): [number, number, number] => {
    const arc = Math.sin(Math.PI * t);
    const u1 = Math.sin(TAU * u + st.phase);
    const u2 = Math.sin(2 * TAU * u + st.phase2);
    const env = arc * (0.42 + 0.58 * t);
    const swayX = (st.bend + sw * st.swayA * (0.68 * u1 + 0.32 * u2)) * env;
    const curlX = st.curl * Math.sin(TAU * u + st.phase + 1.3) * Math.pow(t, 1.6) * arc;
    const meander = (0.034 + 0.088 * st.waveA) * Math.sin(TAU * st.waveN * t + st.phase + TAU * u) * arc * (0.35 + 0.65 * t);
    const swayY = (-0.045 + 0.03 * sw * u2) * arc;
    const x = lerp(bowl[0] + st.ax, st.fx, t) + swayX + curlX + meander;
    const y = lerp(bowl[1] + st.ay, st.fy, t) + swayY;
    const z = lerp(st.az, st.fz, t) + st.bow * arc * (0.85 + 0.15 * u1)
      + 0.08 * Math.sin(TAU * st.waveN * t + st.phase2 - TAU * u) * arc;
    return [x, y, z];
  };

  const point2 = (st: Strand, s: number, u: number): Vec2 => {
    const b = bowlAt(u);
    const [x, y, z] = strandAt(st, s, u, b);
    return project(x, y, z);
  };

  // Tangent and normal of a strand at s in the 2D projection.
  const frameAt = (st: Strand, s: number, u: number): { p: Vec2; tx: number; ty: number; nx: number; ny: number } => {
    const p = point2(st, s, u);
    const a = point2(st, Math.max(0, s - EPS), u);
    const b = point2(st, Math.min(1, s + EPS), u);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    return { p, tx, ty, nx: ty, ny: -tx };
  };

  const ribbonClose = flat
    ? { size: keys([0, 1], [0.16, 1], [0.36, 0]), alpha: keys([0, 1], [0.16, 1], [0.36, 0]) }
    : { size: keys([0, 1], [0.32, 1], [0.55, 0.55], [0.78, 0]), alpha: keys([0, 0.72], [0.9, 0]) };
  const poolClose = flat
    ? { size: keys([0, 1], [0.22, 1], [0.5, 0]) }
    : { size: keys([0, 1], [0.45, 0.95], [0.8, 0.4]), alpha: keys([0, 0.7], [0.9, 0]) };
  const heapClose = flat
    ? { size: keys([0, 1], [0.15, 1], [0.35, 0]) }
    : { size: keys([0, 1], [0.4, 0.9], [0.75, 0.3]), alpha: keys([0, 0.65], [0.85, 0]) };
  const spoonClose = flat
    ? { size: keys([0, 1], [0.28, 1], [0.45, 0]) }
    : { size: keys([0, 1], [0.4, 0.9], [0.7, 0.2]), alpha: keys([0, 0.65], [0.85, 0]) };

  // 1. The translucent gel pool spread on the ground around the heap.
  fx.shape(gelPool, {
    name: 'gelPool',
    space: 'ground',
    dur: PERIOD,
    size: (u) => poolQuad * (0.985 + 0.015 * Math.sin(TAU * u + 0.5)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.08 : 0,
    p: { radius: MOUND_UV, depth: 1, gloss, ripple: calm ? 0.35 : 1 },
    close: poolClose,
  });

  // 2. The raised glossy heap of gel sitting in the pool: a 3D hemisphere mesh on the floor.
  fx.mesh({
    name: 'gelPool',
    geometry: 'dome',
    dur: PERIOD,
    pos: [0, 0, 0],
    size: (u) => moundR * (0.94 + 0.06 * Math.sin(TAU * u + 0.7)),
    variation: 0,
    rot: fx.rand.range(0, TAU),
    rim: 0.88,
    emissive: 0.12,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    close: heapClose,
    fallback: {
      shape: gelHeap,
      spec: {
        dur: PERIOD,
        pos: [0, moundR * 0.38],
        size: [moundR * 1.32, moundR * 0.82],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: soft ? 0.2 : 0,
        p: { gloss, wobble: calm ? 0.25 : 1 },
        close: heapClose,
      },
    },
  });

  // 3. The seeds lying in the gel pool, drawn as flat marks in the ground plane.
  fx.sim({
    name: 'seeds',
    space: 'ground',
    init: () => 0,
    step: () => {},
    draw: (_state, pen, t, io) => {
      const u = ((t / PERIOD) % 1 + 1) % 1;
      const endK = io.stopped ? clamp01(1 - io.sinceStop / (RELEASE * 0.42)) : 1;
      if (endK <= 0.001) return;
      const drift = calm ? 0 : 1;
      for (const sd of poolSeeds) {
        const size = seedSize * sd.size * k * endK;
        pen.mark({
          x: sd.x,
          y: sd.y,
          z: 0.035,
          size,
          aspect: sd.aspect,
          rot: sd.rot + 0.05 * Math.sin(TAU * u + sd.rot) * drift,
          sprite: 'drop',
          color: 'accent',
          glow: 0,
        });
      }
    },
  });

  // 4. The stringy gel strands trailing from the spoon to the pool, with a pale sheen down one flank.
  for (const st of list) {
    const releaseAmt = (u: number): number => Math.pow(0.5 + 0.5 * Math.cos(TAU * (u - st.drip)), 4);
    fx.ribbon({
      name: 'strands',
      dur: PERIOD,
      segments: 24,
      path: (s, u) => point2(st, s, u),
      width: (u) => thickness * k * st.width * (0.88 + 0.12 * Math.sin(TAU * u + st.phase)) * (1 - 0.24 * releaseAmt(u)),
      taper: (s) => {
        const belly = 0.60 + 0.40 * Math.sin(Math.PI * clamp01(s));
        const neck = 1 - st.pinch * Math.exp(-Math.pow((s - st.neckT) / 0.085, 2));
        const foot = 0.42 * Math.exp(-Math.pow((s - 0.985) / 0.07, 2));
        return Math.max(0.05, (belly * (1.05 - 0.25 * s) + foot) * neck);
      },
      color: st.body,
      alpha: flat ? 1 : 0.86,
      glow: soft ? 0.28 : 0,
      close: ribbonClose,
    });
    fx.ribbon({
      name: 'strands',
      dur: PERIOD,
      segments: 24,
      path: (s, u) => {
        const f = frameAt(st, s, u);
        const off = thickness * k * 0.32 * (0.62 + 0.38 * Math.sin(Math.PI * s)) * st.width;
        return [f.p[0] - f.nx * off, f.p[1] - f.ny * off];
      },
      width: (u) => thickness * k * 0.30 * st.width * (0.85 + 0.15 * Math.sin(TAU * u + st.phase2)),
      taper: (s) => 0.12 + 0.88 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.45),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : 0.78,
      glow: soft ? 0.42 : 0,
      close: ribbonClose,
    });
  }

  // 5. Seeds suspended inside the strands, riding the gel from the spoon down toward the pool.
  fx.sim({
    name: 'seeds',
    init: () => 0,
    step: () => {},
    draw: (_state, pen, t, io) => {
      const u = ((t / PERIOD) % 1 + 1) % 1;
      const endK = io.stopped ? clamp01(1 - io.sinceStop / (RELEASE * 0.42)) : 1;
      if (endK <= 0.001) return;
      for (const st of list) {
        for (const sd of st.seeds) {
          const f = frameAt(st, sd.t, u);
          const off = sd.side * thickness * k * st.width;
          const size = seedSize * sd.size * k * (0.94 + 0.06 * Math.sin(TAU * u + st.phase2)) * endK;
          pen.mark({
            x: f.p[0] + f.nx * off,
            y: f.p[1] + f.ny * off,
            size,
            aspect: sd.aspect,
            rot: Math.atan2(f.ty, f.tx) + sd.rot,
            sprite: 'drop',
            color: 'accent',
            glow: 0,
          });
        }
      }
    },
  });

  // 6. Pendant gel beads swelling on each strand's thin neck and snapping free once per cycle.
  fx.sim({
    name: 'beads',
    init: () => 0,
    step: () => {},
    draw: (_state, pen, t, io) => {
      const u = ((t / PERIOD) % 1 + 1) % 1;
      const endK = io.stopped ? clamp01(1 - io.sinceStop / (RELEASE * 0.42)) : 1;
      if (endK <= 0.001) return;
      for (const st of list) {
        const q = ((u - st.drip) % 1 + 1) % 1;
        const grow = ease.outCubic(clamp01((q - 0.10) / 0.78));
        const snap = 1 - clamp01((q - 0.93) / 0.07);
        const f = grow * snap;
        if (f > 0.02) {
          const s = Math.min(0.98, st.neckT + 0.035);
          const fr = frameAt(st, s, u);
          const r0 = 0.100 * beadSize * k * (0.82 + 0.18 * st.width) * (0.50 + 0.50 * f);
          pen.mark({
            x: fr.p[0],
            y: fr.p[1],
            size: r0 * endK,
            aspect: 1.12,
            rot: Math.atan2(fr.ty, fr.tx),
            sprite: 'drop',
            color: 'primary',
            glow: soft ? 0.4 : 0,
          });
        }
      }
    },
  });

  // 7. Gel drops carrying seeds released from the strands, falling with real gravity into the pool.
  for (const st of list) {
    const sRel = Math.min(0.98, st.neckT + 0.035);
    const pRel = point2(st, sRel, st.drip);
    const dropSize = 0.108 * beadSize * k * (0.82 + 0.18 * st.width);
    // Gravity tuned so the drop meets the pool surface on its 0.5 s life, whatever the spoon's height.
    const fallDist = Math.max(0.25, pRel[1] - 0.05);
    const dropG = Math.min(14, Math.max(1.2, (fallDist - 0.075) / 0.12));
    fx.sprites({
      name: 'drips',
      sprite: 'drop',
      at: st.drip * PERIOD,
      dur: PERIOD,
      count: Math.max(1, Math.round(fx.intensity)),
      emit: 0.02,
      life: 0.5,
      from: { shape: 'disc', r: 0.045, at: [pRel[0], pRel[1]] },
      flight: { from3d: { shape: 'sphere', at: [pRel[0], pRel[1], 0], r: 0.05 }, tilt: 0.22, dragZ: 0.7 },
      dir: -Math.PI * 0.5,
      spread: 0.35,
      speed: [0.1, 0.22],
      drag: 0.25,
      gravity: dropG,
      size: [dropSize * 0.78, dropSize * 1.1],
      aspect: [1.05, 1.35],
      sizeOver: keys([0, 0.35], [0.1, 1], [0.86, 0.92], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.9, 1], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.45 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // 8. The spoon itself, lifted above the pool with gel pooling in its bowl.
  fx.shape(seedSpoon, {
    name: 'spoon',
    dur: PERIOD,
    pos: (u) => [spoonX, spoonY + bob(u)],
    size: (u) => SPOON_HALF * k * (0.985 + 0.015 * Math.sin(TAU * u + 0.3)),
    color: own('spoon') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0,
    p: { gloss },
    close: spoonClose,
  });

  // Soft wet light over the pool and a tactile drip track with a closing pop.
  fx.light({
    name: 'gelPool',
    color: 'primary',
    intensity: (u) => (0.26 + 0.06 * Math.sin(TAU * u * 2)) * clamp01(gloss * 0.8),
    radius: poolR * 1.9,
    close: { alpha: keys([0, 0.7], [0.9, 0]) },
  });
  fx.sound('drip', { loop: true, volume: 0.36, pitch: 0.9 });
  fx.sound('bubble', { loop: true, volume: 0.2, pitch: 0.8 });
  fx.sound('pop', { when: 'stop', volume: 0.4, pitch: 0.86 });
  if (!calm) fx.feel({ at: 0.08, shake: 0.025, zoom: 0.012 });
}

export default defineEffect({
  id: 'liquid.seed-gel-spoon-trail',
  title: 'Stringy seed gel spoon trail',
  category: 'liquid',
  kind: 'liquid',
  objects: ['spoon'],
  use: 'Play when a spoon lifts out of a dish of seed gel, trailing long translucent strands with seeds suspended in them down into a glossy pool on the counter.',
  find: {
    en: [
      'spoon trailing stringy seed gel',
      'seed gel',
      'stringy gel strands',
      'seeds in gel',
      'spoon gel trail',
      'translucent gel',
      'gel strands',
    ],
    zh: ['勺子拉丝籽胶', '带籽凝胶', '拉丝凝胶', '透明凝胶', '勺子挂胶'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 1.85,
  center: [0.20, 0.74],
  extentMax: 2.25,
  params: {
    strands: {
      default: 6,
      min: 3,
      max: 8,
      about: 'Number of stringy gel strands trailing from the spoon; rounded to a whole number.',
    },
    thickness: {
      default: 0.19,
      min: 0.11,
      max: 0.30,
      about: 'Width of each translucent gel strand.',
    },
    reach: {
      default: 1,
      min: 0.55,
      max: 1.5,
      about: 'How high the spoon lifts above the gel pool, lengthening the trailing strands.',
    },
    sway: {
      default: 0.3,
      min: 0.05,
      max: 0.55,
      about: 'Sideways sway and curl of the hanging gel strands.',
    },
    seeds: {
      default: 24,
      min: 10,
      max: 46,
      about: 'Seeds suspended in the strands and lying in the pool; rounded to a whole number.',
    },
    seedSize: {
      default: 0.085,
      min: 0.055,
      max: 0.13,
      about: 'Half-size of a seed suspended in the gel.',
    },
    poolRadius: {
      default: 1.0,
      min: 0.68,
      max: 1.38,
      about: 'Radius of the translucent gel pool on the ground.',
    },
    beadSize: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'Size of the pendant gel beads and the drops that fall from the strands.',
    },
    gloss: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Strength of the wet highlights and sheen on the gel, heap and spoon.',
    },
    mound: {
      default: 0.55,
      min: 0.25,
      max: 0.8,
      about: 'Height and spread of the raised gel heap sitting in the pool.',
    },
  },
  variants: {
    clearAloe: {
      about: 'Pale nearly clear aloe gel with glossy strands and dark specks suspended in a shallow dish.',
      colors: ['#8ff0d8', '#3a9c95', '#f6e7b0', '#ffffff'],
      params: { seeds: 14, seedSize: 0.056, gloss: 1.5, poolRadius: 0.9, mound: 0.4 },
    },
    thickBasil: {
      about: 'Thick chunky basil-seed gel with swollen dark seeds packed into wide slow strands over a big heap.',
      colors: ['#4f8a3c', '#274a24', '#e3c86a', '#fbffe8'],
      params: { thickness: 0.21, seeds: 44, seedSize: 0.088, mound: 0.75, poolRadius: 1.3, beadSize: 1.4 },
      speed: 0.8,
    },
    sugarSyrup: {
      about: 'Golden amber sugar gel with fine seeds pulled into thin high strands from a lifted spoon.',
      colors: ['#ffb437', '#9a4f12', '#b92e4d', '#fff3c9'],
      params: { strands: 8, thickness: 0.112, reach: 1.42, sway: 0.46, seeds: 18, seedSize: 0.056, gloss: 1.6 },
    },
    fastDrip: {
      about: 'Lively quivering berry gel dripping quickly from a high lifted spoon with large beads.',
      colors: ['#ff4f8f', '#7a1f54', '#5830d8', '#ffe6f2'],
      speed: 1.35,
      params: { sway: 0.5, beadSize: 1.65, strands: 7, reach: 1.2, gloss: 1.25 },
    },
    noSpoon: {
      about: 'The trailing seed gel alone with the spoon hidden, for a lift already in the player’s hand.',
      colors: ['#3fd8ff', '#7a5cff', '#ff4fd8', '#fff6e0'],
      params: { strands: 5, reach: 1.1 },
      parts: { spoon: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
