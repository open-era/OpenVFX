import { bump, clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { eightStar } from '../../shapes/eight-pointed-star-rise.ts';

type Params = 'height' | 'width' | 'starSize' | 'climb' | 'spin' | 'inner' | 'sharp' | 'sparks' | 'spread';

const DURATION = 1.6;
const UP = Math.PI / 2;

/** Shared builder for the normal and the calm reduced-motion play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height: H, width, starSize, climb, spin, inner, sharp, sparks, spread } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  const W = width * k;
  const starR = starSize * (0.65 + 0.35 * k);
  const starTop = climb * H;
  const spinRad = calm ? 0 : spin;
  const baseSize = Math.max(0.55, 1.05 * starSize * (0.7 + 0.3 * k));

  // ---- 1. Beam: a vertical column of light that shoots up from the ground, holds, then lifts away upward.
  // The tail stays on the ground while the head climbs; later the tail rises to meet the head so the column
  // leaves the ground and closes geometrically, with nothing left behind in the flat themes.
  const beamAt = 0.02;
  const beamDur = 1.35;
  const beamHead = (u: number): number => ease.outCubic(clamp01(u / (calm ? 0.44 : 0.26)));
  const beamTail = (u: number): number => {
    const start = calm ? 0.5 : 0.48;
    const span = calm ? 0.5 : 0.48;
    return ease.inOut(clamp01((u - start) / span));
  };
  const beamW = (u: number): number => keys([0, W * 0.14], [0.09, W], [0.8, W], [0.97, W * 0.8], [1, W * 0.4])(u);

  // Outer aura of the column: warm at the foot, shifting to the cool rim at the top.
  fx.ribbon({
    name: 'beam', at: beamAt, dur: beamDur, segments: 20,
    path: (s) => [0, H * s],
    head: beamHead, tail: beamTail,
    width: (u) => Math.max(0, 2.15 * beamW(u)),
    taper: (s) => 0.42 + 0.58 * Math.pow(1 - s, 0.8),
    color: ['primary', 'accent', 'secondary'],
    alpha: 1, glow: 0.7,
  });
  // Hot inner core of the column.
  fx.ribbon({
    name: 'beam', at: beamAt, dur: beamDur, segments: 20,
    path: (s) => [0, H * s],
    head: beamHead, tail: beamTail,
    width: (u) => Math.max(0, beamW(u)),
    taper: (s) => 0.28 + 0.72 * Math.pow(1 - s, 0.55),
    color: ['core', 'primary', 'primary'],
    alpha: 1, glow: 0.9,
  });

  // ---- 2. Eight-pointed star: climbs the beam spinning, pulses as it reaches the top, then winks out.
  const starAt = 0.12;
  const starDur = 1.26;
  const riseSpan = calm ? 0.8 : 0.72;
  const starY = (u: number): number => {
    const r = clamp01(u / riseSpan);
    const e = calm ? ease.smooth(r) : ease.outCubic(r);
    return 0.34 + (starTop - 0.34) * e;
  };
  const starScale = (u: number): number => {
    const grow = ease.outCubic(clamp01(u / 0.2));
    const out = 1 - ease.inCubic(clamp01((u - 0.8) / 0.2));
    const pulse = calm ? 1 : 1 + 0.07 * Math.sin(clamp01((u - 0.62) / 0.18) * Math.PI);
    return (0.26 + 0.74 * grow) * out * pulse;
  };
  const turn = (u: number): number => spinRad * (calm ? 0.35 * ease.smooth(u) : ease.outCubic(clamp01(u / riseSpan)));

  // Broad secondary star behind the main one: a bold flat silhouette and a soft halo in glowing themes.
  fx.shape(eightStar, {
    name: 'star', at: starAt, dur: starDur,
    pos: (u) => [0, starY(u)],
    size: (u) => Math.max(0, starR * 1.12 * starScale(u)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1, glow: 0.6,
    p: { inner: inner * 0.94, sharp: sharp * 0.92, turn, core: 0.2 },
  });
  // Main eight-pointed star: lit facets around a white-hot core.
  fx.shape(eightStar, {
    name: 'star', at: starAt, dur: starDur,
    pos: (u) => [0, starY(u)],
    size: (u) => Math.max(0, starR * starScale(u)),
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: 1, glow: 0.9,
    p: { inner, sharp, turn, core: 0.26 },
  });

  // ---- 3. Ground base: an eight-pointed sigil laid flat under the beam, ringed by an opening shock ring.
  const baseAt = 0;
  const baseDur = calm ? 0.95 : 0.82;
  fx.shape(eightStar, {
    name: 'base', space: 'ground', at: baseAt, dur: baseDur,
    pos: [0, 0.06],
    size: (u) => Math.max(0, baseSize * (0.55 + 0.45 * ease.outCubic(clamp01(u / 0.3)))),
    color: 'accent', color2: 'secondary', color3: 'primary',
    alpha: keys([0, 0], [0.08, 1], [0.55, 0.95], [1, 0]),
    glow: 0.7,
    p: { inner: inner * 1.05, sharp: sharp * 0.85, turn, core: 0.18 },
  });
  fx.shape(ring, {
    name: 'base', space: 'ground', at: baseAt, dur: baseDur,
    pos: [0, 0.06],
    size: baseSize * 1.06,
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: keys([0, 0], [0.07, 1], [0.5, 0.95], [1, 0]),
    glow: 0.75,
    p: { radius: ramp(0.22, 0.86, ease.outCubic), width: ramp(0.18, 0.05, ease.out), bloom: 0.7 },
  });

  // ---- 4. Flare: an eight-rayed flash where the star reaches the top of the column.
  const arrival = starAt + starDur * riseSpan;
  const flareAt = Math.max(0.08, arrival - (calm ? 0.1 : 0.14));
  fx.shape(burst, {
    name: 'flare', at: flareAt, dur: calm ? 0.42 : 0.44,
    pos: [0, starTop],
    size: starR * (calm ? 1.35 : 1.55),
    rot: Math.PI / 8,
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: keys([0, 0], [0.12, 1], [0.45, 0.9], [1, 0]),
    glow: 0.85,
    p: { radius: ramp(0.18, 0.9, ease.outCubic), spikes: 8, sharp: 1.7, inner: 0.2, jitter: 0 },
  });

  // ---- 5. Sparks: motes shed along the column, buoyant so they keep rising with their own gravity.
  const sparkCount = Math.round(sparks * n);
  if (sparkCount > 0) {
    fx.sprites({
      name: 'sparks', sprite: 'mote', at: 0.1, dur: 1.2, count: sparkCount, emit: 0.7,
      from: { shape: 'line', from: [0, 0.15], to: [0, starTop * 0.9] },
      dir: UP, spread,
      speed: [0.7, 1.9], gravity: -1.4, drag: 1.2,
      life: [0.35, 0.6],
      size: [0.055, 0.1], aspect: [1.4, 2.4], rot: 'velocity', sizeOver: bump(0.2),
      alphaOver: pix ? undefined : keys([0, 0.5], [0.12, 1], [0.55, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: flat ? 0.6 : 1,
    });
  }

  // ---- Extra: a warm swell at the foot as the column launches, and the matching chime and thump.
  if (soft) {
    fx.shape(ring, {
      name: 'base', space: 'ground', at: 0, dur: 0.5,
      pos: [0, 0.06], size: baseSize * 1.5,
      color: 'primary', color2: 'core', color3: 'accent',
      alpha: keys([0, 0], [0.12, 0.9], [1, 0]), glow: 0.8,
      p: { radius: ramp(0.15, 0.88, ease.outCubic), width: ramp(0.12, 0.02, ease.out), bloom: 0.6 },
    });
  }

  fx.feel({ at: arrival, shake: calm ? 0.05 : 0.16, zoom: calm ? 0.02 : 0.04 });
  fx.sound('rise', { at: 0, pitch: 1.15, volume: 0.8 });
  fx.sound('chime', { at: arrival, pitch: 1.2, volume: 0.7 });
}

export default defineEffect({
  id: 'beam.eight-pointed-star-rise',
  title: 'Eight-pointed star beam',
  category: 'beam',
  use: 'A spell or level-up rises from a spot: play at the character\'s feet to shoot a pillar of light up with an eight-pointed star climbing through it.',
  find: {
    en: ['eight pointed star', 'eight-pointed star rising beam', 'rising star beam', 'star pillar of light', 'ascending eight point star', 'holy star column'],
    zh: ['八角星', '八角星上升光束', '星星光柱上升', '八芒星升起', '星柱上升', '八角星光柱'],
  },
  events: ['spell.cast', 'levelup', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.5,
  center: [0, 1.5],
  kind: 'lightcast',
  objects: [],
  params: {
    height: { default: 3.3, min: 2.4, max: 4.1, about: 'Height of the rising beam column in units.' },
    width: { default: 0.38, min: 0.22, max: 0.6, about: 'Width of the beam column at its middle in units.' },
    starSize: { default: 0.78, min: 0.5, max: 1.0, about: 'Half-size of the eight-pointed star in units.' },
    climb: { default: 0.72, min: 0.45, max: 0.86, about: 'How far up the beam the star climbs, as a share of the height.' },
    spin: { default: 1.2, min: 0, max: 3.14, about: 'Radians the star turns as it climbs; 0 keeps it upright.' },
    inner: { default: 0.3, min: 0.18, max: 0.52, about: 'Waist of the star between its points, as a share of its radius.' },
    sharp: { default: 2.8, min: 1.4, max: 4, about: 'How slender the eight points are; higher is sharper.' },
    sparks: { default: 20, min: 4, max: 36, about: 'How many motes rise along the column.' },
    spread: { default: 0.38, min: 0.12, max: 0.95, about: 'Fan angle of the rising motes in radians.' },
  },
  variants: {
    golden: {
      about: 'A warm golden ascension with a larger, faster-spinning star and a richer shower of motes.',
      colors: ['#ffcf47', '#ff8a2a', '#fff3b0'],
      params: { height: 3.9, starSize: 0.94, spin: 2.6, sparks: 30 },
    },
    quick: {
      about: 'A short, tight beam whose small star snaps up and winks out in a beat.',
      params: { height: 2.5, width: 0.24, starSize: 0.56, climb: 0.66, sharp: 2.9, sparks: 8 },
      speed: 1.3,
    },
    grand: {
      about: 'A tall, broad column carrying a big slow-turning star and a thick shower of motes.',
      params: { height: 4.1, width: 0.54, starSize: 1.0, climb: 0.86, spin: 2.0, inner: 0.44, sharp: 1.8, sparks: 34 },
      speed: 0.82,
    },
    needle: {
      about: 'A needle-thin blade of pale light carrying a very sharp, small star.',
      colors: ['#9ad8ff', '#5a7cff', '#e8fbff'],
      params: { width: 0.22, starSize: 0.7, climb: 0.8, inner: 0.24, sharp: 3.4, sparks: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
