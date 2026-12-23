import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { halidePlate } from '../../shapes/screen-film-grain-boil.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'plateSize'
  | 'clusterSize'
  | 'hatchSpeed'
  | 'crystalCount'
  | 'hatchStrokes'
  | 'boilRate'
  | 'sweepWidth'
  | 'emulsionMotes';

const DURATION = 1.8;
const ASPECT = 1.45;
const UP = Math.PI / 2;

/**
 * Exact intersection of the diagonal exposure line `0.72 * nx + 0.56 * ny = sw` with the inner emulsion plate
 * `[-1, 1] x [-1, 1]`, returning the point at parameter `s` in 0..1 along the clipped chord in world units.
 * Zero corner kinks at any sweep position.
 */
function clippedSweepPoint(sw: number, s: number, innerW: number, innerH: number): Vec2 {
  // Parameterise the line in normalised plate coords: nx(t) = nx0 - 0.56 * t, ny(t) = ny0 + 0.72 * t
  const norm2 = 0.72 * 0.72 + 0.56 * 0.56;
  const nx0 = (sw * 0.72) / norm2;
  const ny0 = (sw * 0.56) / norm2;
  // Interval of t where -1 <= nx0 - 0.56 * t <= 1
  const txMin = (nx0 - 1) / 0.56;
  const txMax = (nx0 + 1) / 0.56;
  // Interval of t where -1 <= ny0 + 0.72 * t <= 1
  const tyMin = (-1 - ny0) / 0.72;
  const tyMax = (1 - ny0) / 0.72;
  const tMin = Math.max(txMin, tyMin);
  const tMax = Math.min(txMax, tyMax);
  if (tMin >= tMax) {
    const cx = Math.max(-1, Math.min(1, nx0));
    const cy = Math.max(-1, Math.min(1, ny0));
    return [cx * innerW, cy * innerH];
  }
  const t = tMin + s * (tMax - tMin);
  return [(nx0 - 0.56 * t) * innerW, (ny0 + 0.72 * t) * innerH];
}

