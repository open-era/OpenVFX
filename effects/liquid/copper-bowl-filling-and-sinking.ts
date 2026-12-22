import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { BOWL_SOLID, bowlFlat, waterFill, waterPool } from '../../shapes/copper-bowl-filling-and-sinking.ts';

type Param =
  | 'bowlSize' | 'poolSpread' | 'fillTime' | 'sinkTime' | 'pourHeight'
  | 'streamWidth' | 'rippleReach' | 'spray' | 'bubbles' | 'sinkTilt';

const DURATION = 3.6;
const FILL_START = 0.1;
const SINK_PAUSE = 0.12;
// The pool shape reaches 0.86 of its quad; the ground ellipse is foreshortened by this share.
const POOL_FIT = 0.86;
const POOL_ASPECT = 0.66;
const FILL_LOW = 0.15;
const FILL_HIGH = 0.72;
const FILL_ASPECT = 0.5;
// Half-width of the flat bowl drawing in the solid's own local units.
const FLAT_W = 1.2;
// Inner wall of the bowl at a height in its local 0..1 units, read from the turned profile less the wall.
const INNER: readonly [number, number][] = [
  [0, 0.25], [0.1, 0.39], [0.26, 0.56], [0.54, 0.73], [0.83, 0.865], [0.97, 0.89], [1, 0.89],
];

function innerRadius(z: number): number {
  if (z <= INNER[0]![0]) return INNER[0]![1];
  for (let i = 1; i < INNER.length; i += 1) {
    const [z1, r1] = INNER[i]!;
    const [z0, r0] = INNER[i - 1]!;
    if (z <= z1) return r0 + (r1 - r0) * ((z - z0) / (z1 - z0));
  }
  return INNER[INNER.length - 1]![1];
}

