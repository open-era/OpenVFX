import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { redlineDialFace, redlineNeedle, redlineZoneArc } from '../../shapes/ui-pressure-dial-redline-tremble.ts';

type Param =
  | 'dialRadius'
  | 'divisions'
  | 'warnStart'
  | 'surgeTime'
  | 'tremble'
  | 'trembleRate'
  | 'needleWidth'
  | 'echo'
  | 'sparks';

const PERIOD = 2;
const RELEASE = 0.55;
const ATTACK = 0.14;
const SPAN = 2.3;
const DIAL_UV = 0.78;
const WAVE_DUR = 2 / 3;

function compose(fx: Fx<Param>, calm: boolean): void {
  const {
    dialRadius, divisions, warnStart, surgeTime, tremble: trembleParam, trembleRate, needleWidth, echo, sparks,
  } = fx.p as Record<Param, number>;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const k = Math.sqrt(fx.intensity);
  const R = dialRadius * k;
  const quad = R / DIAL_UV;
  const divs = Math.round(divisions);
  const surge = surgeTime;
  const tremble = trembleParam * (calm ? 0.35 : 1);
  const rate = Math.max(3, Math.round(trembleRate));
  const sparkRate = sparks * fx.intensity;

  // Seeded resting reading and redline reading along the scale (clockwise from 12 o'clock).
  const r0 = fx.rand.next();
  const r1 = fx.rand.next();
  const thetaRest = -SPAN + 2 * SPAN * (0.045 + 0.05 * r0);
  const thetaHold = -SPAN + 2 * SPAN * (0.925 + 0.03 * r1);
  const thetaWarn = -SPAN + 2 * SPAN * warnStart;

  // Tremble frequencies in radians per second; whole harmonics of the period keep the held loop seamless.
  const w1 = (TAU * rate) / PERIOD;
  const w2 = (TAU * (rate + Math.max(2, Math.round(rate * 0.62)))) / PERIOD;
  const w3 = (TAU * (rate * 2 + 3)) / PERIOD;
  const pulse = calm ? 0.42 : clamp01(tremble / 0.12);

  // Surge from rest into the redline: fast ease out with a short overshoot spring that lands exactly on target.
  const surgeAngle = (u: number): number => {
    const t = clamp01(u);
    if (calm) return thetaRest + (thetaHold - thetaRest) * ease.outCubic(t);
    const p = 1 - Math.pow(1 - t, 3);
    const spring = 0.085 * Math.exp(-4.2 * t) * Math.sin(t * Math.PI * 3);
    return thetaRest + (thetaHold - thetaRest) * p + spring;
  };
  const slamAt = surge * 0.74;

  // Closing curves for standing parts: shrink away cleanly before the release ends in every theme.
  const standSize = keys([0, 1], [0.14, 1.03], [0.72, 0], [1, 0]);
  const standClose = flat
    ? { size: standSize }
    : { size: keys([0, 1], [0.14, 1.04], [0.78, 0], [1, 0]), alpha: keys([0, 1], [0.35, 1], [0.78, 0], [1, 0]) };
  const arcClose = { size: keys([0, 1], [0.45, 0], [1, 0]), alpha: keys([0, 1], [0.45, 0], [1, 0]) };
  const stopSize = keys([0, 1], [0.55, 1], [0.82, 0], [1, 0]);
  const stopAlpha = keys([0, 1], [0.72, 1], [0.95, 0], [1, 0]);

  // ---- 1. Dial face: housing, bezel, brushed recessed face, ticks and hub.
  fx.shape(redlineDialFace, {
    name: 'dialFace',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.28 : 0,
    close: standClose,
    p: { divisions: divs, warnStart, span: SPAN },
  });

  // ---- 2. Redline warning sector band pulsing inside the tick ring.
  fx.shape(redlineZoneArc, {
    name: 'redlineZone',
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.75 : 0,
    close: standClose,
    p: { span: SPAN, warnStart, pulse },
  });

  // ---- 3. Pointer: surge from rest into the redline, hold and tremble, then return on stop.
  fx.shape(redlineNeedle, {
    name: 'needle',
    loop: false,
    dur: surge,
    size: quad,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.42 : 0,
    close: standClose,
    p: {
      angle: surgeAngle,
      width: needleWidth,
      tremble: 0,
      w1,
      w2,
      w3,
      glow: (u: number) => 0.3 + 0.55 * clamp01((u - 0.55) / 0.3),
    },
  });
  fx.shape(redlineNeedle, {
    name: 'needle',
    at: surge,
    size: quad,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.52 : 0,
    p: { angle: thetaHold, width: needleWidth, tremble, w1, w2, w3, glow: 0.72 + 0.2 * pulse },
    close: { size: keys([0, 1], [0.07, 1], [0.24, 0], [1, 0]) },
  });
  fx.shape(redlineNeedle, {
    name: 'needle',
    when: 'stop',
    dur: RELEASE,
    size: (u: number) => quad * stopSize(u),
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.5 : 0,
    alpha: flat ? 1 : stopAlpha,
    p: {
      angle: (u: number) => thetaHold + (thetaRest - thetaHold) * ease.outCubic(clamp01(u / 0.9)),
      width: needleWidth,
      tremble: (u: number) => tremble * Math.max(0, 1 - u * 3.5),
      w1,
      w2,
      w3,
      glow: (u: number) => 0.7 * (1 - u),
    },
  });

  // ---- 4. Tremble echo arcs radiating off the warning sector.
  const arcFrom = thetaWarn - 0.06;
  const arcTo = SPAN + 0.06;
  const arcW = 0.095 * R * echo;
  const rBase = R * 1.015;
  const rSpan = R * 0.135;
  for (let i = 0; i < 3; i++) {
    const phase = i / 3;
    fx.ribbon({
      name: 'trembleArcs',
      dur: WAVE_DUR,
      segments: 20,
      path: (s: number, u: number) => {
        const p = (u + phase) % 1;
        const rr = rBase + rSpan * p;
        const ang = arcFrom + (arcTo - arcFrom) * s;
        return [Math.sin(ang) * rr, Math.cos(ang) * rr];
      },
      width: (u: number) => {
        const p = (u + phase) % 1;
        const env = Math.sin(Math.PI * p);
        return arcW * env * env * (1 - 0.5 * p);
      },
      taper: (s: number) => 0.35 + 0.65 * Math.sin(Math.PI * s),
      color: ['accent', 'core', 'accent'],
      alpha: flat ? 1 : 0.85,
      glow: soft ? 0.8 : 0,
      close: arcClose,
    });
  }

  // ---- 5. Sparks popping off the warning arc: a steady stream while held and a burst on the slam.
  if (sparkRate >= 1) {
    const z = pixel ? 0.68 : 1;
    const arcA0 = Math.PI / 2 - SPAN;
    const arcA1 = Math.PI / 2 - thetaWarn;
    const sparkSizeOver = flat ? keys([0, 0.42], [0.2, 1], [0.72, 0.5], [0.721, 0]) : fall(0.3);
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: sparkRate,
      life: [0.28, 0.5],
      from: { shape: 'arc', r: R * 0.72, a0: arcA0, a1: arcA1 },
      spread: 0.45,
      speed: calm ? [0.25, 0.7] : [0.5, 1.35],
      gravity: 2.4,
      drag: 2.4,
      rot: 'velocity',
      size: [0.05 * z, 0.095 * z],
      aspect: pixel ? [1.2, 1.8] : [1.8, 3.2],
      sizeOver: sparkSizeOver,
      ...(flat ? {} : { alphaOver: fade(0.1, 0.4) }),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0.25,
      close: { size: keys([0, 1], [0.42, 0]) },
    });
    fx.sprites({
      name: 'sparks',
      loop: false,
      at: slamAt,
      sprite: 'spark',
      count: Math.max(1, Math.round(sparks * 0.85 * fx.intensity)),
      emit: 0.05,
      life: [0.24, 0.46],
      from: { shape: 'arc', r: R * 0.72, a0: arcA0, a1: arcA1 },
      spread: 0.5,
      speed: calm ? [0.3, 0.8] : [0.7, 1.9],
      gravity: 2.8,
      drag: 2.4,
      rot: 'velocity',
      size: [0.055 * z, 0.1 * z],
      aspect: pixel ? [1.2, 1.8] : [1.8, 3.2],
      sizeOver: sparkSizeOver,
      ...(flat ? {} : { alphaOver: fade(0.08, 0.35) }),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0.25,
    });
  }

  // ---- 6. Sound and feel.
  fx.sound('sweep', { at: 0, volume: 0.32, pitch: 1 / Math.max(0.6, surge) });
  fx.sound('pop', { at: slamAt, volume: 0.4, pitch: 1.35 });
  fx.sound('hiss', { loop: true, volume: 0.22, pitch: 1.1 + 0.15 * pulse });
  fx.sound('whoosh', { when: 'stop', volume: 0.34, pitch: 0.8 });
  if (!calm) fx.feel({ at: slamAt, shake: 0.08 });
}

