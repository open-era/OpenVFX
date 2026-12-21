import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Param = 'lines' | 'drawTime' | 'length' | 'thickness' | 'bend' | 'spacing' | 'tilt' | 'hold' | 'flecks' | 'shine';

/** The whole play, in seconds: the last stroke is drawn, dries, catches the light and is wiped away inside it. */
const TOTAL = 3.25;
/** When the first stroke touches down. */
const LEAD = 0.05;
/** Seconds the pigment takes to dry once a stroke is laid, from the temple end to the cheekbone end. */
const DRY = 0.45;
/** Seconds a dried stroke is wiped away over, from the temple end onward, and the delay between one stroke and the next. */
const WIPE = 0.45;
const WIPE_STEP = 0.05;
/** Seconds the stage light takes to travel the length of a dried stroke, and how long after the stroke is laid it starts. */
const GLINT = 0.45;
const GLINT_WAIT = 0.15;
/** How much of a stroke's length the lit patch covers. */
const GLINT_SPAN = 0.24;
/** Pieces a stroke's path is cut into for the ink flecks thrown off behind the brush. */
const PIECES = 3;

const smooth = ease.smooth;

/**
 * A brush pass. Each line is one ribbon laid from the temple end to the cheekbone end in a single sweep, a bright
 * wet sheen drying along it behind the brush, then a patch of stage light that travels along the dried band; at the
 * end each line is wiped away from the temple end on. `calm` is the reduced-motion version: slower strokes, no
 * flecks and no travelling brush tip, the light resting on the band in place of sliding along it.
 */
