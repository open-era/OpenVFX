import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { crescentMoon, measureArc, sparkStar } from '../../shapes/moon-star-angle.ts';

type Param =
  | 'separation' | 'reach' | 'aim' | 'arcRadius' | 'weight'
  | 'graduations' | 'bodySize' | 'digits' | 'travel';

const DURATION = 2.8;
const DEG = Math.PI / 180;

/** Shared builder for the full and reduced-motion versions; `calm` shows the finished measurement without the sweep. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const phase = fx.rand.range(-0.9, 0.9);

  const sepDeg = p.separation;
  const sep = sepDeg * DEG;
  const aim = p.aim * DEG;
  // Upright pair: the moon sits counter-clockwise of the star, both swung by `aim`.
  const aMoon = Math.PI / 2 + aim + sep / 2;
  const aStar = Math.PI / 2 + aim - sep / 2;
  const aMid = Math.PI / 2 + aim;
  const moonDir: [number, number] = [Math.cos(aMoon), Math.sin(aMoon)];
  const starDir: [number, number] = [Math.cos(aStar), Math.sin(aStar)];
  const midDir: [number, number] = [Math.cos(aMid), Math.sin(aMid)];

  const R = p.reach * k;
  const origin: [number, number] = [0, -1.0 * k];
  const moonPos: [number, number] = [origin[0] + moonDir[0] * R, origin[1] + moonDir[1] * R];
  const starPos: [number, number] = [origin[0] + starDir[0] * R, origin[1] + starDir[1] * R];

  const arcR = p.arcRadius * k;
  const weight = p.weight * k;
  const body = p.bodySize * k;
  const digits = p.digits * k;
  const bandW = weight * 1.3;
  const minorLen = 0.105 * k * (0.85 + 0.15 * chunk);
  const majorLen = 0.185 * k * (0.85 + 0.15 * chunk);
  const tickCount = Math.max(2, Math.min(40, Math.round(p.graduations)));
  const majorEvery = Math.max(1, Math.round((10 * tickCount) / Math.max(sepDeg, 1)));

  // The arc's quad is fitted to the fan it draws (observer offset in its own uv), so its box stays tight.
  const reachTip = arcR + bandW * 0.5 + weight * 1.1 + majorLen + weight * 0.45;
  const originExt = weight * 3.2;
  const xMin = Math.min(reachTip * Math.cos(aMoon), reachTip * Math.cos(aStar), -originExt);
  const xMax = Math.max(reachTip * Math.cos(aMoon), reachTip * Math.cos(aStar), originExt);
  const yMax = Math.max(reachTip * Math.sin(aMoon), reachTip * Math.sin(aStar),
    aStar <= Math.PI / 2 && aMoon >= Math.PI / 2 ? reachTip : 0);
  const bboxX = (xMin + xMax) / 2;
  const bboxY = (yMax - originExt) / 2;
  const arcHalf = Math.max(xMax - xMin, yMax + originExt) * 0.5 * 1.03;
  const arcPos: [number, number] = [origin[0] + bboxX, origin[1] + bboxY];

  // Timing: the sight lines draw out and the arc sweeps in one shared `travel` window.
  const travel = p.travel;
  const tStart = 0.08;
  const sightEnd = tStart + travel * 0.92;
  const arcStart = tStart + travel * 0.25;
  const arcEnd = tStart + travel;
  const readAt = arcEnd + 0.06;
  const ex0 = 2.32;
  const ex1 = 2.76;

  const span = (a: number, b: number): number => Math.max(1e-4, b - a);
  const grow = (a: number, b: number, e: (x: number) => number = ease.outCubic) =>
    (u: number): number => e(clamp01((u * DURATION - a) / span(a, b)));
  const fadeOut = (u: number): number => 1 - ease.inCubic(clamp01((u * DURATION - ex0) / span(ex0, ex1)));
  const pop = (a: number): (u: number) => number => (u: number): number => {
    if (u * DURATION < a) return 0;
    return grow(a, a + 0.3, calm ? ease.outCubic : ease.outBack)(u) * fadeOut(u);
  };

  const sightHead = calm ? (): number => 1 : grow(tStart, sightEnd, ease.outCubic);
  const sightTail = grow(ex0, ex1, ease.inOut);
  const sightWidth = (u: number): number => weight * 0.95 * fadeOut(u);
  const ray = (dir: [number, number]) => (s: number): Vec2 => {
    const d = 0.09 * k + (R - 0.09 * k) * s;
    return [origin[0] + dir[0] * d, origin[1] + dir[1] * d];
  };

  // ---- 1. Soft halo behind each marker (a flat ring halo in the flat themes).
  const moonGlow = pop(0.14);
  const starGlow = pop(0.22);
  for (const [pos, sizeCurve] of [
    [moonPos, moonGlow],
    [starPos, starGlow],
  ] as const) {
    if (soft) {
      fx.shape(glow, {
        name: 'glow', dur: DURATION, pos, size: (u) => body * 2.0 * sizeCurve(u),
        color: 'accent', color2: 'accent', glow: 0.3, alpha: (u) => 0.36 * sizeCurve(u),
        p: { radius: 1, power: 2.4 },
      });
    } else {
      fx.shape(ring, {
        name: 'glow', dur: DURATION, pos, size: (u) => body * 1.55 * sizeCurve(u),
        color: 'accent', color2: 'primary', p: { radius: 0.86, width: 0.14, bloom: 0 },
      });
    }
  }

  // ---- 2. Sight lines from the observer out to the moon and out to the star.
  fx.ribbon({
    name: 'sight', dur: DURATION, path: ray(moonDir), head: sightHead, tail: sightTail,
    width: sightWidth, taper: (s) => 0.55 + 0.45 * s, segments: 2,
    color: ['secondary', 'secondary', 'primary'], glow: soft ? 0.2 : 0,
  });
  fx.ribbon({
    name: 'sight', dur: DURATION, path: ray(starDir), head: sightHead, tail: sightTail,
    width: sightWidth, taper: (s) => 0.55 + 0.45 * s, segments: 2,
    color: ['secondary', 'secondary', 'primary'], glow: soft ? 0.2 : 0,
  });

  // ---- 3. Protractor arc around the observer: band, ticks, head dot and origin mark.
  const arcSize = (u: number): number => arcHalf
    * (calm ? grow(0.0, 0.14, ease.outCubic)(u) : grow(0.0, 0.26, ease.outCubic)(u))
    * fadeOut(u);
  fx.shape(measureArc, {
    name: 'arc', dur: DURATION, pos: arcPos, size: arcSize,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.06 : 0,
    p: {
      radius: arcR / arcHalf,
      width: bandW / arcHalf,
      start: aMoon,
      span: -sep,
      sweep: calm ? 1 : grow(arcStart, arcEnd, ease.inOut),
      ticks: tickCount,
      majorEvery,
      tickLen: minorLen / arcHalf,
      majorLen: majorLen / arcHalf,
      tickWidth: (weight * 0.95) / arcHalf,
      tickGap: (weight * 1.1) / arcHalf,
      headSize: (weight * 1.15) / arcHalf,
      originR: (weight * 0.95) / arcHalf,
      originRing: (weight * 1.8) / arcHalf,
      ox: -bboxX / arcHalf,
      oy: -bboxY / arcHalf,
    },
  });

  // ---- 4. The measured subjects: a crescent moon and a sparkle star.
  fx.shape(crescentMoon, {
    name: 'moon', dur: DURATION, pos: moonPos,
    size: (u) => body * 1.22 * moonGlow(u),
    rot: (u) => -0.22 + (calm ? 0 : 0.05 * Math.sin(TAU * u + phase)),
    color: 'accent', color2: 'secondary', color3: 'core', glow: soft ? 0.15 : 0,
  });
  fx.shape(sparkStar, {
    name: 'star', dur: DURATION, pos: starPos,
    size: (u) => body * 1.12 * starGlow(u),
    rot: (u) => (calm ? 0 : 0.14 * Math.sin(TAU * u + phase)),
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.18 : 0,
  });

  // ---- 5. Degree readout outside the tick tips, on the bisector.
  const readR = arcR + majorLen + digits * 1.35;
  const readPop = calm ? grow(0.75, 1.0, ease.outCubic) : grow(readAt, readAt + 0.26, ease.outBack);
  fx.text({
    name: 'readout', dur: DURATION, text: `${Math.round(sepDeg)}°`,
    pos: [origin[0] + midDir[0] * readR, origin[1] + midDir[1] * readR],
    size: (u) => digits * readPop(u) * fadeOut(u),
    color: 'core',
  });

  // ---- 6. Sounds and the measured beat.
  fx.sound('shimmer', { at: calm ? 0.04 : 0.16, volume: 0.26, pitch: 1.25 });
  fx.sound('tick', { at: arcEnd, volume: 0.4, pitch: 1.1 });
  fx.sound('chime', { at: readAt, volume: 0.52, pitch: 1.18 });
  fx.signal('measured', readAt);
}

export default defineEffect({
  id: 'cosmic.moon-star-angle',
  title: 'Moon-star angle indicator',
  category: 'cosmic',
  use: 'Play over a sky chart, star map or observatory HUD to mark the angular separation between a moon and a star with two sight lines and a protractor arc.',
  find: {
    en: ['moon to star angle', 'angular separation indicator', 'moon star protractor', 'sight lines angle arc', 'celestial angle readout'],
    zh: ['月星夹角', '月球与恒星的角距', '角度指示弧', '视线夹角读数'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.25,
  extentMax: 2.05,
  kind: 'hud',
  objects: ['moon', 'star'],
  needs: ['text'],
  params: {
    separation: { default: 46, min: 28, max: 78, about: 'Angular separation between the sight lines to the moon and the star, in degrees.' },
    reach: { default: 1.7, min: 1.2, max: 2.1, about: 'Distance from the observer to the moon and the star, in units.' },
    aim: { default: 0, min: -24, max: 24, about: 'Tilt of the whole pair left or right around the observer, in degrees.' },
    arcRadius: { default: 0.8, min: 0.55, max: 1.15, about: 'Radius of the measurement arc around the observer, in units.' },
    weight: { default: 0.065, min: 0.04, max: 0.09, about: 'Thickness of the sight lines, arc band and ticks.' },
    graduations: { default: 9, min: 2, max: 40, about: 'Number of graduation ticks along the measurement arc.' },
    bodySize: { default: 0.24, min: 0.16, max: 0.34, about: 'Size of the moon and star markers in units.' },
    digits: { default: 0.4, min: 0.28, max: 0.5, about: 'Cap height of the degree readout.' },
    travel: { default: 0.7, min: 0.4, max: 1.1, about: 'Seconds the sight lines take to draw out and the arc to sweep.' },
  },
  variants: {
    wide: {
      about: 'A wide open pair with many ticks and a long reach, for measuring a large gap across the sky.',
      params: { separation: 70, reach: 1.95, arcRadius: 0.92, graduations: 14 },
    },
    narrow: {
      about: 'A tight close pair with few ticks and short sight lines, for a small angular gap.',
      colors: ['#4bdbff', '#5476fa', '#77ffbf'],
      params: { separation: 30, reach: 1.45, arcRadius: 0.72, graduations: 5, bodySize: 0.2 },
    },
    warm: {
      about: 'A warm amber observatory readout with bold lines and larger markers.',
      colors: ['#ff9c35', '#e54736', '#ffec7c'],
      params: { separation: 56, reach: 1.82, weight: 0.085, bodySize: 0.3, digits: 0.46 },
    },
    quick: {
      about: 'A brisk reveal with a rapid sweep and a smaller arc for fast repeated measurements.',
      params: { travel: 0.4, arcRadius: 0.66, reach: 1.55, graduations: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
