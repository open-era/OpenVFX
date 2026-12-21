import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { frogJaw, tongueTip } from '../../shapes/frog-tongue-glyphs.ts';

type Point = [number, number];
type Param = 'glyphSize' | 'stroke' | 'tongueWidth' | 'curve' | 'tipSize' | 'writeTime' | 'sparks' | 'bloom';

const DURATION = 2.5;
/** Seconds the tongue tip takes to shoot from the mouth to the first stroke. */
const W0 = 0.18;
/** Seconds the tongue takes to snap back after the dot seals. */
const RETRACT = 0.2;
const GLYPH_CENTER: Point = [0.34, 0.26];
const MOUTH_POS: Point = [-1.24, -0.84];
const MOUTH_SIZE = 0.55;
const TONGUE_ROOT: Point = [MOUTH_POS[0] + MOUTH_SIZE * 0.54, MOUTH_POS[1] + 0.015];
const TAU = Math.PI * 2;

const smooth = (u: number): number => {
  const t = clamp01(u);
  return t * t * (3 - 2 * t);
};
const span = (v: number, a: number, b: number): number => clamp01((v - a) / (b - a));
const mixPoint = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// Writing progress windows, as a share of the time the tongue spends drawing.
const ARC = [0, 0.36] as const;
const DIAMOND = [0.4, 0.64] as const;
const WAVE = [0.68, 0.86] as const;
const SEAL = 0.9;

