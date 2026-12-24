import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { stormFlag, stormFlare, stormMast, stormPool } from '../../shapes/storm-flag-flare.ts';

type Params =
  | 'masts'
  | 'mastHeight'
  | 'ringRadius'
  | 'flagLength'
  | 'flagHeight'
  | 'climb'
  | 'flashGap'
  | 'flashTime'
  | 'flashSize'
  | 'sparks'
  | 'sparkSpeed'
  | 'gust'
  | 'flutter';

const DURATION = 2.2;

/** Lathed signal mast: plinth, tapered post and ball finial, standing from z 0 to 1 (multiplied by its height). */
const MAST_SOLID = {
  kind: 'lathe' as const,
  segments: 8,
  profile: [[0.06, 0], [0.045, 0.045], [0.026, 0.1], [0.022, 0.82], [0.03, 0.88], [0.048, 0.9], [0.048, 0.935], [0, 1]] as [number, number][],
};

/** Shared builder for the full play and its calmer reduced-motion version. */
function storm(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const n = Math.max(2, Math.min(3, Math.round(p.masts)));
  const k = Math.sqrt(fx.intensity);
  const R = p.ringRadius * k;
  const H = p.mastHeight * k;
  const L = p.flagLength * k;
  const Hf = p.flagHeight * k;
  const climbs = clamp01(p.climb) * DURATION;
  const gap = p.flashGap;
  const flashT = p.flashTime;
  const firstFlare = climbs + 0.02;
  const headY = H * 0.95;
  const turn = 0.5 + fx.rand.range(-0.06, 0.06);
  const phase = fx.rand.range(0, TAU);
  const rate = fx.rand.range(0.8, 1.2);
  const flutter = p.flutter;
  const soft = fx.look.edge > 0.2;
  // Amber is the warning-beacon colour: gold in the themes, or the game's main colour once it recolours.
  const amber = (part: string): Role => (fx.recoloured(part) ? 'primary' : 'gold');

  // Positions of the three masts on the ground ring, in ground axes (right, away).
  const spots = Array.from({ length: n }, (_, i) => {
    const a = turn + (TAU * i) / n;
    return { a, x: Math.cos(a) * R, away: Math.sin(a) * R };
  });

  // The flags are hoisted together to the masthead; each flare then fires at the head in turn.
  const topEnd = H * 0.93;
  const startH = Hf + 0.01 * k;
  const hoist = (u: number): number => (calm ? topEnd : startH + (topEnd - startH) * ease.smooth(clamp01((u * DURATION) / climbs)));
  const tilt = (u: number): number => (calm ? 0 : -0.025 - 0.035 * flutter * Math.sin(TAU * rate * u + phase));
  const out = (u: number): number => 1 - ease.in(clamp01((u - 0.82) / 0.14));
  const erode = keys([0, 0], [0.82, 0], [0.96, 1]);

  // ---- 1. Ground contact: an amber light pool under the mast ring and one ripple as the flares begin.
  const poolR = R * 0.62 + L * 0.18 + 0.22 * k;
  const poolIn = firstFlare / DURATION;
  fx.shape(stormPool, {
    name: 'groundPool', space: 'ground', at: 0, dur: DURATION,
    size: poolR,
    color: amber('groundPool'), color2: amber('groundPool'),
    alpha: keys([0, 0], [poolIn, 0], [poolIn + 0.06, 0.9], [0.8, 0.85], [0.9, 0.5], [0.96, 0], [1, 0]),
    glow: soft ? 0.7 : 0,
    p: { radius: 0.86, ring: 0.1, power: 1.7 },
  });
  const ringMax = (R + L * 0.55 + 0.32 * k) * 1.06;
  const ringDur = Math.min(DURATION - firstFlare - 0.12, 0.36 + (n - 1) * gap * 0.7 + 0.12);
  fx.shape(ring, {
    name: 'groundRing', space: 'ground', at: firstFlare, dur: ringDur,
    size: (u: number) => ringMax * (0.2 + 0.8 * ease.outCubic(u)),
    color: amber('groundRing'), color2: amber('groundRing'),
    alpha: keys([0, 0], [0.08, 0.95], [0.55, 0.7], [1, 0]),
    glow: soft ? 0.6 : 0,
    p: { radius: 0.76, width: keys([0, 0.13], [0.45, 0.075], [1, 0.02]), bloom: 1 },
  });

  // ---- 2. Storm gusts sweeping across the mast ring in depth.
  const gustCount = Math.max(1, Math.round(p.gust * fx.intensity * (calm ? 0.55 : 1)));
  fx.field({
    name: 'gust', sprite: 'spark', at: 0.04, emit: DURATION * 0.66,
    count: gustCount, life: [0.28, 0.46],
    from: { shape: 'box', w: 2.6 * k, h: 1.5 * k, at: [-1.0 * k, 1.05 * k] },
    from3d: { shape: 'box', w: 2.6 * k, h: 1.5 * k, d: 1.9 * k, at: [-1.0 * k, 1.05 * k, 0] },
    dir: 0, spread: 0.32, speed: [2.6 * k, 4.2 * k], drag: 0.5,
    size: [0.03 * k, 0.06 * k], aspect: [3.8, 6.4], rot: 'velocity',
    sizeOver: ramp(1, 0.5), alphaOver: fade(0.1, 0.3),
    color: ['accent', 'secondary', 'primary'], glow: 0.5,
  });

  // ---- 3. The masts and their storm pennants, solid in space; flat hosts draw the fallback shapes instead.
  const flagSolid = {
    kind: 'extrude' as const,
    outline: [[0, 0], [L, 0], [L * 0.64, -Hf * 0.5], [L, -Hf], [0, -Hf]] as [number, number][],
    depth: 0.034 * k,
  };
  for (let i = 0; i < n; i += 1) {
    const s = spots[i]!;
    fx.mesh({
      name: 'masts', geometry: MAST_SOLID, count: 1, variation: 0,
      size: H, pos: [s.x, s.away, 0],
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.7, emissive: 0.06,
      erode,
      fallback: {
        shape: stormMast,
        spec: {
          at: 0, dur: DURATION, pos: [s.x, H * 0.5], size: [H * 0.075, H * 0.5],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: out,
          p: { taper: 0.29, foot: 0.8, cap: 1 },
        },
      },
    });
    fx.mesh({
      name: 'flags', geometry: flagSolid, count: 1, variation: 0,
      size: 1, pos: (u: number): [number, number, number] => [s.x, s.away, hoist(u)],
      rot: s.a, tilt: tilt,
      color: amber('flags'), color2: 'secondary', color3: 'accent', rim: 0.9, emissive: 0.12,
      erode,
      fallback: {
        shape: stormFlag,
        spec: {
          at: 0, dur: DURATION,
          pos: (u: number): [number, number] => [s.x + L * 0.5, hoist(u) - Hf * 0.5],
          size: [L * 0.5, Hf * 0.5],
          color: amber('flags'), color2: 'secondary', color3: 'accent', glow: 0, alpha: out,
          p: {
            notch: 0.62, wave: 0.12 + 0.08 * flutter, speed: 5.2, phase,
            curl: (u: number) => Math.max(-1.1, Math.min(1.1, tilt(u) * (L / (Hf * 0.5)))),
          },
        },
      },
    });
  }

  // ---- 4. An amber flare at each masthead, and its embers, firing one mast after another.
  for (let i = 0; i < n; i += 1) {
    const s = spots[i]!;
    const t0 = firstFlare + i * gap;
    const flareRole = amber('flare');
    fx.shape(stormFlare, {
      name: 'flare', at: t0, dur: flashT,
      pos: [s.x, headY, -s.away],
      size: (u: number) => p.flashSize * k * keys([0, 0.55], [0.12, 1.08], [0.42, 0.94], [1, 1.22])(u),
      color: flareRole, color2: 'core', color3: 'accent',
      alpha: calm ? keys([0, 0], [0.16, 0.9], [0.5, 0.75], [1, 0]) : keys([0, 0], [0.1, 1], [0.36, 0.86], [1, 0]),
      glow: soft ? 0.9 : 0,
      p: { radius: 0.58, spikes: 9, sharp: 1.8, inner: 0.18, jitter: 0.42, hot: 0.62, glow: 0.4 },
    });
    fx.light({
      name: 'flare', at: t0, dur: flashT, color: flareRole, radius: (1.2 + p.flashSize * 2.2) * k,
      pos: [s.x, headY, -s.away],
      intensity: keys([0, 0], [0.12, 1.1], [0.45, 0.6], [1, 0]),
    });
    const sp = p.sparkSpeed * k;
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: t0, emit: 0.07,
      count: Math.max(1, Math.round(p.sparks * fx.intensity * (calm ? 0.6 : 1))),
      life: [0.25, 0.5],
      from: { shape: 'point', at: [s.x, headY] },
      flight: { from3d: { shape: 'sphere', at: [s.x, headY, -s.away], r: 0.055 * k } },
      speed: [0.5 * sp, 1.5 * sp], gravity: 2.2, drag: 1.6,
      size: [0.032 * k, 0.068 * k], aspect: [1.2, 2.4], rot: 'velocity',
      sizeOver: ramp(1, 0.35), alphaOver: fade(0.06, 0.35),
      color: fx.recoloured('sparks') ? ['core', 'accent', 'primary'] : ['core', 'accent', 'gold'],
      glow: 0.85,
      depthOffset: (q) => (q.r[3] - 0.5) * 0.5 * q.u,
    });
  }

  // ---- 5. Sounds: the hoist winch, then one tick for each masthead flare.
  fx.sound('rise', { at: 0, pitch: 0.92, volume: 0.45 });
  for (let i = 0; i < n; i += 1) fx.sound('pop', { at: firstFlare + i * gap, pitch: 0.9 + i * 0.08, volume: 0.42 });
}

