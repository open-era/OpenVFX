import { bump, clamp01, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { caveCalciteFloor, guardianHeartSeal, stalagmiteRingArc } from '../../shapes/earth-cave-stalagmite-guardian-rise.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'humPitch' | 'glowDepth' | 'columnCount' | 'ringRadius' | 'spireHeight' | 'humSpread' | 'dust' | 'drips';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
/** Two seconds: exact integer frames at both 12 fps (pixel) and 15 fps (toon), so the loop wraps cleanly. */
const PERIOD = 2;
/** Opening rise from the cavern floor. */
const OPEN = 0.36;
/** Clean settle-and-fade release after stop(). */
const RELEASE = 0.6;
const GONE = 0.78;

/** Smooth resonant swell-then-sink release curve for stop(). */
function closeScale(flat: boolean, start = 0.14, end = GONE): (e: number) => number {
  return (e: number): number => {
    if (e < start) return 1 + 0.04 * ease.out(e / Math.max(start, 0.01));
    const s = 1.04 * (1 - ease.in(clamp01((e - start) / Math.max(end - start, 0.05))));
    if (flat && s < 0.24) return 0;
    return Math.max(0, s);
  };
}

/** Both normal and reduced-motion versions share one builder so every part and parameter stays aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const humCycles = Math.round(fx.p.humPitch);
  const depth = fx.p.glowDepth;
  const colCount = Math.round(fx.p.columnCount);
  const R = fx.p.ringRadius;
  const spireH = fx.p.spireHeight;
  const spread = fx.p.humSpread;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const ry = R * 0.44;
  // Stalagmites sink into the rock floor first (0.08..0.58), then the cave floor slab & seal close cleanly (0.30..0.76).
  const spireShut = closeScale(flat, 0.08, 0.58);
  const floorShut = closeScale(flat, 0.3, 0.76);
  const closeOpts = flat ? { size: floorShut } : { size: floorShut, alpha: keys([0, 1], [0.5, 1], [0.76, 0]) };
  const introAlpha = keys([0, 0.45], [0.22, 1], [1, 1]);
  const shrinkOut = { size: keys([0, 1], [0.38, 0]) };
  const dustPaint = fx.look.backdrop === 'light' ? 'primary' : (['core', 'primary', 'primary'] as const);
  const dripPaint = fx.look.backdrop === 'light' ? 'accent' : (['core', 'accent', 'accent'] as const);

  // Global hum pulse repeating an exact integer `humCycles` times per PERIOD.
  const humWave = (u: number): number => (calm ? 0.55 + 0.2 * pulse(1)(u) : 0.5 + 0.5 * Math.sin(u * TAU * humCycles));
  const floorSeed = fx.rand.next();
  const spireSeed = fx.rand.next();

  // ---- Limestone cave floor slab with glowing radial calcite seams beneath all stalagmite feet.
  const floorRx = R * 1.28;
  const floorRy = floorRx * 0.46;
  fx.shape(caveCalciteFloor, {
    name: 'caveFloor', loop: false, dur: OPEN,
    size: [
      (u) => floorRx * (0.86 + 0.14 * ease.outCubic(u)),
      (u) => floorRy * (0.86 + 0.14 * ease.outCubic(u)),
    ],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0.02,
    alpha: (u) => (u < 1 ? (flat ? 1 : introAlpha(u)) : 0),
    p: { pulse: ramp(0.2, 0.5), depth, seed: floorSeed },
  });
  fx.shape(caveCalciteFloor, {
    name: 'caveFloor', at: OPEN, size: [floorRx, floorRy],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0.02,
    p: { pulse: humWave, depth, seed: floorSeed },
    close: closeOpts,
  });

  // ---- Expanding foreshortened acoustic hum ripples crossing the flat cave floor (`humCycles` per loop).
  const humRx = R * (0.85 + 0.38 * spread);
  const humRy = humRx * 0.44;
  for (let k = 0; k < humCycles; k += 1) {
    const offsetU = k / humCycles;
    const waveU = (u: number): number => (u + offsetU) % 1;
    if (flat) {
      fx.shape(solidRing, {
        name: 'humRings', at: OPEN, size: [humRx, humRy],
        color: k % 2 === 0 ? 'accent' : 'primary', color2: 'primary', glow: 0,
        p: {
          radius: (u) => 0.24 + 0.72 * ease.outCubic(waveU(u)),
          width: (u) => {
            const w = (0.075 + 0.03 * spread) * chunk * (1 - waveU(u));
            return w < 0.026 * chunk ? 0 : w;
          },
        },
        close: closeOpts,
      });
    } else {
      fx.shape(ring, {
        name: 'humRings', at: OPEN, size: [humRx * 1.15, humRy * 1.15],
        color: k % 2 === 0 ? 'accent' : 'primary', color2: 'core', glow: 0.72,
        alpha: (u) => {
          const wu = waveU(u);
          return clamp01(Math.sin(wu * Math.PI) * (0.55 + 0.35 * depth * 0.5) * (1 - 0.3 * wu));
        },
        p: {
          radius: (u) => (0.22 + 0.72 * ease.outCubic(waveU(u))) / 1.15,
          width: (u) => ((0.085 + 0.025 * spread) * (1 - 0.65 * waveU(u))) / 1.15,
        },
        close: closeOpts,
      });
    }
  }

  // ---- Back and front arcs of cave stalagmites (only 2 draw items total even at 13 columns, keeping well under budget).
  const arcQuadW = R * 1.32;
  const arcBottomY = -ry * 1.18;
  const arcTopY = ry + spireH * 1.38;
  const arcCenterY = (arcBottomY + arcTopY) * 0.5;
  const arcQuadH = (arcTopY - arcBottomY) * 0.56;
  const arcParams = {
    count: colCount,
    cycles: humCycles,
    depth,
    rx: R / arcQuadW,
    ry: ry / arcQuadH,
    baseY: -arcCenterY / arcQuadH,
    spireH: spireH / arcQuadH,
    calm: calm ? 1 : 0,
    seed: spireSeed,
  };
  const spireClose = flat
    ? { p: { open: spireShut }, size: (e: number) => (spireShut(e) <= 0 ? 0 : 1) }
    : { p: { open: spireShut }, size: (e: number) => (spireShut(e) <= 0 ? 0 : 1), alpha: keys([0, 1], [0.4, 1], [0.6, 0]) };

  const emitArc = (half: -1 | 1): void => {
    fx.shape(stalagmiteRingArc, {
      name: 'columns', loop: false, dur: OPEN,
      pos: [0, arcCenterY], size: [arcQuadW, arcQuadH],
      color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.36 : 0.04,
      alpha: (u) => (u < 1 ? (flat ? 1 : introAlpha(u)) : 0),
      p: {
        ...arcParams,
        half,
        phase: (u) => (u - 1) * (OPEN / PERIOD),
        open: (u) => 0.22 + 0.78 * ease.outBack(u),
      },
    });
    fx.shape(stalagmiteRingArc, {
      name: 'columns', at: OPEN,
      pos: [0, arcCenterY], size: [arcQuadW, arcQuadH],
      color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.38 : 0.04,
      p: {
        ...arcParams,
        half,
        phase: (u) => u,
        open: 1,
      },
      close: spireClose,
    });
  };
  emitArc(-1);

  // ---- Central subterranean guardian heart seal glowing in the middle of the flat cave floor.
  const sealRx = R * 0.58;
  const sealRy = sealRx * 0.48;
  fx.shape(guardianHeartSeal, {
    name: 'corePulse', loop: false, dur: OPEN,
    size: [
      (u) => sealRx * (0.35 + 0.65 * ease.outBack(u)),
      (u) => sealRy * (0.35 + 0.65 * ease.outBack(u)),
    ],
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.72 : 0.06,
    alpha: (u) => (u < 1 ? (flat ? 1 : introAlpha(u)) : 0),
    p: { pulse: ramp(0.2, 0.5), depth, phase: 0 },
  });
  fx.shape(guardianHeartSeal, {
    name: 'corePulse', at: OPEN, size: [sealRx, sealRy],
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.76 : 0.06,
    p: { pulse: humWave, depth, phase: (u) => (calm ? 0 : u) },
    close: closeOpts,
  });

  // ---- Front arc of cave stalagmites framing the foreground of the sanctuary ring.
  emitArc(1);

  // ---- Pale limestone dust motes lifting gently off the humming columns under buoyant negative gravity.
  if (fx.p.dust > 0) {
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: fx.p.dust * n, life: [0.55, 0.92],
      from: { shape: 'box', w: R * 1.9, h: spireH * 0.7, at: [0, spireH * 0.38] },
      dir: UP, spread: 0.5, speed: [0.28, 0.68], gravity: -1.15, drag: 0.7,
      size: [0.05, 0.09],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.76, 0.82], [1, 0]) : bump(0.32),
      alphaOver: pix ? undefined : fade(0.14, 0.36),
      wobble: calm ? undefined : { amp: 0.09, freq: 1.5 },
      color: dustPaint, glow: 0.92, close: shrinkOut,
    });
    // Gentle stone dust exhale on stop(), finishing cleanly well before RELEASE.
    fx.sprites({
      name: 'dust', when: 'stop', sprite: 'mote', count: Math.max(4, Math.round(fx.p.dust * 0.4 * n)), emit: 0.08,
      life: [0.24, 0.36], from: { shape: 'box', w: R * 1.5, h: 0.5, at: [0, 0.35] },
      dir: UP, spread: 0.9, speed: [0.5, 1.1], gravity: -0.9, drag: 1.4,
      size: [0.05, 0.09], sizeOver: keys([0, 0.6], [0.25, 1], [0.75, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: dustPaint, glow: 0.9,
    });
  }

  // ---- Cave mineral water droplets falling from the cavern roof into the ring under positive gravity.
  if (fx.p.drips > 0) {
    fx.sprites({
      name: 'drips', sprite: 'drop', rate: fx.p.drips * n, life: [0.36, 0.62],
      from: { shape: 'box', w: R * 1.75, h: 0.35, at: [0, spireH * 1.05 + 0.32] },
      dir: DOWN, spread: 0.14, speed: [0.7, 1.4], gravity: 7.4, drag: 0.25,
      size: [0.05, 0.085], aspect: pix ? [1, 1.3] : [1.4, 2.2], rot: pix ? 0 : 'velocity',
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.78, 0.8], [1, 0]) : fall(0.55),
      alphaOver: pix ? undefined : fade(0.1, 0.32),
      color: dripPaint, glow: 0.85, close: shrinkOut,
    });
  }

  // ---- Deep subterranean hall light breathing steadily with the stalagmite hum.
  fx.light({
    name: 'light', loop: false, dur: OPEN, pos: [0, 0.45], color: 'primary',
    intensity: (u) => (u < 1 ? 0.65 * depth * ease.out(u) : 0),
    radius: 2.5 * R + 1,
  });
  fx.light({
    name: 'light', at: OPEN, pos: [0, 0.45], color: 'primary',
    intensity: (u) => (0.42 + 0.48 * humWave(u)) * clamp01(0.5 + 0.4 * depth),
    radius: 2.5 * R + 1,
    close: { alpha: keys([0, 1], [0.14, 1.2], [GONE, 0]) },
  });

  // ---- Low steady underground stone hum looping seamlessly + stone settle on stop().
  fx.sound('portal', { loop: true, volume: 0.36, pitch: 0.62 + 0.12 * humCycles });
  fx.sound('whoosh', { when: 'stop', volume: 0.42, pitch: 0.72 });
  if (!calm) {
    fx.feel({ at: OPEN * 0.65, shake: 0.03 * clamp01(depth * 0.7), zoom: 0.009 });
  }
}

export default defineEffect({
  id: 'earth.cave-stalagmite-guardian-rise',
  title: 'Cave Stalagmite Guardian Rise',
  category: 'earth',
  kind: 'rings',
  objects: ['caveFloor', 'columns'],
  use: 'A ring of fluted cave stalagmites hums around a flat limestone floor: glowing mineral veins rise and sink inside each column in time with the sound while ripples, drifting dust and falling drips wake the guardian.',
  find: {
    en: ['stalagmite', 'cave guardian', 'stone ring', 'calcite pillars', 'cavern hum', 'earth magic', 'subterranean shrine', 'rock columns', 'awakening stone'],
    zh: ['石笋守卫', '洞穴石笋', '方解石柱', '地底共鸣', '石阵苏醒', '土系结界'],
  },
  events: ['world.quake', 'charge.gather'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.15,
  center: [0, 0.42],
  // At ringRadius 2.05, spireHeight 1.75 and humSpread 1.7, the 13 tall columns, wide floor ripples and falling drips stay within 3.8 units.
  extentMax: 3.8,
  elemental: true,
  source: 'cave-stalagmite-guardian-rise/dormant-guardian-column-hum',
  params: {
    humPitch: { default: 2, min: 1, max: 4, about: 'Resonant hum cycles per 2 s loop and audio pitch driving the rising column glow; rounded to a whole number.' },
    glowDepth: { default: 1, min: 0.35, max: 2, about: 'Depth and brightness of the glowing calcite veins rising and sinking inside each stalagmite.' },
    columnCount: { default: 11, min: 5, max: 13, about: 'Number of fluted cave stalagmites standing in the ring around the cave floor; rounded to a whole number.' },
    ringRadius: { default: 1.38, min: 0.85, max: 2.05, about: 'Horizontal radius of the stalagmite guardian ring on the cave floor, in units.' },
    spireHeight: { default: 1.15, min: 0.65, max: 1.75, about: 'Height of the carved calcite stalagmite spires rising around the ring, in units.' },
    humSpread: { default: 1, min: 0.45, max: 1.7, about: 'Outward reach and boldness of the acoustic resonance ripples crossing the limestone floor.' },
    dust: { default: 16, min: 0, max: 36, about: 'Pale limestone dust motes lifting softly off the humming stalagmites per second; 0 for none.' },
    drips: { default: 10, min: 0, max: 26, about: 'Mineral water droplets falling from the cave roof into the ring per second; 0 for none.' },
  },
  variants: {
    calciteSanctuary: {
      about: 'An ancient cavern sanctum: pale ivory-gold calcite veins pulsing slowly through eleven tall basalt columns with drifting dust.',
      colors: ['#ffd970', '#4f4a5c', '#6ce8ff'], speed: 0.8,
      params: { spireHeight: 1.5, glowDepth: 1.45, humPitch: 1, dust: 24 },
    },
    magmaVault: {
      about: 'A volcanic magma-lit grotto: deep obsidian spires pulsing rapidly with molten orange-gold fissures and zero water drips.',
      colors: ['#ff7a29', '#3d1c24', '#ffe159'], speed: 1.3,
      params: { humPitch: 4, glowDepth: 1.85, humSpread: 1.45, drips: 0, dust: 28 },
    },
    floodedGrotto: {
      about: 'A dripping subterranean spring: compact ring of seven short emerald-lit stalagmites ringed by wide ripples and heavy roof drips.',
      colors: ['#5ef2b8', '#244b57', '#78d8ff'],
      params: { columnCount: 7, spireHeight: 0.8, ringRadius: 1.05, drips: 24, dust: 0 },
    },
    awakeningColossus: {
      about: 'A massive awakening stone circle: thirteen towering indigo-and-violet stalagmites spanning a wide cavern floor with bright inner cores.',
      colors: ['#9b7dff', '#2c2859', '#6ef7ff'],
      params: { columnCount: 13, ringRadius: 1.9, spireHeight: 1.65, glowDepth: 1.7, humPitch: 3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
