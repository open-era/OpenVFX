import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { benchPool } from '../../shapes/chrome-tool-sheen.ts';

type Param = 'passes' | 'sheen' | 'glints' | 'glintSize' | 'spread' | 'pool' | 'lean';

type Solid = Exclude<MeshSpec['geometry'], string>;

// Two seconds: exact whole frames at 15 fps (toon: 30) and 12 fps (pixel: 24) for a seamless loop.
const PERIOD = 2;
const RELEASE = 0.5;

// Tools modelled along their own height (0..1): which end is the handle and which is the tip.
// All outlines and profiles are immutable module constants, shared by every play.

// Double open-end spanner: open jaws at the top and bottom, slim shaft between them. Outline in [right, up].
const WRENCH: Solid = {
  kind: 'extrude',
  depth: 0.12,
  bevel: 0.014,
  outline: [
    [-0.14, 1.00], [-0.22, 0.96], [-0.235, 0.86], [-0.19, 0.78], [-0.12, 0.75], [-0.065, 0.75],
    [-0.065, 0.28], [-0.12, 0.26], [-0.19, 0.23], [-0.225, 0.15], [-0.20, 0.07], [-0.15, 0.02],
    [-0.10, 0.02], [-0.085, 0.08], [-0.065, 0.125], [0.00, 0.14], [0.065, 0.125], [0.085, 0.08],
    [0.10, 0.02], [0.15, 0.02], [0.20, 0.07], [0.225, 0.15], [0.19, 0.23], [0.12, 0.26],
    [0.065, 0.28], [0.065, 0.75], [0.12, 0.75], [0.19, 0.78], [0.235, 0.86], [0.22, 0.96],
    [0.14, 1.00], [0.095, 1.00], [0.08, 0.93], [0.06, 0.89], [0.00, 0.875],
    [-0.06, 0.89], [-0.08, 0.93], [-0.095, 1.00],
  ],
};

// Screwdriver: bulbous turned grip at the bottom, thin shaft up to a flat blade. Profile [radius, height].
const SCREWDRIVER: Solid = {
  kind: 'lathe',
  segments: 12,
  profile: [
    [0, 0], [0.075, 0], [0.098, 0.05], [0.105, 0.12], [0.098, 0.20], [0.082, 0.27],
    [0.06, 0.325], [0.07, 0.36], [0.062, 0.40], [0.022, 0.42], [0.018, 0.86],
    [0.034, 0.90], [0.034, 1.0],
  ],
};

// Hex key (Allen wrench): long upright leg with the short leg bent out along the bench. Outline [right, up].
const HEX_KEY: Solid = {
  kind: 'extrude',
  depth: 0.07,
  bevel: 0.012,
  outline: [
    [0.0, 0.0], [0.30, 0.0], [0.30, 0.07], [0.072, 0.07], [0.072, 1.0], [0.0, 1.0],
  ],
};

// Socket bit: short turned cylinder standing on the bench. Profile [radius, height].
const SOCKET: Solid = {
  kind: 'lathe',
  segments: 12,
  profile: [
    [0, 0], [0.26, 0], [0.34, 0.08], [0.34, 0.62], [0.28, 0.82], [0.20, 0.92], [0.18, 1.0],
  ],
};

interface Tool {
  geometry: Solid;
  /** Lit face colour of the polished steel. */
  lit: Role;
  /** Shaded face colour of the polished steel. */
  shade: Role;
  /** Horizontal place at spread 1. */
  x: number;
  /** Depth on the ground plane; positive is further from the viewer. */
  away: number;
  /** Tool height in units. */
  size: number;
  /** Turn about the vertical axis, radians, so the set looks placed in space. */
  turn: number;
  /** Lean direction across the screen (-1, 0 or 1). */
  lean: number;
  /** Lateral sheen offset as a fraction of the height (the hex key's leg sits off centre). */
  lat: number;
  /** Sheen travel range as fractions of the height, bottom to top. */
  band: [number, number];
  /** Share of the glints that fall on this tool. */
  share: number;
  /** Glint volume: half-width, half-height, half-depth and centre height, in units. */
  volume: [number, number, number, number];
  /** Fixed phase of this tool's sweep inside the loop, 0..1. */
  phase: number;
}