// The rune is original: a sweeping outer spiral, a tall hollow diamond, a wavy base and a central dot.
function arcPoint(s: number): Point {
  const q = clamp01(s);
  const angle = ((205 + 285 * q) * Math.PI) / 180;
  const radius = 0.99 - 0.1 * q;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

const DIAMOND_POINTS: readonly Point[] = [[0, 0.6], [0.34, 0.05], [0, -0.44], [-0.34, 0.05], [0, 0.6]];

function polyline(points: readonly Point[], s: number): Point {
  const q = clamp01(s);
  const legs = points.length - 1;
  const t = q * legs;
  const i = Math.min(Math.floor(t), legs - 1);
  const a = points[i]!;
  const b = points[i + 1]!;
  return mixPoint(a, b, t - i);
}

function wavePoint(s: number): Point {
  const q = clamp01(s);
  return [(q * 2 - 1) * 0.56, -0.67 - 0.09 * Math.sin(q * TAU)];
}

const DOT_POINT: Point = [0, 0.05];

/** Where the tongue tip presses in glyph units, from the writing progress w. */
function strokePoint(w: number): Point {
  const q = clamp01(w);
  if (q <= ARC[1]) return arcPoint(q / ARC[1]);
  if (q <= DIAMOND[0]) return mixPoint(arcPoint(1), polyline(DIAMOND_POINTS, 0), smooth(span(q, ARC[1], DIAMOND[0])));
  if (q <= DIAMOND[1]) return polyline(DIAMOND_POINTS, (q - DIAMOND[0]) / (DIAMOND[1] - DIAMOND[0]));
  if (q <= WAVE[0]) return mixPoint(polyline(DIAMOND_POINTS, 1), wavePoint(0), smooth(span(q, DIAMOND[1], WAVE[0])));
  if (q <= WAVE[1]) return wavePoint((q - WAVE[0]) / (WAVE[1] - WAVE[0]));
  if (q <= SEAL) return mixPoint(wavePoint(1), DOT_POINT, smooth(span(q, WAVE[1], SEAL)));
  // A small circle pressed into the dot while it seals, returning to the centre.
  const s = span(q, SEAL, 1);
  const r = 0.075 * Math.sin(Math.PI * s);
  const angle = Math.PI + s * TAU;
  return [DOT_POINT[0] + Math.cos(angle) * r, DOT_POINT[1] + Math.sin(angle) * r];
}

const strokeActive = (w: number): boolean =>
  w <= ARC[1] || (w >= DIAMOND[0] && w <= DIAMOND[1]) || (w >= WAVE[0] && w <= WAVE[1]) || w >= SEAL;

const glyphPoint = (unit: Point, center: Point, radius: number): Point => [center[0] + unit[0] * radius, center[1] + unit[1] * radius];

function penAt(t: number, w0: number, write: number, center: Point, radius: number): Point {
  const wEnd = w0 + write;
  if (t <= 0) return TONGUE_ROOT;
  if (t < w0) return mixPoint(TONGUE_ROOT, glyphPoint(arcPoint(0), center, radius), ease.outCubic(clamp01(t / w0)));
  if (t <= wEnd) return glyphPoint(strokePoint((t - w0) / write), center, radius);
  if (t < wEnd + RETRACT) {
    const back = glyphPoint(strokePoint(1), center, radius);
    return mixPoint(back, TONGUE_ROOT, ease.inCubic((t - wEnd) / RETRACT));
  }
  return TONGUE_ROOT;
}

export default defineEffect({
  id: 'arcane.frog-tongue-glyphs',
  title: 'Frog tongue glyphs',
  category: 'arcane',
  kind: 'glyph',
  objects: ['mouth'],
  use: 'A frog flicks its tongue across a spell target, tracing a glowing rune stroke by stroke and leaving the luminous glyph hanging in the air.',
  find: {
    en: ['frog tongue writes glowing glyphs', 'frog tongue rune', 'toad tongue sigil', 'luminous tongue inscription', 'frog writing magic', 'glowing glyph traced by tongue'],
    zh: ['青蛙舌头写出发光符文', '青蛙吐舌描符', '发光舌头刻印', '青蛙符文', '舌迹符印'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  elemental: true,
  extent: 1.86,
  extentMax: 1.98,
  params: {
    glyphSize: { default: 0.86, min: 0.64, max: 1.04, about: 'Half-size of the rune the tongue traces.' },
    stroke: { default: 0.135, min: 0.095, max: 0.18, about: 'Weight of the luminous rune strokes relative to the rune size.' },
    tongueWidth: { default: 0.28, min: 0.2, max: 0.4, about: 'Width of the tongue in units at the mouth.' },
    curve: { default: 0.32, min: 0.1, max: 0.54, about: 'How far the extended tongue bows away from a straight line, in units.' },
    tipSize: { default: 0.185, min: 0.13, max: 0.23, about: 'Half-size of the sticky pad at the tongue tip in units.' },
    writeTime: { default: 1.36, min: 0.92, max: 1.62, about: 'Seconds the tongue spends tracing the rune.' },
    sparks: { default: 14, min: 4, max: 26, about: 'Glowing droplets flung from the tongue tip as it writes.' },
    bloom: { default: 0.62, min: 0.22, max: 0.95, about: 'Strength of the halo and hot glow around the finished rune.' },
  },
  variants: {
    bogToad: {
      about: 'A squat bog-green toad with a broad slow tongue and small, deep yellow runes.',
      colors: ['#78a82a', '#2f5b1f', '#ff7a4a', '#fff1b8'],
      params: { glyphSize: 0.8, stroke: 0.165, tongueWidth: 0.36, tipSize: 0.215, curve: 0.22, writeTime: 1.52, sparks: 8, bloom: 0.48 },
      speed: 0.88,
    },
    treeFrog: {
      about: 'A bright tree frog flicks a slender tongue fast through a small rune of gold and white.',
      colors: ['#a4ee3c', '#2a8f5a', '#35e2ff', '#ffffff'],
      params: { glyphSize: 0.98, stroke: 0.11, tongueWidth: 0.22, tipSize: 0.14, curve: 0.47, writeTime: 0.94, sparks: 22, bloom: 0.8 },
      speed: 1.18,
    },
    ember: {
      about: 'An ember-orange tongue brands a broad rune that burns with heavy heat and a thick spray of sparks.',
      colors: ['#ff9a2e', '#8e2a12', '#ff4d1f', '#fff2a8'],
      params: { glyphSize: 1.02, stroke: 0.175, tongueWidth: 0.33, tipSize: 0.2, curve: 0.34, writeTime: 1.28, sparks: 26, bloom: 0.92 },
      speed: 1.05,
    },
    moon: {
      about: 'A night-blue frog writes a wide silver rune slowly, its tongue drifting in a long lazy arc with few sparks.',
      colors: ['#7f8cff', '#2c2a6d', '#c77dff', '#f2f6ff'],
      params: { glyphSize: 0.92, stroke: 0.13, tongueWidth: 0.28, tipSize: 0.18, curve: 0.54, writeTime: 1.6, sparks: 6, bloom: 0.72 },
      speed: 0.82,
    },
  },
  build(fx: Fx<Param>) {
    const { glyphSize, stroke, tongueWidth, curve, tipSize, writeTime, sparks, bloom } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const radius = glyphSize * k;
    const wEnd = W0 + writeTime;
    const fade1 = DURATION - 0.04;
    const fade0 = Math.min(wEnd + 0.44, DURATION - 0.62);
    const center = GLYPH_CENTER;
    const throat = TONGUE_ROOT;
    const dotAt = glyphPoint(DOT_POINT, center, radius);
    const phase = fx.rand.range(0, TAU);
    const rootAngle = Math.atan2(center[1] - throat[1], center[0] - throat[0]);

    const writeProg = (t: number): number => smooth(span(t, W0, wEnd));
    const eraseAt = (t: number): number => smooth(span(t, fade0, fade1 - 0.02));
    const sealPulse = (t: number): number => Math.sin(Math.PI * span(t, wEnd - 0.06, wEnd + 0.42));

    const gapeAt = (t: number): number => {
      if (t <= 0.01) return 0;
      if (t < W0 - 0.02) return smooth(span(t, 0.01, W0 - 0.02));
      if (t <= wEnd - 0.03) return 1;
      return 1 - smooth(span(t, wEnd - 0.03, wEnd + 0.16));
    };
    const mouthLife = (t: number): number => {
      if (t <= 0 || t >= fade1) return 0;
      const pop = Math.min(1.06, Math.max(0, ease.outBack(span(t, 0, 0.11))));
      const leave = 1 - smooth(span(t, fade0 + 0.04, fade1 - 0.02));
      return pop * leave;
    };
    const tongueLife = (t: number): number => {
      const end = wEnd + RETRACT;
      if (t <= 0.02 || t >= end) return 0;
      return smooth(span(t, 0.02, 0.12)) * (1 - smooth(span(t, wEnd + RETRACT * 0.45, end)));
    };
    const tipPresence = (t: number): number => {
      const end = wEnd + RETRACT;
      if (t <= 0.02 || t >= end) return 0;
      if (t < W0) return smooth(span(t, 0.04, W0 - 0.02));
      if (t > wEnd) return 1 - ease.inCubic(span(t, wEnd, end));
      return 1;
    };
    const tipHeat = (t: number): number => {
      if (t <= W0) return 0.35;
      if (t >= wEnd) return 0.3;
      return strokeActive((t - W0) / writeTime) ? 1 : 0.42;
    };
    const tipRot = (t: number): number => {
      const a = penAt(t, W0, writeTime, center, radius);
      const b = penAt(t - 0.04, W0, writeTime, center, radius);
      const dx = a[0] - b[0];
      const dy = a[1] - b[1];
      return Math.hypot(dx, dy) < 0.001 ? rootAngle : Math.atan2(dy, dx);
    };

    // Soft pool of light behind the rune, swelling as it is written and pulsing when it seals.
    fx.shape(glow, {
      name: 'halo', dur: DURATION, pos: center, color: 'accent', color2: 'core', glow: 0.25,
      size: u => radius * (0.9 + 0.42 * writeProg(u * DURATION)) * (1 - eraseAt(u * DURATION)) * (1 + 0.08 * sealPulse(u * DURATION)),
      alpha: u => {
        const t = u * DURATION;
        return 0.32 * bloom * (0.2 + 0.8 * writeProg(t)) * (1 - eraseAt(t)) * (1 + 0.4 * sealPulse(t));
      },
      p: { radius: 1, power: 2.1 },
    });

    // The luminous rune: three strokes that fill exactly as the tongue tip crosses them, then a central dot.
    const strokeLayer = (path: (s: number) => Point, startW: number, endW: number, segments: number): void => {
      const start = W0 + startW * writeTime;
      const finish = W0 + endW * writeTime + 0.045;
      const dur = fade1 - start;
      fx.ribbon({
        name: 'glyph', at: start, dur, segments,
        path: s => glyphPoint(path(s), center, radius),
        head: u => clamp01((start + u * dur - start) / (finish - start)),
        tail: u => smooth(span(start + u * dur, fade0, fade1 - 0.06)),
        width: u => radius * stroke * (1 - 0.85 * smooth(span(start + u * dur, fade0, fade1 - 0.06))),
        taper: s => 0.84 + 0.16 * Math.sin(Math.PI * s),
        color: ['accent', 'core'],
        glow: 0.45 + 0.45 * bloom,
      });
    };
    strokeLayer(arcPoint, ARC[0], ARC[1], 44);
    strokeLayer(s => polyline(DIAMOND_POINTS, s), DIAMOND[0], DIAMOND[1], 40);
    strokeLayer(wavePoint, WAVE[0], WAVE[1], 28);

    const dotStart = W0 + SEAL * writeTime;
    fx.shape(disc, {
      name: 'glyph', at: dotStart, dur: fade1 - dotStart, pos: dotAt, color: 'accent', color2: 'core', color3: 'primary',
      glow: 0.9, p: { radius: 0.58, hole: -0.12, bloom: 0.5 },
      size: u => {
        const t = dotStart + u * (fade1 - dotStart);
        const pop = Math.max(0, ease.outBack(span(t, dotStart, dotStart + 0.14)));
        const beat = 1 + 0.1 * sealPulse(t) + 0.035 * Math.sin((t - dotStart) * 14);
        return radius * 0.205 * pop * beat * (1 - ease.inCubic(span(t, fade0, fade1 - 0.02)));
      },
    });

    // The tongue: a sagging band from the mouth to the moving pen tip, with a wet highlight down its spine.
    const tonguePath = (s: number, t: number): Point => {
      const tip = penAt(t, W0, writeTime, center, radius);
      const dx = tip[0] - throat[0];
      const dy = tip[1] - throat[1];
      const dist = Math.hypot(dx, dy);
      if (dist < 0.0001) return throat;
      const ux = dx / dist;
      const uy = dy / dist;
      const bow = curve * k * smooth(dist / 1.8);
      const ctrlX = (throat[0] + tip[0]) * 0.5 + uy * bow;
      const ctrlY = (throat[1] + tip[1]) * 0.5 - ux * bow;
      const wob = 0.07 * k * smooth(dist / 0.9) * Math.sin(s * 7.2 - t * 11 + phase);
      const q = 1 - s;
      return [
        q * q * throat[0] + 2 * q * s * ctrlX + s * s * tip[0] - uy * wob,
        q * q * throat[1] + 2 * q * s * ctrlY + s * s * tip[1] + ux * wob,
      ];
    };
    const tongueWidthAt = (u: number): number => {
      const t = u * DURATION;
      return tongueWidth * k * tongueLife(t) * (0.9 + 0.1 * tipHeat(t));
    };
    fx.ribbon({
      name: 'tongue', dur: DURATION, segments: 34,
      path: (s, u) => tonguePath(s, u * DURATION),
      alpha: u => tongueLife(u * DURATION),
      width: tongueWidthAt,
      taper: s => 0.94 - 0.4 * s,
      color: ['secondary', 'accent'],
      glow: 0.22,
    });
    fx.ribbon({
      name: 'tongue', dur: DURATION, segments: 34,
      path: (s, u) => tonguePath(s, u * DURATION),
      alpha: u => tongueLife(u * DURATION),
      width: u => tongueWidthAt(u) * 0.36,
      taper: s => 0.45 + 0.55 * Math.sin(Math.PI * s),
      color: ['accent', 'core'],
      glow: 0.55,
    });
    fx.shape(tongueTip, {
      name: 'tongue', dur: DURATION, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.4,
      pos: u => penAt(u * DURATION, W0, writeTime, center, radius),
      rot: u => tipRot(u * DURATION),
      size: [
        u => tipSize * k * tipPresence(u * DURATION) * (0.94 + 0.1 * tipHeat(u * DURATION)),
        u => tipSize * k * tipPresence(u * DURATION) * (0.98 - 0.08 * tipHeat(u * DURATION)),
      ],
      p: { heat: u => tipHeat(u * DURATION), shine: fx.recoloured('tongue') ? 0.7 : 1 },
    });

    // The frog's head sits over the root of the tongue, so it emerges from between the lips.
    fx.shape(frogJaw, {
      name: 'mouth', dur: DURATION, pos: MOUTH_POS, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
      size: u => MOUTH_SIZE * k * mouthLife(u * DURATION),
      p: { gape: u => gapeAt(u * DURATION), shine: 1 },
    });

    // Glowing droplets flicked off the moving tip, then a small ring when the dot seals.
    const samples = [0.14, 0.27, 0.44, 0.54, 0.71, 0.79, 0.86];
    const perBurst = Math.max(0.5, (sparks * fx.intensity) / (samples.length + 1));
    for (const w of samples) {
      const t = W0 + w * writeTime;
      const p = penAt(t, W0, writeTime, center, radius);
      const b = penAt(t - 0.05, W0, writeTime, center, radius);
      const ang = Math.atan2(p[1] - b[1], p[0] - b[0]);
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: t, count: perBurst, emit: 0.025,
        from: { shape: 'point', at: p }, dir: ang + Math.PI, spread: 2.3,
        speed: [0.55 * k, 2.2 * k], drag: 2.6, gravity: 4.2,
        life: [0.22, 0.5], size: [0.048 * k, 0.088 * k], aspect: [1.3, 2.4], sizeOver: fall(0.25),
        color: ['core', 'accent', 'primary'], glow: 0.85,
      });
    }
    fx.sprites({
      name: 'sparks', sprite: 'mote', at: W0 + SEAL * writeTime + 0.03, count: Math.max(1, sparks * fx.intensity * 0.4),
      from: { shape: 'ring', r: 0.11 * k, at: dotAt }, speed: [0.55 * k, 2 * k], drag: 2.3, gravity: 1.5,
      life: [0.3, 0.58], size: [0.046 * k, 0.084 * k], sizeOver: fall(0.2),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });

    const lightColor: Role = fx.recoloured('glyph') ? 'primary' : 'accent';
    fx.light({
      name: 'glyph', at: W0, dur: fade1 - W0, color: lightColor, pos: center, radius: 3.1 * k,
      intensity: u => {
        const t = W0 + u * (fade1 - W0);
        return 0.85 * bloom * (0.25 + 0.75 * writeProg(t)) * (1 - eraseAt(t)) * (1 + 0.5 * sealPulse(t));
      },
    });

    fx.sound('whoosh', { at: 0.02, volume: 0.38, pitch: 1.25 });
    fx.sound('sweep', { at: W0, volume: 0.3, pitch: 1.2 });
    fx.sound('sparkle', { at: W0 + SEAL * writeTime, volume: 0.45, pitch: 1.15 });
    fx.sound('pop', { at: wEnd, volume: 0.3, pitch: 0.86 });
    fx.feel({ at: wEnd, shake: 0.06 });
  },
});
