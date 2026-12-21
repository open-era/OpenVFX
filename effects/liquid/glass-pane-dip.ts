import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glassDipLiquid, glassDipPane, glassDipTank } from '../../shapes/glass-pane-dip.ts';

// Scene layout in effect units (y up). The tank and liquid share one quad: its glass silhouette sits in the
// middle 0.94 of the quad, and the liquid surface is the single place the panes break through.
const TANK_Y = -0.775;
const QW = 2.45;
const QH = 1.41;
const SURF_Y = -0.5;
const TANK_TOP = TANK_Y + 0.94 * QH;
const INNER_HW = 0.85 * QW;
const LEVEL_UV = (SURF_Y - TANK_Y) / QH;
const PANE_BODY = 0.93;
const SWELL = 0.01;
const RIPPLE_GAIN = 0.1;
const RIPPLE_FREQ = 11.5;
const RIPPLE_DECAY = 1.9;

type Keys = 'panes' | 'width' | 'height' | 'dip' | 'dipTime' | 'stagger' | 'turn' | 'gleam' | 'ripple' | 'bubbles' | 'sparkle';
type Ripple = { x: number; a: number; p: number };
interface Pane {
  x: number;
  hw: number;
  hh: number;
  start: number;
  startY: number;
  endY: number;
  cross: number;
  baseTilt: number;
  rockPhase: number;
  rockFreq: number;
  gleamPhase: number;
}

/** Liquid surface height in uv.y at uv.x, matching the wave function in the liquid shape. */
function surfaceUv(uvx: number, level: number, amp: number, phase: number, rs: readonly Ripple[]): number {
  let y = level + amp * Math.sin(uvx * 5.2 + phase);
  for (const r of rs) {
    const dx = Math.abs(uvx - r.x);
    y += r.a * Math.exp(-dx * 5.0) * Math.sin(dx * 42.0 - r.p);
  }
  return y;
}

/** Amplitude envelope of a ripple: rises quickly after contact, then dies away. */
function rippleAmp(age: number, gain: number): number {
  if (age <= 0) return 0;
  return gain * (1 - Math.exp(-age * 14)) * Math.exp(-age * RIPPLE_DECAY);
}