function brush(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const count = Math.max(1, Math.round(fx.p.lines));
  const L = fx.p.length;
  const th = fx.p.thickness;
  const draw = fx.p.drawTime * (calm ? 1.5 : 1);
  const soft = fx.look.edge > 0.2;
  // The gap between the starts of two strokes: a stroke after its neighbour, never more than a stroke's draw time, and
  // never so late that the last one does not finish inside the play.
  const gap = count > 1 ? Math.min(0.75 * draw, 0.8 / (count - 1)) : 0;
  const lastDrawn = LEAD + (count - 1) * gap + draw;
  const wipeFrom = lastDrawn + fx.p.hold;

  // Which way the line runs: tilt turns it from level; the normal points to its upper side.
  const c = Math.cos(fx.p.tilt);
  const s = Math.sin(fx.p.tilt);
  const nrm: Vec2 = [-s, c];

  // Painted by role, so a game's colours reach it. Unrecoloured, the stroke is the stage red of the role `bad`;
  // given colours of its own (the play, or the part) its three roles lay a colour of the list on each end of the band.
  const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'bad');
  const body = fx.recoloured('stroke') ? (['primary', 'secondary', 'accent'] as const) : (['bad', 'bad'] as const);
  const rim: Role = own('edge', 'secondary');
  const spatter: Role = own('flecks', 'accent');
  // The hot highlight is the near-white core over a dark backdrop; over a light one every theme turns core deep and
  // saturated, which would stain the red band, so there (and where a part's own colour must show) it is the stroke's colour.
  const hot = (part: string): Role => (fx.look.backdrop === 'light' || fx.recoloured(part, true) ? own(part, 'primary') : 'core');
  const lamp: Role = fx.recoloured('light') ? 'primary' : 'bad';

  // The brush, a little hot point of wet pigment, rides the line while it is drawn.
  const stroke = (i: number) => {
    const mid = (count - 1) / 2;
    const r1 = fx.rand.range(0.82, 1);
    const r2 = fx.rand.range(-0.1, 0.1);
    const len = L * r1;
    const off = (i - mid) * fx.p.spacing;
    const slide = r2 * L;
    const path = (q: number, along = 0): Vec2 => {
      const sag = fx.p.bend * 0.22 * len * Math.sin(Math.PI * q) + along;
      const t = (q - 0.5) * len + slide;
      const o = off + sag;
      return [c * t + nrm[0] * o, s * t + nrm[1] * o];
    };
    const path3 = (q: number, along = 0, layerZ = 0): Vec3 => {
      const [x, y] = path(q, along);
      // Wrap strokes across a rounded mask profile: bowing forward at mid-cheek and sweeping back toward the ends.
      const arch = Math.sin(Math.PI * q) - 0.35;
      const z = len * 0.28 * arch + (i - mid) * 0.14 - Math.abs(off) * 0.06 + layerZ;
      return [x, y, z];
    };
    const start = LEAD + i * gap;
    const drawn = start + draw;
    const wipeAt = wipeFrom + i * WIPE_STEP;
    const life = wipeAt + WIPE - start;
    const abs = (u: number): number => u * life;
    // 0 to 1 as the brush crosses the line: a firm start, an even middle, a lifting finish.
    const reach = (t: number): number => {
      const d = clamp01(t / draw);
      return 0.55 * d + 0.45 * smooth(d);
    };
    const dryness = (t: number): number => smooth(clamp01((t - draw) / DRY));
    const wiped = (t: number): number => ease.inOut(clamp01((t - (wipeAt - start)) / WIPE));
    // A brush stroke is a rounded start swelling to a full body, then a lifting, pointed finish.
    const taper = (q: number): number => (0.45 + 0.55 * Math.sqrt(clamp01(q / 0.16))) * (1 - 0.8 * smooth(clamp01((q - 0.8) / 0.2)));
    // Wet paint lies a little fuller than dry paint.
    const width = (u: number): number => th * (1 + 0.14 * (1 - dryness(abs(u)))) * (1 - 0.6 * wiped(abs(u)) ** 2);

    if (soft) {
      fx.ribbon({
        name: 'edge', at: start, dur: life, path: (q) => path3(q, 0, -0.025), head: (u) => reach(abs(u)), tail: (u) => wiped(abs(u)),
        width: (u) => width(u) * 1.7, taper, color: rim, alpha: 0.38, glow: 1, segments: 28,
      });
    }
    fx.ribbon({
      name: 'stroke', at: start, dur: life, path: (q) => path3(q), head: (u) => reach(abs(u)), tail: (u) => wiped(abs(u)),
      width, taper, color: body, alpha: 1, glow: 0.45, segments: 28,
    });

    // The wet sheen: a bright line along the upper side of the paint, drying away from the temple end after the brush.
    fx.ribbon({
      name: 'wet', at: start, dur: draw + GLINT_WAIT + DRY, path: (q) => path3(q, 0.2 * th, 0.025),
      head: (u) => reach(u * (draw + GLINT_WAIT + DRY)), tail: (u) => dryness(u * (draw + GLINT_WAIT + DRY)),
      width: th * 0.3, taper, color: hot('wet'), alpha: 0.9, glow: 1, segments: 28,
    });

    // The stage light catches the dried band as the performer turns: a bright patch slides along it, or in the calm
    // version rests on it and swells.
    const rise = (u: number): number => ease.inOut(clamp01(u));
    const sweepAt = drawn + GLINT_WAIT;
    const place = (u: number): number => (calm ? 0.5 : rise(u) * (1 + GLINT_SPAN) - GLINT_SPAN * 0.5);
    const lit = (u: number): number => clamp01(place(u));
    fx.ribbon({
      name: 'glint', at: sweepAt, dur: GLINT, path: (q) => path3(q, 0.16 * th, 0.04),
      head: (u) => (calm ? 0.5 + GLINT_SPAN * 0.5 * keys([0, 0], [0.5, 1], [1, 0])(u) : clamp01(rise(u) * (1 + GLINT_SPAN))),
      tail: (u) => (calm ? 0.5 - GLINT_SPAN * 0.5 * keys([0, 0], [0.5, 1], [1, 0])(u) : clamp01(rise(u) * (1 + GLINT_SPAN) - GLINT_SPAN)),
      width: (u) => th * 0.5 * fx.p.shine * (calm ? 1 : 0.55 + 0.45 * Math.sin(Math.PI * clamp01(u))), color: 'core', alpha: 1, glow: 1, segments: 20,
    });
    if (soft) {
      fx.shape(glow, {
        name: 'glint', at: sweepAt, dur: GLINT, pos: (u) => path3(lit(u), 0.16 * th, 0.04),
        size: (u) => (0.2 + 0.4 * th) * fx.p.shine * Math.sin(Math.PI * clamp01(u)), color: 'core', color2: lamp, alpha: 0.55, glow: 1, p: { power: 1.8 },
      });
    }

    if (!calm) {
      // The brush tip: a hot dot of pigment riding the line, drawn only while it is moving.
      fx.shape(disc, {
        name: 'brush', at: start, dur: draw, pos: (u) => path3(reach(u * draw), 0, 0.05),
        size: (u) => th * 0.42 * (1 + 0.4 * Math.sin(Math.PI * u)) + 0.04, color: hot('brush'), color2: hot('brush'), alpha: 1, glow: 0.8,
        p: { radius: 0.55, bloom: 0.6 },
      });
      // Flecks of ink thrown off to both sides of the line, from where the brush has just passed.
      if (fx.p.flecks > 0) {
        const pieces = PIECES;
        for (let k = 0; k < pieces; k += 1) {
          const q0 = k / pieces;
          const q1 = (k + 1) / pieces;
          const a = path(q0);
          const b = path(q1);
          const zMid = path3(0.5 * (q0 + q1))[2];
          const hit = start + draw * reachAt(q1);
          fx.sprites({
            name: 'flecks', sprite: 'mote', at: Math.min(hit, start + draw), count: (fx.p.flecks * n) / pieces, emit: 0.06, life: [0.3, 0.55],
            from: { shape: 'line', from: a, to: b },
            depthOffset: (p) => zMid + (p.r[3] - 0.5) * (0.35 + 0.65 * p.u) * 0.9,
            dir: Math.atan2(nrm[1], nrm[0]), spread: 2.8, speed: [1.1, 3.2], drag: 4, gravity: 3.5,
            size: [0.05, 0.1], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), alphaOver: keys([0, 1], [0.7, 1], [1, 0]), color: spatter, glow: 0.4,
          });
        }
      }
    }
  };

  for (let i = 0; i < count; i += 1) stroke(i);

  // The lamp over the face: it brightens as the brush works, then holds a warm wash over the dried band until the wipe.
  fx.light({
    name: 'light', dur: wipeFrom + WIPE + count * WIPE_STEP, color: lamp, radius: 2.4 + L, pos: [0, 0],
    intensity: (u) => {
      const t = u * (wipeFrom + WIPE + count * WIPE_STEP);
      const live = smooth(clamp01((t - LEAD) / (lastDrawn - LEAD))) * (1 - smooth(clamp01((t - wipeFrom) / WIPE)));
      return 0.9 * live;
    },
  });
  fx.sound('sweep', { at: LEAD, volume: 0.7 });
  if (!calm) fx.sound('sparkle', { at: lastDrawn + GLINT_WAIT + 0.1, volume: 0.6 });
  else fx.sound('sparkle', { at: lastDrawn + GLINT_WAIT + 0.1, volume: 0.5 });

  /** The share of the line the brush has crossed by `t` seconds after it touches down. */
  function reachAt(q: number): number {
    // Invert reach(): 0.55 d + 0.45 smooth(d) = q, by bisection.
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 14; k += 1) {
      const m = (lo + hi) / 2;
      if (0.55 * m + 0.45 * smooth(m) < q) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  }
}

