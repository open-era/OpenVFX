import { defineEffect, ease, fall, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { pearlDisc } from '../../shapes/pearl-disc-stack.ts';

type Params = 'count' | 'radius' | 'rise' | 'bow' | 'stagger' | 'drop' | 'glints' | 'nacre';
const unit = (x: number) => Math.min(1, Math.max(0, x));

/** Shared builder for the full and reduced-motion versions (`calm` stays in place and softens the burst). */
function stack(fx: Fx<Params>, calm: boolean) {
  const count = fx.p.count;
  const radius = fx.p.radius;
  const rise = fx.p.rise;
  const bow = fx.p.bow;
  const stagger = fx.p.stagger;
  const dropH = fx.p.drop;
  const glints = fx.p.glints;
  const nacre = fx.p.nacre;
  const n = Math.max(2, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const pitch = 2 * R * rise;
  const stackH = (n - 1) * pitch + 2 * R;
  const midY = stackH * 0.5;
  const duration = fx.duration;
  const dropT = 0.28;
  const closeAt = (t: number) => ease.smooth(unit((duration - 0.10 - t) / 0.50));
  const soft = fx.look.edge > 0.2;

  // ---- Tight soft backlight behind the stack (soft styles only; flat styles keep the discs crisp).
  const haloW = R * (1.3 + 0.25 * bow);
  const haloH = stackH * 0.55;
  const haloOpen = (u: number) => ease.outCubic(unit(u * duration / 0.28));
  const haloShut = (u: number) => closeAt(u * duration);
  if (soft) {
    fx.shape(glow, {
      name: 'halo', dur: duration, pos: [0, midY],
      size: [(u: number) => haloW * haloOpen(u) * haloShut(u), (u: number) => haloH * haloOpen(u) * haloShut(u)],
      color: 'primary', color2: 'secondary', glow: 0.8,
      alpha: (u: number) => 0.38 * ease.smooth(unit(u * duration / 0.4)),
      p: { radius: 0.9, power: 2.0 },
    });
  }

  // ---- Pearl discs dropped one by one onto a curving stack, graded pale to deep shade.
  const lastIdx = Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    const t = i / lastIdx;
    const at = 0.08 + i * stagger;
    const dur = duration - at;
    const hit = at + dropT;
    const x0 = -R * bow * Math.cos(Math.PI * t);
    const y0 = R + i * pitch;
    const slope = Math.atan2(R * bow * Math.PI * Math.sin(Math.PI * t), pitch * lastIdx);
    const fanTilt = Math.max(-0.5, Math.min(0.5, 0.75 * slope));
    const spin = fx.rand.angle();
    const jx = fx.rand.range(-1, 1) * R * 0.07;
    const jt = fx.rand.range(-1, 1) * 0.06;
    const sway = fx.rand.range(-1, 1) * R * 0.30;
    const pale = t < 0.5;
    const approach = (u: number) => unit(u * dur / dropT);
    const settle = (u: number) => unit((u * dur - dropT) / 0.20);
    const appear = (u: number) => ease.outCubic(unit(approach(u) * (calm ? 1.8 : 2.2)));
    const drop = (u: number) => {
      const a = approach(u);
      const f = calm ? 0.05 : 1;
      return f * dropH * (1 - ease.outCubic(a));
    };
    const bump = (u: number) => (calm ? 0 : Math.sin(Math.PI * settle(u)) * Math.max(0, 1 - settle(u)));
    fx.shape(pearlDisc, {
      name: 'discs', at, dur,
      pos: (u: number) => {
        const s = closeAt(at + u * dur);
        const a = approach(u);
        const lean = calm ? 0 : sway * (1 - ease.outCubic(a));
        return [s * (x0 + jx + lean), s * (y0 + drop(u) - (calm ? 0 : 0.04 * R * bump(u)))];
      },
      size: [
        (u: number) => {
          const s = closeAt(at + u * dur) * appear(u);
          return R * s * (1 + 0.07 * bump(u));
        },
        (u: number) => {
          const s = closeAt(at + u * dur) * appear(u);
          return R * s * (1 - 0.09 * bump(u));
        },
      ] as const,
      rot: (u: number) => {
        const a = approach(u);
        const tumble = calm ? 0 : (sway / Math.max(0.001, R)) * 0.4 * (1 - ease.outCubic(a));
        return fanTilt + jt + tumble;
      },
      color: pale ? 'primary' : 'secondary',
      color2: pale ? 'core' : 'primary',
      color3: 'accent',
      glow: 0,
      p: {
        shade: t,
        nacre,
        spin,
        gleam: (u: number) => -1.15 + 2.3 * ease.inOut(unit((u * dur - dropT * 0.5) / 0.62)),
        thick: 0.20 + 0.04 * t,
      },
    });
    fx.sound('chime', { at: hit, pitch: 1.05 - 0.22 * t, volume: 0.26 });
    if (i === n - 1) fx.sound('sparkle', { at: hit + 0.05, volume: 0.34 });
  }

  // ---- Sparkles thrown along the growing stack as each pearl lands (one layer to stay within the draw-item budget).
  const buildSpan = Math.max(0.1, (n - 1) * stagger + dropT);
  fx.sprites({
    name: 'glints', at: 0.08, count: Math.max(2, Math.ceil(glints * n * fx.intensity * (calm ? 0.5 : 1))), emit: buildSpan, sprite: 'flare',
    from: { shape: 'box', w: haloW * 1.4, h: stackH * 0.86, at: [0, midY] },
    life: [0.22, 0.42], dir: Math.PI / 2, spread: 2.4, speed: calm ? [0.25, 0.8] : [0.9, 2.2],
    gravity: 1.6, drag: 2.4, size: [0.045 * k, 0.09 * k], sizeOver: fall(0.28),
    color: ['core', 'accent', 'primary'], glow: 0.62,
  });

  // ---- Pale motes drifting up through the stack while it builds.
  fx.sprites({
    name: 'motes', at: 0.05, count: Math.max(2, Math.ceil((6 + n) * fx.intensity * (calm ? 0.5 : 1))), emit: 1.8, sprite: 'mote',
    from: { shape: 'box', w: haloW * 1.5, h: stackH * 0.8, at: [0, midY] },
    dir: Math.PI / 2, spread: 1.0, speed: calm ? [0.05, 0.2] : [0.15, 0.55],
    gravity: -0.42, drag: 0.7, wobble: { amp: 0.07 * k, freq: 1.8 },
    life: [0.4, 0.72], size: [0.04 * k, 0.075 * k], sizeOver: fall(0.3),
    alphaOver: fade(0.18, 0.42),
    color: ['accent', 'core', 'primary'], glow: 0.55,
  });
}

export default defineEffect({
  id: 'ambient.pearl-disc-stack',
  title: 'Pearl discs stacked by shade',
  category: 'ambient',
  use: 'Place on a boutique shelf, win pedestal or reward tray to show pearl discs stacking from pale to deep shade.',
  find: {
    en: ['pearl discs stacking by shade', 'stacked pearl buttons', 'pearl coins stacking', 'nacre discs pile graded by shade', 'graded pearl stack', 'mother of pearl discs stacked'],
    zh: ['按深浅堆叠的珍珠圆片', '珍珠圆片堆叠', '由浅到深的珍珠片', '珍珠币叠放', '珍珠圆盘分层堆叠'],
  },
  events: ['spawn', 'pickup.item'],
  timing: 'once',
  duration: 3.0,
  center: [0, 2.05],
  extent: 2.3, extentMax: 5.4,
  kind: 'growth',
  objects: [],
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of pearl discs stacked in the pile.' },
    radius: { default: 0.5, min: 0.34, max: 0.54, about: 'Half-width of each pearl disc in units.' },
    rise: { default: 0.6, min: 0.42, max: 0.76, about: 'Height of each stack step as a share of a disc diameter; higher stacks them looser.' },
    bow: { default: 0.7, min: 0, max: 1.1, about: 'How far the stack curves sideways; 0 for a straight tower.' },
    stagger: { default: 0.20, min: 0.13, max: 0.22, about: 'Seconds between one pearl landing and the next.' },
    drop: { default: 0.8, min: 0.4, max: 0.95, about: 'Height each pearl drops from before settling onto the stack.' },
    glints: { default: 5, min: 2, max: 9, about: 'Sparkles thrown off as each pearl lands.' },
    nacre: { default: 0.65, min: 0.25, max: 1, about: 'Strength of the iridescent bands across each pearl.' },
  },
  variants: {
    ivory: {
      about: 'Five big ivory pearls stack in a tight, nearly straight tower with soft nacre.',
      colors: ['#d9a55e', '#7c5333', '#ffe9c2', '#ffcf7a'],
      params: { count: 5, radius: 0.52, rise: 0.46, bow: 0.22, drop: 0.55, nacre: 0.38 },
    },
    abyss: {
      about: 'A tall deep-sea stack of small blue pearls curves hard in a quick run.',
      colors: ['#3a9fd6', '#183a7a', '#bfe9ff', '#9fe0ff'],
      params: { count: 8, radius: 0.38, rise: 0.74, bow: 1.05, stagger: 0.14, nacre: 0.95 },
      speed: 1.12,
    },
    blossom: {
      about: 'Six rosy pearls fan in a wide bow with heavy glints and deep iridescence.',
      colors: ['#e86a9c', '#7b2b65', '#ffd9ec', '#ffb3d1'],
      params: { count: 6, radius: 0.44, rise: 0.56, bow: 1.05, stagger: 0.15, glints: 9, nacre: 0.88 },
      speed: 1.18,
    },
    jade: {
      about: 'Four plump cool jade pearls stack low and tight with few glints.',
      colors: ['#3fbf9a', '#1d5e55', '#cdffe9', '#9af0c9'],
      params: { count: 4, radius: 0.54, rise: 0.44, bow: 0.4, drop: 0.5, glints: 2, nacre: 0.55 },
      speed: 0.88,
    },
  },
  build(fx) { stack(fx, false); },
  reduced(fx) { stack(fx, true); },
});
