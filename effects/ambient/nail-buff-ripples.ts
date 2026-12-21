import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { buffRipple, fingerTip, nailBuffer, nailGleam, nailPlate } from '../../shapes/nail-buff-ripples.ts';

type Controls =
  | 'reach' | 'strokes' | 'sway' | 'bufferSize' | 'padTilt'
  | 'rippleWidth' | 'rings' | 'wobble' | 'dust' | 'gleam' | 'nailSize';

/** One buffing loop, a whole number of drawings at 12 and 15 a second. */
const PERIOD = 2;
/** Seconds the scene takes to pack away after stop(). */
const RELEASE = 0.45;
/** Seconds of the release over which standing layers and particles shrink shut. */
const CLOSE_CUT = 0.38;
/** The ripple shape's ring radius as a share of its quad half-size. */
const RING_RADIUS = 0.72;

/** Both versions share one builder; `calm` is the reduced-motion one: a slow soft polish, no wobble. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { reach, strokes, sway, bufferSize, padTilt, rippleWidth, rings, wobble, dust, gleam, nailSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const ns = nailSize;
  const solid = fx.look.solid > 0;
  const closeK = (e: number): number => 1 - ease.in(clamp01(e / CLOSE_CUT));
  // Even stroke count keeps the buffer and the wave layers whole periods of the loop.
  const n = calm ? 2 : 2 * Math.max(1, Math.min(3, Math.round(strokes / 2)));
  const cycles = calm ? 1 : n / 2;
  const interval = PERIOD / n;
  const seam = calm ? PERIOD : interval;
  const swayNow = sway * (calm ? 0.34 : 1);
  const rock = calm ? 0.04 : 0.09;
  // Seeded choices: a slightly different hand each play.
  const lean = fx.rand.range(-0.07, 0.07);
  const driftY = fx.rand.range(0.04, 0.18);
  const jitter = fx.rand.range(0.85, 1.15);

  const base: [number, number] = [0.05, 0.05];
  const fingerPos: [number, number] = [base[0] - 0.47 * ns, base[1] - 0.17 * ns];
  const platePos: [number, number] = [base[0], base[1] + 0.03 * ns];
  const bsK = bufferSize * k;
  const bufferY = 0.36 + 0.28 * (ns - 1) + 0.34 * bsK;
  const bufferX = (u: number): number => base[0] - 0.25 + swayNow * Math.sin(TAU * cycles * u);
  const bufferRot = (u: number): number => -(padTilt + lean + rock * Math.cos(TAU * cycles * u));

  // 1. Air ripples pushed out from the buffing contact on every stroke, behind the hand.
  const drift = 0.34 * reach * k;
  const rise = driftY * reach * k;
  const s0 = 0.42 * k;
  const s1 = (reach * k) / RING_RADIUS;
  fx.shape(buffRipple, {
    name: 'ripples', at: 0, dur: seam, loop: true,
    pos: (u: number): [number, number] => [0.16 + drift * u, 0.42 + rise * u],
    size: (u: number): number => s0 + (s1 - s0) * ease.outCubic(clamp01(u / 0.88)),
    alpha: keys([0, 0], [0.07, 1], [0.62, 1], [1, 0]),
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: 0.55,
    close: { size: closeK },
    p: {
      radius: RING_RADIUS, width: rippleWidth, rings: Math.max(1, Math.round(rings)),
      wobble: calm ? 0 : wobble, focus: 0.55, bloom: 0.9,
    },
  });

  // 2. The fingertip and the polished nail plate lying on it.
  fx.shape(fingerTip, {
    name: 'nail', dur: PERIOD, pos: fingerPos, size: 1.25 * ns,
    color: 'secondary', color2: 'primary', color3: 'accent',
    close: { size: closeK },
  });
  fx.shape(nailPlate, {
    name: 'nail', dur: PERIOD, pos: platePos, size: 0.78 * ns,
    color: 'primary', color2: 'accent', color3: 'core',
    close: { size: closeK },
  });

  // 3. A polish gleam sweeping across the plate in step with each stroke.
  if (gleam > 0.001) {
    const gw = gleam * k * (solid ? 1.15 : 1);
    fx.shape(nailGleam, {
      name: 'gleam', at: 0, dur: seam, loop: true,
      pos: platePos, size: 0.78 * ns,
      color: 'core', color2: 'accent',
      glow: 0.75,
      close: { size: closeK },
      p: {
        halfW: 0.64, halfH: 0.42, corner: 0.26, tilt: 0.1,
        width: (u: number): number => 0.28 * gw * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.6),
        pos: (u: number): number => -0.62 + 1.24 * ease.inOut(clamp01(u)),
      },
    });
  }

  // 4. The emery buffer pressed on the nail, rubbing back and forth across it.
  fx.shape(nailBuffer, {
    name: 'buffer', dur: PERIOD,
    pos: (u: number): [number, number] => [bufferX(u), bufferY],
    size: [0.52 * bsK, 0.35 * bsK],
    rot: bufferRot,
    color: 'accent', color2: 'secondary', color3: 'core',
    close: { size: closeK },
  });

  // 5. Fine buffing dust and bright glints kicked off the nail by each stroke, drifting up on their own gravity.
  if (dust > 0.001) {
    const contact: [number, number] = [0.16, 0.38 + 0.16 * (ns - 1)];
    const dustDur = seam;
    const lifeMin = calm ? 0.8 : interval * 0.5;
    const lifeMax = calm ? 1.5 : interval * 0.86;
    const count = dust * fx.intensity * (calm ? 0.3 : 1);
    fx.sprites({
      name: 'dust', sprite: 'mote', at: 0, dur: dustDur,
      count: Math.max(1, Math.round(count)), life: [lifeMin, lifeMax],
      from: { shape: 'disc', r: 0.24 * ns, at: contact },
      dir: 0.26, spread: 0.95, speed: [0.8 * k, 2.2 * k], gravity: -0.9, drag: 1.6,
      size: [0.045 * jitter, 0.095 * jitter], sizeOver: (u: number): number => 1 - 0.55 * u,
      aspect: [1.0, 1.8], rot: [0, TAU], spin: [-1.5, 1.5],
      color: ['core', 'accent', 'primary'], alphaOver: fall(0.2), glow: 0.9,
      close: { size: closeK, alpha: (e: number): number => 1 - clamp01(e / 0.42) },
    });
    fx.sprites({
      name: 'dust', sprite: 'spark', at: 0, dur: dustDur,
      count: Math.max(1, Math.round(count * 0.45)), life: [lifeMin * 0.7, lifeMax * 0.85],
      from: { shape: 'disc', r: 0.2 * ns, at: contact },
      dir: 0.22, spread: 0.8, speed: [1.4 * k, 3.2 * k], gravity: -0.7, drag: 1.4,
      size: [0.04 * jitter, 0.085 * jitter], sizeOver: (u: number): number => 1 - 0.6 * u,
      aspect: [2.0, 3.6], rot: 'velocity',
      color: ['core', 'accent'], alphaOver: fall(0.15), glow: 1,
      close: { size: closeK, alpha: (e: number): number => 1 - clamp01(e / 0.42) },
    });
  }

  fx.sound('hiss', { loop: true, volume: 0.32, pitch: 1.12 });
  fx.sound('shimmer', { at: 0.08, volume: 0.18 });
}

export default defineEffect({
  id: 'ambient.nail-buff-ripples',
  title: 'Nail buffing air ripples',
  category: 'ambient',
  kind: 'rings',
  objects: ['nail', 'buffer'],
  use: 'Place over a character being groomed or at a salon vanity while a nail buffer strokes a fingernail and sends repeating air ripples outward; stop it when the buffing ends.',
  find: {
    en: ['nail buffing', 'nail file', 'polish nail', 'air ripples from buffing', 'manicure', 'emery board scrub', 'salon nails'],
    zh: ['美甲打磨', '指甲抛光', '打磨指甲', '美甲店', '指甲锉', '空气波纹'],
  },
  events: ['buff.luck'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 2.6,
  center: [0.2, 0.3],
  extentMax: 3.45,
  params: {
    reach: { default: 1.5, min: 1.1, max: 2, about: 'Radius the air ripples expand to, in units.' },
    strokes: { default: 4, min: 2, max: 6, about: 'Polishing strokes per loop, rounded to an even count: 2 is a slow polish, 6 a brisk scrub.' },
    sway: { default: 0.34, min: 0.16, max: 0.46, about: 'How far each stroke moves the buffer across the nail, in units.' },
    bufferSize: { default: 1, min: 0.7, max: 1.35, about: 'Size of the nail buffer, as a share of its usual size.' },
    padTilt: { default: 0.26, min: 0.05, max: 0.55, about: 'Tilt of the buffer against the nail, in radians.' },
    rippleWidth: { default: 0.15, min: 0.09, max: 0.26, about: 'Thickness of the air-ripple bands as a share of each ripple.' },
    rings: { default: 2, min: 1, max: 3, about: 'Concentric bands in each air ripple, rounded to whole bands.' },
    wobble: { default: 0.5, min: 0, max: 1, about: 'How wavy and uneven the ripple rings look; 0 for perfectly even rings.' },
    dust: { default: 14, min: 0, max: 24, about: 'Buffing dust motes thrown off by each stroke; 0 for none.' },
    gleam: { default: 1, min: 0, max: 1.5, about: 'Strength of the polish gleam sweeping across the nail; 0 for none.' },
    nailSize: { default: 1, min: 0.8, max: 1.25, about: 'Size of the fingertip and nail, as a share of their usual size.' },
  },
  variants: {
    glitter: {
      about: 'A glitter polish in pink and gold: quick strokes, lots of sparkling dust and a strong gleam.',
      colors: ['#ff5fb0', '#7a1f57', '#ffe08a', '#ffffff'],
      params: { dust: 22, gleam: 1.4, reach: 1.75, rippleWidth: 0.19, strokes: 6, wobble: 0.35 },
    },
    softSpa: {
      about: 'A calm spa treatment in lavender: slow gentle strokes, wide soft ripples and a little dust.',
      colors: ['#b58cff', '#4a3585', '#f1e6ff'],
      params: { strokes: 2, reach: 1.65, rippleWidth: 0.22, sway: 0.3, dust: 5, gleam: 0.75, wobble: 0.85 },
    },
    quickShine: {
      about: 'A brisk quick shine in cool cyan: fast tight strokes, small quick ripples and plenty of flying dust.',
      colors: ['#7df7ff', '#1d5d7a', '#e9ffff'],
      params: { strokes: 6, reach: 1.25, rippleWidth: 0.11, sway: 0.4, dust: 18, gleam: 0.9, padTilt: 0.3 },
    },
    airOnly: {
      about: 'Ripples, dust and a stray gleam alone with the nail and buffer hidden, for drawing over your own hand.',
      parts: { nail: { off: true }, buffer: { off: true }, gleam: { off: true } },
      params: { reach: 1.85, rippleWidth: 0.19, dust: 14, wobble: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
