import { clamp01, defineEffect, ease, keys, ramp, type Fx } from '../../core/index.ts';
import { dustBillow, groundDust, poleShadow, woodenPole } from '../../shapes/wooden-pole-bounce.ts';

type Controls =
  | 'length' | 'girth' | 'drop' | 'bounce' | 'tempo' | 'drift'
  | 'spread' | 'cloud' | 'puffs' | 'splinters' | 'motes';

/** Total length of the play in seconds. */
const DURATION = 2;
/** Contact times in seconds at tempo 1; even indices are the left end, odd the right end. */
const BEATS = [0.3, 0.55, 0.77, 0.95, 1.09, 1.2, 1.285, 1.35] as const;
/** Each hop keeps this share of the height of the one before it. */
const DECAY = 0.6;
/** Starting lean of the pole off the horizontal at rest drop. */
const LEAN = 0.44;

/** Clearance of one end above the ground: a falling start, then a chain of parabolic hops between its contacts. */
function endClearance(t: number, times: readonly number[], before: number, peaks: readonly number[]): number {
  const first = times[0] ?? 0;
  if (t <= 0 || first <= 0) return 0;
  if (t < first) return before * (1 - (t / first) ** 2);
  for (let i = 0; i < times.length - 1; i += 1) {
    const a = times[i] ?? 0;
    const b = times[i + 1] ?? a;
    if (t <= b) {
      const v = (t - a) / Math.max(0.001, b - a);
      return 4 * (peaks[i] ?? 0) * v * (1 - v);
    }
  }
  return 0;
}

