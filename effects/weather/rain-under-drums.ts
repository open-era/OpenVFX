import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rainPuddle } from '../../shapes/rain-under-drums.ts';

type Params = 'beats' | 'count' | 'fallSpeed' | 'dropSize' | 'streak' | 'span' | 'depth' | 'pool' | 'duck' | 'recover' | 'splash';

/** Two seconds: a whole number of drawings in both stepped themes and any whole number of beats from 2 to 6. */
const PERIOD = 2;
/** The first beat lands half a beat into the loop, so the loop seam falls mid-recovery and closes smoothly. */
const BEAT_PHASE = 0.5;
/** Height above the floor where the rain is reborn, in effect units. */
const TOP = 2.8;
/** Travel of a drop from its birth band to just above the puddle. */
const FALL = TOP + 0.16;
/** The puddle plane, the rain's landing line. */
const FLOOR = 0;

interface Env { beats: number; recover: number; low: number }

/** Gain of the rain at beat phase `ph`: 1 between hits, dipping toward `low` right after each drum hit and
 *  recovering over the first `recover` of the beat. */
function duckAt(ph: number, recover: number, low: number): number {
  if (ph >= recover) return 1;
  return low + (1 - low) * ease.outCubic(ph / recover);
}

/** Beat phase 0 at a hit, growing to 1 just before the next hit, from a time in seconds since the effect began. */
function phaseOf(t: number, beats: number): number {
  const x = (t * beats) / PERIOD + BEAT_PHASE;
  return x - Math.floor(x);
}

/** Beat phase of one sprite, from its birth rank and age (both in the layer's beat cycle). */
function spritePhase(p: Particle, beat: number): number {
  const x = (p.i + 0.5) / p.n + p.age / beat;
  return x - Math.floor(x);
}