/** Shared builder for the normal and reduced-motion plays; `calm` softens the splash and the stream's wobble. */
function make(calm: boolean) {
  return (fx: Fx<Param>): void => {
    const {
      bowlSize, poolSpread, fillTime, sinkTime, pourHeight,
      streamWidth, rippleReach, spray, bubbles, sinkTilt,
    } = fx.p as Record<Param, number>;
    const D = DURATION;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const tiltSign = fx.rand.next() < 0.5 ? -1 : 1;
    const yaw0 = fx.rand.range(-0.65, 0.65);
    const streamX = fx.rand.range(-0.12, 0.12);
    const streamZ = fx.rand.range(-0.06, 0.06);

    const tFull = FILL_START + fillTime;
    const tSink = tFull + SINK_PAUSE;
    const tVanish = tSink + sinkTime;
    const shrinkStart = tSink + sinkTime * 0.8;

    // ---- timing helpers, all in seconds
    const fillFrac = (t: number): number => ease.smooth(clamp01((t - FILL_START) / fillTime));
    const fillZ = (t: number): number => FILL_LOW + (FILL_HIGH - FILL_LOW) * fillFrac(t);
    const sinkRaw = (t: number): number => clamp01((t - tSink) / sinkTime);
    const sinkDrop = (t: number): number => ease.inOut(sinkRaw(t));
    const shrinkAt = (t: number): number => 1 - ease.smooth(clamp01((t - shrinkStart) / (tVanish - shrinkStart)));
    const bob = (t: number): number => 0.012 * bowlSize * Math.sin(t * 5.2 + phase) * (calm ? 0.4 : 1);
    const bowlY = (t: number): number => {
      const s = sinkDrop(t);
      const draft = -0.04 * bowlSize * fillFrac(t);
      const sinkDepth = bowlSize * 1.06 + 0.22;
      return (draft + bob(t)) * (1 - s) - sinkDepth * s;
    };
    const bowlScale = (t: number): number => bowlSize * shrinkAt(t);
    const bowlRot = (t: number): number => yaw0 + 0.22 * tiltSign * sinkDrop(t);
    const bowlTilt = (t: number): number => {
      const s = sinkRaw(t);
      const wobble = 0.014 * Math.sin(t * 4.3 + phase) * (1 - s);
      return wobble + sinkTilt * tiltSign * ease.smooth(clamp01((t - tSink) / (sinkTime * 0.72)));
    };
    const fillWorldY = (t: number): number => bowlY(t) + bowlScale(t) * fillZ(t);
    const fillQuad = (t: number): number => bowlScale(t) * innerRadius(fillZ(t)) * 0.97 / 0.94;

    // ---- pool envelope and the near half drawn over the bowl so it slips under the surface
    const poolEnv = (t: number): number =>
      ease.outCubic(clamp01(t / 0.16)) * (1 - ease.smooth(clamp01((t - (D - 0.5)) / 0.5)));
    const poolQuad = (t: number): number => (poolSpread / POOL_FIT) * poolEnv(t);
    const poolSizeX = (u: number): number => poolQuad(u * D);
    const poolSizeY = (u: number): number => poolQuad(u * D) * POOL_ASPECT;
    const swellAt = (t: number): number => {
      const rise = ease.outCubic(clamp01((t - tSink) / 0.26));
      const settle = ease.smooth(clamp01((t - (tSink + 0.34)) / Math.max(0.25, tVanish - tSink - 0.34)));
      return 0.02 + 0.24 * rise * (1 - 0.82 * settle);
    };
    const waveOut = (u: number): number => ease.outCubic(clamp01((u * D - tSink) / 0.95));
    const poolP = {
      reach: POOL_FIT,
      edge: 0.6,
      phase,
      ripple: calm ? 0.5 : 0.85,
      wave: (u: number): number => 0.14 + 0.8 * waveOut(u),
      amp: (u: number): number => (u * D < tSink ? 0 : 0.9 * (1 - waveOut(u)) * (1 - waveOut(u))),
      foam: 0.85,
      split: 10,
      swell: 0,
    };

    // 1. Pool behind the bowl: a shallow ellipse on the floor with ripples and a foam rim.
    fx.shape(waterPool, {
      name: 'water', at: 0, dur: D, space: 'ground', pos: [0, 0, 0.01],
      size: [poolSizeX, poolSizeY], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06, p: poolP,
    });

    // 2. The copper bowl itself: hollow turned solid, bobbing as it fills and slipping down under the pool.
    const flatScale = (u: number): number => bowlSize * shrinkAt(u * tVanish);
    fx.mesh({
      name: 'bowl', at: 0, dur: tVanish, geometry: BOWL_SOLID,
      size: (u: number): number => bowlScale(u * tVanish),
      pos: (u: number): [number, number, number] => [0, 0, bowlY(u * tVanish)],
      rot: (u: number): number => bowlRot(u * tVanish),
      tilt: (u: number): number => bowlTilt(u * tVanish),
      color: 'gold', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.18,
      fallback: {
        shape: bowlFlat,
        spec: {
          at: 0, dur: tVanish,
          pos: (u: number): [number, number] => [0, bowlY(u * tVanish) + 0.5 * flatScale(u)],
          size: [(u: number): number => FLAT_W * flatScale(u), (u: number): number => 0.5 * flatScale(u)],
          rot: (u: number): number => bowlTilt(u * tVanish),
          color: 'gold', color2: 'secondary', color3: 'core',
          p: { w: FLAT_W, phase },
        },
      },
    });

    // 3. The pouring stream: a band of water falling from above into the rising surface in the bowl.
    const streamDur = fillTime;
    const streamEnv = (t: number): number =>
      ease.outCubic(clamp01(t / 0.12)) * (1 - ease.smooth(clamp01((t - (fillTime - 0.16)) / 0.16)));
    fx.ribbon({
      name: 'stream', at: FILL_START, dur: streamDur, segments: 12,
      width: (u: number): number => streamWidth * k * streamEnv(u * streamDur),
      taper: (s: number): number => 0.55 + 0.45 * Math.sin(Math.PI * s),
      alpha: 1,
      color: ['primary', 'core', 'accent'],
      glow: 0.35,
      path: (s: number, u: number): [number, number, number] => {
        const t = FILL_START + u * streamDur;
        const bottomY = fillWorldY(t) + 0.015 * bowlSize;
        const x = streamX * (1 - s) + 0.03 * Math.sin(Math.PI * s * 2 + phase) * s * (calm ? 0.4 : 1);
        const y = pourHeight + (bottomY - pourHeight) * s;
        const z = streamZ * (1 - s) + 0.03 * Math.sin(Math.PI * s);
        return [x, y, z];
      },
    });

    // 4. The water surface inside the bowl, rising with the fill and following the bowl down as it sinks.
    const fillDur = tVanish - FILL_START;
    const tFill = (u: number): number => FILL_START + u * fillDur;
    fx.shape(waterFill, {
      name: 'water', at: FILL_START, dur: fillDur, facing: 'floor',
      pos: (u: number): [number, number, number] => [0, fillWorldY(tFill(u)), 0],
      size: [(u: number): number => fillQuad(tFill(u)), (u: number): number => fillQuad(tFill(u)) * FILL_ASPECT],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.12,
      p: {
        radius: 0.94,
        phase,
        ripple: calm ? 0.45 : 0.8,
        foam: 0.7,
        pulse: (u: number): number => {
          const t = tFill(u);
          if (t >= tFull) return 0;
          const x = ((t - FILL_START) / 0.46) % 1;
          return x < 0 ? x + 1 : x;
        },
        amp: (u: number): number => clamp01((tFull - tFill(u)) / 0.25) * (calm ? 0.6 : 1),
      },
    });

    // 5. The near half of the pool, drawn over the bowl: the bowl slides behind the waterline and the swell heaves up.
    fx.shape(waterPool, {
      name: 'water', at: 0, dur: D, space: 'ground', pos: [0, 0, 0.014],
      size: [poolSizeX, poolSizeY], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
      p: { ...poolP, split: 0, swell: (u: number): number => swellAt(u * D) },
    });

    // 6. Three expanding ripples on the pool as the bowl goes down.
    for (let i = 0; i < 3; i += 1) {
      const at = tSink + i * 0.13;
      const dur = Math.min(1.02, D - at - 0.04);
      // The ring reaches 0.88 of the pool share inside a quad sized for a 0.78 radius, leaving room for its glow.
      const reach = poolSpread * rippleReach * (1 - i * 0.11) * k * (0.88 / 0.78);
      const ringR = (u: number): number => reach * (0.34 + 0.66 * ease.outCubic(u));
      fx.shape(ring, {
        name: 'ripples', at, dur, space: 'ground', pos: [0, 0, 0.02 + i * 0.002],
        size: [ringR, (u: number): number => ringR(u) * POOL_ASPECT],
        color: i === 0 ? 'accent' : i === 1 ? 'core' : 'primary',
        color2: i === 0 ? 'core' : i === 1 ? 'accent' : 'core',
        glow: 0.5,
        p: {
          radius: ramp(0.14, 0.78, ease.outCubic),
          width: (u: number): number => 0.13 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(u))), 0.5),
          bloom: 0.3,
        },
      });
    }

    // 7. Droplets thrown up around the rim as the bowl plunges, in two depth-tilted fans.
    const sprayTotal = Math.max(2, Math.round(spray * fx.intensity * (calm ? 0.6 : 1)));
    for (const tilt of [-0.32, 0.32]) {
      fx.field({
        name: 'spray', at: tSink + (tilt > 0 ? 0 : 0.012), emit: 0.16,
        count: Math.max(1, Math.round(sprayTotal / 2)),
        sprite: 'mote', life: [0.42, 0.78],
        from3d: { shape: 'box', w: 1.5 * bowlSize * k, h: 0.07, d: 1.5 * bowlSize * k, at: [0, 0.07, 0] },
        dir: Math.PI / 2, spread: 1.85, tilt,
        speed: [1.2 * bowlSize * k, 3.2 * bowlSize * k], gravity: 6.4, drag: 0.9, dragZ: 0.9,
        size: [0.055 * bowlSize * k, 0.115 * bowlSize * k],
        sizeOver: keys([0, 0.7], [0.18, 1], [0.72, 0.82], [1, 0]),
        alphaOver: keys([0, 1], [0.7, 1], [1, 0]),
        color: ['core', 'primary', 'accent'], glow: 0.55,
      });
    }

    // 8. Bubbles rising around the sinking bowl on buoyant gravity.
    const bubbleTotal = Math.max(1, Math.round(bubbles * fx.intensity * (calm ? 0.6 : 1)));
    const bubbleEmit = Math.min(sinkTime * 0.55, D - (tSink + 0.05) - 0.9);
    fx.field({
      name: 'bubbles', at: tSink + 0.05, emit: bubbleEmit,
      count: bubbleTotal, sprite: 'mote', life: [0.45, 0.85],
      from3d: { shape: 'box', w: 1.6 * bowlSize * k, h: 0.08, d: 1.6 * bowlSize * k, at: [0, 0.1, 0] },
      dir: Math.PI / 2, spread: 0.7, speed: [0.2, 0.9], gravity: -1.5, drag: 0.75,
      size: [0.05 * bowlSize * k, 0.105 * bowlSize * k],
      sizeOver: keys([0, 0.65], [0.2, 1], [0.8, 0.9], [1, 0]),
      alphaOver: keys([0, 0.65], [0.15, 1], [0.7, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.7,
    });

    if (!calm) fx.feel({ at: tSink, shake: 0.14 });
    fx.sound('water', { at: FILL_START, volume: 0.34, pitch: 1.08 });
    fx.sound('splash', { at: tSink, volume: 0.55, pitch: 0.82 });
    fx.sound('bubble', { at: tSink + 0.16, volume: 0.3, pitch: 0.9 });
  };
}

