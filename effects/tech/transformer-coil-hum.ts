import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { coilHumField, laminatedCore } from '../../shapes/tech-transformer-coil-hum.ts';

type Params =
  | 'sheetCount'
  | 'sheenTint'
  | 'grainStreak'
  | 'coreSize'
  | 'humReach'
  | 'humStrength'
  | 'corona'
  | 'ironDust';

// Two seconds: exact whole frames at 15 fps (toon) and 12 fps (pixel), so the hum loop never stutters.
const PERIOD = 2;
const OPEN = 0.3;
const RELEASE = 0.6;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Clean solid power-down shrink over the release (0 at stop, 1 at end), gone cleanly by 0.78 with zero ghosting. */
function powerDown(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  if (e >= 0.78) return 0;
  const s = 1.04 * (1 - ease.in((e - 0.12) / 0.66));
  return s < 0.14 ? 0 : s;
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const sheets = Math.round(fx.p.sheetCount);
  const sheen = fx.p.sheenTint;
  const grain = fx.p.grainStreak;
  const C = fx.p.coreSize;
  const H = fx.p.humReach;
  const humStr = fx.p.humStrength;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const humCycles = calm ? 1 : 2;
  const shrinkClose = { size: keys([0, 1], [0.34, 0]) };
  const coreGlint: Role = own('coreStack') ? 'primary' : 'core';
  const humGlint: Role = own('humRings') ? 'primary' : 'core';

  // ---- 1. Opening energise (0..OPEN): the hum rings and laminated silicon-steel core snap cleanly into view.
  fx.shape(coilHumField, {
    name: 'humRings', loop: false, dur: OPEN, size: (u) => H * k * (0.35 + 0.65 * ease.outCubic(u)),
    color: 'accent', color2: 'primary', color3: humGlint, glow: soft ? 0.86 : 0,
    p: { open: 1, strength: ramp(humStr * 0.4, humStr, ease.out), cycles: 1 },
  });
  fx.shape(laminatedCore, {
    name: 'coreStack', loop: false, dur: OPEN, size: (u) => C * k * (0.3 + 0.7 * ease.outBack(u)),
    color: 'secondary', color2: 'primary', color3: coreGlint, glow: soft ? 0.7 : 0,
    p: { open: 1, sheets, sheen: ramp(sheen * 0.5, sheen, ease.out), grain },
  });

  // ---- 2. Standing looping hum (at: OPEN, seamless 2 s loop, clean solid shrink-out on stop).
  fx.shape(coilHumField, {
    name: 'humRings', at: OPEN, size: H * k,
    color: 'accent', color2: 'primary', color3: humGlint, glow: soft ? 0.86 : 0,
    p: { open: 1, strength: humStr, cycles: humCycles },
    close: { size: powerDown },
  });
  fx.shape(laminatedCore, {
    name: 'coreStack', at: OPEN, size: C * k,
    color: 'secondary', color2: 'primary', color3: coreGlint, glow: soft ? 0.7 : 0,
    p: { open: 1, sheets, sheen, grain },
    close: { size: powerDown },
  });

  // ---- 3. Twin magnetic dipole flux arcs bowing softly out on both sides of the central copper winding.
  for (const side of [-1, 1] as const) {
    const fluxPath = (s: number, u: number): [number, number] => {
      const a = (s - 0.5) * Math.PI;
      const pulse = 1 + (calm ? 0.03 : 0.11 * Math.sin(u * TAU * humCycles));
      const x = side * (C * 0.32 + Math.cos(a) * C * 0.78 * pulse);
      const y = Math.sin(a) * C * 0.84 * pulse;
      return [x, y];
    };
    const baseW = (0.068 + 0.056 * humStr) * k;
    fx.ribbon({
      name: 'fluxArcs', at: OPEN,
      path: fluxPath,
      width: (u) => baseW * (0.85 + 0.15 * Math.sin(u * TAU * humCycles)),
      taper: (s) => Math.sin(s * Math.PI) ** 0.65,
      color: soft ? ['accent', 'primary', own('fluxArcs') ? 'primary' : 'core'] : 'accent',
      alpha: 1, glow: soft ? 0.85 : 0, segments: 18,
      // Collapse magnetic field lines cleanly as soon as power cuts, cutting alpha to 0 once width reaches 0.
      close: { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.37, 1], [0.39, 0]) },
    });
  }

  // ---- 4. Rising ionized corona micro-sparks lifting off the humming winding edges (buoyant negative gravity).
  const coronaRate = fx.p.corona * fx.intensity;
  if (fx.p.corona >= 0.5) {
    const coronaColor: Role[] = own('corona')
      ? ['primary', 'accent']
      : soft ? ['core', 'accent', 'primary'] : ['accent', 'primary'];
    const coronaSizeOver = flat
      ? keys([0, 0.45], [0.18, 1], [0.74, 0.58], [0.78, 0])
      : keys([0, 0.35], [0.18, 1], [0.74, 0.75], [1, 0]);
    const coronaAlpha = flat ? fade(0, 0) : fade(0.08, 0.32);

    fx.sprites({
      name: 'corona', sprite: 'spark', rate: coronaRate, life: [0.45, 1.0],
      from: { shape: 'box', w: C * 1.4, h: C * 1.25 },
      dir: UP, spread: 1.55, speed: calm ? [0.55, 1.0] : [1.0, 1.95],
      gravity: -2.0, drag: 1.5, wobble: { amp: calm ? 0.04 : 0.16, freq: 2.0 },
      size: pixel ? [0.075, 0.12] : [0.075, 0.125], aspect: pixel ? 1 : [1.8, 3.0],
      sizeOver: coronaSizeOver, alphaOver: coronaAlpha,
      color: coronaColor, glow: 0.95, close: shrinkClose,
    });

    // Brief discharge pop when the transformer powers down.
    fx.sprites({
      name: 'corona', when: 'stop', sprite: 'flare', count: Math.max(4, Math.round(coronaRate * 0.45)), emit: 0.08,
      life: [0.2, 0.36], from: { shape: 'ring', r: C * 0.58 },
      speed: calm ? [0.7, 1.3] : [1.3, 2.5], gravity: -1.5, drag: 2.4,
      size: [0.08, 0.13], sizeOver: coronaSizeOver, alphaOver: coronaAlpha,
      color: coronaColor, glow: 0.95,
    });
  }

  // ---- 5. Fine iron dust motes settling downward off the laminated steel stack under real gravity.
  const dustRate = fx.p.ironDust * fx.intensity;
  if (fx.p.ironDust >= 0.5) {
    const dustColor: Role[] = own('ironDust') ? ['primary', 'secondary'] : ['secondary', 'accent'];
    const dustSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.74, 0.6], [0.78, 0])
      : keys([0, 0.35], [0.2, 1], [0.76, 0.78], [1, 0]);
    const dustAlpha = flat ? fade(0, 0) : fade(0.1, 0.32);

    fx.sprites({
      name: 'ironDust', sprite: 'mote', rate: dustRate, life: [0.5, 1.0],
      from: { shape: 'box', w: C * 1.4, h: C * 1.0 },
      dir: DOWN, spread: 1.45, speed: calm ? [0.3, 0.65] : [0.55, 1.1],
      gravity: 2.3, drag: 1.8, wobble: { amp: calm ? 0.04 : 0.16, freq: 1.5 },
      size: pixel ? [0.075, 0.12] : [0.075, 0.12],
      sizeOver: dustSizeOver, alphaOver: dustAlpha,
      color: dustColor, glow: soft ? 0.72 : 0, close: shrinkClose,
    });
  }

  // ---- 6. Steady humming inductive light and low mains-hum loop audio.
  fx.light({
    name: 'light', at: 0, dur: OPEN, pos: [0, 0], color: 'primary',
    intensity: ramp(0, 1.05, ease.out), radius: H * 2.5 * k,
  });
  fx.light({
    name: 'light', at: OPEN, pos: [0, 0], color: 'primary',
    intensity: (u) => 0.95 + (calm ? 0.06 : 0.2) * Math.sin(u * TAU * humCycles),
    radius: H * 2.5 * k,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  fx.feel({ at: 0.02, shake: 0.05 });
  fx.sound('charge', { loop: true, pitch: 0.52, volume: 0.48 });
  fx.sound('zap', { when: 'stop', pitch: 0.74, volume: 0.42 });
}

export default defineEffect({
  id: 'tech.transformer-coil-hum',
  title: 'Transformer Coil Hum',
  category: 'tech',
  kind: 'rings',
  objects: ['coreStack'],
  source: 'transformer-coil-hum/silicon-steel-sheet-shimmer',
  use: 'A humming laminated silicon-steel transformer core whose sheet grain shimmers upward in a slow loop while electromagnetic hum rings and corona motes drift off it.',
  find: {
    en: [
      'transformer', 'coil hum', 'laminated core', 'silicon steel', 'electromagnetic hum',
      'copper winding', 'inductor', 'power coil', 'magnetic field', 'sheet shimmer',
    ],
    zh: ['变压器', '线圈嗡鸣', '硅钢片', '铁芯叠片', '电磁波纹', '铜线圈', '电感脉冲'],
  },
  events: ['charge.gather', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.3,
  // At max humReach (2.6), coreSize (1.9), corona (28), ironDust (24).
  extentMax: 3.9,
  elemental: true,
  params: {
    sheetCount: {
      default: 8, min: 4, max: 12,
      about: 'Number of ruled silicon-steel lamination sheets stacked in the core; rounded to a whole number.',
    },
    sheenTint: {
      default: 1, min: 0.25, max: 1.8,
      about: 'Brightness and warmth of the metallic sheen wave climbing the lamination stack.',
    },
    grainStreak: {
      default: 1, min: 0.2, max: 2.0,
      about: 'Contrast of the horizontal rolled-steel grain lifted into view on each lamination sheet.',
    },
    coreSize: {
      default: 1.25, min: 0.7, max: 1.9,
      about: 'Half-size of the laminated transformer core stack in units.',
    },
    humReach: {
      default: 1.75, min: 1.0, max: 2.6,
      about: 'Outer radius reached by the drifting electromagnetic hum rings in units.',
    },
    humStrength: {
      default: 1, min: 0.3, max: 1.8,
      about: 'Thickness and brilliance of the resonant electromagnetic hum rings and magnetic flux arcs.',
    },
    corona: {
      default: 10, min: 0, max: 28,
      about: 'Ionized corona sparks lifting off the humming winding edges per second; 0 for none.',
    },
    ironDust: {
      default: 8, min: 0, max: 24,
      about: 'Fine iron dust motes settling off the laminated core stack per second; 0 for none.',
    },
  },
  variants: {
    benchPower: {
      about: 'A classic workshop bench transformer: steel-blue laminations, warm enamelled copper windings and cyan hum rings.',
      colors: ['#ff9c38', '#4a6580', '#5ee8ff'],
      params: { sheetCount: 10, sheenTint: 1.45, grainStreak: 1.5, humStrength: 1.3 },
    },
    highVoltage: {
      about: 'An overloaded substation coil: rapid electric cyan-violet hum rings, wide reach and heavy crackling corona.',
      colors: ['#5ce6ff', '#3a2c7a', '#ff5ce8'],
      speed: 1.4,
      params: { humReach: 2.35, humStrength: 1.7, corona: 26, ironDust: 4 },
    },
    quietIdle: {
      about: 'A low-power standby hum: slow, wide sheets with gentle shimmer and no sparks or iron dust.',
      speed: 0.65,
      params: { sheetCount: 5, sheenTint: 0.6, humStrength: 0.55 },
      parts: { corona: { off: true }, ironDust: { off: true } },
    },
    agedIron: {
      about: 'An old tarnished iron core in warm bronze and slate with heavy rolled grain and drifting iron dust.',
      colors: ['#d98c45', '#5e4b42', '#ffd266'],
      params: { sheetCount: 12, grainStreak: 1.9, ironDust: 22, corona: 4 },
    },
    cleanCore: {
      about: 'Just the shimmering laminated silicon-steel stack and magnetic flux loops without outer hum rings.',
      params: { sheetCount: 9, sheenTint: 1.5, grainStreak: 1.6, coreSize: 1.5 },
      parts: { humRings: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
