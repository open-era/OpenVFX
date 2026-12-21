import { bump, clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chiliPod, ironHook, ropeKnot } from '../../shapes/ambient-hanging-peppers-pause.ts';

type Params =
  | 'pods'
  | 'length'
  | 'podSize'
  | 'plump'
  | 'podSpread'
  | 'swing'
  | 'catchPoint'
  | 'freezeAt'
  | 'waveLag'
  | 'curl'
  | 'motes';

/** Whole play length in seconds. */
const DURATION = 2.9;
/** The bunch starts closing away once the pause has been held. */
const EXIT_START = 2.15;
const EXIT_END = 2.78;

/** Shared builder for the normal play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const n = Math.max(1, Math.round(p.pods));
  const cordLen = p.length;
  const sizeK = Math.sqrt(fx.intensity);

  // The swing runs from the far right, back through vertical to the far left and starts its return;
  // it is caught partway back, so the frozen angle is `catchPoint` of the arc off vertical.
  const side = fx.rand.sign();
  const pattern = fx.rand.sign();
  const omega = (2 * Math.PI - Math.acos(-p.catchPoint)) / p.freezeAt;

  const lagAt = (s: number): number => (cordLen > 0 ? clamp01(s / cordLen) * p.waveLag : 0);
  const swayAt = (s: number, t: number): number => {
    const tau = calm ? p.freezeAt : Math.min(t - lagAt(s), p.freezeAt);
    return side * p.swing * Math.cos(omega * tau);
  };
  // Integrate the cord's tangent angle along its arc length so the lower cord trails the top in a wave.
  const spine = (s: number, t: number): Vec2 => {
    const steps = 12;
    const ds = s / steps;
    let x = 0;
    let y = 0;
    for (let k = 0; k < steps; k += 1) {
      const a = swayAt((k + 0.5) * ds, t);
      x += Math.sin(a) * ds;
      y -= Math.cos(a) * ds;
    }
    return [x, y];
  };

  // Where each pod is tied along the cord.
  const top = Math.min(0.52, cordLen * 0.22);
  const tail = Math.min(0.3, cordLen * 0.12);
  const span = Math.max(0.04, cordLen - top - tail);
  const step = n > 1 ? span / (n - 1) : 0;
  const attach: number[] = [];
  for (let i = 0; i < n; i += 1) attach.push(n > 1 ? top + i * step : top + span * 0.5);

  // Seeded variation for each pod: which side it hangs on, its length, hook and lean.
  const sds: number[] = [];
  const sizes: number[] = [];
  const bends: number[] = [];
  const fans: number[] = [];
  for (let i = 0; i < n; i += 1) {
    sds.push(pattern * (i % 2 === 0 ? 1 : -1));
    sizes.push(0.86 + 0.28 * fx.rand.range(0, 1));
    bends.push(0.42 + 0.58 * fx.rand.range(0, 1));
    fans.push(0.84 + 0.18 * fx.rand.range(0, 1));
  }

  const exitPos = (u: number): number => clamp01((u * DURATION - EXIT_START) / (EXIT_END - EXIT_START));
  const exitK = (u: number): number => 1 - ease.inOut(exitPos(u));
  const exitAlpha = (u: number): number => 1 - ease.smooth(exitPos(u));

  const podRot = (i: number, u: number): number =>
    swayAt(attach[i] ?? top, u * DURATION) + (sds[i] ?? 1) * p.podSpread * (fans[i] ?? 1);
  const podPos = (i: number, u: number): Vec2 => {
    const [ax, ay] = spine(attach[i] ?? top, u * DURATION);
    const rot = podRot(i, u);
    const len = p.podSize * sizeK * (sizes[i] ?? 1) * 0.97;
    return [ax + Math.sin(rot) * len, ay - Math.cos(rot) * len];
  };
  const podHalf = (i: number): number => p.podSize * sizeK * (sizes[i] ?? 1);

  // 1. Iron nail the loop rests on, behind the cord loop.
  fx.shape(ironHook, {
    name: 'hook',
    pos: [0, 0.265],
    size: u => 0.34 * sizeK * exitK(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: exitAlpha,
    glow: 0.08,
    p: { gauge: 1 },
  });

  // 2. The long cord, bending in a wave while it swings and snapping straight as the catch ripples down it.
  fx.ribbon({
    name: 'cord',
    path: (s, u) => spine(s * cordLen, u * DURATION),
    head: 1,
    tail: 0,
    width: u => 0.085 * sizeK * exitK(u),
    alpha: exitAlpha,
    color: ['accent', 'secondary', 'accent'],
    glow: 0.18,
    segments: 22,
  });

  // 3. Looped rope knot with its wrapped knot and frayed tails, resting on the nail.
  fx.shape(ropeKnot, {
    name: 'cord',
    pos: [0, -0.04],
    size: u => 0.38 * sizeK * exitK(u),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: exitAlpha,
    glow: 0.12,
    p: { wrap: 9 },
  });

  // 4. The strung chili pods with their calyx caps and stems, alternating down both sides of the cord.
  for (let i = 0; i < n; i += 1) {
    const sd = sds[i] ?? 1;
    fx.shape(chiliPod, {
      name: 'pods',
      pos: u => podPos(i, u),
      size: u => podHalf(i) * exitK(u),
      rot: u => podRot(i, u),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: exitAlpha,
      glow: 0.14,
      p: { bend: sd * p.curl * (bends[i] ?? 1), plump: p.plump, gloss: 0.85, dry: 0.55 },
    });
  }

  // 5. Crisp pause rings: one at the nail as the hook catches, one running down to the frozen tip.
  const ringAt = calm ? 0.35 : p.freezeAt;
  const ringSize = 1.12 * sizeK;
  const ringParams = {
    radius: (u: number) => 0.24 + 0.54 * ease.outCubic(u),
    width: (u: number) => 0.14 * (1 - u * u),
    bloom: 0.4,
  };
  fx.shape(ring, {
    name: 'pauseRing',
    at: ringAt,
    dur: 0.54,
    pos: [0, 0],
    size: u => ringSize * (1 - ease.inCubic(clamp01((u - 0.55) / 0.45))),
    color: 'accent',
    color2: 'core',
    glow: 0.48,
    p: ringParams,
  });
  const bottomFrozen = spine(attach[n - 1] ?? top, DURATION);
  fx.shape(ring, {
    name: 'pauseRing',
    at: ringAt + (calm ? 0.16 : p.waveLag * 0.8),
    dur: 0.46,
    pos: bottomFrozen,
    size: u => ringSize * 0.8 * (1 - ease.inCubic(clamp01((u - 0.55) / 0.45))),
    color: 'accent',
    color2: 'core',
    glow: 0.48,
    p: ringParams,
  });

  // 6. Fine paprika dust shaken loose as the string stops, drifting up and hanging in the sunlight.
  const dustAt = calm ? 0.35 : p.freezeAt + p.waveLag * 0.35;
  const dustFrom = spine(attach[0] ?? top, DURATION);
  const dustTo = spine(n > 1 ? (attach[n - 1] ?? cordLen * 0.85) : cordLen * 0.85, DURATION);
  fx.sprites({
    name: 'dustMotes',
    sprite: 'mote',
    at: dustAt,
    dur: 0.9,
    count: Math.max(1, Math.round(p.motes * fx.intensity)),
    emit: 0.14,
    life: [0.42, 0.74],
    from: { shape: 'line', from: dustFrom, to: dustTo },
    spread: 0,
    speed: calm ? [0.04, 0.14] : [0.16, 0.46],
    drag: 1.8,
    gravity: calm ? -0.05 : -0.18,
    size: [0.06 * sizeK, 0.11 * sizeK],
    sizeOver: bump(0.25),
    alphaOver: fall(0.35, ease.out),
    color: ['core', 'accent', 'primary'],
    glow: 0.65,
  });

  // Sounds and feel: a dry breeze while it sways, a sharp tick as it catches, a faint jolt in the camera.
  fx.sound('wind', { volume: 0.32, pitch: 0.9 });
  fx.sound('tick', { at: ringAt, volume: 0.5, pitch: 1.08 });
  fx.feel({ at: ringAt, shake: calm ? 0.03 : 0.09 });
  fx.signal('freeze', ringAt);
}

export default defineEffect({
  id: 'ambient.hanging-peppers-pause',
  title: 'Hanging peppers pause mid sway',
  category: 'ambient',
  use: 'Hang a strung bunch of dried chili peppers from a beam or market stall to show a breeze swinging it, then catching it dead partway through the swing.',
  find: {
    en: [
      'hanging peppers pause mid sway',
      'strung chili peppers freeze mid swing',
      'ristra stops partway through swing',
      'dried chillies hanging and pausing',
      'pepper string arrested mid air',
    ],
    zh: ['悬挂的辣椒串在半空定格', '辣椒串摇摆中途暂停', '干辣椒串挂在梁上停下', '辣椒串由摆动突然静止'],
  },
  events: ['checkpoint', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.9,
  center: [0, -1.54],
  kind: 'jolt',
  objects: ['cord', 'pods', 'hook'],
  params: {
    pods: { default: 6, min: 3, max: 9, about: 'Number of chili pods strung along the hanging cord.' },
    length: { default: 2.75, min: 2.0, max: 3.5, about: 'Length of the hanging cord in effect units.' },
    podSize: { default: 0.46, min: 0.34, max: 0.62, about: 'Half-length of each chili pod in effect units.' },
    plump: { default: 0.55, min: 0.35, max: 0.75, about: 'Fatness of every chili pod.' },
    podSpread: { default: 0.4, min: 0.18, max: 0.62, about: 'How far the pods fan out from the cord in radians.' },
    swing: { default: 0.52, min: 0.28, max: 0.78, about: 'Swing arc to either side of vertical in radians.' },
    catchPoint: { default: 0.42, min: 0.15, max: 0.86, about: 'How far back along the return swing the string is caught.' },
    freezeAt: { default: 1.25, min: 0.8, max: 1.6, about: 'Seconds of sway before the string catches and pauses.' },
    waveLag: { default: 0.22, min: 0.05, max: 0.34, about: 'Seconds each lower pod trails the one above it.' },
    curl: { default: 0.45, min: 0.15, max: 0.75, about: 'How strongly each pod tip hooks sideways.' },
    motes: { default: 7, min: 2, max: 16, about: 'Paprika dust motes shaken loose as the string stops.' },
  },
  variants: {
    driedRed: {
      about: 'Sun-dried crimson pods with golden straw twine and pale calyx caps, the classic ristra look.',
      colors: ['#d93024', '#7c1610', '#c9a24a', '#ffe2b0'],
      params: { plump: 0.6, curl: 0.5 },
    },
    mini: {
      about: 'A short little bunch of four pods on a stubby cord that catches quickly near the middle.',
      params: { pods: 4, length: 2.0, podSize: 0.34, podSpread: 0.32, swing: 0.44, catchPoint: 0.4, freezeAt: 0.85, waveLag: 0.12, curl: 0.35, motes: 3 },
      scale: 0.8,
      speed: 1.15,
    },
    heavy: {
      about: 'A long heavy braid of eight fat pods that swings wide and catches late with a strong ripple.',
      params: { pods: 8, length: 3.4, podSize: 0.6, plump: 0.72, podSpread: 0.56, swing: 0.72, catchPoint: 0.72, freezeAt: 1.5, waveLag: 0.3, curl: 0.6, motes: 12 },
      speed: 0.85,
    },
    amberQuiet: {
      about: 'Warm amber pods hang tightly, catch almost upright and shake loose no dust motes.',
      colors: ['#e8901c', '#7a360a', '#b99a3a', '#ffe3a0'],
      params: { podSpread: 0.22, catchPoint: 0.2, swing: 0.4, freezeAt: 1.0, waveLag: 0.08, motes: 2, curl: 0.3 },
      parts: { dustMotes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