export default defineEffect({
  id: 'liquid.copper-bowl-filling-and-sinking',
  title: 'Copper bowl filling and sinking',
  category: 'liquid',
  use: 'Play at the centre of a shallow pool when a copper bowl fills with a pouring stream and slips under the surface.',
  find: {
    en: [
      'copper bowl filling and sinking', 'copper bowl sinking in water', 'bowl filling with water then sinking',
      'water pouring into a bowl that sinks', 'copper basin fills and goes under',
    ],
    zh: ['铜碗盛水下沉', '铜碗装满水后沉没', '往铜碗里倒水', '铜盆蓄水沉入水中', '装满水的铜碗沉下去'],
  },
  events: ['water.splash', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.98,
  extentMax: 2.48,
  center: [0, 0.62],
  kind: 'liquid',
  objects: ['bowl'],
  elemental: true,
  params: {
    bowlSize: { default: 0.88, min: 0.65, max: 1.1, about: 'Height and width of the copper bowl in units.' },
    poolSpread: { default: 1.6, min: 1.25, max: 2.0, about: 'Half-width of the pool on the ground.' },
    fillTime: { default: 1.25, min: 0.85, max: 1.5, about: 'Seconds the bowl takes to fill to its rim.' },
    sinkTime: { default: 1.05, min: 0.75, max: 1.35, about: 'Seconds the full bowl takes to slip below the surface.' },
    pourHeight: { default: 2.45, min: 1.8, max: 2.95, about: 'Height of the pouring stream above the pool.' },
    streamWidth: { default: 0.28, min: 0.15, max: 0.4, about: 'Full width of the falling stream in units.' },
    rippleReach: { default: 0.92, min: 0.65, max: 1.05, about: 'Reach of the ripples on the pool as a share of its width.' },
    spray: { default: 30, min: 8, max: 50, about: 'Droplets thrown up as the bowl plunges.' },
    bubbles: { default: 22, min: 6, max: 40, about: 'Bubbles rising around the sinking bowl.' },
    sinkTilt: { default: 0.18, min: 0.04, max: 0.32, about: 'Tilt of the bowl in radians as it slips under.' },
  },
  variants: {
    quickDip: {
      about: 'A small bowl fills in a moment and slips under with a quiet splash and only a few bubbles.',
      params: { bowlSize: 0.68, poolSpread: 1.4, fillTime: 0.85, sinkTime: 0.78, pourHeight: 1.9, streamWidth: 0.18, rippleReach: 0.8, spray: 12, bubbles: 8, sinkTilt: 0.1 },
      speed: 1.08,
    },
    wideBasin: {
      about: 'A broad pool and big slow ripples surround a wide bowl that takes its time to fill and go down.',
      params: { bowlSize: 0.95, poolSpread: 2.0, fillTime: 1.5, sinkTime: 1.35, pourHeight: 2.1, streamWidth: 0.26, rippleReach: 1.05, spray: 18, bubbles: 24, sinkTilt: 0.26 },
      speed: 0.92,
    },
    heavyPlunge: {
      about: 'A big bowl fills fast and plunges with a tall tail of spray and a burst of bubbles.',
      params: { bowlSize: 1.05, poolSpread: 1.9, fillTime: 1.1, sinkTime: 0.75, pourHeight: 2.95, streamWidth: 0.34, rippleReach: 1.02, spray: 48, bubbles: 34, sinkTilt: 0.32 },
      speed: 1.02,
    },
  },
  build: make(false),
  reduced: make(true),
});
