import { clamp01, defineEffect, keys, materialPaint, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { breathPlume, visorRime } from '../../shapes/breath-frosted-visor.ts';

type Params =
  | 'visorSize'
  | 'breathRate'
  | 'breathSpread'
  | 'breathRise'
  | 'vapour'
  | 'frostReach'
  | 'frostGrow'
  | 'frostGlint'
  | 'edgeNoise'
  | 'thaw'
  | 'crystals'
  | 'glints';

// Two seconds: a whole number of drawings at 15 fps (toon: 30) and 12 fps (pixel: 24), so every layer loops cleanly.
const PERIOD = 2;
const RELEASE = 0.7;
const ATTACK = 0.25;
const UP = Math.PI / 2;

// Visor contour in local units (half-width 1, centred around y = 0): arched brow, swept temples and a nose cut-out.
const wing = (nx: number): number => {
  const t = clamp01((nx - 0.58) / 0.42);
  return t * t * (3 - 2 * t);
};
const topY = (x: number): number => 0.5 - 0.1 * x * x - 0.14 * wing(Math.abs(x));
const botY = (x: number): number => -0.5 + 0.14 * x * x + 0.26 * Math.exp(-18 * x * x) + 0.14 * wing(Math.abs(x));

/** Closed visor outline for the extruded glass solid: brow left to right, then cheeks right to left. */
function visorOutline(samples: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const x = -1 + (2 * i) / samples;
    pts.push([x, topY(x)]);
  }
  for (let i = samples; i >= 0; i -= 1) {
    const x = -1 + (2 * i) / samples;
    pts.push([x, botY(x)]);
  }
  return pts;
}

const VISOR_SOLID = { kind: 'extrude' as const, outline: visorOutline(22), depth: 0.24, bevel: 0.04 };

/** Rounded helmet shell turned around the up axis: [radius, height], bottom rim to crown. */
const HELMET_PROFILE: readonly Vec2[] = [
  [0, -0.78], [0.62, -0.78], [0.86, -0.7], [0.96, -0.5], [1, -0.22],
  [0.99, 0.04], [0.95, 0.24], [0.87, 0.4], [0.73, 0.53], [0.52, 0.63], [0.26, 0.69], [0, 0.71],
];
const HELMET_SOLID = { kind: 'lathe' as const, profile: HELMET_PROFILE, segments: 18 };

interface RimSample { x: number; y: number; nx: number; ny: number; f: number; }

