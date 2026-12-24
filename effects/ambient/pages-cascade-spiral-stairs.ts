import { clamp01, defineEffect } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { paperSheet, spiralStairs } from '../../shapes/spiral-pages.ts';

type Keys = 'steps' | 'turns' | 'drop' | 'radius' | 'post' | 'tilt' | 'pages' | 'pageSize' | 'flutter' | 'spin' | 'hop' | 'dwell';

const TAU = Math.PI * 2;
const DURATION = 3;
const SPAN = 3.6;

const smooth = (v: number) => {
  const a = clamp01(v);
  return a * a * (3 - 2 * a);
};

function stairEnv(u: number) {
  return Math.min(smooth(u / 0.045), 1 - smooth((u - 0.85) / 0.075));
}

function build(fx: Fx, calm: boolean) {
  const { steps, turns, drop, radius, post, tilt, pages, pageSize, flutter, spin, hop, dwell } =
    fx.p as Record<Keys, number>;
  const n = Math.max(2, Math.min(8, Math.round(steps)));
  const delta = (turns * TAU) / n;
  const inner = post + 0.14;
  const phase = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const denom = Math.max(n - 1, 1);
  const yTop = drop / 2;
  const yBot = -drop / 2;
  const stepY = (i: number) => yTop + ((yBot - yTop) * i) / denom;
  const dw = Math.max(0.08, Math.min(0.85, dwell));

  fx.shape(spiralStairs, {
    name: 'stairs',
    dur: DURATION,
    size: (u: number) => SPAN * stairEnv(u) * k,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: { span: SPAN, steps: n, turns, drop, radius, inner, post, tilt, thick: 0.13, phase },
  });

  const count = Math.max(1, Math.min(8, Math.round(pages)));
  const tv = DURATION * 0.44;
  const firstAt = 0.08;
  const lastEnd = DURATION * 0.91;
  const spacing = count > 1 ? (lastEnd - tv - firstAt) / (count - 1) : 0;
  const entry = 0.085;
  const exit = 0.115;
  const main = 1 - entry - exit;
  const baseHalfW = pageSize * 0.74;
  const baseHalfH = pageSize * 0.94;
  const last = n - 1;

  for (let j = 0; j < count; j += 1) {
    const rJ = fx.rand.range(0.42, 0.78);
    const angJ = fx.rand.range(-0.22, 0.22);
    const rot0 = fx.rand.angle();
    const dir = fx.rand.sign();
    const ph = fx.rand.angle();
    const sizeVar = fx.rand.range(0.88, 1.12);
    const at = firstAt + j * spacing;

    const landAngle = (i: number) => phase + delta * (i + 0.5 + angJ * Math.sin(i * 1.31 + ph));
    const landR = (i: number) => {
      const f = Math.min(0.92, Math.max(0.14, rJ + 0.13 * Math.sin(i * 2.17 + ph * 1.3)));
      return inner + (radius - inner) * f;
    };
    const landing = (i: number): [number, number] => {
      const a = landAngle(i);
      const r = landR(i);
      return [r * Math.cos(a), stepY(i) + r * Math.sin(a) * tilt + 0.05];
    };

    const pos = (u: number): [number, number] => {
      const tg = at + u * tv;
      const kk = k * stairEnv(tg / DURATION);
      if (calm) {
        const idx = -0.35 + u * (n - 0.3);
        const ci = Math.min(last, Math.max(0, idx));
        const a = phase + delta * (idx + 0.5 + angJ * Math.sin(ci * 1.31 + ph));
        const frac = Math.min(0.92, Math.max(0.14, rJ + 0.13 * Math.sin(ci * 2.17 + ph * 1.3)));
        const r = inner + (radius - inner) * frac;
        const y = drop * (0.5 - idx / denom);
        return [r * Math.cos(a) * kk, (y + r * Math.sin(a) * tilt + 0.05) * kk];
      }
      if (u < entry) {
        const s = clamp01(u / entry);
        const es = s * s * (3 - 2 * s);
        const aEnd = landAngle(0);
        const rEnd = landR(0);
        const rStart = Math.min(radius * 0.99, rEnd + 0.06);
        const aStart = aEnd - delta * 0.55;
        const a = aStart + (aEnd - aStart) * es;
        const r = rStart + (rEnd - rStart) * es;
        const yW = stepY(0) + 0.55 * (1 - es * es);
        return [r * Math.cos(a) * kk, (yW + r * Math.sin(a) * tilt + 0.05) * kk];
      }
      if (u < entry + main) {
        const q = ((u - entry) / main) * n;
        const i0 = Math.min(last, Math.floor(q));
        const f = q - Math.floor(q);
        if (i0 >= last) {
          const [lx, ly] = landing(last);
          const settle = Math.sin(Math.PI * Math.min(1, f));
          return [(lx + 0.01 * Math.sin(ph + f * 8)) * kk, (ly + 0.02 * settle * (1 - f)) * kk];
        }
        if (f < dw) {
          const [lx, ly] = landing(i0);
          const settle = Math.sin(Math.PI * f / dw);
          return [(lx + 0.015 * Math.sin(ph + f * 9)) * kk, (ly + 0.025 * settle) * kk];
        }
        const s = (f - dw) / (1 - dw);
        const e = s * s * (3 - 2 * s);
        const a0 = landAngle(i0), a1 = landAngle(i0 + 1);
        const r0 = landR(i0), r1 = landR(i0 + 1);
        const a = a0 + (a1 - a0) * e;
        const arc = Math.sin(Math.PI * s);
        const r = r0 + (r1 - r0) * e + 0.10 * arc;
        const yW = stepY(i0) + (stepY(i0 + 1) - stepY(i0)) * e + hop * arc;
        return [r * Math.cos(a) * kk, (yW + r * Math.sin(a) * tilt + 0.05 + 0.03 * arc) * kk];
      }
      const s = clamp01((u - entry - main) / exit);
      const aL = landAngle(last);
      const rFly = landR(last) + 0.36 * s;
      const aFly = aL + 0.35 * s * dir;
      const x = rFly * Math.cos(aFly);
      const y = stepY(last) - 0.42 * s * s + rFly * Math.sin(aFly) * tilt + 0.05;
      return [x * kk, y * kk];
    };

    const rot = (u: number): number => {
      if (calm) return rot0 + 0.22 * Math.sin(u * 2.6 + ph);
      if (u < entry) {
        const s = clamp01(u / entry);
        return rot0 - dir * spin * 0.7 * (1 - s);
      }
      if (u < entry + main) {
        const q = ((u - entry) / main) * n;
        const i0 = Math.min(last, Math.floor(q));
        const f = q - Math.floor(q);
        if (i0 >= last) return rot0 + dir * spin * last + dir * 0.10 * Math.sin(Math.PI * Math.min(1, f));
        if (f < dw) {
          return rot0 + dir * spin * i0 + dir * 0.14 * Math.sin(Math.PI * f / dw) * Math.sin(ph + f * 5);
        }
        const s = (f - dw) / (1 - dw);
        const e = s * s * (3 - 2 * s);
        return rot0 + dir * spin * (i0 + e);
      }
      const s = clamp01((u - entry - main) / exit);
      return rot0 + dir * spin * (last + s * 1.4);
    };

    const pageScale = (u: number): [number, number] => {
      const tg = at + u * tv;
      const kk = sizeVar * k * stairEnv(tg / DURATION);
      if (calm) {
        const env = smooth(u / 0.08) * (1 - smooth((u - 0.9) / 0.1));
        return [baseHalfW * kk * env, baseHalfH * kk * env * 0.94];
      }
      if (u < entry) {
        const s = clamp01(u / entry);
        const env = smooth(s * 1.5);
        const spr = 0.72 + 0.28 * Math.abs(Math.cos(Math.PI * s));
        return [baseHalfW * kk * env, baseHalfH * kk * env * spr];
      }
      if (u < entry + main) {
        const q = ((u - entry) / main) * n;
        const i0 = Math.min(last, Math.floor(q));
        const f = q - Math.floor(q);
        let hs = 1;
        let ws = 1;
        if (i0 < last && f >= dw) {
          const s = (f - dw) / (1 - dw);
          const pitch = Math.PI * s;
          hs = 0.34 + 0.66 * Math.abs(Math.cos(pitch));
          ws = 0.84 + 0.16 * Math.abs(Math.cos(pitch * 0.5 + 0.5));
        }
        return [baseHalfW * kk * ws, baseHalfH * kk * hs];
      }
      const s = clamp01((u - entry - main) / exit);
      const env = 1 - smooth((s - 0.05) / 0.95);
      return [baseHalfW * kk * env, baseHalfH * kk * env * (0.6 + 0.4 * Math.abs(Math.cos(Math.PI * s)))];
    };
    const sizeX: Curve = (u: number) => pageScale(u)[0];
    const sizeY: Curve = (u: number) => pageScale(u)[1];

    fx.shape(paperSheet, {
      name: 'pages', at, dur: tv,
      pos, rot, size: [sizeX, sizeY],
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0.06,
      p: {
        bend: (u: number) => (calm ? flutter * 0.35 : flutter * (0.55 + 0.35 * Math.sin(TAU * 2.5 * u + ph))),
        phase: (u: number) => ph + (calm ? 0 : 1.6 * u),
        fold: 0.85 + 0.15 * Math.sin(ph),
        light: (u: number) => 0.45 + 0.35 * Math.sin(TAU * 1.6 * u + ph),
      },
    });
  }

  fx.sprites({
    name: 'dust', sprite: 'mote', count: Math.round(12 * fx.intensity), at: 0.08, emit: calm ? 0.6 : 0.85,
    life: [1.25, 1.8],
    from: { shape: 'box', w: radius * 1.9, h: drop * 0.92, at: [0, 0.05] },
    speed: [0.03, 0.18], gravity: 0.28, drag: 0.6,
    size: [0.035, 0.085], sizeOver: (u: number) => 1 - 0.65 * u,
    alphaOver: (u: number) => Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - 0.35 * u),
    spin: [-2, 2], wobble: { amp: 0.08, freq: 1.6 },
    color: ['core', 'accent', 'primary'], glow: 0.55,
  });

  fx.sound('whoosh', { at: 0.06, volume: 0.2, pitch: 1.5 });
  fx.sound('step', { at: 0.55, volume: 0.12, pitch: 1.5 });
  fx.sound('step', { at: 0.95, volume: 0.1, pitch: 1.4 });
  fx.sound('step', { at: 1.35, volume: 0.08, pitch: 1.3 });
}