export default defineEffect({
  id: 'ambient.chinese-opera',
  title: 'Opera face brushstroke',
  category: 'ambient',
  kind: 'trace',
  objects: [],
  use: 'A painted line is brushed across a face or banner, dries to a glossy band that catches the stage light, then wipes away: a character intro or a portrait being painted in. Play it where the lines should cross.',
  find: {
    en: ['brush stroke', 'opera face paint', 'peking opera', 'chinese opera', 'face painting', 'red line', 'ink stroke', 'calligraphy', 'war paint', 'brush line', 'paint stripe'],
    zh: ['京剧脸谱', '戏曲', '脸谱', '勾脸', '笔触', '毛笔', '红线', '画线'],
  },
  events: ['ui.confirm', 'achievement', 'spawn.enemy'],
  timing: 'once',
  duration: TOTAL,
  extent: 2,
  extentMax: 3.1,
  params: {
    lines: { default: 3, min: 1, max: 5, about: 'How many strokes the brush lays, one after another. Rounded to a whole number.' },
    drawTime: { default: 0.38, min: 0.15, max: 0.7, about: 'Seconds the brush takes over one stroke: short is a quick flick, long a slow, careful pass. Later strokes follow at a share of it.' },
    length: { default: 2.4, min: 1.2, max: 4, about: 'Length of a stroke in units, from the temple end to the cheekbone end.' },
    thickness: { default: 0.34, min: 0.12, max: 0.7, about: 'Width of the band at its fullest, in units: a fine line to a broad swipe.' },
    bend: { default: 0.35, min: -0.8, max: 0.8, about: 'How far the stroke bows, as a share of its length: 0 is straight, a negative bows it the other way.' },
    spacing: { default: 0.55, min: 0.25, max: 1, about: 'Distance in units between neighbouring strokes; it only shows with more than one.' },
    tilt: { default: -0.45, min: -1.2, max: 0.4, about: 'Angle the strokes run at in radians; 0 is level, negative slopes down toward the cheekbone end.' },
    hold: { default: 0.8, min: 0.6, max: 1, about: 'Seconds the dried band stays on show before it is wiped away.' },
    flecks: { default: 10, min: 0, max: 24, about: 'How many flecks of ink fly off the brush as it passes; 0 for none.' },
    shine: { default: 1, min: 0.4, max: 1.6, about: 'Width and glow of the patch of stage light that slides along the dried band.' },
  },
  variants: {
    jade: {
      about: 'A jade green brush for a loyal spirit: a longer, calmer pass of cool lines.',
      colors: ['#2ec27e', '#157a50', '#b9ffd9'], params: { drawTime: 0.6, length: 3, bend: 0.2 },
    },
    wetJade: {
      about: 'A soft mint reflection travels along a curved band of wet jade.',
      colors: ['#389d7b', '#16755e', '#bdffdf'], speed: 0.74, intensity: 0.78, glow: 0.68,
      params: { lines: 1, length: 1.65, thickness: 0.55, tilt: 0.14, bend: 0.7, drawTime: 0.42, flecks: 0 },
      parts: { brush: { off: true }, wet: { colors: ['#e1fff1'], speed: 0.74, blend: 'add', brightness: 0.78 }, glint: { off: true } },
    },
    gold: {
      about: 'A gilded stroke: fine gold lines laid one after another with a bright glint.',
      colors: ['#f5c242', '#b8731a', '#fff0a8'], params: { lines: 4, thickness: 0.2, shine: 1.5, flecks: 4 }, scale: 0.9,
    },
    swipe: {
      about: 'A fast, broad war-paint swipe: one thick slash of paint with plenty of spatter.',
      speed: 1.4, params: { lines: 1, thickness: 0.6, bend: 0.6, flecks: 22 },
    },
    quiet: {
      about: 'A hushed brush: thin lines drawn slowly, with no spatter and no travelling glint.',
      params: { drawTime: 0.7, thickness: 0.16, flecks: 0, spacing: 0.4 }, parts: { glint: { off: true }, brush: { off: true } },
    },
    indigo: {
      about: 'Deep indigo ink lines like calligraphy: broad, dry strokes with no wet shine and a few drops.',
      colors: ['#4b5bff', '#2a2fbf', '#c8d0ff'], params: { thickness: 0.4, flecks: 14 }, parts: { wet: { off: true } },
    },
    melting: {
      about: 'Thick stage rouge and cream makeup sags down the cheek in glossy bands, then melts away to bare the skin underneath.',
      colors: ['#cf3c46', '#8a2338', '#ffe3cc'], speed: 0.66, glow: 0.9, gravity: 1.5, density: 1.4,
      params: { lines: 3, thickness: 0.66, bend: -0.42, tilt: -1.2, length: 2.2, spacing: 0.68, drawTime: 0.55, hold: 0.6, flecks: 24, shine: 1.5 },
      parts: { wet: { colors: ['#fff3e2'], brightness: 1.1 } },
    },
  },
  source: 'chinese-opera/brush-path-of-lines',
  build(fx) {
    brush(fx, false);
  },
  reduced(fx) {
    brush(fx, true);
  },
});