export default defineEffect({
  id: 'ui.pressure-dial-redline-tremble',
  title: 'Pressure dial redline tremble',
  category: 'ui',
  kind: 'hud',
  objects: ['dialFace', 'needle'],
  use: 'Place on a HUD pressure gauge when pressure surges into the redline warning zone and holds there shuddering until the pressure is released.',
  find: {
    en: ['pressure dial trembling near redline', 'redline needle shake', 'pressure gauge warning', 'overpressure dial', 'boiler gauge at limit', 'trembling gauge pointer'],
    zh: ['压力表指针抖动', '压力表红区', '超压警告', '仪表盘颤抖', '压力表接近红线'],
  },
  events: ['player.lowhealth', 'charge.gather', 'ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.65,
  extentMax: 2.3,
  elemental: true,
  params: {
    dialRadius: { default: 1.25, min: 0.8, max: 1.75, about: 'Radius of the round pressure gauge housing in units.' },
    divisions: { default: 10, min: 6, max: 14, about: 'Major numbered divisions around the pressure scale, each split into four minor ticks.' },
    warnStart: { default: 0.68, min: 0.45, max: 0.85, about: 'Where the red warning sector begins along the scale, as a fraction from 0 at rest to 1 at maximum.' },
    surgeTime: { default: 0.55, min: 0.35, max: 0.95, about: 'Seconds the pointer takes to surge from rest into the redline warning sector.' },
    tremble: { default: 0.1, min: 0.03, max: 0.2, about: 'How hard the pointer shudders at the redline, in radians; larger values rattle the tip further.' },
    trembleRate: { default: 11, min: 3, max: 23, about: 'Tremble oscillations every two seconds at the limit, rounded to a whole number.' },
    needleWidth: { default: 1, min: 0.6, max: 1.6, about: 'Weight of the tapered pointer blade and its counterweight.' },
    echo: { default: 1, min: 0.4, max: 1.8, about: 'Strength and thickness of the tremble echo arcs radiating off the warning sector.' },
    sparks: { default: 16, min: 0, max: 28, about: 'Sparks popping off the warning arc every second while held, plus one burst on the slam; 0 for none.' },
  },
  variants: {
    overdrive: {
      about: 'A red-hot overload: the needle slams into the red almost at once and shudders hard with heavy echo waves and dense sparks.',
      colors: ['#ff5a36', '#3a0d16', '#ffd166', '#fff4d6'],
      params: { surgeTime: 0.36, tremble: 0.18, trembleRate: 15, echo: 1.7, sparks: 26, warnStart: 0.72 },
    },
    coldFault: {
      about: 'A cool cyan sensor failing at its limit: a smaller dial with an early warning band, a slow sharp shiver and thin sparks.',
      colors: ['#5ad8ff', '#102a3d', '#c7f4ff', '#ffffff'],
      speed: 0.85,
      params: { dialRadius: 0.95, divisions: 8, warnStart: 0.55, tremble: 0.07, trembleRate: 7, echo: 1.15, sparks: 8, needleWidth: 0.75 },
    },
    brassBoiler: {
      about: 'A weathered brass steam gauge with a bold needle, broad warning sector, moderate shake and a steady shower of amber sparks.',
      colors: ['#e2a84c', '#4a2a1b', '#ff6a3d', '#fff3d4'],
      params: { divisions: 13, needleWidth: 1.35, tremble: 0.12, echo: 1.3, sparks: 18, warnStart: 0.64 },
    },
    silentVigil: {
      about: 'A quiet compact dial holding in the red with a gentle shiver and a pulsing warning band, without any sparks.',
      colors: ['#a9c4d8', '#1a2b3a', '#ff8a5c', '#fff7ec'],
      scale: 0.8,
      params: { dialRadius: 1.0, tremble: 0.045, trembleRate: 5, echo: 0.6, sparks: 0 },
      parts: { sparks: { off: true } },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
