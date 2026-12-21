import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { iceChunk, slushFront, slushPool } from '../../shapes/rock-sinks-into-slush.ts';

type Param = 'poolSpread' | 'rockSize' | 'sinkTime' | 'swell' | 'ripple' | 'clods' | 'spray' | 'mist';

const DURATION = 3.2;
const CONTACT = 0.05;
const LEAVE_START = DURATION - 0.65;
const LEAVE_SPAN = 0.55;
const GULP_AT = 0.82;

export default defineEffect({
  id: 'ice.rock-sinks-into-slush',
  title: 'Ice rock sinks into slush',
  category: 'ice',
  use: 'Place at the centre of a slush puddle when a solid chunk of ice-laden rock gives way and sinks straight into the slurry.',
  find: {
    en: ['ice rock sinks into slush', 'solid ice chunk sinking', 'frozen boulder sinks in slurry', 'ice block swallowed by slush', 'sinking ice rock'],
    zh: ['冰块沉入雪泥', '冰岩下沉', '冰块陷入雪泥', '冰石被雪泥吞没'],
  },
  events: ['hit.heavy', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.1,
  center: [0, 0.1],
  kind: 'liquid',
  objects: ['rock'],
  elemental: true,
  params: {
    poolSpread: { default: 1.55, min: 1.15, max: 2.0, about: 'Half-width of the patch of slush.' },
    rockSize: { default: 0.78, min: 0.56, max: 1.0, about: 'Half-size of the solid chunk of ice.' },
    sinkTime: { default: 1.5, min: 1.0, max: 2.0, about: 'Seconds for the chunk to sink beneath the slush.' },
    swell: { default: 0.6, min: 0.2, max: 1.0, about: 'How high the displaced slush heaves up around the chunk.' },
    ripple: { default: 0.72, min: 0.45, max: 0.95, about: 'How far the ripple crests travel across the slush.' },
    clods: { default: 14, min: 5, max: 24, about: 'Number of slush clods thrown out by the sink.' },
    spray: { default: 260, min: 60, max: 520, about: 'Number of slush grains flung up in the spray.' },
    mist: { default: 0.6, min: 0, max: 1, about: 'How much cold mist hangs over the slush; 0 for none.' },
  },
  variants: {
    deepPlunge: {
      about: 'A heavy, faster plunge drives a big ice chunk into a broad pool with a tall slush swell and a burst of clods.',
      colors: ['#8fdcf5', '#2c4d68', '#f4fbff', '#ffffff'],
      params: { poolSpread: 1.85, rockSize: 0.95, sinkTime: 1.1, swell: 0.85, clods: 21, spray: 440, mist: 0.7 },
      speed: 0.94,
    },
    slowCreep: {
      about: 'A small chunk oozes slowly down into a narrow patch with low ripples and only a thin wisp of mist.',
      colors: ['#c7d9e8', '#516b82', '#eef6ff', '#ffffff'],
      params: { poolSpread: 1.25, rockSize: 0.6, sinkTime: 2.0, swell: 0.26, ripple: 0.5, clods: 6, spray: 100, mist: 0.25 },
      speed: 1.05,
    },
    slushGulp: {
      about: 'A quick gulp swallows a mid-sized chunk under a murky frothy pool with strong ripples and no mist.',
      colors: ['#9ed8c8', '#2f5158', '#e6f7ef', '#ffffff'],
      params: { poolSpread: 1.35, rockSize: 0.74, sinkTime: 1.0, swell: 0.9, ripple: 0.92, clods: 9, spray: 170, mist: 0 },
      speed: 1.08,
    },
  },
  build(fx) {
    const { poolSpread, rockSize, sinkTime, swell, ripple, clods, spray, mist } = fx.p as Record<Param, number>;
    const K = Math.sqrt(fx.intensity);
    const poolR = poolSpread * K;
    const poolD = poolR * 0.62;
    const rockR = rockSize * K;
    const rockHalf = 0.82 * rockR;
    const seed = fx.rand.range(0.6, 9.4);
    const lean = fx.rand.range(-0.16, 0.16);
    const spinDir = fx.rand.next() < 0.5 ? -1 : 1;

    const tg = CONTACT + sinkTime * GULP_AT;
    const lift1 = 3.6 * K;
    const lift2 = 4.0 * K;

    const leave = (u: number) => 1 - ease.smooth(clamp01((u * DURATION - LEAVE_START) / LEAVE_SPAN));
    const sink = (u: number) => ease.smooth(clamp01((u * DURATION - CONTACT) / sinkTime));
    const cy0 = 0.32 * rockHalf;
    const cyEnd = -(1.9 * rockHalf + 0.20 * K);
    const rockY = (u: number) => cy0 + (cyEnd - cy0) * sink(u);
    const rockRot = (u: number) => {
      const s = sink(u);
      return lean * (1 - 0.4 * s) + spinDir * 0.09 * Math.sin(Math.PI * s) - spinDir * 0.04 * s;
    };
    const riseAt = (u: number) => {
      const s = sink(u);
      const up = ease.inOut(clamp01((s - 0.5) / 0.4));
      const down = ease.smooth(clamp01((u * DURATION - (tg + 0.15)) / 0.95));
      return swell * up * (1 - 0.58 * down);
    };
    const moundAt = (u: number) => {
      const s = sink(u);
      const up = ease.smooth(clamp01((s - 0.68) / 0.3));
      const down = ease.smooth(clamp01((u * DURATION - (tg + 0.55)) / 0.9));
      return up * (1 - 0.42 * down);
    };
    const openAt = (u: number) => 0.88 * (1 - ease.smooth(clamp01((sink(u) - 0.25) / 0.65)));
    const lipAt = (u: number) => {
      const up = ease.out(clamp01(sink(u) / 0.3));
      const down = ease.smooth(clamp01((u * DURATION - tg) / 0.95));
      return 0.3 + 0.7 * up * (1 - 0.45 * down);
    };
    const wave1raw = (u: number) => clamp01((u * DURATION - CONTACT) / (0.6 * sinkTime + 0.3));
    const wave2raw = (u: number) => clamp01((u * DURATION - tg) / 0.85);
    const waveAt = (raw: number) => ripple * ease.out(raw);
    const ampAt = (raw: number) => (1 - raw) * (1 - raw);
    // The slush surface line at the chunk's centre, shared by the front lip and the rock's waterline clip.
    const rippleY0 = 0.035 * Math.sin(seed * 2.0) + 0.022 * Math.sin(-seed);
    const liftScale = 0.34 + 0.10 * Math.sin(seed * 3.0);
    const lip0At = (u: number) => -0.15 + riseAt(u) * liftScale + moundAt(u) * 0.5 + rippleY0;
    const rockCut = (u: number) => (lip0At(u) * poolD - rockY(u)) / rockR - 0.05;

    // 1. Cold mist behind the pool: a ray-marched volume in 3D, its billow shape elsewhere.
    const mistScale = 0.35 + 0.75 * mist;
    fx.volume({
      name: 'mist', material: 'ice', fallback: billow, at: 0.12, dur: 2.0,
      pos: u => [0, poolR * mistScale * (0.45 + 0.3 * u)],
      size: [u => poolR * mistScale * (0.85 + 0.25 * u), u => poolR * mistScale * (0.5 + 0.25 * u)],
      thickness: 0.9, turbulence: 0.75, flow: 0.5,
      density: () => (mist > 0 ? 1 : 0),
      alpha: keys([0, 0], [0.16, 1], [0.6, 0.85], [1, 0]),
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.1,
      p: { age: u => u * 0.85, light: 2.0, relief: 0.8 },
    });

    // 2. The slush pool on the ground, behind the chunk: well, collar, ripples and lumps.
    const poolParams = {
      seed, reach: 0.88, open: openAt, lip: lipAt, mound: moundAt,
      wave: (u: number) => waveAt(wave1raw(u)), wave2: (u: number) => waveAt(wave2raw(u)),
      amp: (u: number) => ampAt(wave1raw(u)), amp2: (u: number) => ampAt(wave2raw(u)),
    };
    fx.shape(slushPool, {
      name: 'slush', space: 'ground', dur: DURATION, size: [u => poolR * leave(u), u => poolD * leave(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05, p: poolParams,
    });

    // 3. The solid ice chunk itself: object the effect happens to.
    fx.shape(iceChunk, {
      name: 'rock', dur: DURATION,
      pos: u => [0, rockY(u) * leave(u)],
      size: u => rockR * leave(u),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { seed, frost: 0.62, turn: rockRot, cut: rockCut },
    });

    // 4. The near lip of the pool, over the chunk, heaving and closing until the slush seals over it.
    fx.shape(slushFront, {
      name: 'slush', space: 'ground', dur: DURATION, size: [u => poolR * leave(u), u => poolD * leave(u)], pos: [0, 0],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
      p: { ...poolParams, rise: riseAt },
    });

    // 5. Clods of slush pushed out and up around the rim, as solid tumbling chunks on the ground.
    const clodBursts: { at: number; lift: number; speed: number; count: number }[] = [
      { at: CONTACT, lift: lift1, speed: 1.5 * K, count: clods * 0.55 },
      { at: tg, lift: lift2, speed: 1.2 * K, count: clods * 0.55 },
    ];
    for (const b of clodBursts) {
      const dur = Math.min(0.92, DURATION - b.at - 0.04);
      fx.mesh({
        name: 'clods', at: b.at, dur, geometry: 'chunks', count: Math.max(1, Math.round(b.count * fx.intensity)),
        pos: [0, 0, 0.02 * K], radius: poolR * 0.42,
        size: u => 0.16 * K * (1 - ease.smooth(clamp01((u - 0.55) / 0.45))),
        speed: b.speed, lift: b.lift, gravity: 7.5, drag: 0.55, spin: 6 * spinDir, tilt: u => 0.14 * u,
        variation: 0.42, color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.18,
        fallback: {
          shape: ring,
          spec: {
            dur, size: u => poolR * 0.42 * (0.3 + 0.7 * ease.outCubic(u)), color: 'primary', color2: 'core',
            alpha: keys([0, 0], [0.1, 0.8], [1, 0]),
            p: { radius: ramp(0.4, 0.9, ease.out), width: ramp(0.22, 0.05) },
          },
        },
      });
    }

    // 6. Slush grains thrown up in a true 3D fan: two depth-tilted field bursts share the spray part.
    const sprayBursts: { at: number; emit: number; count: number; speed: [number, number]; tilts: [number, number]; life: [number, number] }[] = [
      { at: CONTACT, emit: 0.14, count: spray * 0.52, speed: [1.7, 3.5], tilts: [0.36, -0.36], life: [0.42, 0.78] },
      { at: tg, emit: 0.1, count: spray * 0.48, speed: [1.4, 3.1], tilts: [0.4, -0.4], life: [0.46, 0.8] },
    ];
    for (const b of sprayBursts) {
      for (const tilt of b.tilts) {
        fx.field({
          name: 'spray', at: b.at + (tilt > 0 ? 0 : 0.015), emit: b.emit,
          count: Math.max(1, Math.round(b.count * 0.5 * fx.intensity)),
          sprite: 'shard', life: [b.life[0], b.life[1]],
          from3d: { shape: 'box', w: poolR * 1.15, h: 0.16 * K, d: poolD * 1.25, at: [0, 0.08 * K, 0] },
          dir: Math.PI / 2, spread: 1.9, tilt,
          speed: [b.speed[0] * K, b.speed[1] * K], gravity: 5.6, drag: 1.0, dragZ: 1.0,
          size: [0.045 * K, 0.095 * K], aspect: [1.0, 1.7],
          sizeOver: keys([0, 0.55], [0.2, 1], [0.75, 0.88], [1, 0]),
          alphaOver: keys([0, 1], [0.8, 1], [1, 0]),
          color: ['core', 'primary', 'secondary'], glow: 0.35,
        });
      }
    }

    fx.feel({ at: CONTACT, shake: 0.16, hitstop: 18 });
    fx.feel({ at: tg, shake: 0.22, hitstop: 26 });
    fx.sound('splash', { at: CONTACT, pitch: 1.25, volume: 0.42 });
    fx.sound('splash', { at: tg, pitch: 0.62, volume: 0.62 });
  },
});
