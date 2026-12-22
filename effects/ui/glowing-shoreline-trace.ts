import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { landMass, seaChart, traceSpark } from '../../shapes/shoreline-map.ts';

type Params = 'radius' | 'rough' | 'relief' | 'width' | 'traceTime' | 'halo' | 'motes' | 'echoes';

const DUR = 3.2;
/** Fraction of the play the chart and the land rise over. */
const INTRO = 0.085;
/** Fraction of the play where the glowing line starts tracing. */
const TRACE_START = 0.1;
/** The longest the trace may take (traceTime = 1 maps to this share of the play). */
const SPAN = 0.72;
/** Fraction of the play where the map begins to clear. */
const FADE_START = 0.86;
/** Fraction of the play where everything is gone. */
const FADE_END = 0.97;
/** Margin in units between the coast and the edge of the chart sheet. */
const PAD = 0.68;
const STEPS = 64;
/** Coast harmonics r(theta) = 1 + rough * sum(amp * sin(k * theta + phase)); repeated in shapes/shoreline-map.ts. */
const COAST: readonly (readonly [number, number, number])[] = [
  [3, 0.22, 0.55], [5, 0.11, -1.25], [8, 0.07, 2.35], [13, 0.035, 0.4],
];
const COAST_REACH = COAST.reduce((sum, [, amp]) => sum + amp, 0);

function shoreRadius(theta: number, rough: number): number {
  let r = 1;
  for (const [k, amp, phase] of COAST) r += rough * amp * Math.sin(k * theta + phase);
  return r;
}

/** Solid relief landmass: cliff wall, rim, inland belt and centre, built from the shared coastline. */
function landSolid(R: number, rough: number, relief: number) {
  const N = STEPS;
  const positions: number[] = [];
  const indices: number[] = [];
  const ring = (scale: number, height: number): void => {
    for (let i = 0; i < N; i += 1) {
      const t = (TAU * i) / N;
      const r = R * shoreRadius(t, rough) * scale;
      positions.push(Math.cos(t) * r, Math.sin(t) * r, height * relief);
    }
  };
  ring(1, 0);
  ring(0.965, 1);
  ring(0.56, 1.34);
  const centre = N * 3;
  positions.push(0, 0, 1.68 * relief);
  const push = (a: number, b: number, c: number, hint: readonly [number, number, number]): void => {
    const ax = positions[a * 3] ?? 0, ay = positions[a * 3 + 1] ?? 0, az = positions[a * 3 + 2] ?? 0;
    const bx = positions[b * 3] ?? 0, by = positions[b * 3 + 1] ?? 0, bz = positions[b * 3 + 2] ?? 0;
    const cx = positions[c * 3] ?? 0, cy = positions[c * 3 + 1] ?? 0, cz = positions[c * 3 + 2] ?? 0;
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] >= 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  };
  const up: readonly [number, number, number] = [0, 0, 1];
  for (let i = 0; i < N; i += 1) {
    const j = (i + 1) % N;
    const mid = (TAU * (i + 0.5)) / N;
    const out: readonly [number, number, number] = [Math.cos(mid), Math.sin(mid), 0];
    push(i, j, N + j, out);
    push(i, N + j, N + i, out);
    push(N + i, 2 * N + i, 2 * N + j, up);
    push(N + i, 2 * N + j, N + j, up);
    push(2 * N + i, centre, 2 * N + j, up);
  }
  return { kind: 'custom' as const, positions, indices };
}

interface Mote {
  birth: number;
  life: number;
  z0: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  landedAt: number;
  size: number;
  spin: number;
  aspect: number;
  slot: number;
  rand: number;
}

interface MoteState {
  list: Mote[];
}

/** Downward pull on the lifted motes in units per second squared, scaled by the game's gravity. */
const FALL = 3.0;