/**
 * Shared builder for normal and reduced-motion plays.
 * In calm (reduced motion), the grain boil steps gently and the diagonal light sweep glides calmly without
 * camera shake, keeping the silver-halide plate, diagonal hatching and all sounds clear.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const W = fx.p.plateSize * k;
  const H = W / ASPECT;
  const quadW = W * 1.18;
  const quadH = H * 1.24;
  const cluster = fx.p.clusterSize;
  const hSpeed = calm ? Math.min(0.9, fx.p.hatchSpeed * 0.7) : fx.p.hatchSpeed;
  const boil = calm ? Math.min(4, fx.p.boilRate * 0.35) : fx.p.boilRate;
  const sweepW = fx.p.sweepWidth;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Exposure sweep timing: starts shortly after the plate opens, sweeps diagonally corner-to-corner at `hatchSpeed`.
  const plateDur = DURATION * 0.94;
  const sweepStart = 0.1;
  const sweepSpan = Math.min(DURATION * 0.72, 0.96 / hSpeed);
  const sweepAtTime = (sec: number): number => {
    const t = Math.max(0, Math.min(1, (sec - sweepStart) / Math.max(sweepSpan, 0.1)));
    return -1.24 + 2.48 * ease.inOut(t);
  };

  // ---- 1. Emulsion plate: magnified glass film-gate showing boiling silver halide crystals clumping into
  // high-contrast diagonal hatched knots as the exposure light sweeps across.
  fx.shape(halidePlate, {
    name: 'emulsionPlate',
    facing: 'upright', pos: [0, 0, -0.04 * W],
    dur: plateDur,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.5 : 0.06,
    alpha: flat ? 1 : keys([0, 0.5], [0.09, 1], [0.8, 0.96], [1, 0]),
    p: {
      sweep: (u) => sweepAtTime(u * plateDur),
      cluster,
      boil,
      sweepW: 0.26 * sweepW,
      aspect: ASPECT,
      open: flat
        ? keys([0, 0.38], [0.1, 1], [0.82, 1], [0.96, 0], [1, 0])
        : keys([0, 0.52], [0.1, 1], [0.84, 1], [1, 0.84]),
      bloom: soft ? 1.0 : 0,
      phase,
    },
  });

  // ---- 2. Light sweep: razor-straight diagonal darkroom enlarger beam clipped analytically to the plate edges.
  // Alpha kept at 1 and ended by width -> 0 for spotless flat/pixel fades.
  const ribbonW = (0.21 + 0.12 * sweepW) * (flat ? Math.sqrt(chunk) : 1) * k;
  const plateInnerW = quadW * 0.8;
  const plateInnerH = quadH * 0.74;
  fx.ribbon({
    name: 'lightSweep',
    at: sweepStart,
    dur: sweepSpan,
    segments: 14,
    path: (s, u) => {
      const sw = sweepAtTime(sweepStart + u * sweepSpan);
      const [x, y] = clippedSweepPoint(sw, s, plateInnerW, plateInnerH);
      return [x, y, 0.016 * W];
    },
    width: keys([0, 0], [0.12, ribbonW], [0.84, ribbonW * 0.92], [0.98, 0], [1, 0]),
    taper: (s) => 0.12 + 0.88 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'],
    alpha: 1,
    glow: soft ? 0.92 : 0.22,
  });

  // ---- 3. Exposure pulse: optical aperture ring flaring gently as the light sweep crosses the centre of the plate.
  const midAt = sweepStart + sweepSpan * 0.45;
  const pulseDur = Math.min(0.42, DURATION - midAt - 0.12);
  const pulseSize = Math.min(W, H) * 1.15;
  if (flat) {
    fx.shape(solidRing, {
      name: 'exposurePulse',
      facing: 'upright', pos: u => [0, 0, W * (0.025 + 0.17 * u)],
      at: midAt,
      dur: pulseDur,
      size: pulseSize,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: keys([0, 0.14 * chunk], [0.24, 0.11 * chunk], [0.92, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'exposurePulse',
      facing: 'upright', pos: u => [0, 0, W * (0.025 + 0.17 * u)],
      at: midAt,
      dur: pulseDur,
      size: pulseSize * 1.15,
      color: 'accent',
      color2: 'core',
      glow: 0.88,
      alpha: keys([0, 0], [0.14, calm ? 0.55 : 0.88], [1, 0]),
      p: {
        radius: ramp(0.24 / 1.15, 0.92 / 1.15, ease.outCubic),
        width: ramp(0.14 / 1.15, 0.03 / 1.15, ease.out),
        bloom: 0.9,
      },
    });
  }

  fx.light({
    name: 'exposurePulse',
    at: sweepStart,
    dur: sweepSpan + 0.15,
    color: 'accent',
    radius: W * 2.6,
    intensity: keys([0, 0.3], [0.48, calm ? 0.9 : 1.45], [1, 0]),
  });

  // ---- 4. Hatch strokes: bold short diagonal strokes popping across the exposed plate as crystals clump.
  if (fx.p.hatchStrokes >= 1) {
    const strokeEmit = Math.min(sweepSpan * 0.85, DURATION * 0.55);
    const strokeLifeMax = Math.min(0.7, DURATION - sweepStart - strokeEmit - 0.08);
    fx.sprites({
      name: 'hatchStrokes',
      depthOffset: p => W * (0.01 + 0.13 * p.r[3] * Math.sin(Math.PI * p.u)),
      sprite: 'spark',
      at: sweepStart + 0.04,
      count: fx.p.hatchStrokes * n,
      emit: strokeEmit,
      life: [strokeLifeMax * 0.55, strokeLifeMax],
      from: { shape: 'box', w: plateInnerW * 1.65, h: plateInnerH * 1.55 },
      dir: -Math.PI / 4,
      spread: 0.28,
      speed: calm ? [0.15, 0.45] : [0.35, 0.95],
      drag: 3.2,
      gravity: -0.75,
      rot: [-Math.PI / 4 - 0.16, -Math.PI / 4 + 0.16],
      size: [0.068 * Math.sqrt(cluster), 0.115 * Math.sqrt(cluster)],
      aspect: [2.2, 3.8],
      sizeOver: pix
        ? keys([0, 0.45], [0.16, 1], [0.7, 0.85], [1, 0])
        : keys([0, 0.35], [0.16, 1], [0.74, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.38),
      color: ['accent', 'accent', 'core'],
      glow: soft ? 0.85 : 0.2,
    });
  }

  // ---- 5. Silver crystals: loose angular silver halide grains shimmering and settling gently under gravity.
  const crysEmit = Math.min(0.65, DURATION * 0.45);
  const crysLifeMax = Math.min(0.82, DURATION - crysEmit - 0.1);
  fx.sprites({
    name: 'silverCrystals',
    depthOffset: p => W * (0.04 + (0.08 + 0.35 * p.r[3]) * Math.sin(Math.PI * p.u)),
    sprite: 'shard',
    at: 0.03,
    count: fx.p.crystalCount * n,
    emit: crysEmit,
    life: [crysLifeMax * 0.55, crysLifeMax],
    from: { shape: 'box', w: plateInnerW * 1.75, h: plateInnerH * 1.6 },
    speed: calm ? [0.2, 0.5] : [0.45, 1.25],
    drag: 2.4,
    gravity: 2.4,
    rot: pix ? 0 : [0, 6.28],
    spin: calm || pix ? 0 : [-2.2, 2.2],
    size: [0.068 * Math.sqrt(cluster), 0.118 * Math.sqrt(cluster)],
    aspect: pix ? [1.0, 1.2] : [1.15, 1.75],
    sizeOver: pix
      ? keys([0, 0.45], [0.18, 1], [0.7, 0.85], [1, 0])
      : keys([0, 0.35], [0.18, 1], [0.74, 0.78], [1, 0]),
    alphaOver: pix ? undefined : fade(0.1, 0.36),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.78 : 0.15,
  });

  // ---- 6. Emulsion motes: fine buoyant silver-bath specks rising softly through the gelatin layer.
  if (fx.p.emulsionMotes >= 1) {
    const moteEmit = Math.min(0.7, DURATION * 0.48);
    const moteLifeMax = Math.min(0.84, DURATION - moteEmit - 0.1);
    fx.sprites({
      name: 'emulsionMotes',
      depthOffset: p => W * (0.04 + 0.28 * p.r[3] * p.u),
      sprite: 'mote',
      at: 0.05,
      count: fx.p.emulsionMotes * n,
      emit: moteEmit,
      life: [moteLifeMax * 0.55, moteLifeMax],
      from: { shape: 'box', w: plateInnerW * 1.7, h: plateInnerH * 1.5 },
      dir: UP,
      spread: 0.9,
      speed: calm ? [0.15, 0.4] : [0.3, 0.78],
      drag: 1.7,
      gravity: -1.55,
      wobble: { amp: calm ? 0.02 : 0.08, freq: 1.5 },
      size: [0.055, 0.098],
      sizeOver: pix
        ? keys([0, 0.45], [0.18, 1], [0.7, 0.85], [1, 0])
        : keys([0, 0.35], [0.18, 1], [0.74, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.36),
      color: ['secondary', 'secondary', 'primary'],
      glow: soft ? 0.75 : 0.15,
    });
  }

  // ---- Feel and sound: mechanical shutter click followed by the light sweep shimmer.
  fx.feel(calm ? { hitstop: 25 } : { shake: 0.09, zoom: 0.012 });
  fx.sound('pop', { volume: 0.46, pitch: 1.22 });
  fx.sound('sweep', { at: sweepStart, volume: 0.65, pitch: 0.95 });
  fx.sound('sparkle', { at: midAt, volume: 0.42, pitch: 1.15 });
}

export default defineEffect({
  id: 'screen.film-grain-boil',
  title: 'Film Grain Boil',
  category: 'screen',
  kind: 'sweep',
  objects: [],
  use: 'A magnified silver-halide emulsion plate boils with loose grains while a diagonal light sweep crosses it, clumping neighbouring crystals into tight hatched knots. Play it on a darkroom reveal, memory flash or cinema snapshot.',
  find: {
    en: ['film grain boil', 'silver halide', 'emulsion plate', 'darkroom sweep', 'cinema grain', 'crosshatch grain', 'photo develop', 'film static'],
    zh: ['胶片颗粒沸腾', '卤化银结晶', '暗房曝光', '胶片噪点', '显影扫光', '颗粒团簇'],
  },
  events: ['checkpoint', 'achievement', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 0],
  // At plateSize 2.25, clusterSize 1.85, and settling crystals/rising motes, reach is 2.66 units.
  extentMax: 2.8,
  elemental: true,
  source: 'film-grain-boil/silver-halide-cluster-hatch',
  params: {
    plateSize: {
      default: 1.5,
      min: 0.85,
      max: 2.25,
      about: 'Half-width of the magnified film emulsion plate in units; 1.5 frames a bold cinema view.',
    },
    clusterSize: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'Scale of the clumped silver halide grain knots, crystal tablets and diagonal hatch spacing.',
    },
    hatchSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How briskly the diagonal exposure light sweep crosses the plate and hatches the crystals into knots.',
    },
    crystalCount: {
      default: 24,
      min: 8,
      max: 48,
      about: 'Number of loose angular silver halide crystals scattered across the emulsion plate.',
    },
    hatchStrokes: {
      default: 24,
      min: 0,
      max: 44,
      about: 'Number of short diagonal hatch strokes popping across the exposed emulsion; 0 for none.',
    },
    boilRate: {
      default: 12,
      min: 4,
      max: 24,
      about: 'Frame-to-frame film grain boil tempo in steps per second as the halide emulsion shimmers.',
    },
    sweepWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'Width of the diagonal darkroom exposure beam sweeping across the silver halide plate.',
    },
    emulsionMotes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of buoyant silver-bath specks drifting upward through the gelatin layer; 0 for none.',
    },
  },
  variants: {
    noirSilver: {
      about: 'A high-contrast 35mm monochrome silver-gelatin print: rapid 18 fps grain boil, dense crystals and crisp ice-blue sweep.',
      colors: ['#dce6f0', '#4a5a6e', '#7ac7ff', '#ffffff'],
      params: { boilRate: 18, clusterSize: 1.3, crystalCount: 38, hatchStrokes: 28 },
    },
    sepiaDarkroom: {
      about: 'A warm amber darkroom safelight plate: slow sweeping beam, coarse vintage grain knots and no rising emulsion motes.',
      colors: ['#e8a64d', '#6e3b19', '#ffdd75', '#fff6db'],
      speed: 0.78,
      params: { hatchSpeed: 0.7, clusterSize: 1.65, sweepWidth: 1.35, emulsionMotes: 0 },
      parts: { emulsionMotes: { off: true } },
    },
    cyanotype: {
      about: 'A brisk Prussian-cyan blueprint exposure: fast wide light sweep, fine high-density diagonal hatching and bright mint glints.',
      colors: ['#38c4ff', '#1b4785', '#7dffd4', '#f0ffff'],
      speed: 1.25,
      params: { hatchSpeed: 1.55, clusterSize: 0.6, hatchStrokes: 36, sweepWidth: 1.45 },
    },
    super8Micro: {
      about: 'A compact crimson-ochre 8mm viewfinder plate: chunky slow grain boil, small frame and no aperture ring pulse.',
      colors: ['#ff6b4a', '#6b2030', '#ffd166', '#fff2db'],
      scale: 0.78,
      params: { plateSize: 1.15, clusterSize: 1.75, boilRate: 8 },
      parts: { exposurePulse: { off: true } },
    },
    squareCrosshatch: {
      about: 'A square graphite-grey frame rapidly filled with crisp diagonal crosshatch strokes and fine hatched knots, without ring flare or motes.',
      colors: ['#96a0ac', '#1f242c', '#c8d2de', '#eef2f6'],
      stretch: [0.72, 1],
      glow: 0.15,
      speed: 1.15,
      params: {
        plateSize: 1.45,
        clusterSize: 0.82,
        hatchSpeed: 1.75,
        crystalCount: 8,
        hatchStrokes: 44,
        boilRate: 5,
        sweepWidth: 0.45,
        emulsionMotes: 0,
      },
      parts: {
        exposurePulse: { off: true },
        emulsionMotes: { off: true },
        silverCrystals: { off: true },
        lightSweep: { off: true },
        hatchStrokes: { size: 0.82, stretch: [0.55, 1.45], rotation: Math.PI / 2, colors: '#d8e0ea' },
      },
    },
    freezingLightStrip: {
      about: 'A cold glacial-ice film grain plate where a slow razor-sharp freezing light strip sweeps across, locking the boiling grain into frosted shards.',
      colors: ['#3c7fa6', '#122a45', '#c2f7ff', '#ffffff'],
      speed: 0.68,
      glow: 1.15,
      params: {
        plateSize: 1.55,
        clusterSize: 0.75,
        hatchSpeed: 0.58,
        crystalCount: 44,
        hatchStrokes: 0,
        boilRate: 5,
        sweepWidth: 0.65,
        emulsionMotes: 24,
      },
      parts: {
        exposurePulse: { off: true },
        hatchStrokes: { off: true },
        lightSweep: { brightness: 1.4 },
      },
    },
    brightSweep: {
      about: 'A bright luminous silver emulsion that lifts and flares as a wide, slow diagonal exposure sweep crosses it, lighting the boiling grain from edge to edge.',
      colors: ['#ecdfc2', '#4f4534', '#ffedb0', '#ffffff'],
      glow: 1.35,
      speed: 0.85,
      params: {
        plateSize: 1.6,
        clusterSize: 1.1,
        hatchSpeed: 0.7,
        crystalCount: 36,
        hatchStrokes: 30,
        boilRate: 14,
        sweepWidth: 1.8,
        emulsionMotes: 24,
      },
      parts: {
        emulsionPlate: { brightness: 1.12 },
        lightSweep: { brightness: 1.55 },
        hatchStrokes: { brightness: 1.2 },
        silverCrystals: { brightness: 1.15 },
      },
    },
    coldBlueGrain: {
      about: 'A plain cold-blue film grain overlay: rapid fine boiling grain and drifting blue crystals on an open plate, with the diagonal sweep, ring flare and hatch strokes switched off.',
      colors: ['#3f93dd', '#081f38', '#6ec2f5', '#eef8ff'],
      params: {
        plateSize: 1.85,
        clusterSize: 0.5,
        hatchSpeed: 1.75,
        crystalCount: 48,
        hatchStrokes: 0,
        boilRate: 24,
        sweepWidth: 1.8,
        emulsionMotes: 24,
      },
      parts: {
        emulsionPlate: { brightness: 1.12 },
        silverCrystals: { brightness: 1.25 },
        emulsionMotes: { brightness: 1.15 },
        lightSweep: { off: true },
        exposurePulse: { off: true },
        hatchStrokes: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
