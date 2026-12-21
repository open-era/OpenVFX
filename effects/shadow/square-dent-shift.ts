import { defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dentGlint, squareDent, squareDentShadow } from '../../shapes/square-dent-shadow-shift.ts';

const PERIOD = 2;
const RELEASE = 0.55;
const DENT_QUAD = 1.22;
const SHADOW_QUAD = 2.06;
const SHADOW_HALF = 0.4976;

type Controls = 'size' | 'depth' | 'bevel' | 'swing' | 'shadow' | 'soft' | 'grit';

/** Shrinks the standing layers cleanly to nothing before the release ends, so flat themes leave no ghost. */
function closeOut(e: number): number {
  return e >= 0.72 ? 0 : 1 - ease.in(e / 0.72);
}

function buildShift(fx: Fx<Controls>, calm: boolean): void {
  const { size, depth, bevel, swing, shadow, soft, grit } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = size * k;
  // Seeded light direction and swing phase: every play starts the sweep from a different side.
  const base = fx.rand.angle();
  const phase = fx.rand.next() * TAU;
  const elevPhase = phase + fx.rand.range(-0.9, 0.9);
  const sweep = swing * (calm ? 0.45 : 1);
  const azimuth = (u: number) => base + sweep * Math.sin(TAU * u + phase);
  // How low the light sits at this moment in the loop: 1 is its longest cast shadow, 0.36 its shortest.
  const reach = (u: number) => 0.68 + 0.32 * Math.cos(TAU * u + elevPhase);
  const lip = 0.12 + 0.14 * bevel;
  const wall = 0.09 + 0.17 * depth;
  const rimHalf = R * (0.82 - lip * 0.45);
  const close = { size: closeOut };

  // ---- 1. The cast shadow the panel throws on the ground, sliding opposite the light.
  fx.shape(squareDentShadow, {
    name: 'shadow', space: 'ground', dur: PERIOD,
    size: R * SHADOW_QUAD,
    color: 'primary', color2: 'secondary', glow: 0,
    close,
    p: {
      size: SHADOW_HALF,
      dx: (u: number) => -Math.cos(azimuth(u)) * (0.16 + 0.56 * shadow * (0.60 + 0.40 * reach(u))) / SHADOW_QUAD,
      dy: (u: number) => -Math.sin(azimuth(u)) * (0.16 + 0.56 * shadow * (0.60 + 0.40 * reach(u))) / SHADOW_QUAD,
      soft,
      dark: 0.35 + 0.6 * shadow,
    },
  });

  // ---- 2. The square dent itself: slab, beveled lip, sloping walls and recessed floor with its sliding shadow.
  fx.shape(squareDent, {
    name: 'dent', space: 'ground', dur: PERIOD,
    size: R * DENT_QUAD,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.32,
    close,
    p: {
      size: 0.82,
      lip,
      wall,
      depth,
      light: (u: number) => azimuth(u),
      cast: (u: number) => shadow * (0.70 + 0.30 * reach(u)),
      feather: soft,
      shine: 0.35 + 0.65 * bevel,
    },
  });

  // ---- 3. A bright glint sliding along the lit edge of the rim, following the light.
  fx.shape(dentGlint, {
    name: 'glint', space: 'ground', dur: PERIOD,
    pos: (u: number): [number, number] => {
      const a = azimuth(u);
      const lx = Math.cos(a);
      const ly = Math.sin(a);
      const m = Math.max(Math.abs(lx), Math.abs(ly), 1e-3);
      return [(lx / m) * rimHalf, (ly / m) * rimHalf];
    },
    size: (u: number) => k * 0.38 * (0.85 + 0.28 * (0.5 + 0.5 * Math.sin(TAU * u + phase))),
    color: 'core', color2: 'accent', glow: 0.85,
    close,
    p: { size: 0.44 },
  });

  // ---- 4. Fine dust shaken out of the dent, lifting in three dimensions and settling again.
  fx.field({
    name: 'grit', space: 'ground', sprite: 'mote',
    rate: Math.max(1, Math.round(grit * fx.intensity)),
    life: [0.5, 1],
    from3d: { shape: 'box', w: R * 1.56, h: R * 1.56, d: 0.05 },
    speed: [0.22, 0.70],
    tilt: 1.12,
    gravityZ: -1.7,
    drag: 0.9,
    size: [0.03, 0.075],
    sizeOver: (u: number) => 0.75 + 0.45 * u,
    alphaOver: fade(0.15, 0.4),
    color: ['core', 'accent', 'primary'],
    glow: 0.55,
  });

  fx.sound('wind', { loop: true, volume: 0.05, pitch: 0.68 });
}