const TOOLS: readonly Tool[] = [
  { geometry: WRENCH, lit: 'primary', shade: 'secondary', x: -0.66, away: -0.10, size: 1.52, turn: 0.30, lean: -1, lat: 0, band: [0.10, 0.94], share: 0.28, volume: [0.32, 0.66, 0.14, 0.72], phase: 0.00 },
  { geometry: SCREWDRIVER, lit: 'secondary', shade: 'primary', x: 0.02, away: 0.18, size: 1.40, turn: -0.38, lean: 1, lat: 0, band: [0.05, 0.94], share: 0.27, volume: [0.13, 0.60, 0.13, 0.68], phase: 0.42 },
  { geometry: HEX_KEY, lit: 'primary', shade: 'secondary', x: 0.62, away: -0.04, size: 1.12, turn: 0.34, lean: 1, lat: 0.036, band: [0.10, 0.94], share: 0.25, volume: [0.32, 0.52, 0.12, 0.55], phase: 0.68 },
  { geometry: SOCKET, lit: 'secondary', shade: 'primary', x: -0.34, away: 0.46, size: 0.44, turn: 0.25, lean: 0, lat: 0, band: [0.08, 0.92], share: 0.20, volume: [0.18, 0.19, 0.15, 0.22], phase: 0.25 },
];

// Clean closing curve on stop(): flat themes shrink solids to zero well before the release ends.
const SHRINK = keys([0, 1], [0.35, 1], [0.95, 0], [1, 0]);
// Ribbons: shrink with it, and let alpha reach zero so no zero-width strip lingers at the very end.
const SHEEN_CLOSE = keys([0, 1], [0.86, 1], [0.93, 0], [1, 0]);

