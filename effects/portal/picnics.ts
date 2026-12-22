import { bump, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { portalPicnicCloth } from '../../shapes/portal-picnics.ts';

type Params = 'size' | 'lift' | 'squares' | 'ripple' | 'waves' | 'flutter' | 'turn' | 'gusts' | 'leaves' | 'shadow';

// Two seconds: a whole number of drawings in the stepped themes, so the ripple's loop never stutters.
const PERIOD = 2;
// Seconds the gust takes to catch the corner and lift it. The standing cloth starts here, where the rising copy ends.
const RISE = 0.7;
// Seconds the blanket takes to sink back onto the grass after stop().
const RELEASE = 1.1;
// The cloth's half-width inside its quad (the shape's `half`): the quad is sized so the cloth lands on `size` units.
const HALF = 0.4;

/** Both versions share one builder; `calm` is the reduced-motion one: the ripple holds still, the leaves hang. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const quad = S / HALF;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const turn = fx.p.turn;
  // Whole ripple cycles per period only, so the loop closes exactly.
  const cycles = calm ? 0 : Math.round(fx.p.flutter);
  const omega = (TAU * cycles) / PERIOD;
  // The wind blows toward the lifted corner, which is the cloth's far diagonal turned by `turn`.
  const aim = turn + Math.PI / 4;
  const wind: [number, number] = [Math.cos(aim), Math.sin(aim)];
  const side: [number, number] = [-wind[1], wind[0]];
  const base = { half: HALF, cells: fx.p.squares, waves: fx.p.waves, turn, shade: 2.1, shadowShift: 0.5 + fx.p.shadow };

  // ---- The shadow on the grass under it, drawn first. It leans away from the light as the corner rises.
  const sheet = (mode: number, lift: Curve, amp: Curve, wave: Curve): Record<string, Curve> => ({
    ...base, mode, lift, amp, wave,
  });
  const risePhase = (u: number): number => omega * (u - 1) * RISE;
  const standPhase = (u: number): number => omega * u * PERIOD;
  const caught = (u: number): number => fx.p.lift * Math.min(1.12, ease.outBack(u));
  const settling = (u: number): number => fx.p.ripple * ease.smooth(Math.min(1, u * 1.2));
  const sink = {
    p: { lift: keys([0, 1], [0.55, 0]), amp: keys([0, 1], [0.4, 0]) },
    size: keys([0, 1], [0.55, 1], [0.92, 0]),
    alpha: pixel || flat ? 1 : keys([0, 1], [0.55, 1], [0.92, 0]),
  };
  const shadowAlpha = fx.p.shadow <= 0 ? 0 : pixel || flat ? 0.65 + 0.35 * (fx.p.shadow / 0.8) : fx.p.shadow;

  fx.shape(portalPicnicCloth, {
    name: 'shadow', loop: false, dur: RISE, size: quad, color: 'dark', glow: 0, alpha: shadowAlpha,
    p: sheet(2, caught, settling, risePhase),
  });
  fx.shape(portalPicnicCloth, {
    name: 'shadow', at: RISE, size: quad, color: 'dark', glow: 0, alpha: shadowAlpha,
    p: sheet(2, fx.p.lift, fx.p.ripple, standPhase), close: sink,
  });

  // ---- The cloth itself: gingham squares, caught by a gust and rising at one corner, then a long ripple running
  // across it toward that corner. Hem and shadow are drawn from the same inputs, so they stay on it.
  fx.shape(portalPicnicCloth, {
    name: 'cloth', loop: false, dur: RISE, size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.1,
    p: sheet(0, caught, settling, risePhase),
  });
  fx.shape(portalPicnicCloth, {
    name: 'cloth', at: RISE, size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.1,
    p: sheet(0, fx.p.lift, fx.p.ripple, standPhase), close: sink,
  });
  fx.shape(portalPicnicCloth, {
    name: 'hem', loop: false, dur: RISE, size: quad, color: 'accent', glow: 0.1,
    p: sheet(1, caught, settling, risePhase),
  });
  fx.shape(portalPicnicCloth, {
    name: 'hem', at: RISE, size: quad, color: 'accent', glow: 0.1,
    p: sheet(1, fx.p.lift, fx.p.ripple, standPhase), close: sink,
  });

  // ---- Gusts: streaks of wind running across the cloth toward the lifted corner and curling up over it. They
  // fade with the wind when it drops. Each is its own part-sized band, staggered across the period.
  const n = Math.round(fx.p.gusts);
  const gustShift = fx.rand.next() * PERIOD;
  for (let i = 0; i < n; i++) {
    const off = (n === 1 ? 0 : i / (n - 1) - 0.5) * 1.4 * S;
    const wob = i * 1.9 + 0.6 + fx.rand.next() * 2;
    const curl = i % 2 === 0 ? 1 : -1;
    fx.ribbon({
      name: 'gust', at: (RISE * 0.5 + gustShift + (i * PERIOD) / n) % PERIOD, dur: PERIOD, color: ['core', 'accent'],
      path: (s) => {
        const along = S * (-1.25 + 2.85 * s);
        const liftY = S * 0.3 * fx.p.lift * Math.max(0, s - 0.3) ** 1.4;
        const across = off + S * 0.2 * Math.sin(s * 5.0 + wob) + S * 0.45 * Math.max(0, s - 0.55) ** 2 * curl;
        return [wind[0] * along + side[0] * across, wind[1] * along + side[1] * across + liftY];
      },
      head: ramp(0.05, 1, ease.outCubic), tail: ramp(0, 1, ease.inCubic),
      width: (u) => (calm ? 0.14 : 0.22) * Math.sqrt(S) * bump(0.45)(u), taper: (s) => Math.sin(Math.PI * s),
      alpha: pixel || flat ? 1 : bump(0.5), glow: 0.55,
      close: { alpha: keys([0, 1], [0.28, 0]), size: keys([0, 1], [0.28, 0]) },
    });
  }

  // ---- Leaves and grass seed picked up by the gust at the lifted corner and carried off on the wind. They are
  // particles, so the game's own wind and gravity push them too.
  const corner: [number, number] = [wind[0] * S * 0.95, wind[1] * S * 0.95 + S * 0.22 * fx.p.lift];
  fx.sprites({
    name: 'leaves', sprite: 'shard', rate: fx.p.leaves * fx.intensity, life: [0.6, 1], from: { shape: 'disc', r: 0.32 * S, at: corner },
    dir: aim, spread: 0.75, speed: [1.3 * S, 2.8 * S], drag: 1.2, gravity: 0.9,
    size: [0.12 * k, 0.21 * k], aspect: [1.3, 2.1], spin: calm ? 0 : [-5, 5],
    sizeOver: pixel || flat ? fall(0.45) : ramp(1, 0.6), alphaOver: pixel || flat ? undefined : fall(0.6),
    color: ['accent', 'good', 'secondary'], glow: 0.35, close: { size: keys([0, 1], [0.3, 0]) },
  });

  fx.sound('whoosh', { volume: 0.7 });
  fx.sound('sweep', { loop: true, volume: 0.3 });
  fx.feel({ zoom: 0.004 });
}

export default defineEffect({
  id: 'portal.picnics',
  title: 'Checkered sail',
  category: 'portal',
  kind: 'strips',
  objects: ['shadow', 'cloth', 'hem'],
  use: 'A red checkered picnic blanket lies on the grass; a gust catches one corner and lifts it like a sail, ripples run across the squares until the game stops it and the cloth sinks back down.',
  find: {
    en: ['picnic blanket', 'checkered cloth', 'gingham blanket', 'blanket in the wind', 'billowing cloth', 'picnic', 'tablecloth flutter', 'cloth ripple'],
    zh: ['野餐垫', '格子布', '野餐毯', '风中的布', '布料飘动', '野餐'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: RISE,
  extent: 3,
  extentMax: 5,
  params: {
    size: { default: 1.2, min: 0.6, max: 2, about: 'Half the width of the blanket in units; 1.2 is a blanket a few characters sit on.' },
    lift: { default: 1, min: 0.3, max: 1.5, about: 'How high the caught corner rises: 0.3 a lazy lift, 1.5 a sail full of wind.' },
    squares: { default: 8, min: 4, max: 14, about: 'Checkered squares across the blanket; 4 a few big squares, 14 a fine gingham.' },
    ripple: { default: 0.7, min: 0, max: 1.2, about: 'Strength of the waves running across the cloth; 0 for a smooth, still sail.' },
    waves: { default: 1.5, min: 0.5, max: 3, about: 'How many long waves fit across the blanket; 0.5 one broad swell, 3 a tight chop.' },
    flutter: { default: 1, min: 0, max: 3, about: 'Ripple cycles every 2 s as it runs toward the corner; 0 holds them still. Rounded to a whole number so the loop has no jump.' },
    turn: { default: 0.3, min: -0.8, max: 0.8, about: 'Turn of the blanket in radians; it carries the lifted corner and the wind round with it.' },
    gusts: { default: 3, min: 0, max: 6, about: 'Streaks of wind drawn crossing the cloth; 0 for none. Rounded to a whole number.' },
    leaves: { default: 5, min: 0, max: 14, about: 'Leaves and grass blown off the lifted corner per second; 0 for none.' },
    shadow: { default: 0.4, min: 0, max: 0.8, about: 'Darkness of the shadow the cloth casts on the grass; 0 for none.' },
  },
  variants: {
    storm: {
      about: 'A hard wind: a huge lift, a fast tight ripple and a blizzard of leaves.',
      params: { lift: 1.5, ripple: 1.1, waves: 2.6, flutter: 2, gusts: 6, leaves: 14 }, speed: 1.2,
    },
    breeze: {
      about: 'A lazy breeze barely raising the corner under one broad slow wave.',
      params: { lift: 0.4, ripple: 0.45, waves: 0.8, flutter: 1, gusts: 1, leaves: 2 }, speed: 0.8,
    },
    gingham: {
      about: 'A fine blue gingham tablecloth with small squares and a gentle flutter.',
      colors: ['#3f7bff', '#1c2f8f', '#f4f7ff', '#ffd166'], params: { squares: 13, size: 0.9, lift: 0.7 },
    },
    festival: {
      about: 'A bold festival cloth: big yellow and green squares on a broad blanket without wind streaks.',
      colors: ['#ffc83d', '#1e9e5a', '#fff2c4', '#e5483c'], params: { squares: 5, size: 1.7 }, parts: { gust: { off: true } },
    },
    yellowPaper: {
      about: 'A square sheet of yellow paper with one corner lifting and fluttering gently in a draft.',
      colors: ['#ffe84d', '#ffe84d', '#ffffff', '#ffe84d'],
      glow: 0,
      params: { size: 1.1, lift: 1.0, ripple: 0.9, waves: 1.6, flutter: 3, turn: 0.2, gusts: 0, leaves: 0, shadow: 0.45 },
      parts: { hem: { off: true } },
    },
    straw: {
      about: 'A golden woven straw blanket with a fine mat weave, catching a billow in a light draft.',
      colors: ['#e2c26a', '#a1793a', '#efe0ac', '#f8f0cf'],
      glow: 0,
      params: { size: 1.3, lift: 0.85, squares: 14, ripple: 0.8, waves: 2.0, flutter: 1, turn: 0.3, gusts: 2, leaves: 1, shadow: 0.45 },
    },
  },
  source: 'picnics/checkered-sail',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
