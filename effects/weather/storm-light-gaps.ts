import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import { skyGap, stormBank, stormPool } from '../../shapes/storm-light-gaps.ts';

type Params = 'coverage' | 'gapSize' | 'beams' | 'slant' | 'spread' | 'pulse' | 'drift' | 'rain' | 'motes';

// Six seconds: a whole number of drawings in both stepped themes (90 at 15 fps toon, 72 at 12 fps pixel),
// and a multiple of the longest particle life (2 s motes, 1 s rain), so the loop closes without a jump.
const PERIOD = 6;
const RELEASE = 1.35;
const UP = Math.PI / 2;

/** Circular gaussian burst on the loop, so a gap opens and closes smoothly across the period seam. */
function pulseAt(u: number, centre: number, width: number): number {
  const raw = Math.abs(u - centre);
  const d = Math.min(raw, 1 - raw);
  const x = d / width;
  return Math.exp(-x * x);
}

/** Smooth 0..1 ramp between two edges (for taper profiles). */
function smooth01(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

interface Gap {
  x: number;
  y: number;
  z: number;
  zLand: number;
  phase: number;
  side: number;
  paint: readonly [Role, Role, Role];
  beamPaint: readonly [Role, Role, Role];
  open: (u: number) => number;
}

/** Shared builder for the normal and reduced-motion plays; `calm` holds the gaps gently open. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { coverage, gapSize, beams, slant, spread, pulse, drift, rain, motes } = fx.p;
  const k = fx.intensity;
  const ks = 0.84 + 0.16 * Math.sqrt(k);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const cov = coverage;
  const wScale = 0.86 + 0.14 * cov;
  const beamCount = Math.max(1, Math.round(beams));
  const phaseA = fx.rand.next();
  const phaseB = (phaseA + 0.37 + 0.24 * fx.rand.next()) % 1;

  // Intermittent opening: four short breaks in the deck per 6 s loop, out of step between the two gaps.
  const rawA = (u: number): number => clamp01(pulseAt(u, 0.16, 0.100) + 0.70 * pulseAt(u, 0.58, 0.085));
  const rawB = (u: number): number => clamp01(pulseAt(u, 0.40, 0.105) + 0.68 * pulseAt(u, 0.84, 0.080));
  const openA = (u: number): number =>
    calm ? 0.50 + 0.14 * Math.sin(TAU * (u + phaseA)) : clamp01(1 - pulse * (1 - rawA(u)));
  const openB = (u: number): number =>
    calm ? 0.50 + 0.14 * Math.sin(TAU * (u + phaseB)) : clamp01(1 - pulse * (1 - rawB(u)));

  // Two gaps in different colours: the left breaks in the main colour, the right in the accent.
  const gapA: Gap = {
    x: -1.15 * cov, y: 2.12, z: 0.40, zLand: 0.55, phase: phaseA, side: 1, open: openA,
    paint: ['core', 'primary', 'accent'], beamPaint: ['core', 'primary', 'accent'],
  };
  const gapB: Gap = {
    x: 1.30 * cov, y: 2.16, z: -0.30, zLand: 0.42, phase: phaseB, side: -1, open: openB,
    paint: ['core', 'accent', 'primary'], beamPaint: ['core', 'accent', 'primary'],
  };
  const gaps: readonly Gap[] = [gapA, gapB];

  // ---- 1. Storm cloud deck: upright ray-marched smoke banks hung in space, arranged with real gaps
  // between them so sunlight shows through the deck in three dimensions. The stormBank fallback draws
  // the same lumpy cloud banks (with their lit gap-facing rims) where volumes are not ray-marched.
  const banks = [
    { x: 0.05 * cov, y: 2.74, z: -1.70, w: 2.05, h: 0.95, side: 0, ph: (phaseA + 0.55) % 1, open: openA, mix: true },
    { x: -2.45 * cov, y: 2.14, z: -0.10, w: 1.45, h: 1.06, side: 1, ph: phaseA, open: openA, mix: false },
    { x: 2.55 * cov, y: 2.18, z: -0.06, w: 1.42, h: 1.03, side: -1, ph: phaseB, open: openB, mix: false },
    { x: 0.02 * cov, y: 2.82, z: 0.18, w: 1.50, h: 0.92, side: 0, ph: (phaseA + 0.31) % 1, open: openB, mix: true },
  ] as const;
  const cloudClose: Closing = { size: keys([0, 1], [0.66, 0]), alpha: keys([0, 1], [0.72, 1], [0.78, 0]) };
  // Storm bodies stay really dark unless the game recolours the clouds, then follow its colours.
  // Declared in the smoke material's law order (dense dark to dispersed lit) so the roles read in order.
  const cloudShade: Role = fx.recoloured('clouds') ? 'secondary' : 'dark';
  const cloudMid: Role = fx.recoloured('clouds') ? 'primary' : 'secondary';
  const cloudHigh: Role = fx.recoloured('clouds') ? 'accent' : 'primary';
  for (const b of banks) {
    fx.volume({
      name: 'clouds', material: 'smoke', fallback: stormBank,
      at: 0, dur: PERIOD, loop: true,
      pos: (u): [number, number, number] => [
        b.x + 0.16 * drift * Math.sin(TAU * u + b.ph * TAU),
        b.y + 0.035 * drift * Math.sin(TAU * u + b.ph * 4.1),
        b.z,
      ],
      size: [b.w * wScale * ks, b.h * wScale * ks] as const,
      thickness: 0.56,
      density: (u) => 0.94 + 0.08 * Math.sin(TAU * (u + b.ph)),
      turbulence: 1.12,
      flow: 0.24 + 0.16 * drift,
      color: cloudShade, color2: cloudMid, color3: cloudHigh, glow: 0,
      p: {
        open: (u) => (b.mix ? Math.max(openA(u), openB(u)) * 0.7 : b.open(u)),
        side: b.side, lump: 1, phase: b.ph, drift,
      },
      close: cloudClose,
    });
  }

  // ---- 2. Light gaps: the ragged bright openings burned through the deck, each with a hot core and
  // radial shafts, placed in space at its own depth so the two openings separate as the view turns.
  const gapClose: Closing = { size: keys([0, 1], [0.62, 0]), p: { open: keys([0, 1], [0.45, 0]) } };
  for (const g of gaps) {
    fx.shape(skyGap, {
      name: 'gaps', at: 0, dur: PERIOD, loop: true,
      pos: [g.x, g.y, g.z],
      size: [1.08 * gapSize * ks, 1.08 * gapSize * ks],
      color: g.paint[0], color2: g.paint[1], color3: g.paint[2],
      glow: soft ? 0.9 : 0,
      p: { open: g.open, rays: 5 + beamCount * 2, phase: g.phase, calm: calm ? 1 : 0 },
      close: gapClose,
    });
  }

  // ---- 3. Sunbeam shafts: real slanted ribbons in space from each gap mouth down to the ground,
  // fanning and leaning with the wind, their width and light breathing with the gap that feeds them.
  const beamW = 0.42 * ks * (0.68 + 0.32 * gapSize);
  // Ribbon vertices carry the layer alpha even when their width shrinks to zero, so end on a zero alpha too.
  const beamClose: Closing = flat ? { size: keys([0, 1], [0.66, 0]), alpha: keys([0, 1], [0.66, 1], [0.70, 0]) }
    : { size: keys([0, 1], [0.78, 0]), alpha: keys([0, 1], [0.72, 0]) };
  for (const g of gaps) {
    const mouthY = g.y - 0.12;
    const drop = mouthY - 0.05;
    const landX = g.x + drop * slant;
    for (let i = 0; i < beamCount; i += 1) {
      const t = (i + 0.5) / beamCount - 0.5;
      const topX = g.x + t * 0.42;
      const topZ = g.z + t * 0.22;
      const botX = landX + t * spread * 1.8;
      const botY = 0.05;
      const botZ = g.zLand + t * 0.30;
      const sway = 0.055 * (0.35 + 0.65 * fx.rand.next()) * (i % 2 === 0 ? 1 : -1);
      fx.ribbon({
        name: 'beams', at: 0, dur: PERIOD, loop: true, segments: 20,
        path: (s): [number, number, number] => {
          const bend = Math.sin(Math.PI * s);
          return [
            topX + (botX - topX) * s + sway * bend,
            mouthY + (botY - mouthY) * s,
            topZ + (botZ - topZ) * s + 0.09 * bend,
          ];
        },
        width: (u) => {
          const o = g.open(u);
          return flat ? beamW * o : beamW * (0.24 + 0.76 * o) * (0.9 + 0.1 * o);
        },
        taper: (s) => (0.50 + 0.50 * s) * (1 - 0.80 * smooth01(0.60, 1.0, s)),
        color: g.beamPaint,
        alpha: flat ? 1 : (u) => Math.pow(g.open(u), 1.4),
        glow: soft ? 0.8 : 0.15,
        close: beamClose,
      });
    }
  }

  // ---- 4. Sunlight pools on the ground beneath each gap, with a bright foot under each shaft.
  // They lie on the floor in three dimensions and read as squashed light patches in the 2D view.
  const poolClose: Closing = { size: keys([0, 1], [0.66, 0]) };
  for (const g of gaps) {
    const landX = g.x + (g.y - 0.12 - 0.05) * slant;
    const halfW = (1.00 + 0.42 * spread) * ks;
    const halfH = 0.62 * ks;
    fx.shape(stormPool, {
      name: 'pools', at: 0, dur: PERIOD, loop: true, space: 'ground',
      pos: [landX, -g.zLand, 0.012],
      size: [halfW, halfH] as const,
      color: g.paint[0], color2: g.paint[1], color3: g.paint[2],
      glow: soft ? 0.65 : 0,
      p: { open: g.open, beams: beamCount, spread, calm: calm ? 1 : 0 },
      close: poolClose,
    });
  }

  // ---- 5. Rain: streaked drops born through a box in three dimensions and pulled down by real gravity,
  // so the game's gravity and wind reach them, catching the light in the open gaps.
  fx.field({
    name: 'rain', sprite: 'spark',
    at: 0, dur: PERIOD, loop: true,
    rate: rain * k,
    life: [0.7, 1.0],
    from3d: { shape: 'box', w: 5.6 * Math.sqrt(cov), h: 1.1, d: 3.0, at: [0, 2.35, 0] },
    dir: -UP + 0.30 * slant, spread: 0.07,
    speed: [0.4, 1.1],
    gravity: 6.0, drag: 0.06,
    size: [0.036 * ks, 0.062 * ks], aspect: [5.5, 9.0],
    rot: 'velocity',
    sizeOver: flat ? keys([0, 0], [0.10, 1], [0.86, 0.94], [1, 0]) : keys([0, 0.18], [0.16, 1], [0.78, 0.86], [1, 0.12]),
    alpha: soft ? 0.8 : 1,
    alphaOver: flat ? 1 : (u) => smooth01(0, 0.14, u) * (1 - smooth01(0.62, 1.0, u) * 0.8),
    color: ['core', 'primary'],
    glow: soft ? 0.5 : 0,
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // ---- 6. Lit rain-motes: fine specks drifting in the storm air and sparkling as they cross the light.
  fx.field({
    name: 'motes', sprite: 'mote',
    at: 0, dur: PERIOD, loop: true,
    rate: motes * k * (calm ? 0.7 : 1),
    life: [1.0, 2.0],
    from3d: { shape: 'box', w: 5.2 * Math.sqrt(cov), h: 2.0, d: 2.6, at: [0, 1.25, 0.15] },
    dir: UP, spread: 1.4,
    speed: [0.06, 0.24],
    gravity: -0.06, drag: 0.5,
    size: soft ? [0.034 * ks, 0.068 * ks] : [0.048 * ks, 0.085 * ks],
    sizeOver: flat ? keys([0, 0], [0.2, 1], [0.8, 0.9], [1, 0]) : keys([0, 0], [0.2, 1], [0.74, 0.84], [1, 0]),
    alpha: soft ? 0.9 : 1,
    alphaOver: flat ? 1 : (u) => smooth01(0, 0.2, u) * (1 - smooth01(0.66, 1.0, u)),
    flow: { strength: 0.16, scale: 0.6, scroll: 0.6, z: 0.08 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0,
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // ---- 7. Light: a pair of lights at the gaps that brightens as each opening burns through the deck.
  for (const g of gaps) {
    fx.light({
      name: 'gaps', at: 0, dur: PERIOD, loop: true,
      pos: [g.x, g.y - 0.2, g.z + 0.2],
      color: 'core',
      intensity: (u) => (0.25 + 1.25 * g.open(u)) * (0.65 + 0.35 * Math.min(2, k)),
      radius: 3.4,
      close: { alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // Low rolling rain ambience, and a soft gust as the storm clears on stop.
  fx.sound('rain', { loop: true, volume: calm ? 0.14 : 0.2, pitch: 0.62 });
  fx.sound('whoosh', { when: 'stop', volume: 0.22, pitch: 0.72 });
}

export default defineEffect({
  id: 'weather.storm-light-gaps',
  title: 'Storm light gaps',
  category: 'weather',
  kind: 'lightcast',
  objects: [],
  use: 'Play it over a rainy outdoor scene when a heavy storm cloud deck hides the sun and intermittently breaks open to let shafts of sunlight fall through to the ground.',
  find: {
    en: ['intermittent light gaps in storm', 'storm light gaps', 'sunbeams through storm clouds', 'light gaps in clouds', 'sunbreak storm', 'crepuscular rays storm', 'broken storm clouds sunlight'],
    zh: ['暴风云隙透光', '乌云透出阳光', '风暴中的光隙', '云缝阳光', '雨后云开见光'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 3.8,
  center: [0, 0.95],
  extentMax: 4.9,
  elemental: true,
  params: {
    coverage: { default: 1.0, min: 0.8, max: 1.25, about: 'How far the storm cloud deck spreads across the sky.' },
    gapSize: { default: 1.0, min: 0.6, max: 1.5, about: 'Size of the bright light openings burned through the cloud deck.' },
    beams: { default: 2, min: 1, max: 3, about: 'Number of sunbeam shafts fanning down from each light gap; rounded to a whole number.' },
    slant: { default: 0.22, min: -0.45, max: 0.6, about: 'Sideways lean of the shafts per unit of drop; negative leans left, 0 falls straight down.' },
    spread: { default: 0.55, min: 0.25, max: 0.95, about: 'How widely the shafts of one gap fan apart as they reach the ground.' },
    pulse: { default: 1.0, min: 0.4, max: 1.6, about: 'How strongly the gaps open and close intermittently; 0.4 keeps them mostly open, 1.6 snaps them fully shut between breaks.' },
    drift: { default: 0.9, min: -1.8, max: 1.8, about: 'How fast the cloud banks drift and billow; negative drifts the other way, 0 holds them still.' },
    rain: { default: 18, min: 4, max: 34, about: 'Rain streaks falling through the storm per second.' },
    motes: { default: 14, min: 3, max: 26, about: 'Lit rain-motes sparkling in the storm air per second.' },
  },
  variants: {
    sunbreak: {
      about: 'A broad warm break in the storm: wide openings, fanning golden shafts and only a light drizzle.',
      colors: ['#ffd95e', '#5b4a8a', '#ff9a3c', '#fff6cf'],
      params: { gapSize: 1.35, beams: 3, spread: 0.82, slant: 0.34, pulse: 0.75, rain: 8, motes: 22, drift: 0.7 },
    },
    downpour: {
      about: 'A heavy driving downpour under a low dark deck, with narrow pale shafts flickering through.',
      colors: ['#8fb4e8', '#26325e', '#c6e0ff', '#f2faff'],
      params: { gapSize: 0.72, beams: 1, spread: 0.3, slant: 0.1, pulse: 1.35, rain: 34, motes: 6, drift: 1.4 },
      parts: { rain: { brightness: 0.9 } },
    },
    dusk: {
      about: 'Low amber shafts leaning far left through a violet evening storm with steady rain.',
      colors: ['#ff9a55', '#5a2e78', '#ffd27a', '#fff0d0'],
      params: { gapSize: 1.1, beams: 2, spread: 0.64, slant: -0.32, pulse: 1.0, rain: 16, motes: 12, drift: -1.1 },
    },
    moonbreak: {
      about: 'Cool silver moonbeams breaking through a quiet midnight storm with sparse glistening rain.',
      colors: ['#a8d8ff', '#24346e', '#d8ecff', '#ffffff'],
      params: { gapSize: 0.88, beams: 2, spread: 0.48, slant: 0.05, pulse: 0.85, rain: 9, motes: 18, drift: 0.5 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
