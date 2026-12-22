import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { museumCase, museumGlints, museumSheen } from '../../shapes/tech-museums.ts';

type Params =
  | 'width' | 'ratio' | 'paneAngle' | 'glints' | 'thickness' | 'laps' | 'tail' | 'glintSize' | 'sheen' | 'sheenWidth' | 'twinkles';

/** Seconds the case takes to draw itself on: the frame traces round clockwise with a glint at its head. */
const OPEN = 0.4;
/** A loop is a whole number of drawings at 12 and 15 a second: 3 s. */
const PERIOD = 3;
/** The quad is this much wider than the case's half-width, so the sparkles at the rim and the tilted near side fit. */
const ROOM = 1.25;
/** The case's half-width in the shapes' own units (fractions of the quad's half-size). */
const HALF_W = 0.8;

/** Both versions share one builder. `calm` is the reduced-motion one: glints stand still on the rim and nothing slides. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.width;
  const quad = W * ROOM;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = Math.sqrt(fx.look.chunk);
  const halfH = HALF_W * fx.p.ratio;
  const angle = (fx.p.paneAngle * Math.PI) / 180;
  // The bevel is the glass's thickness seen end on; flat themes draw bigger marks, so a thicker band there.
  const bevel = Math.min(0.06 * fx.p.thickness * chunk, 0.38 * halfH);
  const depth = 0.05 * fx.p.thickness;
  const frame = { halfW: HALF_W, halfH, bevel, angle };
  const solid = flat ? 1 : 0;
  const total = Math.max(0, Math.round(fx.p.glints));
  const laps = calm ? 0 : Math.round(fx.p.laps);
  const sparkle = 0.11 * fx.p.glintSize * chunk;
  const passes = calm ? 0 : Math.round(fx.p.sheen);
  const sheenW = 0.12 * fx.p.sheenWidth;

  // ---- It draws itself on: the frame traces round the pane clockwise from the top-left corner, white-hot, cooling to
  // its own colours, with a glint at the head of the trace. The standing case starts where this ends.
  fx.shape(museumCase, {
    name: 'case', loop: false, dur: OPEN, size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.5,
    p: { ...frame, depth, solid, reveal: ease.outCubic, tone: keys([0, 0.1], [0.75, 1]) },
  });
  fx.shape(museumGlints, {
    name: 'glints', loop: false, dur: OPEN, size: quad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.8,
    p: {
      ...frame, n: 1, total: 1, laps: 0, offs: ease.outCubic, tail: 0.3, size: sparkle * 1.2, solid,
      gain: keys([0, 1], [0.8, 1], [1, 0]),
    },
  });
  if (passes > 0 && !calm) {
    fx.shape(museumSheen, {
      name: 'sheen', loop: false, dur: OPEN * 1.6, size: quad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.6,
      p: { ...frame, passes: 1, width: sheenW, strength: 1, glitter: 0.09 * fx.p.glintSize * chunk, phase: 0, solid, gain: keys([0, 1], [0.85, 1], [1, 0]) },
    });
  }
  if (soft) {
    // The skylight above the case blinks on as the frame draws itself.
    fx.shape(glow, {
      name: 'skylight', loop: false, dur: 0.6, pos: [0, halfH * quad * 0.9], size: [W * 1.1, W * fx.p.ratio * 0.8], color: 'core', color2: 'accent', glow: 1,
      alpha: keys([0, 0], [0.25, 0.4], [1, 0]), p: { power: 1.8 },
    });
  }
  fx.sprites({
    name: 'twinkles', loop: false, sprite: 'flare', count: Math.min(14, 2 + fx.p.twinkles * 1.2) * k, emit: OPEN, life: [0.3, 0.55],
    from: { shape: 'box', w: 2 * W * HALF_W * 1.25 * Math.max(0.6, Math.cos(angle)), h: 2 * W * halfH * 1.2 },
    speed: [0, 0.3], size: [0.07, 0.12 * Math.sqrt(W / 1.6) * fx.p.glintSize], sizeOver: bump(0.3), alphaOver: bump(0.35),
    spin: calm ? 0 : [-2, 2], color: ['core', 'accent', 'primary'], glow: 1,
  });

  // ---- It holds: the frame, the glints going round it, the glare sliding across the glass and a few twinkles.
  fx.shape(museumCase, {
    name: 'case', at: OPEN, size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.5,
    p: { ...frame, depth, solid, reveal: 1, tone: 1 },
    // It wipes away round the pane the way it was drawn on, so nothing is left see-through.
    close: { size: keys([0, 1], [0.8, 1], [1, 0]), p: { reveal: (e: number): number => 1 - ease.out(Math.min(1, e / 0.75)) } },
  });
  const run = (n: number, base: number): void => {
    if (n <= 0) return;
    fx.shape(museumGlints, {
      name: 'glints', at: OPEN, size: quad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.8,
      p: { ...frame, n, base, total, laps, offs: 0, tail: fx.p.tail, size: sparkle, solid, gain: 1 },
      close: { size: keys([0, 1], [0.6, 1], [1, 0]), p: { gain: keys([0, 1], [0.55, 0]) } },
    });
  };
  run(Math.min(8, total), 0);
  run(Math.min(8, total - 8), 8);
  if (passes > 0) {
    fx.shape(museumSheen, {
      name: 'sheen', at: OPEN, size: quad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.6,
      p: { ...frame, passes, width: sheenW, strength: 1, glitter: 0.09 * fx.p.glintSize * chunk, phase: 0, solid, gain: 1 },
      close: { size: keys([0, 1], [0.6, 1], [1, 0]), p: { gain: keys([0, 1], [0.5, 0]) } },
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'skylight', at: OPEN, pos: [0, halfH * quad * 0.9], size: [W * 1.1, W * fx.p.ratio * 0.8], color: 'core', color2: 'accent', glow: 1,
      alpha: (u: number): number => 0.1 + 0.05 * Math.sin(u * Math.PI * 2), p: { power: 1.8 },
    });
  }
  fx.sprites({
    name: 'twinkles', at: OPEN, sprite: 'flare', rate: fx.p.twinkles * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', w: 2 * W * HALF_W * 1.25 * Math.max(0.6, Math.cos(angle)), h: 2 * W * halfH * 1.2 },
    speed: 0, size: [0.06, 0.11 * Math.sqrt(W / 1.6) * fx.p.glintSize], sizeOver: bump(0.4), alphaOver: bump(0.4),
    spin: calm ? 0 : [-2, 2], color: ['core', 'accent', 'primary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
  });
  fx.light({
    name: 'skylight', at: OPEN, pos: [0, halfH * quad], color: 'core', intensity: (u: number): number => 0.35 + 0.1 * Math.sin(u * Math.PI * 2),
    radius: 2.2 * W + 1,
  });

  // ---- When stopped, the frame wipes away round the pane (`close` above), the glints fade out along it and a last glint
  // runs once round the rim, so the end reads as the light leaving.
  // The wipe takes 0.75 of the release; a glint rides its front back to where the frame began.
  fx.shape(museumGlints, {
    name: 'glints', when: 'stop', dur: 0.75 * 0.5, size: quad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.8,
    p: {
      ...frame, n: 1, total: 1, laps: 0, offs: (u: number): number => 0.9999 * (1 - ease.out(u)), dir: -1, tail: 0.25, size: sparkle, solid,
      gain: keys([0, 1], [0.85, 1], [1, 0]),
    },
  });

  fx.sound('sparkle', { volume: 0.7 });
  fx.sound('sweep', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'tech.museums',
  title: 'Case edge sparkle',
  category: 'tech',
  kind: 'glints',
  objects: ['case'],
  use: 'A glass display case, a trophy cabinet or a shop window catches the light. Play it over the case with the object inside, and stop it when the viewer moves on.',
  find: {
    en: ['museum', 'display case', 'glass case', 'vitrine', 'exhibit', 'showcase', 'glint', 'sparkle', 'glass edge', 'trophy cabinet', 'jewellery case', 'artifact'],
    zh: ['博物馆', '展柜', '玻璃柜', '展览', '玻璃反光', '闪光', '橱窗', '展品'],
  },
  events: ['objective', 'ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.5,
  attack: OPEN,
  extent: 2.05,
  // At width 3 the quad is 3 x 1.25 units wide on each side.
  extentMax: 3.8,
  params: {
    width: { default: 1.6, min: 0.7, max: 3, about: 'Half the width of the case, in units; 1.6 suits a case a few characters wide.' },
    ratio: { default: 0.6, min: 0.35, max: 0.8, about: 'Height of the case as a share of its width: 0.35 a long low case, 0.8 nearly square.' },
    paneAngle: {
      default: 28, min: -55, max: 55,
      about: 'Angle of the glass to the viewer, in degrees: 0 faces the viewer, negative turns it the other way.',
    },
    glints: { default: 5, min: 0, max: 10, about: 'Glints running round the bevel; 0 for none.' },
    thickness: { default: 1, min: 0.4, max: 2, about: 'Thickness of the glass: a wider bevel and a deeper back edge. 0.4 is thin sheet glass, 2 a heavy slab.' },
    laps: { default: 1, min: 1, max: 4, about: 'Times each glint goes round the case every 3 s. Rounded to a whole number.' },
    tail: { default: 0.18, min: 0.06, max: 0.3, about: 'Length of the light streak behind each glint, as a share of the way round the case.' },
    glintSize: { default: 1, min: 0.5, max: 2, about: 'Size of the sparkles at the head of each glint and on the glare: 0.5 pin-pricks, 2 bold stars.' },
    sheen: { default: 1, min: 0, max: 3, about: 'Times a band of reflected light slides across the glass every 3 s; 0 for none. Rounded to a whole number.' },
    sheenWidth: { default: 1, min: 0.5, max: 2.2, about: 'Width of the sliding band of reflected light: 0.5 a thin line, 2.2 a broad glare.' },
    twinkles: { default: 5, min: 0, max: 14, about: 'Small twinkles appearing over the glass each second; 0 for none.' },
  },
  variants: {
    gold: {
      about: 'A warm gallery lamp: golden light along a heavy bevel, with a few bold stars.',
      colors: ['#ffc83d', '#ff9a2b', '#fff0b8', '#ffe27a'], params: { thickness: 1.6, glintSize: 1.4, glints: 6 },
    },
    wallChase: {
      about: 'Gold glints chase in fast laps across a wide, low wall panel with streaks and no glass glare.',
      colors: ['#ffd700', '#c88a12', '#fff7d1', '#ffe68a'],
      glow: 0.9,
      speed: 1.3,
      params: { width: 3, ratio: 0.42, paneAngle: 35, thickness: 0.7, glints: 8, laps: 2, tail: 0.16, glintSize: 1.4, sheen: 0, twinkles: 0 },
      parts: { sheen: { off: true }, skylight: { off: true } },
    },
    frost: {
      about: 'A cold cabinet of ice-blue glass with long streaks racing round it and a broad glare.',
      colors: ['#7fd8ff', '#3aa0ff', '#e6fbff'], params: { tail: 0.3, laps: 2, sheenWidth: 1.8, thickness: 1.8, paneAngle: -35 },
    },
    jewel: {
      about: 'A small jeweller\'s case: a narrow pane, dense bright glints and many twinkles over the stones.',
      params: { width: 0.9, ratio: 0.7, glints: 9, glintSize: 1.5, twinkles: 12, sheen: 2 },
    },
    gallery: {
      about: 'A long, low wall case seen almost edge on, with a slow gliding glare and a few small glints.',
      params: { width: 2.6, ratio: 0.4, paneAngle: 48, glints: 3, sheen: 1, sheenWidth: 1.6, twinkles: 3 }, speed: 0.7,
    },
    frontal: {
      about: 'A straight-on pane with a thin bevel and no glare: a plain shop window that only glints round its rim.',
      params: { paneAngle: 0, thickness: 0.5, sheen: 0, twinkles: 0, glints: 4 }, parts: { sheen: { off: true } },
    },
    bambooFrame: {
      about: 'A faint sunlit shimmer gliding slowly along a slender bamboo-toned frame without glass glare.',
      colors: ['#bfa858', '#6f8b42', '#e2dc9a', '#f5f1d4'],
      glow: 0.22,
      intensity: 0.58,
      speed: 0.6,
      params: { width: 1.5, ratio: 0.72, paneAngle: 14, thickness: 0.52, glints: 3, glintSize: 0.5, tail: 0.3, laps: 1, sheen: 0, twinkles: 0 },
      parts: { sheen: { off: true }, skylight: { off: true }, glints: { brightness: 0.72 } },
    },
    icyWindow: {
      about: 'White stars sparkle along the ice-blue edges of a frosted windowpane.',
      colors: ['#70d5ff', '#387ac6', '#e2fbff', '#ffffff'],
      speed: 0.45,
      glow: 0.3,
      params: { ratio: 0.78, paneAngle: 0, thickness: 1.8, glints: 8, glintSize: 1.48, tail: 0.06, sheen: 0, twinkles: 6 },
      parts: { skylight: { off: true }, glints: { brightness: 0.92 } },
    },
    carvedWindow: {
      about: 'Warm golden light tracing and lighting up the thick beveled edges of a carved window frame.',
      colors: ['#a65e26', '#42200d', '#ffcf66', '#fff1bf'],
      glow: 0.55,
      speed: 0.75,
      params: { width: 1.35, ratio: 0.78, paneAngle: 12, thickness: 1.9, glints: 4, laps: 1, tail: 0.22, glintSize: 0.65, sheen: 0, twinkles: 0 },
      parts: { sheen: { off: true }, skylight: { off: true } },
    },
    faintTrail: {
      about: 'A faint pale light trail with a long tail circles the rectangular frame and turns its corners, with no glass glare and barely any glow.',
      colors: ['#9fb4c7', '#4f6274', '#ffe6b0', '#fff5d6'],
      intensity: 0.45,
      opacity: 0.5,
      glow: 0.3,
      speed: 0.6,
      params: { width: 2, ratio: 0.62, paneAngle: 22, thickness: 0.58, glints: 1, laps: 1, tail: 0.3, glintSize: 0.55, sheen: 0, twinkles: 0 },
      parts: { sheen: { off: true }, skylight: { off: true }, case: { brightness: 0.6 }, glints: { brightness: 1.05 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
