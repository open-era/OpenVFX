import { defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { aisleBeam, ceilingTube, clamshellShelfRow, plasticSheen } from '../../shapes/ambient-video-store-shelf-aisle.ts';

type Params =
  | 'spineTint'
  | 'rowLength'
  | 'sheenGain'
  | 'tapesPerRow'
  | 'shelfRows'
  | 'tubeFalloff'
  | 'tubeHum'
  | 'dust';

// Two seconds: exact whole frames in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel) so the sustained loop never stutters.
const PERIOD = 2;
const OPEN = 0.3;
const RELEASE = 0.6;
const DOWN = -Math.PI / 2;

/** Clean size close over the release so standing layers retract smoothly to 0 with zero ghosts in flat themes. */
function closeOut(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  const t = Math.min(1, (e - 0.12) / 0.7);
  return 1.04 * (1 - ease.in(t));
}

/** Shared builder for normal and reduced-motion (`calm`) modes so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const rowW = fx.p.rowLength * (0.88 + 0.12 * k);
  const halfW = rowW * 0.52;
  const rows = Math.max(2, Math.min(4, Math.round(fx.p.shelfRows)));
  const tapes = Math.max(5, Math.min(14, Math.round(fx.p.tapesPerRow)));
  const tint = fx.p.spineTint;
  const sheen = fx.p.sheenGain;
  const falloff = fx.p.tubeFalloff;
  const hum = calm ? 0 : fx.p.tubeHum;
  const dustRate = fx.p.dust * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Vertical layout centered around (0, 0): overhead fluorescent tube above `rows` receding clamshell shelf tiers.
  const tierPitch = 0.56;
  const tierH = 0.25;
  const stackCenterY = -0.18;
  const topShelfY = stackCenterY + ((rows - 1) * tierPitch) * 0.5;
  const botShelfY = stackCenterY - ((rows - 1) * tierPitch) * 0.5;
  const tubeY = topShelfY + 0.52;
  const beamCenterY = (tubeY + botShelfY) * 0.5;
  const beamHalfH = Math.max(0.72, (tubeY - botShelfY) * 0.54);

  const flatClose = { size: (e: number) => (closeOut(e) < 0.24 ? 0 : closeOut(e)) };
  const shapeClose = flat ? flatClose : { size: closeOut };
  const shrinkParticles = { size: keys([0, 1], [0.35, 0]) };
  const humBreath = pulse(2);

  // ---- 1. Opening (`loop: false`, dur OPEN): fluorescent tube stutters on and illuminates the clamshell aisle smoothly to OPEN.
  const openScale = (u: number): number => 0.65 + 0.35 * (calm ? ease.out(u) : ease.outCubic(u));
  const tubeStutter = calm ? keys([0, 0.55], [1, 1]) : keys([0, 0.45], [0.22, 0.95], [0.4, 0.5], [0.62, 1], [1, 1]);
  const openAlphaFn = keys([0, 0.58], [0.28, 1]);
  const openAlpha = flat ? 1 : openAlphaFn;

  fx.shape(aisleBeam, {
    name: 'haze',
    loop: false,
    dur: OPEN,
    pos: [0, beamCenterY],
    size: [(u) => halfW * 0.96 * openScale(u), (u) => beamHalfH * openScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : (u) => 0.8 * tubeStutter(u),
    glow: 0.72,
    p: { spread: 0.86, hum, falloff, bloom: 0.85 },
  });

  for (let r = 0; r < rows; r += 1) {
    const sy = topShelfY - r * tierPitch;
    const depthFrac = rows <= 1 ? 0 : r / (rows - 1);
    const tierScale = 1 - 0.12 * depthFrac;
    const tierBright = Math.max(0.32, 1 - falloff * 0.62 * depthFrac);
    fx.shape(clamshellShelfRow, {
      name: 'shelves',
      loop: false,
      dur: OPEN,
      pos: [0, sy],
      size: [(u) => halfW * tierScale * openScale(u), (u) => tierH * openScale(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: flat ? 1 : (u) => openAlphaFn(u) * (0.45 + 0.55 * tierBright),
      glow: 0.55 * tierBright,
      p: {
        fillX: flat ? 0.9 * (0.68 + 0.32 * tierBright) : 0.9,
        tapes,
        tint,
        sheen: sheen * tierBright,
        falloff,
        tierSeed: 0.17 + r * 0.23,
        bloom: 0.75 * tierBright,
      },
    });
  }

  fx.shape(ceilingTube, {
    name: 'tube',
    loop: false,
    dur: OPEN,
    pos: [0, tubeY],
    size: [(u) => halfW * 0.88 * openScale(u), (u) => 0.2 * openScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: openAlpha,
    glow: 0.92,
    p: { fillX: 0.88, hum, flicker: tubeStutter, bloom: 1 },
  });

  // ---- 2. Standing Sustained Loop (`at: OPEN`): humming tube, overhead light curtain, receding tape shelves, sheen, dust motes.

  // Overhead aisle light curtain / flat ceiling shafts dropping over the shelves.
  fx.shape(aisleBeam, {
    name: 'haze',
    at: OPEN,
    pos: [0, beamCenterY],
    size: [halfW * 0.96, beamHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : (u) => 0.72 + 0.22 * hum * humBreath(u),
    glow: 0.72,
    p: { spread: (u) => 0.8 + 0.1 * hum * humBreath(u), hum, falloff, bloom: 0.88 },
    close: shapeClose,
  });

  // Soft-theme overhead fluorescent glow wash right under the tube.
  if (soft) {
    fx.shape(glow, {
      name: 'tube',
      at: OPEN,
      pos: [0, tubeY - 0.12],
      size: [halfW * 1.15, 0.72],
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.36 + 0.14 * hum * humBreath(u),
      p: { radius: 1, power: 2.0 },
      close: { size: closeOut, alpha: keys([0, 1], [0.75, 0]) },
    });
  }

  // Receding rows of VHS clamshell tape spines, with light falling off row by row toward the back wall.
  for (let r = 0; r < rows; r += 1) {
    const sy = topShelfY - r * tierPitch;
    const depthFrac = rows <= 1 ? 0 : r / (rows - 1);
    // Perspective depth: further/back rows sit slightly narrower and fall into softer shadow.
    const tierScale = 1 - 0.12 * depthFrac;
    const tierBright = Math.max(0.32, 1 - falloff * 0.62 * depthFrac);
    fx.shape(clamshellShelfRow, {
      name: 'shelves',
      at: OPEN,
      pos: [0, sy],
      size: [halfW * tierScale, tierH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: flat ? 1 : 0.45 + 0.55 * tierBright,
      glow: 0.55 * tierBright,
      p: {
        fillX: flat ? 0.9 * (0.68 + 0.32 * tierBright) : 0.9,
        tapes,
        tint,
        sheen: sheen * tierBright,
        falloff,
        tierSeed: 0.17 + r * 0.23,
        bloom: 0.8 * tierBright,
      },
      close: shapeClose,
    });
  }

  // Sweeping glossy plastic sheen catching the ceiling tube across the tape spines (masked to shelf rows).
  fx.shape(plasticSheen, {
    name: 'sheen',
    at: OPEN,
    pos: [0, stackCenterY],
    size: [halfW * 0.92, Math.max(0.46, (rows * tierPitch) * 0.5)],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: flat ? 1 : 0.25 + 0.42 * (Math.min(1.5, sheen) / 1.5),
    glow: 0.85 * Math.min(1.3, sheen),
    p: {
      sweep: calm ? 0.35 : (u) => u,
      width: (flat ? 0.11 * Math.sqrt(chunk) : 0.13) * (0.55 + 0.45 * sheen),
      gain: sheen,
      rows,
      bloom: 0.85,
    },
    close: flat ? flatClose : { size: closeOut, alpha: keys([0, 1], [0.72, 0]) },
  });

  // Overhead ceiling fluorescent tube fixture, humming subtly in place.
  fx.shape(ceilingTube, {
    name: 'tube',
    at: OPEN,
    pos: [0, tubeY],
    size: [halfW * 0.88, 0.2],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.92,
    p: {
      fillX: 0.88,
      hum,
      flicker: (u) => 0.82 + 0.18 * (1 - hum * 0.5 + hum * 0.5 * humBreath(u)),
      bloom: 1,
    },
    close: shapeClose,
  });

  // Drifting shop-air dust motes catching the fluorescent tube beam (real gravity for forces-kept & floor-kept; max life 1 s divides 2 s).
  if (dustRate > 0) {
    const dustSize = pix ? keys([0, 0.5], [0.15, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.35], [0.2, 1], [0.78, 0.8], [1, 0.15]);
    fx.sprites({
      name: 'motes',
      at: OPEN,
      sprite: 'mote',
      rate: dustRate,
      life: [0.65, 1.0],
      from: { shape: 'box', w: rowW * 0.88, h: beamHalfH * 1.4, at: [0, beamCenterY + 0.08] },
      dir: DOWN,
      spread: 1.6,
      speed: calm ? [0.1, 0.24] : [0.2, 0.48],
      gravity: 1.8,
      drag: 1.7,
      size: [0.05, 0.088],
      sizeOver: dustSize,
      alphaOver: pix ? undefined : fade(0.18, 0.35),
      wobble: calm ? undefined : { amp: 0.06, freq: 1.1 },
      color: ['core', 'accent', 'secondary'],
      glow: 0.82,
      close: shrinkParticles,
    });
  }

  // Overhead tube light + subtle shelf bounce light.
  fx.light({
    name: 'tube',
    at: OPEN,
    pos: [0, tubeY],
    color: 'primary',
    intensity: (u) => 1.05 + 0.2 * hum * humBreath(u),
    radius: rowW * 1.75,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });
  fx.light({
    name: 'shelves',
    at: OPEN,
    pos: [0, stackCenterY],
    color: 'accent',
    intensity: 0.45 * (1.1 - 0.4 * falloff),
    radius: rowW * 1.4,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- 3. Closing (`when: 'stop'`): closing-time tube click-off spark.
  fx.sound('pop', { pitch: 1.12, volume: 0.4 });
  fx.sound('pop', { when: 'stop', pitch: 0.72, volume: 0.35 });
}

export default defineEffect({
  id: 'ambient.video-store-shelf-aisle',
  title: 'Video Store Shelf Aisle',
  category: 'ambient',
  kind: 'fog',
  objects: ['shelves', 'tube'],
  use: 'An atmospheric neighbourhood tape-rental aisle: rows of brightly coloured VHS clamshell spines stand beneath a humming fluorescent ceiling tube, falling into soft shadow toward the back shelves until stopped.',
  source: 'video-store-shelf-aisle/clamshell-spine-row',
  find: {
    en: ['video store', 'shelf aisle', 'tape boxes', 'clamshell', 'vhs', 'fluorescent tube', 'rental shop', 'retro aisle', 'bookcase'],
    zh: ['录像带店', '货架走道', '录像带盒', '日光灯管', '复古音像店', '书架光影'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 1.85,
  // At max rowLength=3.6, shelfRows=4, dust=36: shelves & tube reach x=±2.15, tube top +1.52, bottom dust -1.9.
  extentMax: 2.55,
  elemental: true,
  params: {
    spineTint: { default: 0.72, min: 0.2, max: 1.0, about: 'Colour contrast and vibrancy printed across the alternating rental tape spines.' },
    rowLength: { default: 2.5, min: 1.5, max: 3.6, about: 'Horizontal width of the clamshell tape shelf rows and overhead tube, in units.' },
    sheenGain: { default: 0.85, min: 0.25, max: 1.6, about: 'Strength and width of the glossy plastic sheen catching the ceiling tube on the tape boxes.' },
    tapesPerRow: { default: 9, min: 5, max: 14, about: 'Number of VHS clamshell boxes standing side by side on each shelf; rounded to a whole number.' },
    shelfRows: { default: 3, min: 2, max: 4, about: 'Number of shelf tiers stepping into shadow beneath the ceiling tube; rounded to a whole number.' },
    tubeFalloff: { default: 0.65, min: 0.25, max: 1.0, about: 'How strongly the ceiling tube light falls off toward the back shelves and far ends.' },
    tubeHum: { default: 0.55, min: 0, max: 1.0, about: 'Fluorescent ballast shimmer in the ceiling tube and light beam; 0 holds it steady.' },
    dust: { default: 14, min: 0, max: 36, about: 'Shop-air dust motes drifting slowly through the ceiling light per second; 0 for none.' },
  },
  variants: {
    lateNight: {
      about: 'A quiet late-night aisle: deep cool cyan-violet fluorescent glow, steep shadow falloff and slow drifting dust.',
      colors: ['#38bdf8', '#312e81', '#f472b6'],
      params: { tubeFalloff: 0.95, sheenGain: 1.2, shelfRows: 4, dust: 24, tubeHum: 0.85 },
    },
    newReleases: {
      about: 'A bright front-of-shop new-release wall: vivid warm gold-coral spines, strong plastic sheen and wide rows.',
      colors: ['#fb923c', '#7c2d12', '#fde047'],
      params: { rowLength: 3.3, spineTint: 1.0, sheenGain: 1.45, tubeFalloff: 0.3, tapesPerRow: 12 },
    },
    horrorCorner: {
      about: 'A dim back-corner horror rack: flickering crimson-emerald tube hum, heavy shadows and narrow tight shelves.',
      colors: ['#ef4444', '#14532d', '#a3e635'],
      params: { rowLength: 1.85, tubeFalloff: 1.0, tubeHum: 1.0, shelfRows: 3, dust: 30 },
    },
    closingDim: {
      about: 'A shutting-down aisle with the light haze and dust switched off, leaving only the humming tube and muted spines.',
      params: { spineTint: 0.3, sheenGain: 0.4, tubeFalloff: 0.85, dust: 0 },
      parts: { haze: { off: true } },
    },
    retroArcade: {
      about: 'A saturated 1980s neon rental aisle: hot magenta-cyan tape spines packed fourteen wide with brisk overhead shimmer.',
      colors: ['#ec4899', '#1d4ed8', '#22d3ee'],
      speed: 1.3,
      params: { tapesPerRow: 14, spineTint: 1.0, sheenGain: 1.35, rowLength: 3.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