/** Shared builder for the full-motion and reduced-motion plays; `calm` slows the rain and thins it out. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { beats, count, fallSpeed, dropSize, streak, span, depth, pool, duck, recover, splash } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const nBeats = Math.max(2, Math.round(beats));
  const interval = PERIOD / nBeats;
  const beat = interval;
  const firstBeat = BEAT_PHASE * interval;
  const low = 1 - 0.88 * duck * (calm ? 0.75 : 1);
  const env: Env = { beats: nBeats, recover, low };
  const k = Math.sqrt(fx.intensity);
  const pace = calm ? 0.68 : 1;
  const storm = calm ? 0.55 : 1;
  const zSpread = clamp01(depth / 1.6);

  // ---- 1. Rain: a deep 3D volume of falling streaks, born across the width at the top and spread through depth
  //         by a per-drop z offset (spatial views only; flat views project it onto the plane). Every drop reads the
  //         shared beat phase, so the whole curtain dims and shrinks on each drum hit and recovers between hits,
  //         mirroring the ducked rain bed.
  const rainTime = Math.min(beat * 0.97, FALL / Math.max(0.8, fallSpeed * pace));
  const rainV = FALL / rainTime;
  const rainV0 = 0.3 * rainV;
  const rainG = 2 * (FALL - rainV0 * rainTime) / (rainTime * rainTime);
  const rainAlive = Math.max(1, Math.round(count * fx.intensity * storm));
  const rainSlots = Math.max(1, Math.round((rainAlive * beat) / rainTime));
  fx.sprites({
    name: 'rain', sprite: 'spark',
    at: firstBeat, dur: beat, loop: true,
    count: rainSlots, emit: beat, life: rainTime,
    from: { shape: 'box', at: [0, TOP + 0.06], w: 2 * span, h: 0.14 },
    dir: -Math.PI / 2, spread: 0.06,
    speed: rainV0, gravity: rainG,
    size: [dropSize * 0.8, dropSize * 1.25],
    aspect: [streak * 0.55, streak * 0.95],
    rot: 'velocity',
    color: ['secondary', 'primary', 'accent'],
    alpha: 1,
    alphaOver: keys([0, 0], [0.08, 1], [0.72, 1], [0.94, 0], [1, 0]),
    sizeOver: keys([0, 0.65], [0.1, 1], [1, 1]),
    glow: soft ? 0.42 : 0,
    depthOffset: (p) => (p.r[3] - 0.5) * 2 * depth,
    each(p) {
      const g = duckAt(spritePhase(p, beat), recover, low);
      const zf = clamp01(p.r[3]);
      p.size *= (0.62 + 0.68 * zf) * (0.86 + 0.2 * zSpread) * (0.55 + 0.45 * g);
      p.alpha *= (0.55 + 0.45 * (0.5 + (zf - 0.5) * (0.5 + 0.5 * zSpread))) * (0.25 + 0.75 * g);
    },
    close: { size: keys([0, 1], [0.35, 0.6], [0.8, 0], [1, 0]) },
  });

  // ---- 2. Drips: a few large near droplets falling slowly in front of the curtain through the same beat, each a
  //         bright core-thick streak. The splash crown below keeps its own hit.
  const dripTime = Math.min(beat * 0.97, FALL / Math.max(0.4, fallSpeed * 0.52 * pace));
  const dripV = FALL / dripTime;
  const dripV0 = 0.34 * dripV;
  const dripG = 2 * (FALL - dripV0 * dripTime) / (dripTime * dripTime);
  const dripAlive = Math.max(1, Math.round(count * 0.085 * fx.intensity * storm));
  const dripSlots = Math.max(1, Math.round((dripAlive * beat) / dripTime));
  fx.sprites({
    name: 'drips', sprite: 'spark',
    at: firstBeat, dur: beat, loop: true,
    count: dripSlots, emit: beat, life: dripTime,
    from: { shape: 'box', at: [0, TOP + 0.06], w: span * 1.5, h: 0.14 },
    dir: -Math.PI / 2, spread: 0.04,
    speed: dripV0, gravity: dripG,
    size: [dropSize * 1.7, dropSize * 2.3],
    aspect: [streak * 0.26, streak * 0.44],
    rot: 'velocity',
    color: ['accent', 'core'],
    alpha: 1,
    alphaOver: keys([0, 0], [0.07, 1], [0.7, 1], [0.93, 0], [1, 0]),
    sizeOver: keys([0, 0.68], [0.12, 1], [1, 1]),
    glow: soft ? 0.62 : 0,
    depthOffset: (p) => depth * (0.15 + 0.85 * p.r[3]),
    each(p) {
      const g = duckAt(spritePhase(p, beat), recover, low);
      const zf = clamp01(p.r[3]);
      p.size *= (0.86 + 0.36 * zf) * (0.55 + 0.45 * g);
      p.alpha *= (0.78 + 0.22 * zf) * (0.25 + 0.75 * g);
    },
    close: { size: keys([0, 1], [0.35, 0.6], [0.8, 0], [1, 0]) },
  });

  // ---- 3. Puddle: a wet pool on the floor, its surface contracting as the rain ducks and swelling back between
  //         hits, with small rain-impact rings opening all over it.
  const seed = fx.rand.next();
  fx.shape(rainPuddle, {
    name: 'puddle', space: 'ground', pos: [0, 0], dur: PERIOD, loop: true,
    size: pool,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.16 : 0, alpha: 1,
    p: {
      radius: 0.84,
      gain: (u: number) => duckAt(phaseOf(u * PERIOD, env.beats), recover, low),
      ripple: calm ? 0.55 : 1,
      seed,
    },
    close: { size: keys([0, 1], [0.25, 0.72], [0.85, 0], [1, 0]) },
  });

  // ---- 4. Ripples: twin shock rings across the floor from each drum hit, spreading outward and thinning away
  //         before the next hit, so the beat is read on the water itself.
  for (let i = 0; i < 2; i += 1) {
    fx.shape(ring, {
      name: 'ripples', space: 'ground', pos: [0, 0],
      at: firstBeat + i * interval * 0.17, dur: interval, loop: true,
      size: pool * (1.0 + 0.1 * i),
      color: 'accent', color2: 'core', glow: soft ? 0.55 : 0, alpha: 1,
      p: {
        radius: (u: number) => 0.14 + 0.72 * ease.outCubic(u),
        width: (u: number) => (0.11 - 0.035 * i) * (1 - u) ** 1.3,
        bloom: 1,
      },
      close: { size: keys([0, 1], [0.3, 0.6], [0.82, 0], [1, 0]), p: { width: keys([0, 1], [1, 0]) } },
    });
  }

  // ---- 5. Splashes: on every beat a crown of droplets leaps from the puddle in 3D, climbs under real gravity and
  //         falls back. A zero splash size leaves the crown out.
  const splashCount = Math.max(0, Math.round(15 * splash * fx.intensity * (calm ? 0.45 : 1)));
  const splashPace = (0.55 + 0.45 * splash) * (calm ? 0.72 : 1);
  fx.sprites({
    name: 'splashes', sprite: 'mote',
    at: firstBeat, dur: beat, loop: true,
    count: splashCount, emit: Math.min(0.16, beat * 0.22), life: [0.2, 0.3],
    from: { shape: 'line', from: [-pool * 0.72, FLOOR + 0.07], to: [pool * 0.72, FLOOR + 0.07] },
    dir: Math.PI / 2, spread: 0.95,
    speed: [0.65 * splashPace, 1.85 * splashPace],
    gravity: 9.5 * (calm ? 0.8 : 1), drag: 0.6,
    size: [0.02 * splashPace * k, 0.05 * splashPace * k],
    aspect: [1.3, 2.4],
    rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    alpha: 1,
    alphaOver: keys([0, 0], [0.1, 1], [0.74, 0.85], [1, 0]),
    sizeOver: keys([0, 0.7], [0.14, 1], [1, 1]),
    glow: soft ? 0.55 : 0,
    depthOffset: (p) => (p.r[0] - 0.5) * pool * 1.3,
    close: { size: keys([0, 1], [0.3, 0.6], [0.85, 0], [1, 0]) },
  });

  // ---- Sound: a looping rain ambience under one heavy drum hit per beat. Each heavy hit dips the looping rain
  //      bed, which recovers before the next hit, and a hollow boom gives the drum its body.
  fx.sound('rain', { loop: true, volume: 0.62 });
  const hitVolume = Math.min(1, 0.52 + 0.42 * duck);
  const boomVolume = Math.min(1, 0.26 + 0.26 * duck);
  for (let j = 0; j < nBeats; j += 1) {
    const at = (j + 0.5) * interval;
    fx.sound('heavy', { at, volume: hitVolume * (j === 0 ? 1 : 0.92), pitch: 0.6 + 0.05 * (j % 2) });
    fx.sound('boom', { at, volume: boomVolume, pitch: 0.66 + 0.05 * (nBeats - j) * 0.4 });
  }
}

export default defineEffect({
  id: 'weather.rain-under-drums',
  title: 'Rain under drums',
  category: 'weather',
  use: 'Play over a patch of open ground for a steady rain ambience that ducks under a drum beat: the rain dims on every hit and recovers between them, rippling the puddle below.',
  find: {
    en: ['rain ambience ducking under drums', 'rain audio dips on drum hits', 'rain pulsing to a drum beat', 'rain that ducks on the beat', 'drum synced rain puddle', 'drumbeat under rainfall ambience'],
    zh: ['鼓点下压的雨声', '雨声随鼓点低沉', '雨景跟着鼓点起伏', '鼓点压住雨声', '随鼓点回落的雨'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: PERIOD, release: 0.5,
  extent: 2.5, extentMax: 3.3, center: [0, 1.22],
  kind: 'drops', objects: [], elemental: true,
  params: {
    beats: { default: 4, min: 2, max: 6, about: 'Drum hits in one two-second cycle (120 BPM at 4), rounded to a whole number.' },
    count: { default: 140, min: 50, max: 250, about: 'Rain streaks falling through the volume at once.' },
    fallSpeed: { default: 7.4, min: 4.2, max: 10.5, about: 'Fall speed of the rain in units per second.' },
    dropSize: { default: 0.056, min: 0.035, max: 0.078, about: 'Half-width of a rain streak in effect units.' },
    streak: { default: 7, min: 3.5, max: 10, about: 'Length of each streak in drop widths.' },
    span: { default: 2, min: 1.3, max: 2.8, about: 'Half-width of the falling rain volume in units.' },
    depth: { default: 1, min: 0.4, max: 1.6, about: 'Half-depth of the rain volume in units, how far the curtain reaches toward you.' },
    pool: { default: 1.15, min: 0.65, max: 1.65, about: 'Radius of the puddle and its beat rings on the ground in units.' },
    duck: { default: 0.75, min: 0.3, max: 1, about: 'How deeply the rain dips on each drum hit, in the picture and in the drum volume.' },
    recover: { default: 0.72, min: 0.35, max: 0.95, about: 'Share of each beat the rain takes to recover after a hit.' },
    splash: { default: 1, min: 0, max: 1.8, about: 'Size of the crown of droplets thrown up from the puddle on each hit, 0 for none.' },
  },
  variants: {
    downpour: {
      about: 'A dense, wide blue downpour falls in long fast streaks and ducks deep under four heavy hits.',
      colors: ['#79c7ff', '#2f5fae', '#d6f1ff', '#f2fbff'],
      params: { beats: 4, count: 230, fallSpeed: 9.6, dropSize: 0.064, streak: 9.4, span: 2.6, depth: 1.4, pool: 1.5, duck: 0.95, recover: 0.62, splash: 1.4 },
    },
    drizzle: {
      about: 'A light, pale-green drizzle of small slow drops barely dips under three soft hits.',
      colors: ['#b8f0d0', '#4f8f78', '#f0fff7', '#ffffff'],
      params: { beats: 3, count: 72, fallSpeed: 5.1, dropSize: 0.038, streak: 4.6, span: 1.55, depth: 0.65, pool: 0.85, duck: 0.42, recover: 0.86, splash: 0.55 },
    },
    slowHeartbeat: {
      about: 'Two slow, deep drum hits thump a broad warm puddle while amber rain hangs and recovers slowly under them.',
      colors: ['#ffb45c', '#9a4c1f', '#ffe39a', '#fff8e8'],
      params: { beats: 2, count: 120, fallSpeed: 6.2, dropSize: 0.066, streak: 8, span: 2.2, depth: 1.25, pool: 1.55, duck: 1, recover: 0.95, splash: 1.5 },
      speed: 0.86,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