/** The time, in 0..1, at which ease.smooth reaches target. */
function inverseSmooth(target: number): number {
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 24; k += 1) {
    const mid = (lo + hi) * 0.5;
    if (ease.smooth(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

function buildScene(fx: Fx<Keys>) {
  const { panes, width, height, dip, dipTime, stagger, turn, gleam, ripple, bubbles, sparkle } = fx.p as Record<Keys, number>;
  const soft = fx.look.edge > 0.2;
  const calm = fx.reduced ? 0.55 : 1;
  const T = fx.duration;
  const n = Math.max(2, Math.min(4, Math.round(panes)));
  const hw = width * PANE_BODY;
  const hh = height * PANE_BODY;
  const fadeFrom = T - 0.5;
  const fadeTo = T - 0.02;
  const fadeAt = (u: number) => 1 - ease.inOut(clamp01((u * T - fadeFrom) / (fadeTo - fadeFrom)));
  const swellPhase = fx.rand.range(0, Math.PI * 2);
  const usable = INNER_HW - 0.08;
  const list: Pane[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = -usable + 2 * usable * (i + 0.5) / n;
    const startY = TANK_TOP + hh + 0.04;
    const endY = SURF_Y - dip;
    // Share of the descent before the lower edge of the pane meets the liquid surface.
    const part = clamp01((startY - (SURF_Y + hh)) / (startY - endY));
    const start = 0.15 + stagger * i + fx.rand.range(-0.025, 0.025);
    list.push({
      x, hw, hh, start, startY, endY,
      cross: start + dipTime * inverseSmooth(part),
      baseTilt: fx.rand.range(-0.05, 0.05),
      rockPhase: fx.rand.range(0, Math.PI * 2),
      rockFreq: fx.rand.range(2.6, 3.8),
      gleamPhase: fx.rand.range(0, Math.PI * 2),
    });
  }

  const progress = (p: Pane, t: number) => ease.smooth(clamp01((t - p.start) / dipTime));
  const yAt = (p: Pane, t: number) => p.startY + (p.endY - p.startY) * progress(p, t);
  const rockAt = (p: Pane, t: number) => {
    const dt = t - p.start;
    if (dt <= 0) return 0;
    const rampIn = Math.min(1, dt / 0.22);
    const settle = dt > dipTime ? Math.exp(-(dt - dipTime) * 2.4) : 1;
    return calm * rampIn * settle;
  };
  const rotAt = (p: Pane, t: number) => p.baseTilt + turn * rockAt(p, t) * Math.sin((t - p.start) * p.rockFreq + p.rockPhase);
  const gleamAt = (p: Pane, t: number) =>
    -1.0 + 2.0 * progress(p, t) + 0.14 * Math.sin((t - p.start) * 2.4 + p.gleamPhase) * rockAt(p, t);
  const sheenAt = (p: Pane, t: number) =>
    rockAt(p, t) * Math.cos((t - p.start) * p.rockFreq + p.rockPhase + 0.6);

  const ripplesAt = (t: number): Ripple[] => {
    const out: Ripple[] = [];
    for (let i = 0; i < 4; i += 1) {
      const p = list[i];
      if (p) {
        const age = t - p.cross;
        out.push({ x: p.x / QW, a: rippleAmp(age, RIPPLE_GAIN * ripple * calm), p: Math.max(0, age) * RIPPLE_FREQ });
      } else {
        out.push({ x: 0, a: 0, p: 0 });
      }
    }
    return out;
  };
  const surfWorldAt = (p: Pane, t: number) =>
    TANK_Y + surfaceUv(p.x / QW, LEVEL_UV, SWELL * calm, swellPhase + t * 1.7, ripplesAt(t)) * QH;

  // The tank and the liquid it holds.
  fx.shape(glassDipTank, {
    name: 'tank', pos: [0, TANK_Y], size: [QW, QH], dur: T,
    color: 'accent', color2: 'secondary', color3: 'core', alpha: fadeAt, glow: 0,
  });
  const rip = (i: number, key: 'x' | 'a' | 'p') => (u: number) => {
    const r = ripplesAt(u * T)[i];
    return r ? r[key] : 0;
  };
  fx.shape(glassDipLiquid, {
    name: 'liquid', pos: [0, TANK_Y], size: [QW, QH], dur: T,
    color: 'primary', color2: 'secondary', color3: 'core', alpha: fadeAt, glow: 0.05,
    p: {
      level: LEVEL_UV,
      amp: SWELL * calm,
      phase: (u: number) => u * T * 1.7 + swellPhase,
      r1x: rip(0, 'x'), r1a: rip(0, 'a'), r1p: rip(0, 'p'),
      r2x: rip(1, 'x'), r2a: rip(1, 'a'), r2p: rip(1, 'p'),
      r3x: rip(2, 'x'), r3a: rip(2, 'a'), r3p: rip(2, 'p'),
      r4x: rip(3, 'x'), r4a: rip(3, 'a'), r4p: rip(3, 'p'),
    },
  });

  const perBubble = Math.max(1, Math.round(bubbles * fx.intensity / n));
  const perGlint = Math.max(1, Math.round(sparkle * fx.intensity / n));
  for (const p of list) {
    fx.shape(glassDipPane, {
      name: 'panes', dur: T,
      pos: (u: number) => [p.x, yAt(p, u * T)],
      rot: (u: number) => rotAt(p, u * T),
      size: [width, height],
      color: 'primary', color2: 'accent', color3: 'core', alpha: fadeAt, glow: 0.08,
      p: {
        s0: (u: number) => {
          const t = u * T;
          return (surfWorldAt(p, t) - yAt(p, t)) / (Math.cos(rotAt(p, t)) * height);
        },
        sk: (u: number) => Math.tan(rotAt(p, u * T)) * width / height,
        gleam: (u: number) => gleamAt(p, u * T),
        gw: gleam * PANE_BODY,
        sheen: (u: number) => sheenAt(p, u * T),
      },
    });
  }

  for (const p of list) {
    // Bubbles shaken out of the submerged pane rise and pop.
    const boxH = 0.36 + dip * 0.7;
    const emitEnd = Math.min(p.start + dipTime + 0.02, T - 1.0);
    const emitWindow = Math.max(0.08, emitEnd - p.cross);
    fx.sprites({
      name: 'bubbles', sprite: 'mote', count: perBubble, at: p.cross, emit: emitWindow,
      life: [0.32, 0.72],
      from: { shape: 'box', w: p.hw * 1.7, h: boxH, at: [p.x, SURF_Y - 0.16 - boxH * 0.5] },
      speed: [0.12, 0.5], drag: 1.2, gravity: -1.25, wobble: { amp: 0.04, freq: 4.2 },
      size: [0.038, 0.078], sizeOver: (u: number) => 0.8 + 0.3 * u,
      alphaOver: fade(0.12, 0.28), color: ['core', 'core', 'primary'], glow: soft ? 0.8 : 0.14,
    });
    // Bright star glints flash off the waterline as each pane breaks the surface.
    fx.sprites({
      name: 'glints', sprite: 'flare', count: perGlint, at: p.cross, emit: 0.26,
      life: [0.14, 0.34],
      from: { shape: 'box', w: p.hw * 1.8, h: 0.16, at: [p.x, SURF_Y + 0.02] },
      dir: Math.PI / 2, spread: 2.6, speed: [0.35, 1.2], drag: 4.6,
      size: [0.06, 0.12], aspect: [1.3, 2.4],
      alphaOver: fade(0.08, 0.4), color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0.16,
    });
  }

  fx.sound('whoosh', { at: 0.06, volume: 0.22, pitch: 0.68 });
  list.forEach((p, i) => {
    fx.sound('splash', { at: p.cross, volume: 0.32, pitch: 0.82 + 0.11 * i + fx.rand.range(-0.03, 0.03) });
    fx.sound('shimmer', { at: p.cross + 0.03, volume: 0.18, pitch: 0.9 + 0.09 * i });
    fx.sound('bubble', { at: p.cross + 0.18, volume: 0.16, pitch: 0.85 + 0.12 * i });
  });
}

export default defineEffect({
  id: 'liquid.glass-pane-dip',
  title: 'Glass panes dipping into tank',
  category: 'liquid',
  use: 'Place on a glass dip tank to lower a row of glass panes through the liquid surface, throwing ripples, bubbles and glints.',
  find: {
    en: ['glass panes dipping into tank', 'panes lowered into liquid tank', 'glass dip tank', 'dipping glass plates', 'pane entering liquid surface'],
    zh: ['玻璃板浸入液槽', '玻璃面板浸入水箱', '浸渍玻璃槽', '玻璃片入水波纹', '液面下的玻璃板'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 3.3,
  extent: 2.4,
  extentMax: 2.4,
  kind: 'liquid',
  objects: ['tank', 'panes'],
  params: {
    panes: { default: 3, min: 2, max: 4, about: 'Number of glass panes lowered into the tank, rounded to a whole number.' },
    width: { default: 0.4, min: 0.3, max: 0.46, about: 'Half-width of each glass pane in world units.' },
    height: { default: 0.62, min: 0.48, max: 0.76, about: 'Half-height of each glass pane in world units.' },
    dip: { default: 0.3, min: 0.16, max: 0.48, about: 'How far below the liquid surface each pane centre sinks at rest.' },
    dipTime: { default: 1.15, min: 0.75, max: 1.4, about: 'Seconds each pane takes to descend into the liquid.' },
    stagger: { default: 0.3, min: 0.06, max: 0.4, about: 'Delay in seconds between one pane starting down and the next.' },
    turn: { default: 0.11, min: 0, max: 0.22, about: 'Radians each pane rocks about while it dips; 0 leaves them upright.' },
    gleam: { default: 0.14, min: 0.05, max: 0.28, about: 'Width of the diagonal light reflection across each pane, as a share of its height.' },
    ripple: { default: 1, min: 0.35, max: 1.8, about: 'Strength of the waves spreading across the liquid surface from each dip.' },
    bubbles: { default: 14, min: 4, max: 30, about: 'Bubbles rising from the submerged glass panes.' },
    sparkle: { default: 10, min: 3, max: 24, about: 'Glints flashing off the waterline as the panes break the surface.' },
  },
  variants: {
    synchronised: {
      about: 'All panes dip into the tank together in one even stroke, with ripples merging across the surface.',
      params: { stagger: 0.06, dipTime: 1.0 },
    },
    deepDunk: {
      about: 'Tall panes sink deep and fast, throwing up strong waves and a burst of bubbles.',
      params: { dip: 0.48, height: 0.72, width: 0.42, dipTime: 0.8, ripple: 1.7, bubbles: 26, turn: 0.2, panes: 4 },
    },
    gentle: {
      about: 'Short, slow, quiet dips with barely a ripple and only a few bubbles and glints.',
      speed: 0.85,
      params: { dip: 0.18, height: 0.5, dipTime: 1.3, stagger: 0.38, ripple: 0.4, bubbles: 5, turn: 0.05, sparkle: 4 },
    },
    mini: {
      about: 'A small tank scene with two narrow panes for a compact corner or a tiny UI slot.',
      scale: 0.62, intensity: 0.7,
      params: { panes: 2, width: 0.32, height: 0.5, dip: 0.2, ripple: 0.7, bubbles: 8, sparkle: 5 },
    },
    emeraldBath: {
      about: 'A jade-green glass tank with four broad panes, heavy ripples and plenty of rising bubbles.',
      colors: ['#5ee6a8', '#1c6b5c', '#b9ffe6', '#f2fffa'],
      params: { ripple: 1.45, bubbles: 22, panes: 4, width: 0.44 },
    },
  },
  build: buildScene,
});
