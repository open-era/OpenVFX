import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { rapidFoam, rapidWater } from '../../shapes/rapid-light-pulse.ts';

type Params = 'reach' | 'width' | 'boulders' | 'meander' | 'rush' | 'trail' | 'flare' | 'spray' | 'crest';
const DURATION = 2;
const WAVE_LEN = 1.92;

function compose(fx: Fx<Params>, calm: boolean) {
  const { reach, width, boulders, meander, rush, trail, flare, spray, crest } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const seed = fx.rand.next();
  const turn = 0.62 + fx.rand.range(-0.12, 0.12);
  const ringR = 0.42 * width;
  const bendAmt = Math.min(meander, 0.24 * width);
  const rockGeo = 0.92 * boulders * k;
  const start = calm ? 0.02 : 0.05;
  const travel = calm ? 0.94 : clamp01(rush);
  const exitU = start + travel;
  const exitAt = DURATION * exitU;
  const flow = calm ? 0.12 : 0.85 + 0.25 * rush;
  const ripp = calm ? 0.35 : 1.5;
  const xOf = (s: number) => (-0.86 + 1.72 * s) * reach;

  // The pulse weaves between the boulders and leaps in a gentle arc over the standing waves.
  const laneY = (s: number) => {
    const x = xOf(s);
    return bendAmt * Math.cos(TAU * (x - 0.08) / WAVE_LEN) + 0.06 * bendAmt * Math.sin(TAU * (x * 0.6 + seed));
  };
  const liftAt = (s: number) => 0.1 + (calm ? 0.1 : 0.28 * crest) * (0.5 + 0.5 * Math.sin(TAU * (s * 1.32 + seed)));
  const pointAt = (s: number): [number, number, number] => {
    const t = clamp01(s);
    return [xOf(t), laneY(t), liftAt(t)];
  };
  const surfaceAt = (s: number): [number, number, number] => {
    const t = clamp01(s);
    return [xOf(t), laneY(t), 0.035];
  };
  const sOf = (u: number) => {
    const t = clamp01((u - start) / travel);
    return calm ? t : 0.55 * t + 0.45 * ease.smooth(t);
  };
  const tForS = (target: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      const s = calm ? mid : 0.55 * mid + 0.45 * ease.smooth(mid);
      if (s < target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };

  const headFade = keys([0, 0], [0.04, 0], [0.07, 0.25], [0.11, 1], [exitU, 1], [Math.min(0.97, exitU + 0.1), 0], [1, 0]);
  const pulseFade = keys([0, 0], [0.04, 0], [0.07, 0.25], [0.11, 1], [exitU, 1], [Math.min(0.975, exitU + 0.12), 0], [1, 0]);
  const wakeFade = keys([0, 0], [0.05, 0], [0.09, 0.85], [0.14, 1], [exitU, 0.95], [0.975, 0], [1, 0]);
  const waterFade = keys([0, 0], [0.05, 0], [0.08, 1], [0.88, 1], [0.965, 0], [1, 0]);
  const foamFade = keys([0, 0], [0.05, 0], [0.09, 1], [0.88, 1], [0.97, 0], [1, 0]);
  const rockFade = keys([0, 0], [0.05, 0], [0.09, 1], [0.88, 1], [0.97, 0], [1, 0]);
  const litCurve = keys([0, 0], [0.05, 0], [0.12, 1], [exitU, 1], [Math.min(0.98, exitU + 0.14), 0], [1, 0]);

  // 1. River water: broad channel on the ground that bends around the three boulders and lights up under the pulse.
  const waterP = {
    seed, flow, ripple: ripp, reach, halfW: width, ringR, rockGeo, turn, lanes: 4,
    pulseX: (u: number) => xOf(sOf(u)),
    lit: litCurve,
    wake: 1.72 * reach * trail * 0.85,
    crest: crest * (calm ? 0.55 : 1),
    bend: bendAmt,
    flare: flare * k,
  };
  fx.shape(rapidWater, {
    name: 'rapids', space: 'ground', size: [reach, width], alpha: waterFade,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: waterP,
  });
  // 2. Whitewater: foam collars around the boulders and broken crests racing down the channel.
  fx.shape(rapidFoam, {
    name: 'rapids', space: 'ground', size: [reach, width], alpha: foamFade,
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.1 : 0, p: { ...waterP, foam: 0.72 + 0.2 * crest },
  });

  // 3. Boulders: solid faceted stones rising out of the water at the same three positions the foam wraps.
  fx.mesh({
    name: 'rocks', geometry: 'chunks', count: 3, size: boulders * k,
    pos: [0, 0, 0.07 * k], rot: turn, variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.62, emissive: 0.12,
    alpha: rockFade, erode: keys([0, 0], [0.86, 0], [0.965, 1], [1, 1]),
    fallback: 'none',
  });

  // 4. The pulse itself: a bright comet head on the river with a short lifting tail.
  const packLen = Math.min(0.32, (0.35 + 1.15 * flare) / (1.72 * reach));
  const pulsePath = (s: number, u: number) => pointAt(sOf(u) - packLen * (1 - s));
  fx.ribbon({
    name: 'pulse', space: 'ground', dur: DURATION, segments: 32, path: pulsePath,
    width: u => flare * 3.1 * k * pulseFade(u), alpha: pulseFade,
    taper: s => 0.18 + 0.82 * Math.pow(s, 1.4),
    color: ['secondary', 'primary', 'accent'], glow: 0.75,
  });
  fx.ribbon({
    name: 'pulse', space: 'ground', dur: DURATION, segments: 32, path: pulsePath,
    width: u => flare * 1.2 * k * pulseFade(u), alpha: pulseFade,
    taper: s => 0.12 + 0.88 * Math.pow(s, 1.6),
    color: ['accent', 'core'], glow: 0.95,
  });

  // 5. Wake: the long band of light left glowing on the water behind the pulse.
  const wakeLen = Math.min(0.9, trail);
  const wakePath = (s: number, u: number) => surfaceAt(sOf(u) - wakeLen * (1 - s));
  fx.ribbon({
    name: 'wake', space: 'ground', dur: DURATION, segments: 36, path: wakePath,
    width: u => flare * 2.5 * k * wakeFade(u), alpha: u => 0.8 * wakeFade(u),
    taper: s => (0.1 + 0.9 * Math.pow(s, 0.8)) * (1 + 0.14 * Math.sin(11 * s + seed * 6)),
    color: ['secondary', 'primary', 'accent'], glow: 0.7,
  });
  fx.ribbon({
    name: 'wake', space: 'ground', dur: DURATION, segments: 36, path: wakePath,
    width: u => flare * 0.62 * k * wakeFade(u), alpha: wakeFade,
    taper: s => 0.06 + 0.94 * Math.pow(s, 0.85),
    color: ['primary', 'accent'], glow: 0.9,
  });

  // 6. Head flare: a star on the pulse that turns with the camera, with a soft halo only in soft styles.
  const headPos = (u: number): [number, number, number] => {
    const p = pointAt(sOf(u));
    return [p[0], p[1], p[2] + 0.05];
  };
  const headSize = (u: number) => flare * k * (2.1 + 0.3 * Math.sin(TAU * 3.2 * sOf(u) + seed * 5)) * headFade(u);
  if (soft) {
    fx.shape(glow, {
      name: 'pulse', space: 'ground', pos: headPos, facing: 'camera',
      size: u => flare * 2.2 * k * headFade(u), alpha: u => 0.8 * headFade(u),
      color: 'accent', color2: 'primary', glow: 1,
    });
  }
  fx.shape(burst, {
    name: 'pulse', space: 'ground', pos: headPos, facing: 'camera', size: headSize,
    alpha: headFade, rot: u => 0.3 + (calm ? 0.25 : 1.1) * sOf(u) + seed,
    color: 'core', color2: 'accent', glow: 0.92,
    p: { spikes: 4, sharp: 2.1, inner: 0.28, jitter: 0 },
  });
  // A ring of disturbed water rides the surface under the pulse, and a final ripple spreads where it exits.
  fx.shape(ring, {
    name: 'pulse', space: 'ground',
    pos: u => { const p = pointAt(sOf(u)); return [p[0], p[1], 0.03]; },
    size: u => flare * 2.7 * k * pulseFade(u), alpha: pulseFade,
    color: 'accent', color2: 'core', glow: 0.7,
    p: { radius: u => 0.42 + 0.3 * sOf(u), width: 0.09, bloom: 0.8 },
  });
  const endP = surfaceAt(0.92);
  const rippleAt = DURATION * (start + travel * tForS(0.92));
  fx.shape(ring, {
    name: 'pulse', at: rippleAt, dur: Math.max(0.12, DURATION * 0.97 - rippleAt),
    space: 'ground', pos: [endP[0], endP[1], 0.04],
    size: (flare * 0.9 + 0.28) * k,
    color: 'core', color2: 'accent', glow: 0.7,
    alpha: keys([0, 0.15], [0.18, 1], [0.72, 0.85], [1, 0]),
    p: { radius: ramp(0.16, 0.70, ease.outCubic), width: ramp(0.2, 0.02), bloom: 0.75 },
  });

  // 7. Spray: each boulder throws a burst of droplets into the air as the pulse breaks over it.
  const rocks = [0, 1, 2].map(i => {
    const ang = turn + i * (TAU / 3);
    return { x: ringR * Math.cos(ang), y: ringR * Math.sin(ang), ang };
  });
  const hitU = (rockX: number) => start + travel * tForS(clamp01((rockX / reach + 0.86) / 1.72));
  const drops = calm ? 0.35 : 1;
  for (const rock of rocks) {
    const at = DURATION * hitU(rock.x);
    const n = Math.max(2, Math.round(spray * fx.intensity * drops));
    fx.sprites({
      name: 'spray', sprite: 'drop', count: n, emit: 0.12, at,
      life: [0.36, 0.6],
      from: { shape: 'disc', r: rockGeo * 0.85, at: [rock.x, rock.y] },
      flight: { from3d: { shape: 'sphere', at: [rock.x, 0.12 * k + rockGeo * 0.75, -rock.y], r: rockGeo * 0.8 }, tilt: 0.5, dragZ: 0.7 },
      dir: Math.PI / 2, spread: 2.3,
      speed: [1.6 * k, (2.8 + 1.0 * crest) * k * (calm ? 0.55 : 1)],
      gravity: 5.5, drag: 0.4,
      size: [0.06 * k, 0.13 * k], aspect: [1.1, 1.5],
      sizeOver: keys([0, 0.35], [0.16, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.7, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.5 : 0.15,
    });
  }

  // Sounds: rushing water bed, the pulse whoosh, a splash at each boulder and a bright chime as it leaves.
  fx.sound('water', { volume: calm ? 0.24 : 0.34, pitch: 0.82 });
  fx.sound('whoosh', { at: 0.06, volume: 0.4, pitch: calm ? 0.8 : 1 });
  rocks.forEach((rock, i) => fx.sound('splash', { at: DURATION * hitU(rock.x), volume: 0.26, pitch: 1.06 - i * 0.06 }));
  fx.sound('chime', { at: exitAt, volume: 0.34, pitch: 1.2 });
}

export default defineEffect({
  id: 'water.rapid-light-pulse',
  title: 'Light pulse racing down rapids',
  category: 'water',
  use: 'Place on a stretch of rushing river rapids with the current flowing right, for a bright light pulse to race from the upstream end to the downstream lip.',
  find: {
    en: ['light pulse races down rapids', 'glowing pulse rushing down whitewater', 'bright light racing along river rapids', 'luminous wave surging through rapids', 'light speeding down a rocky stream'],
    zh: ['光脉冲沿急流飞奔', '亮光冲下湍急河水', '光脉穿过白浪急流', '急流上的光波冲刺', '河面急流闪过的光束'],
  },
  events: ['charge.release', 'spell.cast'],
  timing: 'once', duration: DURATION,
  extent: 3.7, extentMax: 4.5,
  kind: 'pathpulse', objects: ['rapids', 'rocks'], elemental: true,
  params: {
    reach: { default: 3.3, min: 2.6, max: 4.0, about: 'Half the length of the stretch of rapids.' },
    width: { default: 1.75, min: 1.3, max: 2.1, about: 'Half-width of the river channel.' },
    boulders: { default: 0.5, min: 0.36, max: 0.62, about: 'Size of the three boulders breaking the current.' },
    meander: { default: 0.3, min: 0.12, max: 0.48, about: 'How far the racing pulse weaves across the channel.' },
    rush: { default: 0.7, min: 0.45, max: 0.82, about: 'Fraction of the play the pulse takes to cross the reach.' },
    trail: { default: 0.42, min: 0.22, max: 0.62, about: 'Fraction of the river left glowing behind the pulse.' },
    flare: { default: 0.34, min: 0.2, max: 0.5, about: 'Radius of the bright pulse head and its halo.' },
    spray: { default: 20, min: 6, max: 40, about: 'Droplets thrown from each boulder as the pulse breaks over it.' },
    crest: { default: 0.8, min: 0.35, max: 1.15, about: 'Height of the standing waves and foam crests, and how high the pulse leaps.' },
  },
  variants: {
    sprint: {
      about: 'A narrow fast pulse skims a shallow channel with only a few droplets.',
      speed: 1.15,
      params: { flare: 0.22, trail: 0.22, spray: 8, rush: 0.46, meander: 0.14, crest: 0.5 },
    },
    torrent: {
      about: 'A swollen flood throws thick spray and a broad long wake through bigger boulders.',
      colors: ['#2fb8e8', '#123a78', '#9be9ff', '#f4feff'],
      params: { reach: 3.9, width: 1.95, boulders: 0.62, crest: 1.12, trail: 0.6, spray: 40, flare: 0.44, meander: 0.36, rush: 0.82 },
    },
    emberRun: {
      about: 'A molten gold pulse burns down dark rapids and lights the foam a hot amber.',
      colors: ['#ffb347', '#7a2a10', '#ffe08a', '#fff6d8'],
      params: { flare: 0.38, crest: 0.9, trail: 0.5, spray: 24 },
    },
    moonlit: {
      about: 'A pale violet pulse drifts slowly down a calm dark river with a long soft wake.',
      colors: ['#8a97ff', '#1c1f63', '#c9d4ff', '#f4f6ff'],
      speed: 0.8,
      params: { rush: 0.82, crest: 0.42, spray: 10, flare: 0.42, trail: 0.58, meander: 0.2 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