function poleBounce(fx: Fx<Controls>, calm: boolean): void {
  const { length, girth, drop, bounce, tempo, drift, spread, cloud, puffs, splinters, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.3 : 1;
  const L = length;
  const gw = girth;
  const box = L + gw;
  const lean = (calm ? 0.34 : 1) * (LEAN + fx.rand.range(-0.05, 0.05));
  const yaw0 = fx.rand.range(-0.24, 0.24);
  const yawTurn = fx.rand.range(-0.34, 0.34) * (calm ? 0.25 : 1);
  const driftTotal = drift * (calm ? 0.35 : 1);
  const poleSeed = fx.rand.next();
  const startL = drop;
  const startR = drop + 2 * L * Math.sin(lean);

  const tSettle = (BEATS[BEATS.length - 1] ?? 1.35) / tempo;
  const fadeStart = tSettle + 0.12;
  const fadeEnd = Math.min(DURATION - 0.08, fadeStart + 0.24);
  const hideAt = (t: number) => ease.smooth(clamp01((fadeEnd - t) / Math.max(0.05, fadeEnd - fadeStart)));

  const peakOf = (i: number) => bounce * DECAY ** i * motion;
  const lTimes = [BEATS[0] ?? 0.3, BEATS[2] ?? 0.77, BEATS[4] ?? 1.09, BEATS[6] ?? 1.285];
  const rTimes = [BEATS[1] ?? 0.55, BEATS[3] ?? 0.95, BEATS[5] ?? 1.2, BEATS[7] ?? 1.35];
  const lPeaks = [peakOf(0), peakOf(2), peakOf(4)];
  const rPeaks = [peakOf(1), peakOf(3), peakOf(5)];
  const cxAt = (t: number) => {
    const v = clamp01(t / tSettle);
    return driftTotal * (1 - (1 - v) * (1 - v));
  };
  const yawAt = (t: number) => yaw0 + yawTurn * t;
  type Pose = { cx: number; cy: number; a: number; b: number; projHalf: number; theta: number; depth: number };
  const poseAt = (t: number): Pose => {
    const c = t * tempo;
    const hL = endClearance(c, lTimes, startL, lPeaks);
    const hR = endClearance(c, rTimes, startR, rPeaks);
    const a = Math.asin(Math.max(-0.94, Math.min(0.94, (hR - hL) / (2 * L))));
    const b = yawAt(t);
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const cosB = Math.cos(b);
    const sinB = Math.sin(b);
    return {
      cx: cxAt(t), cy: (hL + hR) * 0.5 + gw, a, b,
      projHalf: L * Math.hypot(cosA * cosB, sinA),
      theta: Math.atan2(sinA, cosA * cosB),
      depth: Math.min(1, Math.abs(cosA * sinB)),
    };
  };

  // 1. Ground shadow of the pole: elongated along it, shrinking and lightening as it lifts.
  fx.shape(poleShadow, {
    name: 'pole', space: 'ground', dur: DURATION,
    pos: u => [poseAt(u * DURATION).cx, 0],
    size: [
      u => {
        const t = u * DURATION;
        const pose = poseAt(t);
        const lift = Math.max(0, pose.cy - gw);
        return Math.max(0.12, pose.projHalf * 0.94 + gw * 1.2) * hideAt(t) / (1 + 0.42 * lift);
      },
      u => {
        const t = u * DURATION;
        const pose = poseAt(t);
        const lift = Math.max(0, pose.cy - gw);
        return (gw * 1.3 + 0.04) * hideAt(t) / (1 + 0.24 * lift);
      },
    ],
    color: 'dark', alpha: flat ? 0.82 : 0.42, glow: 0,
  });

  // 2. Contacts: where and when each end strikes the floor, with a decaying strength.
  const contacts = BEATS.map((beat, i) => {
    const at = beat / tempo;
    const weight = DECAY ** i;
    const pose = poseAt(Math.min(at, DURATION));
    const side = i % 2 === 0 ? -1 : 1;
    return { i, at, weight, side, siteX: pose.cx + side * L * Math.cos(pose.a) * Math.cos(pose.b) };
  });

  // 3. Dust: a low ground skirt, a billowing volume bank and a fan of 3D dust puffs from each strong strike.
  const grow = keys([0, 0], [0.18, 0.64], [0.55, 1], [1, 0]);
  const billow = keys([0, 0], [0.16, 0.78], [0.5, 1], [1, 0.9]);
  const dustLife = keys([0, 0.22], [0.14, 0.78], [0.42, 1], [0.76, 0.88], [1, 0]);
  const speedK = (0.45 + 0.55 * spread) * (calm ? 0.55 : 1) * k;
  for (const c of contacts) {
    const w = c.weight;
    const safe = (cap: number, emit: number) => Math.min(cap, DURATION - c.at - 0.12 - emit);
    if (w >= 0.34) {
      const ringDur = Math.max(0.22, Math.min(0.62, DURATION - c.at - 0.08));
      const ringR = (0.55 + 0.65 * spread) * (0.65 + 0.35 * w) * k * (calm ? 0.8 : 1);
      fx.shape(groundDust, {
        name: 'dust', space: 'ground', at: c.at, dur: ringDur, pos: [c.siteX, 0],
        size: u => ringR * grow(u),
        color: 'core', color2: 'primary', color3: 'secondary', material: 'earth',
        alpha: flat ? 1 : keys([0, 0], [0.08, 0.9], [0.5, 0.62], [1, 0]),
        glow: soft ? 0.18 : 0,
        p: { spread: ramp(0.2, 0.95, ease.outCubic), breakup: keys([0, 0.2], [0.45, 0.5], [1, 0.92]) },
      });
      const volDur = Math.max(0.3, Math.min(0.74, DURATION - c.at - 0.07));
      const dustR = cloud * k * (0.34 + 0.2 * w);
      fx.volume({
        name: 'dust', material: 'earth', fallback: dustBillow,
        at: c.at, dur: volDur,
        pos: v => [
          c.siteX + c.side * 0.1 * spread * ease.outCubic(v),
          0.05 + dustR * 0.84 * billow(v) + 0.14 * ease.outCubic(v),
        ],
        size: v => dustR * billow(v),
        thickness: 0.82, density: 1.05, turbulence: 1, flow: 0.52,
        color: 'core', color2: 'primary', color3: 'secondary',
        alpha: keys([0, 0], [0.14, 0.86], [0.62, 0.66], [1, 0]),
        p: { age: v => 0.08 + 0.86 * v, light: v => 1.95 - 0.55 * v, billow: 1 },
      });
    }
    if (c.i < 5) {
      const emit = 0.05;
      const lifeMax = Math.max(0.2, safe(0.64, emit));
      const lifeMin = Math.max(0.16, lifeMax * 0.58);
      const scaleW = 0.65 + 0.35 * w;
      fx.field({
        name: 'dust', sprite: 'puff', at: c.at, emit,
        count: Math.max(1, Math.round(puffs * w * n)),
        life: [lifeMin, lifeMax],
        from3d: { shape: 'sphere', r: 0.12 * cloud * k, at: [c.siteX, 0.12 * cloud + 0.03, 0.04] },
        dir: Math.PI * 0.5, spread: 2.15, tilt: 0.4,
        speed: [0.62 * speedK * scaleW, 1.78 * speedK * scaleW],
        gravity: [-0.14, 0.24], gravityZ: 0.13, drag: 2.5, dragZ: 2.4,
        flow: { strength: 0.2, scale: 0.72, scroll: 1.05, z: 0.16 },
        size: [0.15 * cloud * k * scaleW, 0.31 * cloud * k * scaleW],
        sizeOver: dustLife,
        alphaOver: keys([0, 0], [0.1, 0.9], [0.55, 0.72], [1, 0]),
        color: ['core', 'accent', 'secondary'], material: 'earth', glow: soft ? 0.24 : 0,
      });
    }
    if (w >= 0.34) {
      const emit = 0.04;
      const lifeMax = Math.max(0.24, safe(0.62, emit));
      const lifeMin = Math.max(0.2, lifeMax * 0.56);
      const scaleW = 0.7 + 0.3 * w;
      fx.field({
        name: 'splinters', sprite: 'shard', at: c.at, emit,
        count: Math.max(1, Math.round(splinters * w * n)),
        life: [lifeMin, lifeMax],
        from3d: { shape: 'sphere', r: 0.07 * k, at: [c.siteX, 0.11, 0.03] },
        dir: Math.PI * 0.5, spread: 1.85, tilt: 0.34,
        speed: [1.45 * scaleW * (calm ? 0.6 : 1), 3.15 * scaleW * (calm ? 0.6 : 1)],
        gravity: 8.4, drag: 0.9,
        size: [0.03 * k, 0.065 * k], aspect: [1.1, 2], spin: [-8, 8],
        sizeOver: keys([0, 0.7], [0.12, 1], [0.78, 0.82], [1, 0]),
        alphaOver: keys([0, 0], [0.06, 1], [0.7, 0.85], [1, 0]),
        color: ['core', 'primary', 'accent'], material: 'earth', glow: 0.12,
      });
    }
  }

  // 4. Fine dust motes hanging in the air around the middle of the bounce.
  const moteEmit = 0.45;
  const moteMax = Math.max(0.4, Math.min(1, DURATION - 0.08 - 0.06 - moteEmit - 0.02));
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.06, emit: moteEmit,
    count: Math.max(1, Math.round(motes * n)),
    life: [Math.min(0.45, moteMax * 0.62), moteMax],
    from3d: { shape: 'sphere', r: 0.5 * cloud * k, at: [driftTotal * 0.5, 0.42 * cloud * k + 0.1, 0.06] },
    speed: [0.06, 0.42], gravity: 0.32, drag: 1.25, gravityZ: 0.15, dragZ: 1.25,
    flow: { strength: 0.16, scale: 0.8, scroll: 0.85, z: 0.12 },
    size: [0.024 * k, 0.05 * k],
    sizeOver: keys([0, 0.4], [0.18, 1], [0.75, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.85], [0.55, 0.65], [1, 0]),
    color: ['core', 'accent', 'secondary'], material: 'earth', glow: soft ? 0.32 : 0.05,
  });

  // 5. The wooden pole itself, projected from its turning pose in space.
  fx.shape(woodenPole, {
    name: 'pole', dur: DURATION,
    pos: u => {
      const pose = poseAt(u * DURATION);
      return [pose.cx, pose.cy];
    },
    size: u => box * hideAt(u * DURATION),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      angle: u => poseAt(u * DURATION).theta,
      span: u => poseAt(u * DURATION).projHalf / box,
      girth: gw / box,
      depth: u => poseAt(u * DURATION).depth,
      seed: poleSeed,
    },
  });

  // 6. Wooden knocks at each strike and the light initial rush of air.
  for (let i = 0; i < contacts.length; i += 1) {
    const c = contacts[i]!;
    if (c.weight >= 0.06) {
      fx.sound('hit', { at: c.at, pitch: 0.82 + 0.05 * i, volume: Math.min(0.62, 0.14 + 0.48 * c.weight) });
      if (!calm && c.weight >= 0.3) fx.feel({ at: c.at, shake: 0.05 + 0.1 * c.weight });
    }
  }
  fx.sound('whoosh', { at: 0.03, volume: 0.26, pitch: 0.85 });
}