export default defineEffect({
  id: 'shadow.square-dent-shift',
  category: 'shadow',
  title: 'Square dent shadow shift',
  use: 'Place on a flat floor or plate where a square dent sits with a cast shadow that sweeps and changes length as a light passes overhead.',
  find: {
    en: ['square dent shadow shift', 'shifting shadow in a square dent', 'square dented panel moving shadow', 'square recess cast shadow sweeps', 'pressed square dent with shifting shade'],
    zh: ['方形凹痕影子移动', '方形凹陷阴影变化', '方形压痕投射阴影滑动', '方坑影子摆动', '方形凹坑光影偏移'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.0,
  extentMax: 4.2,
  kind: 'shadow',
  objects: [],
  params: {
    size: { default: 1.45, min: 0.9, max: 2.0, about: 'Half-size of the square dented panel in world units.' },
    depth: { default: 0.62, min: 0.3, max: 0.95, about: 'How deeply the square recess is pressed in: wall width, shade and inner shadow length.' },
    bevel: { default: 0.52, min: 0.15, max: 0.95, about: 'Width and brightness of the raised lip and hot rim highlight.' },
    swing: { default: 1.0, min: 0.3, max: 1.55, about: 'Arc in radians the light swings across, sliding the shadow around the square.' },
    shadow: { default: 0.62, min: 0.22, max: 0.95, about: 'Reach and darkness of the inner and ground cast shadows.' },
    soft: { default: 0.5, min: 0.1, max: 1.0, about: 'Feather of the cast shadow edges in soft styles.' },
    grit: { default: 16, min: 5, max: 36, about: 'Dust motes lifting from the dent per second.' },
  },
  variants: {
    dawn: {
      about: 'A warm low golden light slides a long shadow across the dent with extra drifting dust.',
      colors: ['#ffb347', '#6b3a25', '#ffe4a8'],
      params: { shadow: 0.86, swing: 1.3, depth: 0.78, grit: 24 },
      speed: 0.8,
    },
    deepPress: {
      about: 'A big, deep square press with tight shaded walls and a long shadow, without any dust.',
      colors: ['#9fb4c9', '#2c3a58', '#e8f4ff'],
      params: { size: 1.95, depth: 0.92, bevel: 0.88, shadow: 0.9, swing: 0.8 },
      parts: { grit: { off: true } },
    },
    quickGlance: {
      about: 'A small shallow dent where a crisp short shadow snaps across quickly.',
      colors: ['#7ce6ff', '#26406e', '#ffd6f2'],
      params: { size: 1.05, depth: 0.34, bevel: 0.28, shadow: 0.34, swing: 1.5, soft: 0.2, grit: 10 },
      speed: 1.45,
    },
    moonSweep: {
      about: 'A cool blue night dent whose wide, very soft penumbra glides slowly across with thick dust.',
      colors: ['#6d8cff', '#1a2452', '#cfe0ff'],
      params: { depth: 0.7, bevel: 0.35, shadow: 0.72, soft: 1, swing: 1.2, grit: 32 },
      speed: 0.58,
    },
  },
  build: (fx) => buildShift(fx, false),
  reduced: (fx) => buildShift(fx, true),
});