export default defineEffect({
  id: 'ambient.storm-flags-amber-rise',
  title: 'Storm flags rising amber',
  category: 'ambient',
  use: 'Play over a ring of storm masts when warning flags are hoisted together and amber beacons flare at their mastheads one after another.',
  find: {
    en: [
      'flags rise flashing amber sequentially',
      'storm flags climb together and flare at the masthead',
      'warning flags hoisted on masts flashing amber one by one',
      'amber signal pennants rising and flaring in sequence',
      'storm flags rising amber beacon sequence',
    ],
    zh: ['旗帜一起升起依次闪琥珀光', '风暴旗升至桅杆顶部琥珀闪光依次亮起', '信号旗升起桅杆依次闪琥珀', '警告旗升起闪光序列', '风暴旗升起桅杆'],
  },
  events: ['attack.warning', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.85],
  extent: 2.2,
  extentMax: 3.1,
  kind: 'strips',
  objects: ['masts', 'flags'],
  params: {
    masts: { default: 3, min: 2, max: 3, about: 'Number of storm masts standing around the ring.' },
    mastHeight: { default: 1.7, min: 1.3, max: 2.1, about: 'Height of each mast in effect units.' },
    ringRadius: { default: 0.9, min: 0.6, max: 1.25, about: 'Radius of the ground ring the masts stand on.' },
    flagLength: { default: 0.6, min: 0.42, max: 0.82, about: 'Length of each storm pennant from its mast.' },
    flagHeight: { default: 0.26, min: 0.18, max: 0.34, about: 'Depth of each pennant below its hoist.' },
    climb: { default: 0.3, min: 0.22, max: 0.38, about: 'Share of the play the flags take climbing the masts together.' },
    flashGap: { default: 0.18, min: 0.1, max: 0.24, about: 'Seconds between one masthead flare and the next, in sequence.' },
    flashTime: { default: 0.42, min: 0.35, max: 0.52, about: 'How long each amber flare burns at its masthead, in seconds.' },
    flashSize: { default: 0.62, min: 0.4, max: 0.85, about: 'Radius of each amber flare at the masthead.' },
    sparks: { default: 16, min: 6, max: 28, about: 'Amber embers thrown from each masthead flare.' },
    sparkSpeed: { default: 1.6, min: 0.9, max: 2.4, about: 'Throw speed of the embers in units per second.' },
    gust: { default: 20, min: 8, max: 34, about: 'Storm wind streaks crossing the mast ring.' },
    flutter: { default: 1, min: 0.3, max: 2, about: 'Strength of the pennants\' flutter in the storm wind.' },
  },
  variants: {
    squall: {
      about: 'A fast, tight squall: three low masts whose amber flares chase each other in quick succession.',
      speed: 1.3,
      params: { masts: 3, ringRadius: 0.7, mastHeight: 1.4, flagLength: 0.48, flagHeight: 0.22, climb: 0.22, flashGap: 0.1, flashTime: 0.38, flashSize: 0.55, sparks: 24, sparkSpeed: 2.1, gust: 30, flutter: 1.8 },
    },
    watch: {
      about: 'Two tall signal masts with long slow banners and wide, unhurried amber flares.',
      speed: 0.85,
      params: { masts: 2, mastHeight: 2.05, ringRadius: 0.85, flagLength: 0.82, flagHeight: 0.32, climb: 0.36, flashGap: 0.24, flashTime: 0.5, flashSize: 0.62, sparks: 16, sparkSpeed: 1.4, gust: 10, flutter: 0.5 },
    },
    beacons: {
      about: 'Only the amber beacons, their embers and the storm gusts remain, flaring in sequence over the ground glow.',
      parts: { masts: { off: true }, flags: { off: true } },
      params: { masts: 3, flashGap: 0.14, flashSize: 0.58, sparks: 28, sparkSpeed: 1.9, gust: 22 },
    },
    redAlert: {
      about: 'A crimson alert: red storm flags snap in heavy gusts while white-hot flares race around the ring.',
      colors: ['#ff3b30', '#8f1414', '#ffe6b0'],
      params: { masts: 3, ringRadius: 1.05, flagLength: 0.7, flagHeight: 0.3, flashGap: 0.11, flashSize: 0.6, sparkSpeed: 2.2, gust: 26, flutter: 1.6 },
    },
  },
  build(fx) {
    storm(fx, false);
  },
  reduced(fx) {
    storm(fx, true);
  },
});
