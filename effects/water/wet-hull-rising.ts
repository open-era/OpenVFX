import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import {
  cabinSolid, foamCollar, hullBeam, hullDeck, hullSolid, railSolid, wakeRings, waterPool,
} from '../../shapes/wet-hull-rising.ts';

const DURATION = 3.4;
const SINK_TIME = 0.62;
const SINK_END = 2.98;
/** The highest point of the hull and deckhouse in local units (the cabin roof). */
const TOP_LOCAL = 0.98;

const smooth = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'water.wet-hull-rising',
  title: 'Wet hull rising from water',
  category: 'water',
  use: 'Place at the waterline where a submerged ship hull heaves up into view, shedding sheets of water and spray as it floats.',
  find: {
    en: ['wet hull rising from water', 'submerged hull surfacing', 'ship hull heaving out of water', 'flooded boat emerging'],
    zh: ['湿船体从水中升起', '船体浮出水面', '沉船船壳破水而出', '湿漉漉的船体升起'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  elemental: true,
  extent: 2.55,
  extentMax: 3.15,
  center: [0, -0.35],
  kind: 'liquid',
  objects: ['hull'],
  params: {
    hullLength: { default: 3.3, min: 2.6, max: 4.4, about: 'Overall length of the hull in effect units.' },
    lift: { default: 0.72, min: 0.45, max: 1, about: 'How high the deck stands above the waterline once the hull has risen.' },
    riseTime: { default: 1.15, min: 0.65, max: 1.8, about: 'Seconds the hull takes to heave up out of the water.' },
    pitch: { default: 0.13, min: 0, max: 0.26, about: 'Radians the bow rears upward as the hull breaks the surface; 0 for a level lift.' },
    spray: { default: 26, min: 10, max: 60, about: 'Droplets flung off the breaking waterline.' },
    runoff: { default: 0.85, min: 0.45, max: 1.3, about: 'Seconds the sheets of water stream off the hull sides.' },
    wake: { default: 2.35, min: 2, max: 3, about: 'Radius the ripples spread across the water surface.' },
    foam: { default: 0.72, min: 0.35, max: 1, about: 'Thickness and brightness of the froth around the waterline.' },
  },
  variants: {
    galleon: {
      about: 'A long, tall ship heaves high with a heavy bow and a broad spray.',
      params: { hullLength: 4.2, lift: 0.92, pitch: 0.2, spray: 46, wake: 2.95, foam: 0.92, riseTime: 1.35, runoff: 1.1 },
    },
    skiff: {
      about: 'A small light boat pops out fast with a quick splash and tight ripples.',
      params: { hullLength: 2.65, lift: 0.52, pitch: 0.22, spray: 14, wake: 2.05, foam: 0.55, riseTime: 0.7, runoff: 0.5 },
    },
    slowSwell: {
      about: 'A slow, calm swell eases the hull up with wide gentle ripples and only a little spray.',
      params: { riseTime: 1.75, pitch: 0.04, wake: 3, foam: 0.45, spray: 10, runoff: 0.5, lift: 0.62 },
      speed: 0.85,
    },
  },
  build(fx) {
    const p = fx.p as Record<'hullLength' | 'lift' | 'riseTime' | 'pitch' | 'spray' | 'runoff' | 'wake' | 'foam', number>;
    const calm = fx.reduced === true;
    const phase = fx.rand.range(0, TAU);
    const S = p.hullLength / 2;
    const lift = p.lift;
    const riseTime = p.riseTime;
    const tUp = 0.1 + riseTime;
    const tDown = SINK_END - SINK_TIME;
    const meanDeck = hullDeck(0) * S;
    const hEnd = lift - meanDeck;
    // At the start and the end the whole hull sits just under the surface: cabin roof 0.1 below the waterline.
    const hStart = -TOP_LOCAL * S - 0.1;
    const travel = hEnd - hStart;
    const bobAmp = (calm ? 0.35 : 1) * 0.06 * (S / 1.65);

    const height = (u: number): number => {
      const t = u * DURATION;
      const up = clamp01((t - 0.1) / riseTime);
      const rise = 1 - Math.pow(1 - up, 3);
      const down = smooth((t - tDown) / SINK_TIME);
      const heave = rise * (1 - down);
      const after = t > tUp ? Math.exp(-2.8 * (t - tUp)) : 0;
      const bob = t > tUp ? bobAmp * Math.sin((t - tUp) * 5.2 + phase) * after : 0;
      return hStart + travel * heave + bob * (1 - down);
    };
    // The bow rears up as it breaks the surface, then levels as the hull floats.
    const tilt = (u: number): number => {
      const q = clamp01((u * DURATION - 0.1) / (riseTime * 1.22));
      return -p.pitch * Math.pow(Math.sin(Math.PI * q), 1.1) * (calm ? 0.3 : 1);
    };
    // Once the hull is fully submerged it shrinks away beneath the surface before the pool closes in.
    const hullSize = (u: number): number => S * Math.max(0, 1 - smooth((u * DURATION - 2.92) / 0.2));
    const poolX = Math.max(p.wake, 1.32 * S + 0.2);
    const farY = 0.42 * p.wake;
    const nearY = Math.max(0.5 * p.wake, 0.9 * S + 0.3);
    const grow = (u: number): number => Math.max(0, 1 - smooth((u * DURATION - 3.02) / 0.32));
    const pool = { footX: S, footY: 0.34 * S, phase, foam: p.foam };

    // 1. The water surface on the ground: the far half behind the hull, and the near half in front for the floor view.
    fx.shape(waterPool, {
      name: 'water', dur: DURATION, space: 'ground',
      size: [u => poolX * grow(u), u => farY * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...pool, near: 0, halfX: poolX, halfY: farY },
    });
    fx.shape(waterPool, {
      name: 'water', dur: DURATION, space: 'ground',
      size: [u => poolX * grow(u), u => nearY * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...pool, near: 1, halfX: poolX, halfY: nearY },
    });

    // 2. The hull solids, lifted together from below the waterline.
    fx.mesh({
      name: 'hull', geometry: hullSolid, dur: DURATION, size: hullSize,
      pos: u => [0, 0, height(u)], tilt,
      color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.85, emissive: 0.18, variation: 0, fallback: 'none',
    });
    fx.mesh({
      name: 'hull', geometry: railSolid, dur: DURATION, size: hullSize,
      pos: u => [0, 0, height(u)], tilt,
      color: 'secondary', color2: 'accent', color3: 'core',
      rim: 0.7, emissive: 0.12, variation: 0, fallback: 'none',
    });
    fx.mesh({
      name: 'hull', geometry: cabinSolid, dur: DURATION, size: hullSize,
      pos: u => [0, 0, height(u)], tilt,
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.66, emissive: 0.1, variation: 0, fallback: 'none',
    });

    // 3. The near half of the water surface as the 2D foreground: over the hull's submerged keel in the flat view,
    //    below the floor in the 3D floor view.
    fx.shape(waterPool, {
      name: 'water', dur: DURATION,
      size: [u => poolX * grow(u), u => nearY * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...pool, near: 1, halfX: poolX, halfY: nearY },
    });

    // 4. Wake rings spreading over the surface: the far halves sit behind the hull, the near halves in front.
    const ringStyle = { name: 'ripples', at: 0.06, dur: 3.16, space: 'ground' as const, size: [p.wake, p.wake * 0.4] as const,
      color: 'primary' as const, color2: 'core' as const, color3: 'secondary' as const, glow: 0 };
    const ringParams = { width: 0.062, span: 1.28, gap: 0.42, start: 0.05, late: 2.36, lateSpan: 0.78, foam: p.foam, phase };
    fx.shape(wakeRings, { ...ringStyle, p: { ...ringParams, near: 0 } });
    fx.shape(wakeRings, { ...ringStyle, p: { ...ringParams, near: 1 } });

    // 5. The froth collar around the hull waterline, at the break and again as it settles under.
    const foamStyle = { name: 'foam', at: 0.05, dur: 3.14, space: 'ground' as const, size: [S * 1.45, S * 0.6] as const,
      color: 'core' as const, color2: 'primary' as const, color3: 'secondary' as const, glow: 0 };
    const foamParams = { width: 0.17, start: 0.02, span: 1.9, late: 2.3, lateSpan: 0.68, inner: 0.66, foam: p.foam, phase };
    fx.shape(foamCollar, { ...foamStyle, p: { ...foamParams, near: 0 } });
    fx.shape(foamCollar, { ...foamStyle, p: { ...foamParams, near: 1 } });

    // 6. Sheets of water streaming off the hull sides and the bow as it heaves clear.
    const runStart = 0.16 + riseTime * 0.44;
    const runDur = p.runoff;
    const veil = (u: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(u))), 0.55);
    const bandW = (u: number): number => Math.max(0, height(u) + meanDeck - 0.08) * veil(u);
    fx.ribbon({
      name: 'runoff', at: runStart, dur: runDur, segments: 18,
      path: (s, u) => {
        const xl = -0.9 + 1.84 * s;
        return [xl * S, 0.04 + 0.5 * bandW(u), hullBeam(xl) * S * 1.04];
      },
      head: 0.97, tail: (u: number) => clamp01(1 - u * 1.9),
      width: (u: number) => bandW(u),
      taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.45),
      color: ['core', 'primary', 'accent'], glow: 0.22,
    });
    fx.ribbon({
      name: 'runoff', at: runStart + 0.08, dur: runDur * 0.92, segments: 14,
      path: (s, u) => {
        const top = Math.max(0.15, height(u) + hullDeck(0.95) * S - 0.02);
        return [S * 0.96 + 0.035 * Math.sin(s * 5 + phase), top + (0.04 - top) * s, 0.06];
      },
      head: (u: number) => clamp01(u * 1.45), tail: 0,
      width: (u: number) => 0.13 * (S / 1.65) * (1 - smooth((u - 0.6) / 0.4)) * Math.min(1, u * 6),
      taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.5) * (0.6 + 0.4 * s),
      color: ['core', 'primary', 'secondary'], glow: 0.24,
    });

    // 7. Droplets flung off the breaking waterline, spread through the scene depth in two spans of hull.
    const sprayAt = 0.16 + riseTime * 0.3;
    const sprayWindow = riseTime * 0.62;
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'spray', sprite: 'drop', at: sprayAt + (side > 0 ? 0 : 0.06), count: 0.5 * p.spray * fx.intensity, emit: sprayWindow,
        from: { shape: 'box', at: [side * 0.48 * S, 0.04], w: p.hullLength * 0.38, h: 0.12 },
        flight: { from3d: { shape: 'sphere', at: [side * 0.48 * S, 0.06, 0], r: 0.36 * S }, tilt: 0.45 },
        dir: Math.PI / 2, spread: 1.3, speed: calm ? [1.0, 2.0] : [1.3, 2.9], gravity: 10.5, drag: 0.55,
        life: [0.28, 0.62], size: [0.05, 0.11], aspect: [1.3, 2.4], rot: 'velocity',
        velocityStretch: 0.18, sizeOver: u => 1 - u * u, color: ['core', 'primary', 'accent'], glow: 0.35,
      });
    }

    // 8. Runoff drips falling from the gunwale once the hull floats.
    fx.sprites({
      name: 'runoff', sprite: 'drop', at: 0.22 + riseTime, count: 18 * fx.intensity, emit: Math.min(1.3, p.runoff * 1.25),
      from: { shape: 'box', at: [0, lift + 0.05], w: p.hullLength * 0.84, h: 0.2 },
      flight: { from3d: { shape: 'sphere', at: [0, lift + 0.12, 0], r: 0.36 * S }, tilt: 0.45 },
      dir: Math.PI / 2, spread: 1.6, speed: [0.2, 0.62], gravity: 10, drag: 0.2,
      life: [0.3, 0.56], size: [0.035, 0.072], aspect: [1.5, 2.6], rot: 'velocity',
      velocityStretch: 0.14, sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'], glow: 0.22,
    });

    fx.sound('splash', { at: 0.16 + riseTime * 0.28, volume: 0.55, pitch: 0.86 });
    fx.sound('water', { at: 0.16 + riseTime * 0.5, volume: 0.6, pitch: 0.76 });
    fx.sound('drip', { at: 0.32 + riseTime, volume: 0.26, pitch: 1.05 });
    fx.feel({ at: 0.16 + riseTime * 0.55, shake: 0.14 });
  },
});