export default defineEffect({
  id: 'ambient.pages-cascade-spiral-stairs',
  title: 'Pages cascading down spiral stairs',
  category: 'ambient',
  use: 'Place over a spiral staircase when loose pages spill from the top and tumble step by step down the winding treads.',
  find: {
    en: ['pages cascading down spiral stairs', 'paper sheets tumbling down spiral staircase', 'loose pages falling down winding steps', 'documents fluttering down stairwell'],
    zh: ['纸页沿螺旋楼梯落下', '纸张顺着旋转楼梯飘落', '纸片逐级滑下旋梯', '散落的纸页下楼梯'],
  },
  events: ['scene.change', 'checkpoint', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 3.5,
  kind: 'debris',
  objects: ['stairs'],
  params: {
    steps: { default: 8, min: 5, max: 8, about: 'Number of wedge treads winding around the post.' },
    turns: { default: 1.2, min: 0.75, max: 1.4, about: 'How many full turns the staircase winds.' },
    drop: { default: 2.8, min: 2.2, max: 3.1, about: 'Total height the staircase descends.' },
    radius: { default: 1.55, min: 1.35, max: 1.7, about: 'Outer radius of the treads.' },
    post: { default: 0.2, min: 0.15, max: 0.26, about: 'Thickness of the central newel post.' },
    tilt: { default: 0.33, min: 0.22, max: 0.45, about: 'Foreshortening of the stair circle as seen from above.' },
    pages: { default: 7, min: 4, max: 8, about: 'Number of loose sheets cascading down the stairs.' },
    pageSize: { default: 0.42, min: 0.28, max: 0.5, about: 'Size of each sheet.' },
    flutter: { default: 0.6, min: 0.15, max: 1, about: 'How much each sheet curls and flutters in flight.' },
    spin: { default: 0.9, min: 0.25, max: 1.6, about: 'How far a sheet turns each time it hops down a step.' },
    hop: { default: 0.3, min: 0.12, max: 0.5, about: 'Height of the arc a sheet takes between steps.' },
    dwell: { default: 0.35, min: 0.15, max: 0.55, about: 'Share of each step cycle a sheet rests on the tread.' },
  },
  variants: {
    ledger: {
      about: 'Crisp blue ruled sheets spill in a dense fast cascade with smaller pages.',
      colors: ['#dff1ff', '#3a5f9e', '#8fd8ff', '#ffffff'],
      params: { pages: 8, pageSize: 0.32, spin: 1.25, dwell: 0.25, hop: 0.38, flutter: 0.45 },
    },
    folio: {
      about: 'A few large cream folios tumble slowly with deep curls and long rests on each step.',
      colors: ['#f6e7c4', '#8a5a35', '#ffcf7a'],
      params: { pages: 4, pageSize: 0.5, spin: 0.4, dwell: 0.52, hop: 0.46, flutter: 0.85 },
    },
    swirl: {
      about: 'Small pink scraps whirl quickly around a tighter spiral with very little rest between steps.',
      colors: ['#ff7fd0', '#6a2bff', '#7dfcff'],
      params: { pages: 8, pageSize: 0.3, spin: 1.55, dwell: 0.16, hop: 0.42, turns: 1.38, flutter: 0.35 },
    },
    confetti: {
      about: 'Tiny bright party confetti slides and skitters quickly down the stairs with low bounces and barely any rest.',
      colors: ['#ff3b7f', '#ffd23f', '#3bceff', '#7dff5c'],
      params: { pages: 8, pageSize: 0.28, spin: 1.6, dwell: 0.15, hop: 0.12, flutter: 0.15 },
    },
  },
  build: fx => build(fx, false),
  reduced: fx => build(fx, true),
});