/** Right half of the visor perimeter: bottom centre up the cheek and temple to the brow centre, with outward normals. */
function buildHalfRim(): RimSample[] {
  const raw: Vec2[] = [];
  const n = 18;
  raw.push([0, botY(0)]);
  for (let i = 1; i <= n; i += 1) {
    const x = i / n;
    raw.push([x, botY(x)]);
  }
  raw.push([1, topY(1)]);
  for (let i = n - 1; i >= 0; i -= 1) {
    const x = i / n;
    raw.push([x, topY(x)]);
  }
  const cum: number[] = [0];
  for (let i = 1; i < raw.length; i += 1) {
    const a = raw[i - 1] as Vec2;
    const b = raw[i] as Vec2;
    cum.push((cum[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[cum.length - 1] ?? 1;
  return raw.map((pt, i) => {
    const prev = raw[Math.max(0, i - 1)] as Vec2;
    const next = raw[Math.min(raw.length - 1, i + 1)] as Vec2;
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    return { x: pt[0], y: pt[1], nx: ty / len, ny: -tx / len, f: (cum[i] ?? 0) / total };
  });
}

const HALF_RIM: readonly RimSample[] = buildHalfRim();

/** Point and outward normal on the right half of the visor rim at arc fraction f (0 bottom centre .. 1 brow centre). */
function rimAt(f: number): RimSample {
  const t = clamp01(f);
  let seg = 0;
  for (let i = 0; i < HALF_RIM.length - 1; i += 1) if ((HALF_RIM[i + 1] as RimSample).f <= t) seg = i;
  const a = HALF_RIM[seg] as RimSample;
  const b = HALF_RIM[Math.min(seg + 1, HALF_RIM.length - 1)] as RimSample;
  const span = b.f - a.f || 1;
  const k = clamp01((t - a.f) / span);
  const nx = a.nx + (b.nx - a.nx) * k;
  const ny = a.ny + (b.ny - a.ny) * k;
  const nl = Math.hypot(nx, ny) || 1;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, nx: nx / nl, ny: ny / nl, f: t };
}

/** Exhale wave rising to `grow`'s peak and resting flat through the inhale gap; zero at both period ends. */
function breathPulse(u: number, grow: number): number {
  const peak = Math.min(0.62, Math.max(0.2, 0.39 / grow));
  const x = u / (2 * peak);
  if (x <= 0 || x >= 1) return 0;
  const s = Math.sin(Math.PI * x);
  return s * s;
}

interface Crystal { x: number; y: number; size: number; aspect: number; rot: number; z: number; appear: number; phase: number; role: Role; rand: number; }
interface Glint { x: number; y: number; z: number; size: number; phase: number; rate: number; role: Role; }
interface RimeState { crystals: Crystal[]; glints: Glint[]; }

const CRYSTAL_ROLES: readonly Role[] = ['accent', 'core', 'accent', 'primary', 'accent', 'core', 'secondary', 'primary'];

/** Shared builder for normal and reduced-motion versions; `calm` slows breath drift and softens the frost pulse. */
function visorScene(fx: Fx<Params>, calm: boolean): void {
  const {
    visorSize, breathRate, breathSpread, breathRise, vapour, frostReach, frostGrow, frostGlint, edgeNoise, thaw, crystals, glints,
  } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = 0.8 * visorSize * k;
  const RV = 0.9 * R;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const px = fx.look.theme.pixel;
  const motion = calm ? 0.5 : 1;
  const phase = fx.rand.next();

  // World placement of the helmet, the visor glass and the frosted rim plane in front of it.
  const zVisor = 0.88 * R;
  const zRim = 1.03 * R;
  const zRib = 1.045 * R;
  const mouthY = -0.56 * RV;
  const spreadK = 0.62 + 0.38 * breathSpread;
  const halfW = 0.5 * RV * spreadK;
  const halfH = 0.5 * RV;
  const breathCenterY = mouthY + 0.72 * halfH;
  const zBreath = 1.02 * R;

  // Frost breathing cycle: rime creeps far in on every exhale and recedes by `thaw` between breaths.
  const rest = clamp01(1 - 0.55 * thaw);
  const growAt = (u: number): number => rest + (1 - rest) * breathPulse(u, frostGrow);
  const exhaleAt = (u: number): number => breathPulse(u, frostGrow);

  const crystalCount = Math.max(0, Math.round(crystals * fx.intensity));
  const glintCount = Math.max(0, Math.round(glints * fx.intensity));

  // ---- 1. Object: rounded helmet shell standing behind the visor (turned solid, stands upright in space).
  const closeSolid = { size: keys([0, 1], [0.5, 1], [0.8, 0]) };
  fx.mesh({
    name: 'helmet', space: 'view', geometry: HELMET_SOLID, size: R,
    pos: [0, 0.02 * R, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1, emissive: flat ? 0.05 : 0.04, rim: 0.55,
    fallback: 'none', close: closeSolid,
  });

  // ---- 2. Object: curved glass visor shield cut from the outline and extruded with real thickness, seated proud of the helmet.
  fx.mesh({
    name: 'visor', space: 'view', geometry: VISOR_SOLID, size: RV,
    pos: [0, 0, zVisor],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : 0.82, emissive: flat ? 0.08 : 0.12, rim: 0.85,
    fallback: 'none', close: closeSolid,
  });

  // ---- 3. Rime film creeping inward from the visor rim on a vertical card pinned to the glass front plane.
  fx.shape(visorRime, {
    name: 'rimFrost', pos: [0, 0, zRim], facing: 'upright',
    size: [RV * 1.14, RV * 0.64],
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.3 : 0.04,
    p: { grow: growAt, reach: frostReach, noise: edgeNoise, glint: frostGlint, phase },
    close: { size: keys([0, 1], [0.35, 1], [0.72, 0]), alpha: keys([0, 1], [0.3, 1], [0.72, 0]) },
  });

  // ---- 4. Bright icy rim line: two ribbons in space tracing the left and right halves of the visor rim, growing with the rime.
  const ribbonWidth = 0.085 * RV * (0.8 + 0.2 * frostReach) * (flat ? 1.15 : 1);
  const rimPath = (side: 1 | -1) => (s: number): [number, number, number] => {
    const p = rimAt(s);
    const out = 1.015;
    return [p.x * side * out * RV, p.y * out * RV, zRib];
  };
  const closeRibbon = { size: keys([0, 1], [0.35, 1], [0.78, 0]), alpha: keys([0, 1], [0.35, 1], [0.78, 0]) };
  for (const side of [1, -1] as const) {
    fx.ribbon({
      name: 'rimFrost', path: rimPath(side), segments: 26,
      head: (u) => clamp01(0.1 + 0.9 * growAt(u)), tail: 0,
      width: (u) => ribbonWidth * (0.55 + 0.45 * growAt(u)),
      taper: (s) => Math.pow(Math.sin(Math.PI * (0.12 + 0.76 * s)), 0.5),
      color: ['secondary', 'primary', 'accent', 'core'], alpha: 1,
      glow: soft ? 0.45 : 0.06,
      close: closeRibbon,
    });
  }

  // ---- 5. Exhaled breath cloud: upright ray-marched volume in front of the visor with an ordinary shape fallback.
  fx.volume({
    name: 'breath', material: 'steam', fallback: breathPlume,
    pos: [0, breathCenterY, zBreath],
    size: [halfW, halfH], thickness: 0.46,
    density: (u) => 0.95 * vapour * (0.3 + 0.7 * exhaleAt(u)) * (0.85 + 0.15 * breathRise),
    turbulence: (1.35 + 0.35 * breathRise) * (calm ? 0.72 : 1),
    flow: (0.5 + 0.25 * breathRise) * motion,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.16 : 0,
    p: {
      breath: (u) => 0.25 + 0.75 * exhaleAt(u),
      spread: 0.72 + 0.33 * breathSpread,
      rise: breathRise,
      cycles: 2,
      phase,
    },
    close: {
      size: keys([0, 1], [0.35, 0.65], [0.82, 0]),
      alpha: keys([0, 1], [0.35, 1], [0.8, 0]),
      p: { breath: keys([0, 1], [0.35, 1], [0.8, 0]) },
    },
  });

  // ---- 6. Breath puffs: spatial 3D vapour cone rising from the mouth across the lower rim, freezing into fine mist.
  fx.field({
    name: 'breath', sprite: 'puff', material: 'steam', color: materialPaint('steam'),
    rate: breathRate * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'box', at: [0, mouthY], w: 0.34 * RV * spreadK, h: 0.18 * RV },
    from3d: { shape: 'cone', r: 0.16 * RV * spreadK, h: 0.3 * RV, at: [0, mouthY, zBreath] },
    dir: UP, spread: 0.85 + 0.3 * breathSpread, tilt: 0.14,
    speed: [0.7 * RV * breathRise * motion, 1.5 * RV * breathRise * motion],
    gravity: -0.3 * RV * breathRise, gravityZ: 0,
    drag: 1.15, dragZ: 1.0,
    flow: { strength: 0.14 * RV * breathRise * motion, scale: 0.42 * RV, scroll: 1.7 * motion, z: 0.05 * RV * motion },
    size: [0.085 * RV * (soft ? 1.15 : 1), 0.165 * RV * (soft ? 1.15 : 1)],
    sizeOver: keys([0, 0.14], [0.2, 0.65], [0.55, 1], [0.82, 0.92], [1, 0]),
    alpha: soft ? 0.76 : 1,
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.86], [0.88, 0.18], [1, 0]),
    glow: soft ? 0.34 : 0.05,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- 7. Rime crystals and sparkling glints growing in 3D around the visor rim as the frost front reaches them.
  if (crystalCount > 0 || glintCount > 0) {
    fx.sim<RimeState>({
      name: 'rimFrost', facing: 'upright',
      init(rng) {
        const crystalsOut: Crystal[] = [];
        const half = Math.max(1, Math.ceil(crystalCount / 2));
        for (let i = 0; i < crystalCount; i += 1) {
          const side = i % 2 === 0 ? 1 : -1;
          const f = clamp01((Math.floor(i / 2) + rng.range(0.18, 0.82)) / half);
          const p = rimAt(f);
          const size = rng.range(0.06, 0.1) * (0.9 + 0.22 * (1 - f));
          const aspect = rng.range(1.7, 2.5);
          const out = rng.range(0.2, 0.6) * size * aspect;
          const nx = p.nx * side;
          const ny = p.ny;
          const roleIndex = Math.min(CRYSTAL_ROLES.length - 1, Math.floor(rng.next() * CRYSTAL_ROLES.length));
          crystalsOut.push({
            x: p.x * side + nx * out, y: p.y + ny * out,
            size, aspect, rot: Math.atan2(ny, nx) + rng.range(-0.3, 0.3),
            z: rng.range(0.0, 0.06), appear: f, phase: rng.next(),
            role: CRYSTAL_ROLES[roleIndex] ?? 'accent', rand: rng.next(),
          });
        }
        const glintsOut: Glint[] = [];
        const gHalf = Math.max(1, Math.ceil(glintCount / 2));
        for (let j = 0; j < glintCount; j += 1) {
          const side = j % 2 === 0 ? 1 : -1;
          const f = clamp01((Math.floor(j / 2) + rng.range(0.1, 0.9)) / gHalf);
          const p = rimAt(f);
          const off = rng.range(-0.09, 0.05);
          glintsOut.push({
            x: p.x * side + p.nx * side * off, y: p.y + p.ny * off,
            z: rng.range(0.01, 0.07), size: rng.range(0.055, 0.095),
            phase: rng.next(), rate: rng.next() < 0.5 ? 1 : 2,
            role: rng.next() < 0.65 ? 'core' : 'accent',
          });
        }
        return { crystals: crystalsOut, glints: glintsOut };
      },
      step() {},
      draw(state, pen, t, io) {
        const u = (((t / PERIOD) % 1) + 1) % 1;
        const grow = growAt(u);
        const coast = io.stopped ? clamp01(1 - io.sinceStop / (RELEASE * 0.62)) : 1;
        if (coast <= 0.001) return;
        const density = io.density;
        const nC = Math.min(state.crystals.length, Math.round(state.crystals.length * density));
        const reachK = 0.78 + 0.22 * Math.min(1.6, frostReach);
        for (let i = 0; i < nC; i += 1) {
          const c = state.crystals[i] as Crystal;
          const appear = clamp01((grow - (0.1 + 0.82 * c.appear)) / 0.1);
          const shimmer = 0.87 + 0.13 * Math.sin(TAU * (u * 2 + c.phase));
          const size = c.size * RV * appear * shimmer * coast * reachK;
          if (size > 0.008) {
            pen.mark({
              x: c.x * RV, y: io.floor ? Math.max(io.floor.y, c.y * RV) : c.y * RV, z: zRim + c.z * RV, size, sprite: 'shard', color: c.role,
              rot: c.rot, aspect: c.aspect, glow: flat ? 0.05 : 0.55, alpha: 1, rand: c.rand,
            });
          }
        }
        const coastG = io.stopped ? clamp01(1 - io.sinceStop / (RELEASE * 0.42)) : 1;
        if (coastG <= 0.001) return;
        const nG = Math.min(state.glints.length, Math.round(state.glints.length * density));
        const twinkleRate = calm ? 0.6 : 1;
        for (let j = 0; j < nG; j += 1) {
          const g = state.glints[j] as Glint;
          const tw = 0.5 + 0.5 * Math.sin(TAU * (u * g.rate * twinkleRate + g.phase));
          const size = g.size * RV * (0.62 + 0.38 * tw) * coastG;
          if (size > 0.008) {
            pen.mark({
              x: g.x * RV, y: io.floor ? Math.max(io.floor.y, g.y * RV) : g.y * RV, z: zRim + g.z * RV, size, sprite: 'flare', color: g.role,
              aspect: 1, glow: px ? 0.1 : 0.85, alpha: (0.4 + 0.6 * tw * tw) * coastG, rot: g.phase * TAU,
            });
          }
        }
      },
    });
  }

  // ---- Audio & feel: soft chill shiver as the breath fogs the glass, looping cold wind, icy sparkle on freeze.
  fx.sound('hiss', { at: 0.02, volume: 0.3, pitch: 1.12 });
  fx.sound('wind', { loop: true, volume: 0.16, pitch: 0.92 });
  fx.sound('sparkle', { at: 0.22, volume: 0.24, pitch: 1.42 });
  fx.sound('shimmer', { when: 'stop', volume: 0.32, pitch: 1.18 });
  if (!calm) fx.feel({ at: 0.1, shake: 0.05 });
}

export default defineEffect({
  id: 'ice.breath-frosted-visor',
  title: 'Breath frost on a visor',
  category: 'ice',
  use: 'Place on a helmet visor when the wearer breathes out in freezing air and their breath fogs the glass and rime creeps along the visor rim.',
  find: {
    en: [
      'breath frosting helmet visor edges',
      'breath frost on visor',
      'helmet visor rime',
      'exhale fog freezing on visor rim',
      'cold breath visor frost',
      'frosted mask glass',
    ],
    zh: ['头盔面罩呼吸结霜', '呼气在面罩边缘结冰', '面罩边缘结霜', '头盔护目镜起雾结霜', '寒气在护目镜边缘凝霜'],
  },
  events: ['debuff.freeze', 'weather.snow'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.0,
  extentMax: 1.45,
  elemental: true,
  kind: 'vapour',
  objects: ['helmet', 'visor'],
  params: {
    visorSize: { default: 1, min: 0.84, max: 1.22, about: 'Overall size of the helmet, visor and the frost rim around it.' },
    breathRate: { default: 24, min: 8, max: 44, about: 'Exhaled breath puffs billowing up across the visor per second.' },
    breathSpread: { default: 1, min: 0.6, max: 1.5, about: 'How wide the exhaled breath fans across the glass.' },
    breathRise: { default: 1, min: 0.5, max: 1.5, about: 'How fast and thick the breath rises in front of the visor.' },
    vapour: { default: 1, min: 0.35, max: 1.6, about: 'Density of the ray-marched breath cloud over the glass.' },
    frostReach: { default: 1, min: 0.45, max: 1.75, about: 'How far the rime creeps inward from the visor rim.' },
    frostGrow: { default: 1, min: 0.6, max: 1.6, about: 'How quickly each exhale pushes the frost front out along the rim.' },
    frostGlint: { default: 1, min: 0, max: 2, about: 'Glassy gleam of the advancing frost front and crystal spines; 0 holds the rime matte.' },
    edgeNoise: { default: 1, min: 0.35, max: 1.9, about: 'Jaggedness and feathering of the advancing rime edge.' },
    thaw: { default: 0.8, min: 0, max: 1.6, about: 'How much the rime recedes between breaths; 0 leaves the rim fully frosted.' },
    crystals: { default: 26, min: 0, max: 46, about: 'Ice crystals sprouting around the visor rim; 0 for none.' },
    glints: { default: 16, min: 0, max: 32, about: 'Sparkling glints twinkling on the frosted rim; 0 for none.' },
  },
  variants: {
    deepFreeze: {
      about: 'A deep prolonged chill: thick rime creeps far across the glass with dense breath clouds and long ice crystals.',
      colors: ['#f2fbff', '#4a86c4', '#a8ecff'],
      params: { frostReach: 1.55, frostGrow: 0.8, vapour: 1.35, breathRate: 30, crystals: 42, glints: 26, thaw: 0.45, edgeNoise: 1.35 },
    },
    quickBreath: {
      about: 'Rapid shallow panting: quick breaths frost thin rime in fast pulses with only a few crystals.',
      params: { breathRate: 40, breathRise: 1.4, breathSpread: 0.8, frostGrow: 1.5, frostReach: 0.7, thaw: 1.2, crystals: 12, glints: 10 },
      speed: 1.5,
    },
    visorOverlay: {
      about: 'Overlay for a character who already wears a visor: the breath cloud and frosted rim alone, without the helmet prop.',
      objects: false,
      params: { frostReach: 1.1, breathRate: 26 },
    },
    glacialBreath: {
      about: 'Slow heavy cold breaths: long thick vapour plumes that leave wide feathery rime clinging to the rim as it recedes.',
      colors: ['#e8f6ff', '#7aa6d8', '#c2f3ff'],
      params: { breathRise: 0.7, breathRate: 16, vapour: 1.5, breathSpread: 1.3, frostReach: 1.25, thaw: 1.5, crystals: 34, glints: 22, edgeNoise: 1.4 },
      speed: 0.75,
    },
  },
  build(fx) {
    visorScene(fx, false);
  },
  reduced(fx) {
    visorScene(fx, true);
  },
});