function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, rough, relief, width, traceTime, halo, motes, echoes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius;
  // Half-size of the square chart sheet: always encloses the coast, its depth echoes, the glow band and the motes.
  const S = R * (1 + COAST_REACH * rough) + PAD;
  const travel = calm ? 0 : traceTime * SPAN;
  const traceEnd = TRACE_START + travel;
  const zRim = relief + 0.012;
  const start = fx.rand.angle();
  const dir = fx.rand.sign();
  const phase = fx.rand.next();

  const coastAt = (theta: number): [number, number] => {
    const r = R * shoreRadius(theta, rough);
    return [Math.cos(theta) * r, Math.sin(theta) * r];
  };
  const open = keys([0, 0], [0.035, 1], [FADE_START, 1], [FADE_END, 0]);
  const appear = keys([0, 0], [INTRO * 0.6, 1], [FADE_START, 1], [FADE_END, 0]);
  const head = (u: number): number => (calm ? 1 : clamp01((u - TRACE_START) / Math.max(0.02, travel)));

  // 1. The chart sheet lying on the map plane: frame, graticule and depth-contour echoes around the coast.
  fx.shape(seaChart, {
    name: 'chart', space: 'ground', pos: [0, 0, 0.0006], dur: DUR, size: S,
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: appear, glow: 0.02,
    p: { coast: R / S, rough, echoes: Math.round(echoes), echo: 0.105 / S, echoW: 0.013 },
  });

  // 2. The raised landmass: a solid cliffed island rising out of the chart in 3D, and a flat relief stand-in
  //    (the same coastline filled with a cliff lip and contour terraces) for hosts without solid meshes.
  const rise = (u: number): number => ease.out(clamp01(u / (INTRO * 0.8)));
  fx.mesh({
    name: 'landmass', geometry: landSolid(R, rough, relief), dur: DUR, size: 1, count: 1, variation: 0,
    pos: (u): [number, number, number] => [0, 0, 0.004 - relief * 1.6 * (1 - rise(u))],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.82, emissive: 0.26,
    alpha: keys([0, 0], [INTRO * 0.5, 1], [FADE_START, 1], [FADE_END, 0]),
    fallback: {
      shape: landMass,
      spec: {
        name: 'landmass', space: 'ground', dur: DUR, pos: [0, 0, 0.007], size: S,
        color: 'primary', color2: 'secondary', color3: 'accent', alpha: appear, glow: 0.08,
        p: { coast: R / S, rough, cliff: Math.min(0.42, (0.08 + relief * 1.02) / R) },
      },
    },
  });

  // 3. The glowing shoreline, lying on the cliff rim in ground space: a wide soft halo, the main lit line and its
  //    hot core, all traced together from the seeded start angle around the irregular coast.
  const path = (s: number): [number, number, number] => {
    const [x, y] = coastAt(start + dir * TAU * s);
    return [x, y, zRim];
  };
  fx.ribbon({
    name: 'shoreGlow', space: 'ground', path, head, tail: 0, segments: STEPS,
    color: 'accent', width: u => halo * open(u), alpha: u => 0.42 * open(u), glow: 0.55,
  });
  fx.ribbon({
    name: 'shoreline', space: 'ground', path, head, tail: 0, segments: STEPS,
    color: 'primary', width: u => width * open(u), alpha: u => open(u), glow: 0.5,
  });
  fx.ribbon({
    name: 'shoreline', space: 'ground', path, head, tail: 0, segments: STEPS,
    color: 'core', width: u => width * 0.42 * open(u), alpha: u => open(u), glow: 0.8,
  });

  // 4. The tracing head: a bright pulse riding the tip of the line, a bead and a small upright beacon spark that
  //    rise above the cliff top, and a ripple ring spreading across the map around the tip.
  if (!calm) {
    const pulseHead = (u: number): number => clamp01((u - TRACE_START) / Math.max(0.02, travel));
    const pulseTail = (u: number): number => clamp01((u - TRACE_START) / Math.max(0.02, travel) - 0.17);
    fx.ribbon({
      name: 'shoreHead', space: 'ground', path, head: pulseHead, tail: pulseTail, segments: 20,
      color: ['core', 'accent', 'core'], width: u => width * 2.4 * open(u), alpha: u => open(u), glow: 0.9,
      taper: s => Math.sin(Math.PI * s),
    });
    const headEnv = keys([0, 0], [TRACE_START, 0], [TRACE_START + 0.02, 1], [traceEnd, 1], [traceEnd + 0.09, 0], [1, 0]);
    // Keep the head marks a readable size while they fade out, so none becomes a sub-pixel spark at the end.
    const headSize = keys([0, 0.55], [TRACE_START, 0.55], [TRACE_START + 0.02, 1], [traceEnd, 1], [traceEnd + 0.09, 0.4], [1, 0.4]);
    const headPoint = (u: number, lift: number): [number, number, number] => {
      const [x, y] = coastAt(start + dir * TAU * head(u));
      return [x, y, zRim + lift];
    };
    fx.shape(disc, {
      name: 'shoreHead', space: 'ground', dur: DUR,
      pos: u => headPoint(u, 0.02),
      size: u => (0.22 + width * 0.5) * headSize(u),
      alpha: headEnv,
      color: 'primary', color2: 'core', glow: 0.85,
      p: { radius: 0.5, hole: -0.1, bloom: 0.6 },
    });
    fx.shape(traceSpark, {
      name: 'shoreHead', space: 'ground', facing: 'camera', dur: DUR,
      pos: u => headPoint(u, 0.2 + 0.05 * Math.sin(TAU * 3 * u + phase * TAU)),
      size: u => (0.28 + width * 0.8) * headSize(u) * (0.94 + 0.06 * Math.cos(TAU * 4 * u + phase * TAU)),
      alpha: headEnv,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.7,
      rot: u => 0.1 * Math.sin(TAU * 2.5 * u + phase * TAU),
    });
    const cycle = (u: number): number => ((Math.max(0, u - TRACE_START) * DUR) / 0.46) % 1;
    fx.shape(ring, {
      name: 'shoreHead', space: 'ground', dur: DUR,
      pos: u => headPoint(u, 0.016),
      size: u => 0.62 * headSize(u),
      color: 'accent', color2: 'accent', glow: 0.4,
      p: {
        radius: u => 0.28 + 0.66 * ease.out(cycle(u)),
        width: u => 0.16 * (1 - cycle(u) * cycle(u)),
      },
      alpha: u => 0.85 * (1 - cycle(u)) * headEnv(u),
    });
  }

  // 5. Glowing motes lifting off the shore as the trace passes: stepped marks spread along the real coastline,
  //    drifting outward and up in ground space, brightest near the shore, then settling back onto the map under the
  //    game's gravity. In reduced motion they hover in place along the whole coast.
  const count = Math.max(10, Math.round(motes * fx.intensity));
  const slow = calm ? 0.12 : 1;
  const moteFade = keys([0, 0], [0.12, 1], [0.55, 1], [1, 0]);
  const moteSize = keys([0, 0.2], [0.16, 1], [0.6, 0.95], [1, 0]);
  const calmFade = keys([0, 0], [0.08, 1], [0.82, 1], [0.98, 0]);
  fx.sim<MoteState>({
    name: 'motes', space: 'ground',
    init(rng) {
      const list: Mote[] = [];
      for (let i = 0; i < count; i += 1) {
        const f = (i + rng.next()) / count;
        const theta = start + dir * TAU * f;
        const rr = R * shoreRadius(theta, rough) * (1 + rng.range(0, 0.05));
        const cx = Math.cos(theta), cy = Math.sin(theta);
        const tx = -cy * dir, ty = cx * dir;
        const out = rng.range(0.22, 0.68) * slow;
        const along = rng.range(-0.12, 0.22) * slow;
        const z0 = zRim + rng.range(0, 0.015);
        list.push({
          birth: calm ? 0 : (TRACE_START + travel * f) * DUR + rng.range(0, 0.06),
          life: calm ? DUR * 0.98 : rng.range(0.42, 0.66),
          z0, x: cx * rr, y: cy * rr, z: z0,
          vx: cx * out + tx * along, vy: cy * out + ty * along,
          vz: calm ? rng.range(0.02, 0.06) : rng.range(0.7, 1.4),
          drag: rng.range(1.8, 3.0), landedAt: -1,
          size: rng.range(0.05, 0.105) * k, spin: rng.range(-2.2, 2.2), aspect: rng.range(1, 1.7),
          slot: rng.int(2), rand: rng.next(),
        });
      }
      return { list };
    },
    step(state, dt, t, _rng, io) {
      for (const m of state.list) {
        const age = t - m.birth;
        if (age >= 0 && age <= m.life && m.landedAt < 0) {
          const drag = m.drag;
          m.vx += (io.wind - drag * m.vx) * dt;
          m.vy += -drag * m.vy * dt;
          m.vz += (-FALL * io.gravity - drag * 1.15 * m.vz) * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.z += m.vz * dt;
          if (m.z <= m.z0 && m.vz < 0) {
            m.z = m.z0;
            m.vz = 0;
            m.vx = 0;
            m.vy = 0;
            m.landedAt = age;
          }
          if (io.floor && m.z < io.floor.y) {
            m.z = io.floor.y;
            m.vz = Math.abs(m.vz) * io.floor.bounce;
            m.vx *= 1 - io.floor.friction;
            m.vy *= 1 - io.floor.friction;
          }
        }
      }
    },
    draw(state, pen, t, io) {
      const total = state.list.length;
      const shown = Math.max(1, Math.min(total, Math.round(total * io.density)));
      for (let i = 0; i < shown; i += 1) {
        const m = state.list[i]!;
        const age = t - m.birth;
        if (age >= 0 && age <= m.life) {
          const f = age / m.life;
          const lift = Math.max(0, m.z - zRim);
          const heightFade = clamp01(1 - lift / (0.22 + relief * 0.7));
          const landFade = calm || m.landedAt < 0 ? 1 : clamp01(1 - (age - m.landedAt) / 0.16);
          const env = (calm ? calmFade(t / DUR) : moteFade(f)) * heightFade * landFade;
          const size = m.size * (calm ? env : moteSize(f) * env);
          if (size > 0.0005 && env > 0.02) {
            const role = m.slot === 0 ? 'core' : 'accent';
            pen.mark({
              x: m.x, y: m.y, z: m.z, size, sprite: 'mote', color: role, alpha: env,
              rot: calm ? 0 : m.spin * age, aspect: m.aspect, glow: 0.95, rand: m.rand,
            });
          }
        }
      }
    },
  });

  fx.sound('shimmer', { at: 0.05, volume: 0.32, pitch: 1.05 });
  fx.sound('sparkle', { at: 0.18, volume: 0.24, pitch: 1.12 });
  fx.sound('chime', { at: Math.min(DUR - 0.25, (TRACE_START + travel) * DUR), volume: 0.32, pitch: 1.08 });
}