/** Shared builder for the full and reduced-motion builds, so the two cannot drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { passes, sheen, glints, glintSize, spread, pool: poolSize, lean } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  // Per-play phase so every seed draws a different sweep and glint cloud while the loop stays seamless.
  const phase0 = fx.rand.next();

  // Where the reflection band sits on a tool at layer time u: 0 at its base, 1 at its tip.
  const sweepAt = (u: number, phase: number): number => {
    if (calm) return 0.5 + 0.16 * Math.sin(TAU * (u + phase + phase0 * 0.37));
    const p = passes * u + phase + phase0;
    return p - Math.floor(p);
  };
  // Sync of the floor pool with the sweeps: brightens as the bands cross the middle of the tools.
  const poolSweep = (u: number): number => {
    if (calm) return 0.62 + 0.14 * Math.sin(TAU * (u + phase0 * 0.5));
    const s = 0.5 + 0.5 * Math.sin(TAU * (passes * u + phase0 + 0.14));
    return 0.32 + 0.68 * s * s;
  };

  // ---- 1. Blue reflection pool on the workbench floor under the tools.
  fx.shape(benchPool, {
    name: 'floorPool',
    space: 'ground',
    pos: [0, 0.10],
    size: [1.08 * poolSize * k, 0.52 * poolSize * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.5 : 0.05,
    p: { span: 1.08 * poolSize / Math.max(0.5, spread), sweep: poolSweep },
    close: { size: SHRINK },
  });

  // ---- 2. The polished chrome tools (the object), standing on the bench in space.
  for (const tool of TOOLS) {
    fx.mesh({
      name: 'tools',
      geometry: tool.geometry,
      size: tool.size,
      pos: [tool.x * spread, tool.away, 0],
      rot: tool.turn,
      tilt: tool.lean * lean,
      color: tool.lit,
      color2: tool.shade,
      color3: 'core',
      rim: 0.85,
      emissive: 0.08,
      fallback: 'none',
      close: { size: SHRINK },
    });
  }

  // ---- 3. Blue reflection bands tracing each polished tool in space: one ribbon per tool, in front of it.
  const bandFrac = 0.34;
  for (const tool of TOOLS) {
    const x0 = tool.x * spread;
    const s = tool.size;
    const tilt = tool.lean * lean;
    const z = -tool.away + 0.12;
    const yLo = tool.band[0] * s;
    const yHi = tool.band[1] * s;
    const span = yHi - yLo;
    const half = span * bandFrac * 0.5;
    fx.ribbon({
      name: 'sheen',
      color: ['secondary', 'primary', 'core'],
      width: (u) => {
        const f = sweepAt(u, tool.phase);
        return sheen * k * Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(f))), 0.45);
      },
      taper: (s01) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s01))), 0.35),
      path: (s01: number, u: number): [number, number, number] => {
        const f = sweepAt(u, tool.phase);
        const centre = (yLo + half) + (span - 2 * half) * f;
        const y = centre + (s01 - 0.5) * 2 * half;
        const x = x0 + Math.tan(tilt) * y + tool.lat * s;
        return [x, y, z];
      },
      glow: soft ? 0.95 : 0.2,
      close: { size: SHRINK, alpha: SHEEN_CLOSE },
    });
  }

  // ---- 4. Twinkling sparkle glints on the polished faces and edges of each tool, in spatial boxes.
  // Lives [0.5, 1] divide PERIOD = 2 for a seamless stream.
  const glintRate = glints * k * (calm ? 0.5 : 1);
  for (const tool of TOOLS) {
    const rate = glintRate * tool.share;
    if (rate > 0) {
      const x = tool.x * spread;
      const [hw, hh, hd, cy] = tool.volume;
      fx.field({
        name: 'glints',
        sprite: 'flare',
        rate,
        life: [0.5, 1],
        from3d: { shape: 'box', w: hw * 2, h: hh * 2, d: hd * 2, at: [x, cy, -tool.away + 0.10] },
        size: [glintSize * 0.5, glintSize],
        sizeOver: keys([0, 0], [0.34, 1], [1, 0]),
        alphaOver: flat ? undefined : keys([0, 0], [0.28, 1], [1, 0]),
        color: ['core', 'accent', 'primary'],
        glow: flat ? 0 : 1,
        close: { size: SHRINK },
      });
    }
  }

  // ---- 5. Soft blue light thrown by the sheen onto the bench.
  fx.light({
    name: 'floorPool',
    pos: [0, 0.55],
    color: 'primary',
    intensity: (u) => (calm ? 0.7 : 0.5 + 0.7 * poolSweep(u)) * 0.9,
    radius: 2.2,
    close: { alpha: ramp(1, 0.3, ease.in) },
  });

  // ---- 6. Audio: a soft metallic shimmer that runs until stop, with two small sparkles per loop.
  fx.sound('shimmer', { loop: true, volume: calm ? 0.2 : 0.28, pitch: 1.08 });
  fx.sound('sparkle', { at: 0.04, volume: 0.22, pitch: 1.18 });
  fx.sound('sparkle', { at: PERIOD * 0.52, volume: 0.17, pitch: 1.3 });
}

export default defineEffect({
  id: 'light.chrome-tool-sheen',
  title: 'Chrome tool sheen',
  category: 'light',
  use: 'Set a row of polished chrome tools on a workbench where blue reflections sweep along each tool and sparkle on its edges; stop it when the tools are put away.',
  find: {
    en: [
      'blue reflections on chrome tools',
      'chrome tools sheen',
      'polished chrome tools gleaming',
      'blue light on metal tools',
      'reflections tracing polished tools',
      'chrome wrench and screwdriver shine',
      'shiny tool rack display',
    ],
    zh: ['镀铬工具蓝色反光', '铬制工具反光', '抛光金属工具蓝光', '工具上的蓝色倒影', '镀铬扳手反光'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.4,
  center: [0, 0.62],
  extentMax: 1.75,
  kind: 'sweep',
  objects: ['tools'],
  params: {
    passes: { default: 1, min: 1, max: 3, about: 'Reflection sweeps travelling up the tools in each two-second loop.' },
    sheen: { default: 0.22, min: 0.1, max: 0.36, about: 'Width of the travelling reflection band on the tools, in units.' },
    glints: { default: 44, min: 0, max: 80, about: 'Twinkling glints appearing on the polished tools per second; 0 for none.' },
    glintSize: { default: 0.17, min: 0.09, max: 0.24, about: 'Size of the largest sparkle glint on the tools, in units.' },
    spread: { default: 1, min: 0.8, max: 1.25, about: 'How far apart the tools stand across the bench.' },
    pool: { default: 1, min: 0.5, max: 1.5, about: 'Size of the reflected blue pool on the workbench floor.' },
    lean: { default: 0.05, min: 0, max: 0.12, about: 'How far the tools lean off plumb; 0 for upright.' },
  },
  variants: {
    polishedLab: {
      about: 'Bright blue-white reflections with wide sweeps and plenty of sparkles on cool steel.',
      colors: ['#2f9cff', '#14285e', '#9fe6ff', '#f2fbff'],
      params: { sheen: 0.24, glints: 48, glintSize: 0.13, pool: 1.15 },
    },
    cobaltNight: {
      about: 'Deep cobalt and indigo reflections with a few large slow glints and a broad dark pool.',
      colors: ['#3f5fff', '#10163f', '#8fb4ff', '#e8ecff'],
      params: { sheen: 0.26, glints: 14, glintSize: 0.16, pool: 1.35, lean: 0.02 },
    },
    doubleSweep: {
      about: 'Two quick narrow reflection passes per beat with many small twinkles on a compact bench.',
      params: { passes: 2, sheen: 0.14, glints: 60, glintSize: 0.10, pool: 0.85 },
      speed: 1.25,
    },
    compactBench: {
      about: 'A tight little rack of tools with a narrow pool for small workbench spots.',
      params: { spread: 0.82, pool: 0.62, sheen: 0.2, glintSize: 0.14, glints: 36 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
