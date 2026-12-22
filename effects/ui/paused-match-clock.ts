import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { clockBar, clockDigits, clockPanel, drainSweep, pauseBadge } from '../../shapes/paused-match-clock.ts';

type Params =
  | 'radius'
  | 'value'
  | 'run'
  | 'drainTime'
  | 'corner'
  | 'bezel'
  | 'stroke'
  | 'flakes'
  | 'sweep';

// Seven-segment bit masks for digits 0..9: a=1, b=2, c=4, d=8, e=16, f=32, g=64.
const SEGMENTS = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111] as const;
// Fraction of the layer time the panel takes to pop in.
const OPEN = 0.075;
// Fraction of the layer time where the panel starts to shrink shut, and how long the shrink takes.
const CLOSE_START = 0.82;
const CLOSE_LEN = 0.16;
// Fraction of the layer time the countdown starts.
const COUNT_START = 0.05;

/** Picks the role whose theme colour contrasts most in luminance with `against`, so digits and bars stay readable on any backdrop. */
function pickContrast(fx: Fx<Params>, roles: readonly Role[], against: number): Role {
  const lum = (r: Role): number => {
    const c = fx.look.rgb[r];
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  let best: Role = roles[0] ?? 'core';
  let gap = -1;
  for (const r of roles) {
    const d = Math.abs(lum(r) - against);
    if (d > gap) {
      gap = d;
      best = r;
    }
  }
  return best;
}

/** Shared builder for the normal and reduced-motion plays: the clock pops in, counts down, snaps to pause and drains to grey. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, value: valueP, run: runP, drainTime: drainP, corner, bezel, stroke, flakes, sweep } = fx.p;
  const duration = fx.duration;
  const R = radius * Math.sqrt(fx.intensity);
  const value = Math.max(3, Math.round(valueP));
  const span = Math.max(4, Math.round(value * 0.12));
  const pauseU = runP;
  const drainTime = drainP;
  const dStart = pauseU + 0.035;
  const dEnd = dStart + drainTime;

  // Contrast-aware role picks: digits stand off the shaded panel face, and the pause bars stand off the accent plate.
  const lum = (r: Role): number => {
    const c = fx.look.rgb[r];
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const digitRole = pickContrast(fx, ['core', 'primary', 'accent'], lum('secondary') * 0.73);
  const accentLuma = lum('accent');
  const palette: readonly Role[] = ['core', 'primary', 'secondary'];
  const barRole = pickContrast(fx, palette, accentLuma);
  const bevelRole = pickContrast(fx, palette.filter((r) => r !== barRole), accentLuma);

  // Whole seconds left on the clock at layer time u: ticking down while running, frozen after the pause.
  const secondsAt = (u: number): number => {
    const p = calm ? 1 : clamp01((u - COUNT_START) / Math.max(0.02, pauseU - COUNT_START));
    const step = Math.floor(p * span + 1e-6);
    return Math.max(0, value - step);
  };
  const segsAt = (u: number): readonly [number, number, number, number] => {
    const sec = secondsAt(u);
    const mm = Math.floor(sec / 60);
    const ss = sec % 60;
    return [
      SEGMENTS[Math.floor(mm / 10) % 10] ?? 0,
      SEGMENTS[mm % 10] ?? 0,
      SEGMENTS[Math.floor(ss / 10) % 10] ?? 0,
      SEGMENTS[ss % 10] ?? 0,
    ];
  };

  // The colon pulses while the clock runs, then holds solid once the match is paused.
  const colonAt = (u: number): number => {
    if (calm) return 0.9;
    if (u >= pauseU) return 1;
    const ph = (u - COUNT_START) / Math.max(0.02, pauseU - COUNT_START);
    return 0.32 + 0.68 * (0.5 + 0.5 * Math.cos(TAU * 2 * ph));
  };

  // Remaining-time bar drains while running, then holds frozen at a little over half full.
  const barAt = (u: number): number => {
    const p = calm ? 1 : clamp01((u - COUNT_START) / Math.max(0.02, pauseU - COUNT_START));
    return 1 - 0.45 * p;
  };

  // Open-hold-shrink envelope over the whole play: a quick pop in, then a clean shrink to nothing before u = 1.
  const env = (u: number): number => {
    if (u <= 0 || u >= 1) return 0;
    const pin = calm ? ease.out(clamp01(u / OPEN)) : ease.outBack(clamp01(u / OPEN));
    const pout = u <= CLOSE_START ? 1 : 1 - ease.in(clamp01((u - CLOSE_START) / CLOSE_LEN));
    return Math.max(0, pin * pout);
  };
  const size = (u: number): number => R * env(u);

  // Position of the grey-drain front in panel uv: left of the face before the drain, right of it after.
  const frontAt = (u: number): number => {
    if (u <= dStart) return -3;
    if (u >= dEnd) return 3;
    return -1.12 + 2.47 * ((u - dStart) / drainTime);
  };
  const greyAt = (u: number): number => clamp01((u - dStart) / drainTime);

  // Pause badge: stamped in with a small overshoot at the pause; calm build shows it steadily from near the start.
  const badgePop = (u: number): number => {
    if (calm) return ease.out(clamp01((u - 0.04) / 0.1));
    const t = clamp01((u - pauseU) / 0.075);
    return t <= 0 ? 0 : ease.outBack(t);
  };
  const badgePos = (u: number): readonly [number, number] => [0, 0.55 * R * env(u)];
  const badgeSize = (u: number): number => 0.19 * R * env(u) * badgePop(u);

  fx.shape(clockPanel, {
    name: 'panel', size, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { corner, bezel, front: frontAt },
  });
  fx.shape(clockDigits, {
    name: 'digits', size, color: digitRole, color2: 'accent',
    p: {
      m0: (u) => segsAt(u)[0],
      m1: (u) => segsAt(u)[1],
      m2: (u) => segsAt(u)[2],
      m3: (u) => segsAt(u)[3],
      colon: colonAt,
      stroke,
      front: frontAt,
    },
  });
  fx.shape(pauseBadge, {
    name: 'pauseBars', pos: badgePos, size: badgeSize, color: 'accent', color2: barRole, color3: bevelRole,
    p: { grey: greyAt },
  });
  fx.shape(clockBar, {
    name: 'timerBar', size, color: 'secondary', color2: 'accent', color3: 'core',
    p: { level: barAt, front: frontAt },
  });
  fx.shape(drainSweep, {
    name: 'drain', size, color: 'core', color2: 'accent', color3: 'primary',
    p: { front: (u) => (calm ? -5 : frontAt(u)), band: sweep, corner, bezel },
  });
  fx.sprites({
    name: 'drain', sprite: 'shard',
    count: Math.max(1, Math.round(flakes * fx.intensity)),
    at: dStart * duration,
    emit: drainTime * duration * 0.85,
    life: [0.5, 0.85],
    from: { shape: 'box', w: 1.42 * R, h: 0.62 * R, at: [0, 0.02 * R] },
    speed: [0.1, 0.5],
    gravity: 1.8,
    drag: 1.2,
    size: [0.04 * R, 0.08 * R],
    aspect: [1, 1.6],
    spin: [-5, 5],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.06, 0.35),
    glow: 0.5,
  });

  // Countdown ticks, the pause snap and the colour-draining sweep.
  for (let i = 1; i <= 4; i += 1) {
    fx.sound('tick', { at: (COUNT_START + (pauseU - COUNT_START) * (i / 5)) * duration, pitch: 0.95 + 0.07 * i, volume: 0.2 });
  }
  fx.sound('click', { at: pauseU * duration, pitch: 0.82, volume: 0.55 });
  fx.sound('pop', { at: pauseU * duration + 0.02, pitch: 1.35, volume: 0.22 });
  fx.sound('sweep', { at: dStart * duration, pitch: 0.68, volume: 0.4 });
  fx.signal('paused', pauseU * duration);
  fx.signal('greyed', dEnd * duration);
}

export default defineEffect<Params>({
  id: 'ui.paused-match-clock',
  title: 'Paused match clock',
  category: 'ui',
  use: 'Place over the match timer HUD when a match pauses: the running clock freezes and its colour drains to grey.',
  find: {
    en: ['paused match clock turns grey', 'match timer freezes and loses colour', 'scoreboard clock stops and desaturates', 'pause countdown grey out', 'frozen match timer'],
    zh: ['比赛计时暂停变灰', '暂停的计时器', '计时归零变灰', '比赛时钟停住', '暂停时钟褪色'],
  },
  events: ['game.over', 'level.complete'],
  timing: 'once',
  duration: 2.6,
  extent: 1.8,
  extentMax: 2.2,
  kind: 'hud',
  objects: ['panel'],
  params: {
    radius: { default: 1.7, min: 1.2, max: 2.2, about: 'Half-size of the clock panel in game units.' },
    value: { default: 120, min: 30, max: 300, about: 'Starting match time in seconds, shown as minutes and seconds.' },
    run: { default: 0.36, min: 0.18, max: 0.45, about: 'Share of the effect spent counting before the clock pauses.' },
    drainTime: { default: 0.26, min: 0.1, max: 0.32, about: 'Share of the effect the grey drain takes after the pause.' },
    corner: { default: 0.12, min: 0.04, max: 0.4, about: 'Corner rounding of the scoreboard panel.' },
    bezel: { default: 0.055, min: 0.025, max: 0.095, about: 'Thickness of the panel frame.' },
    stroke: { default: 0.052, min: 0.038, max: 0.072, about: 'Thickness of the seven-segment digit strokes.' },
    flakes: { default: 16, min: 6, max: 30, about: 'Colour flakes shed off the clock while its colour drains.' },
    sweep: { default: 0.16, min: 0.08, max: 0.28, about: 'Width of the scan band that sweeps the colour out.' },
  },
  variants: {
    danger: {
      about: 'A red final-seconds clock with heavier digits and a quick drain.',
      colors: ['#ff4a3d', '#5c1622', '#ffc24a', '#fff2dc'],
      params: { value: 45, stroke: 0.066, run: 0.4, drainTime: 0.2 },
    },
    snapFreeze: {
      about: 'A sharp-cornered board that locks almost at once and drains its colour in a blink.',
      params: { run: 0.18, drainTime: 0.1, corner: 0.04, sweep: 0.26, bezel: 0.08 },
    },
    arena: {
      about: 'A large arena scoreboard with long rounded corners, a wide frame and a slow full-minute clock.',
      scale: 1.2,
      colors: ['#46c8ff', '#12315f', '#ffd04d', '#f2fbff'],
      params: { value: 300, corner: 0.38, bezel: 0.09, sweep: 0.26, flakes: 28, run: 0.44, drainTime: 0.32 },
    },
    miniQuiet: {
      about: 'A small compact clock with no scan band and only a few colour flakes.',
      scale: 0.72,
      params: { value: 60, run: 0.3, flakes: 6, bezel: 0.04, stroke: 0.04 },
      parts: { drain: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