export default defineEffect({
  id: 'impact.wooden-pole-bounce',
  title: 'Bouncing wooden pole',
  category: 'impact',
  use: 'Play at ground level where a long wooden pole drops and bounces end over end along the floor, kicking up dust and splinters at each strike.',
  find: {
    en: ['wooden pole bouncing with dust', 'wooden pole bounces on ground', 'fallen pole bouncing dust', 'long wooden staff drops and bounces', 'pole slap dust cloud'],
    zh: ['木杆弹跳扬尘', '木棍落地弹起', '长木杆弹跳', '木杆落地灰尘', '掉落的木杆弹起'],
  },
  events: ['land', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 3.5,
  center: [0.12, 0.8],
  kind: 'debris',
  objects: ['pole'],
  params: {
    length: { default: 1.22, min: 0.95, max: 1.5, about: 'Half-length of the pole in world units.' },
    girth: { default: 0.1, min: 0.07, max: 0.14, about: 'Radius of the pole.' },
    drop: { default: 0.85, min: 0.5, max: 1.15, about: 'Starting clearance under the lower end before the fall.' },
    bounce: { default: 1.1, min: 0.6, max: 1.45, about: 'Height of the first rebound; later hops taper away.' },
    tempo: { default: 1, min: 0.86, max: 1.18, about: 'Speed of the fall and of the bouncing strikes.' },
    drift: { default: 0.32, min: 0, max: 0.7, about: 'Sideways distance the pole skips along the floor; 0 for a straight bounce.' },
    spread: { default: 1.2, min: 0.7, max: 1.8, about: 'Outward reach and speed of the dust thrown from each strike.' },
    cloud: { default: 1, min: 0.6, max: 1.5, about: 'Size of the billowing dust bank and its puffs.' },
    puffs: { default: 10, min: 4, max: 20, about: 'Dust puffs thrown from the strong strikes.' },
    splinters: { default: 8, min: 3, max: 16, about: 'Wood splinters knocked loose at the first strikes.' },
    motes: { default: 14, min: 6, max: 26, about: 'Fine dust motes hanging in the air.' },
  },
  variants: {
    fencePost: {
      about: 'A short thick weathered fence post lands heavily with a low hop and a rolling dust bank.',
      colors: ['#a8754a', '#4a2f22', '#e3c48f'],
      params: { length: 0.98, girth: 0.13, drop: 0.72, bounce: 0.8, tempo: 0.92, cloud: 1.38, spread: 1.35, puffs: 15, splinters: 11, drift: 0.16, motes: 20 },
    },
    broomstick: {
      about: 'A long pale pole skips high and quickly across the floor with a thin trail of dust.',
      colors: ['#dcb879', '#6f4e35', '#fff0c2'],
      params: { length: 1.48, girth: 0.072, drop: 0.78, bounce: 1.36, tempo: 1.16, cloud: 0.65, spread: 0.9, puffs: 6, splinters: 4, drift: 0.58, motes: 18 },
    },
    bareDust: {
      about: 'Only the dust and splinters of the bounce, for a game that draws its own wooden pole.',
      colors: ['#c99a63', '#5d3a2c', '#ffe1a8'],
      params: { cloud: 1.35, spread: 1.55, puffs: 17, splinters: 12, motes: 24 },
      parts: { pole: { off: true } },
    },
  },
  build(fx) { poleBounce(fx, false); },
  reduced(fx) { poleBounce(fx, true); },
});
