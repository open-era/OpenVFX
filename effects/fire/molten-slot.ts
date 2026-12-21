import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { hotFume, slotMelt, slotPlate } from '../../shapes/molten-slot.ts';

type Param =
  | 'slotLength' | 'slotWidth' | 'openTime' | 'jag' | 'heat'
  | 'sparks' | 'sparkSpeed' | 'droplets' | 'fumes' | 'glowSpread';

const DURATION = 1.9;

/** Shared builder for the full and reduced-motion versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { slotLength, slotWidth, openTime, jag, heat, sparks, sparkSpeed, droplets, fumes, glowSpread } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const seed = fx.rand.next();

  // The slot lies flat in a metal plate on the floor: half-length L, widest opening Wmax and a torn metal lip of
  // thickness band either side. The quad of both ground shapes holds the ragged lips and the halo.
  const L = slotLength * k;
  const Wmax = slotWidth * k;
  const band = 0.34 * k;
  const halfH = (Wmax * 1.264 + band * 1.38) / 0.96;
  const halfW = L + 0.86 * band + 0.05 * halfH;
  const gapMax = Wmax / halfH;
  const gapClosed = gapMax * 0.07;
  const bandFrac = band / halfH;
  const lenMax = L / halfW;

  // Timing, in seconds: a hot seam rips along the plate, the lips part and widen the slot, the molten metal surges
  // while it holds, then the glow cools, the lips slide shut and the closed seam zips away to nothing.
  const rise = 0.1;
  const openEnd = rise + openTime;
  const closeStart = D * 0.7;
  const closeEnd = D * 0.9;
  const zipStart = D * 0.905;
  const zipEnd = D * 0.98;

  const lenAt = (u: number): number => {
    const t = u * D;
    if (t <= 0.02) return 0;
    if (t < 0.34) return ease.outCubic((t - 0.02) / 0.32);
    if (t < zipStart) return 1;
    return Math.max(0, 1 - ease.inOut((t - zipStart) / (zipEnd - zipStart)));
  };
  const widenAt = (u: number): number => {
    const t = u * D;
    if (t < rise) return 0;
    if (t < openEnd) return ease.inOut((t - rise) / (openEnd - rise));
    if (t < closeStart) return 1;
    if (t < closeEnd) return 1 - ease.inOut((t - closeStart) / (closeEnd - closeStart));
    return 0;
  };
  const heatEnv = keys([0, 0], [0.035, 0.55], [0.15, 1], [0.64, 1], [0.82, 0.34], [0.93, 0.08], [0.985, 0], [1, 0]);
  const gapAt = (u: number): number => gapClosed + (gapMax - gapClosed) * widenAt(u);
  const lenUv = (u: number): number => lenMax * lenAt(u);
  const heatAt = (u: number): number => heatEnv(u) * heat;

  const shapeFade = keys([0, 0], [0.02, 1], [0.9, 1], [0.982, 0], [1, 0]);
  const geom = {
    space: 'ground' as const, dur: D, size: [halfW, halfH] as const, alpha: shapeFade,
    p: { len: lenUv, gap: gapAt, band: bandFrac, jag, heat: heatAt, seed },
  };

  // 1. The soft heat pool thrown onto the floor around the slot, for soft-light themes: drawn first so it sits under
  //    the plate and the glowing metal.
  if (soft) {
    fx.shape(glow, {
      name: 'heat', space: 'ground', dur: D,
      size: [L * 0.72 + 0.55 * glowSpread * k, Wmax * 0.9 + 0.45 * glowSpread * k],
      color: 'secondary', color2: 'primary', glow: 1,
      alpha: keys([0, 0], [0.05, 0.22], [0.17, 0.52], [0.64, 0.46], [0.9, 0], [1, 0]),
      p: { radius: 1, power: 1.7 },
    });
  }

  // 2. The metal plate around the slot: cool steel torn lips that part as the slot widens, warming to a hot sheared rim.
  fx.shape(slotPlate, { ...geom, name: 'plate', color: 'accent', color2: 'secondary', color3: 'primary', glow: 0 });

  // 3. The glowing molten metal revealed in the slot: deep edges, a glowing body and a white-hot core that flows.
  fx.shape(slotMelt, {
    ...geom, name: 'slot', color: 'secondary', color2: 'primary', color3: 'core',
    glow: flat ? 0.15 : 0.55, p: { ...geom.p, bloom: glowSpread },
  });

  // 4. A warm light above the widening slot.
  const glowPeak = keys([0, 0], [0.1, 0.35], [0.3, 1], [0.66, 0.8], [0.9, 0], [1, 0]);
  fx.light({
    name: 'heat', at: 0.04, dur: D - 0.04, color: 'primary',
    radius: 2.6 + 1.5 * glowSpread * k,
    intensity: (u: number): number => 1.9 * heat * k * (calm ? 0.7 : 1) * glowPeak(u),
  });

  // 5. Hot fume rising upright from the slot: a ray-marched volume in 3D hosts, its soft wisp otherwise.
  const f = fumes * k;
  const smokeSize = [Math.max(0, L * 0.30 + 0.36 * f), Math.max(0, 0.26 + 0.40 * f)] as const;
  const fumeAlpha = keys([0, 0], [0.1, 0.5], [0.24, 0.62], [0.72, 0.5], [0.94, 0], [1, 0]);
  fx.volume({
    name: 'fumes', material: 'smoke', fallback: hotFume,
    at: 0.1, dur: D - 0.1,
    pos: (u: number) => [0, 0.28 + 0.9 * ease.outCubic(u)],
    size: [
      (u: number) => smokeSize[0] * (0.52 + 0.62 * ease.outCubic(clamp01(u * 1.4))),
      (u: number) => smokeSize[1] * (0.5 + 0.62 * ease.outCubic(clamp01(u * 1.4))),
    ],
    thickness: 0.8,
    // Flat themes draw the fallback wisp solid: density stays 1 there, so the theme neither dithered nor thinned it.
    density: (u: number) => (flat ? 1 : f * 0.62 * keys([0, 0], [0.12, 1], [0.6, 0.85], [1, 0])(u)),
    turbulence: 0.9, flow: 0.5,
    color: 'secondary', color2: 'primary', color3: 'core',
    alpha: (u: number) => Math.min(1, fumes) * fumeAlpha(u),
    glow: soft ? 0.1 : 0,
    p: { age: (u: number) => clamp01(u * 1.1), drift: 0.3 },
  });

  // 6. Sparks: tiny white-hot flecks flung up and out from the widening slot in 3D, curling and falling.
  const emitW = Math.min(openTime + 0.22, D * 0.42);
  const spd = sparkSpeed * (calm ? 0.6 : 1);
  const sparkCount = Math.round(sparks * fx.intensity * (calm ? 0.5 : 1));
  fx.field({
    name: 'sparks', sprite: 'spark', at: 0.09, emit: emitW,
    count: sparkCount, life: [0.26, 0.56],
    from: { shape: 'box', w: L * 1.5, h: Wmax * 1.1, at: [0, 0.02] },
    from3d: { shape: 'box', w: L * 1.5, h: 0.05, d: Wmax * 2.2 + 0.14, at: [0, 0.04, 0] },
    dir: Math.PI / 2, spread: 0.95,
    speed: [spd * 0.42, spd * 1.05],
    gravity: 6.5, drag: 1.1, tilt: 0.42, dragZ: 1.1,
    flow: { strength: 0.25, scale: 0.6, scroll: 1.6, z: 0.18 },
    size: [0.04 * k, 0.08 * k],
    aspect: [2.4, 4.8], sizeOver: fall(0.35), alphaOver: fall(0.5),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0 : 0.95,
  });

  // 7. Molten droplets: heavier beads of liquid metal splashed up from the slot that arc and fall back.
  const dropCount = Math.round(droplets * fx.intensity * (calm ? 0.45 : 1));
  fx.field({
    name: 'droplets', sprite: 'drop', at: 0.09, emit: emitW + 0.06,
    count: dropCount, life: [0.4, 0.82],
    from: { shape: 'box', w: L * 1.35, h: Wmax * 1.0, at: [0, 0.02] },
    from3d: { shape: 'box', w: L * 1.35, h: 0.05, d: Wmax * 2.0 + 0.12, at: [0, 0.04, 0] },
    dir: Math.PI / 2, spread: 1.05,
    speed: [spd * 0.35, spd * 0.82],
    gravity: 8.0, drag: 0.5, tilt: 0.55, dragZ: 0.6,
    size: [0.07 * k, 0.12 * k], aspect: [1.4, 2.2], rot: 'velocity',
    sizeOver: keys([0, 0.75], [0.14, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0.9], [0.68, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0 : 1,
  });

  if (!calm) {
    fx.feel({ at: 0.08, shake: 0.16 });
    fx.feel({ at: D * 0.7, shake: 0.06 });
  }
  fx.sound('heavy', { at: 0.05, pitch: 0.82, volume: 0.55 });
  fx.sound('hiss', { at: 0.12, pitch: 0.9, volume: 0.42 });
  fx.sound('fire', { at: 0.14, pitch: 0.86, volume: 0.38 });
}

export default defineEffect({
  id: 'fire.molten-slot',
  title: 'Widening molten slot',
  category: 'fire',
  kind: 'glow',
  objects: ['plate'],
  use: 'Play on a metal floor, hull or forge plate where a hot seam splits open into a glowing molten slot and seals again.',
  find: {
    en: ['glowing molten metal slot widening', 'molten slot', 'glowing metal slot opens', 'hot metal slit splits wide', 'molten seam widening', 'lava slot in metal'],
    zh: ['发光熔融金属槽加宽', '熔融金属槽', '金属裂缝发红加宽', '熔融缝隙', '炽热金属裂口'],
  },
  events: ['hit.heavy', 'bullet.impact'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.85,
  center: [0, 0.05],
  elemental: true,
  params: {
    slotLength: { default: 1.45, min: 0.85, max: 2.1, about: 'Half the length of the slot in units: a small vent or a long gash.' },
    slotWidth: { default: 0.42, min: 0.2, max: 0.62, about: 'Half the widest opening of the slot in units: a narrow seam or a broad slot.' },
    openTime: { default: 0.7, min: 0.3, max: 1.05, about: 'Seconds the lips take to slide apart from the hairline seam to full width.' },
    jag: { default: 0.6, min: 0.1, max: 1.2, about: 'How ragged the torn metal lips around the slot are.' },
    heat: { default: 1, min: 0.45, max: 1.6, about: 'How white-hot and bright the molten metal glows; lower cools it to deep amber.' },
    sparks: { default: 44, min: 6, max: 80, about: 'How many bright sparks spray up from the widening slot.' },
    sparkSpeed: { default: 2.7, min: 1.4, max: 4.4, about: 'How fast sparks and molten droplets are thrown from the slot, in units per second.' },
    droplets: { default: 16, min: 4, max: 36, about: 'How many heavy molten droplets splash up and fall back from the slot.' },
    fumes: { default: 1, min: 0, max: 2, about: 'Amount of hot fume rising from the molten slot; 0 for none.' },
    glowSpread: { default: 1, min: 0.5, max: 1.8, about: 'How far the soft heat glow and its pool spread around the slot, as a multiple of the usual size.' },
  },
  variants: {
    heavyForge: {
      about: 'A long heavy forge slot that parts slowly and pours thick molten drops under a thick plume of hot fume.',
      speed: 0.86,
      params: { slotLength: 1.95, slotWidth: 0.58, openTime: 0.92, jag: 0.85, heat: 1.28, sparks: 54, droplets: 28, fumes: 1.7, glowSpread: 1.3 },
    },
    quickVent: {
      about: 'A small narrow vent that snaps open in a burst of bright sparks and seals shut again.',
      scale: 0.7,
      params: { slotLength: 0.95, slotWidth: 0.26, openTime: 0.3, jag: 0.35, sparks: 18, droplets: 6, fumes: 0.45, glowSpread: 0.65 },
    },
    coldTemper: {
      about: 'A cold blue-white tempered slot that glows pale as it opens and throws only a thin spray of bright sparks.',
      colors: ['#5fd8ff', '#244f9f', '#c8f6ff', '#ffffff'],
      speed: 1.2,
      params: { heat: 1.15, sparks: 16, droplets: 5, fumes: 0.5, jag: 0.3, slotWidth: 0.32 },
    },
    thinSeam: {
      about: 'A hairline glowing seam that parts barely at all and spits sparks, with no molten drops or fume.',
      parts: { droplets: { off: true }, fumes: { off: true } },
      params: { slotWidth: 0.2, slotLength: 1.6, openTime: 0.45, jag: 1.1, heat: 1.1, sparks: 40, glowSpread: 0.8 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