export default defineEffect({
  id: 'ui.glowing-shoreline-trace',
  title: 'Glowing shoreline traced on map',
  category: 'ui',
  use: 'Place on a map at the island or coast being surveyed to trace its glowing shoreline in raised relief.',
  find: {
    en: ['glowing shoreline traced on map', 'coastline traced on map', 'luminous island shore trace', 'map coast glow reveal', 'shore boundary highlight'],
    zh: ['地图发光海岸线', '海岸线描边', '岛屿轮廓发光', '地图海岸线点亮', '岸线追踪'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: DUR,
  extent: 2.31,
  extentMax: 3.17,
  kind: 'trace',
  objects: ['chart', 'landmass'],
  params: {
    radius: { default: 1.25, min: 0.95, max: 1.7, about: 'Mean distance in units from the map centre to the shoreline.' },
    rough: { default: 0.62, min: 0.25, max: 1, about: 'How deeply the bays and peninsulas bite into the coast; 0.25 is nearly oval.' },
    relief: { default: 0.16, min: 0.06, max: 0.32, about: 'Height of the raised land plateau and cliff rim in units.' },
    width: { default: 0.11, min: 0.06, max: 0.2, about: 'Thickness of the glowing shoreline line in units.' },
    traceTime: { default: 0.72, min: 0.3, max: 0.9, about: 'Share of the play spent drawing the glowing line around the coast.' },
    halo: { default: 0.48, min: 0.16, max: 0.9, about: 'Full width of the soft glow band around the shoreline in units.' },
    motes: { default: 72, min: 24, max: 150, about: 'Number of glowing motes lifting off the shore as the line passes.' },
    echoes: { default: 3, min: 1, max: 5, about: 'Number of faint depth-contour echoes in the water around the coast.' },
  },
  variants: {
    archipelago: {
      about: 'A smaller, jagged cluster of islets traced in cool cyan with five depth contours and many motes.',
      colors: ['#35e8ff', '#0b4f8f', '#b6fff4', '#f4ffff'],
      params: { radius: 1.08, rough: 1, echoes: 5, width: 0.085, motes: 110, relief: 0.2 },
    },
    harbourDusk: {
      about: 'A warm amber chart traces a wide glowing harbour shore with heavy drifting motes.',
      colors: ['#ffb347', '#7a3418', '#ffe08a', '#fff6dc'],
      params: { width: 0.16, halo: 0.66, motes: 132, relief: 0.24, rough: 0.5 },
    },
    survey: {
      about: 'A quick, spare survey with thin crisp lines and no wide glow band.',
      parts: { shoreGlow: { off: true } },
      params: { traceTime: 0.38, width: 0.07, halo: 0.18, motes: 28 },
    },
    deepWater: {
      about: 'A large slow chart with a broad shoreline, tall relief and five contour echoes.',
      colors: ['#7c9bff', '#1d2f7a', '#c9f2ff', '#ffffff'],
      speed: 0.8,
      params: { radius: 1.58, relief: 0.3, width: 0.175, echoes: 5, halo: 0.6, motes: 96 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
