import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { marqueeBulbs, marqueePlate } from '../../shapes/ambient-marquee.ts';

type Params = 'bulbs' | 'rows' | 'span' | 'size' | 'sweep' | 'waves' | 'width' | 'depth' | 'swell' | 'lag' | 'glints';

/**
 * One full period, in seconds. With 1 to 4 waves a period each wave gets 4, 2, 4/3 or 1 s: every one a whole number
 * of drawings at both 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly.
 */
const PERIOD = 4;
// Seconds the marquee takes to switch off after stop().
const RELEASE = 0.6;
// Clear space round the bulbs inside their quad, in units, so no bulb's light is cut off by the quad's edge.
const MAR = 0.12;

/** The wave's place along the bulbs over one of its sweeps: from clear off the left end to clear off the last row's right end. */
function waveAt(sweep: number, from: number, to: number): (u: number) => number {
  return (u) => {
    const t = Math.min(1, u / sweep);
    // A little ease at both ends: the wave gathers itself on the left and trails off on the right.
    const e = 0.55 * t + 0.45 * ease.smooth(t);
    return from + (to - from) * e;
  };
}

/** The marquee, shared by the full and the reduced-motion version. `calm` holds the wave still and lets it breathe. */
function marquee(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.bulbs);
  const rows = Math.round(fx.p.rows);
  const waves = Math.round(fx.p.waves);
  const span = fx.p.span;
  const wid = fx.p.width;
  const lag = fx.p.lag;
  const lo = 1 - fx.p.depth;
  // Rows are as tall as the bulbs are far apart, kept between two limits so a short row of few bulbs is not a tower.
  const rowh = Math.min(0.9, Math.max(0.5, span / count));
  const pad = 0.5 * rowh;
  const halfW = span / 2;
  const halfH = (rows * rowh) / 2;
  const each = PERIOD / waves;
  const sweep = fx.p.sweep;
  const end = 1 + wid + (rows - 1) * lag;
  const pos = calm ? 0.5 : waveAt(sweep, -wid, end);
  // The calm version holds still and swells and dims every bulb together, as one slow breath of the same marquee.
  const width = calm ? (u: number) => 0.32 + 0.3 * bump(0.5)(u) : wid;
  const soft = fx.look.edge > 0.2;
  const shared = { count, rows, rowh, mar: MAR, width, lag: calm ? 0 : lag, pos };
  // Both leave by shrinking shut over the release, solid in every style: a fade would show as a grey ghost in toon.
  const shut = { size: (e: number) => 1 - ease.in(e) };

  fx.shape(marqueePlate, {
    name: 'plate', size: [halfW + pad, halfH + pad], dur: each, color: 'secondary', color2: 'accent', color3: 'core',
    p: { pad, round: 0.8 * pad, pos: shared.pos, width: shared.width, lag: shared.lag, rows, line: 0.1 * rowh },
    close: shut,
  });

  // A soft bloom travels with the wave and breathes the light out of the bulbs. Soft styles only: it is see-through
  // paint, which flat styles cannot draw.
  if (soft) {
    // Kept inside the plate: its middle stops short of the ends by its own half-width.
    const reach = wid * span * 0.5 + 0.25;
    const room = halfW + pad - reach;
    const crest = (u: number): number => Math.max(-room, Math.min(room, ((typeof pos === 'number' ? pos : pos(u)) - 0.5) * span));
    fx.shape(glow, {
      name: 'bloom', dur: each, pos: (u) => [crest(u), 0],
      size: [reach, halfH + 0.3], color: 'primary', color2: 'core', glow: 1,
      alpha: calm ? (u) => 0.12 + 0.18 * bump(0.5)(u) : (u) => (u < sweep ? 0.45 * Math.sin((Math.PI * u) / sweep) ** 0.5 * (0.35 + 0.65 * fx.p.depth) : 0),
      p: { power: 1.7 },
      close: { size: shut.size, alpha: (e: number) => 1 - e },
    });
  }

  fx.shape(marqueeBulbs, {
    name: 'bulbs', size: [halfW + MAR, halfH + MAR], dur: each, color: 'primary', color2: 'core', color3: 'accent',
    p: { ...shared, lo, swell: fx.p.swell, size: fx.p.size * Math.min(1.25, fx.look.chunk) },
    close: shut,
  });

  // Glints twinkle over the lit glass. Lives divide the one second the layer repeats in.
  fx.sprites({
    name: 'glints', sprite: 'flare', dur: 1, rate: fx.p.glints * fx.intensity, life: [0.3, 0.5],
    from: { shape: 'box', w: span * 0.96, h: rows * rowh * 0.8 }, gravity: -0.6, drag: 0.5, speed: [0.1, 0.35],
    size: [0.07, 0.14], sizeOver: bump(0.35), alphaOver: fx.look.theme.pixel > 0 ? undefined : fade(0.2, 0.5), color: ['core', 'accent', 'primary'], glow: 1,
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  fx.light({
    name: 'light', dur: each, pos: [0, 0], color: 'primary', radius: span * 0.8 + 1.5,
    intensity: calm ? (u) => 0.35 + 0.25 * bump(0.5)(u) : (u) => (u < sweep ? 0.3 + 0.55 * Math.sin((Math.PI * u) / sweep) : 0.3),
  });

  fx.sound('sweep', { volume: 0.3, loop: true });
}

export default defineEffect({
  id: 'ambient.arcade-halls',
  title: 'Marquee breath',
  category: 'ambient',
  kind: 'lamprow',
  objects: ['plate'],
  use: 'The lit marquee along the top of an arcade cabinet, a shop sign or a stage front, waiting for a player. Place it where the bulbs sit and let it run until the player steps up.',
  find: {
    en: ['marquee lights', 'marquee bulbs', 'arcade cabinet marquee', 'chase lights', 'theatre bulbs', 'attract mode', 'neon sign', 'bulb sign', 'casino lights', 'insert coin'],
    zh: ['霓虹灯牌', '跑马灯', '街机', '灯泡', '招牌灯', '吸引画面', '游戏厅'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.5,
  // The marquee grows with span and rows: at span 9 it is 4.95 units to each side, and at three tall rows of 0.9 units
  // 1.8 to each side of its middle (the glints rise a little above the bulbs).
  extentMax: 5.2,
  source: 'arcade-halls/marquee-breath',
  params: {
    bulbs: { default: 8, min: 4, max: 16, about: 'Bulbs in each row. Rounded to a whole number.' },
    rows: { default: 2, min: 1, max: 3, about: 'Rows of bulbs, one above another. Rounded to a whole number.' },
    span: { default: 6, min: 3, max: 9, about: 'Width of the marquee in units; 6 suits a cabinet three characters wide.' },
    size: { default: 1, min: 0.6, max: 1.3, about: 'Size of each bulb, as a share of the usual size.' },
    sweep: { default: 0.7, min: 0.35, max: 0.95, about: 'How much of each wave\'s turn it spends travelling along the bulbs; the rest is the pause before it starts again from the left.' },
    waves: { default: 1, min: 1, max: 4, about: 'Waves that run one after another in each period of 4 seconds. Rounded to a whole number, so every wave is the same length.' },
    width: { default: 0.3, min: 0.12, max: 0.6, about: 'How far the wave reaches along the row, as a share of its length: a narrow one lifts one or two bulbs, a broad one half the row.' },
    depth: { default: 0.75, min: 0.25, max: 1, about: 'How far the bulbs dim between waves: 1 leaves them almost dark, 0.25 keeps them half lit.' },
    swell: { default: 1, min: 0, max: 1.5, about: 'How much a bulb swells as the wave lifts it; 0 only brightens it.' },
    lag: { default: 0.1, min: 0, max: 0.4, about: 'How far each row runs behind the one below it, as a share of the row; 0 for rows that move as one.' },
    glints: { default: 6, min: 0, max: 16, about: 'Glints twinkling over the lit glass each second; 0 for none.' },
  },
  variants: {
    vegas: {
      about: 'A casino front: many bulbs in three bright colours, two quick waves at a time and plenty of glints.',
      colors: ['#ff2d95', '#ffd23f', '#3cf0ff'], params: { bulbs: 12, waves: 2, width: 0.2, glints: 12, depth: 0.9 },
    },
    theatre: {
      about: 'An old theatre front: one warm row of round bulbs, a deep dim and a long pause between slow swells.',
      colors: ['#ffb300', '#ff7a00', '#fff2b0'], params: { bulbs: 14, rows: 1, sweep: 0.5, depth: 1, swell: 1.5, width: 0.22, glints: 0 },
    },
    chase: {
      about: 'A chasing sign: a tall board of rows, four narrow waves in a period, each row hurrying after the one below.',
      colors: ['#3cf0ff', '#7a5cff', '#ffffff'], params: { rows: 3, waves: 4, sweep: 0.9, width: 0.15, lag: 0.35, depth: 0.9 },
    },
    mini: {
      about: 'A small shop sign: one short row of a few bulbs, with no glints.',
      scale: 0.7, params: { rows: 1, bulbs: 6, span: 3.5, size: 1.2, glints: 0, width: 0.4 },
    },
    stringLights: {
      about: 'Warm bulbs on a single strand flicker in quick waves from left to right.',
      colors: ['#ffb950', '#c96829', '#ffdf96', '#fff6da'],
      params: { rows: 1, bulbs: 13, span: 6.4, size: 0.9, waves: 4, sweep: 0.95, width: 0.2, depth: 0.73, swell: 0.45, glints: 4 },
      parts: { plate: { stretch: [1, 0.055], offset: [0, 0.1], colors: ['#946840', '#604837', '#775840', '#a4784d'] } },
    },
    hush: {
      about: 'A sleeping cabinet: bulbs barely dimming, a broad slow wave and no bloom.',
      params: { depth: 0.25, width: 0.6, sweep: 0.95, swell: 0.4, glints: 2 },
      parts: { bloom: { off: true } },
    },
    porch: {
      about: 'A row of warm porch fixtures with no sign board, blinking together in broad slow waves.',
      colors: ['#ffb84d', '#ff8a1f', '#ffd98a'],
      params: { bulbs: 6, rows: 1, span: 7.2, size: 1.2, waves: 2, sweep: 0.85, width: 0.46, depth: 0.9, swell: 0.6, glints: 2 },
      parts: { plate: { off: true } },
    },
  },
  build(fx) {
    marquee(fx, false);
  },
  reduced(fx) {
    marquee(fx, true);
  },
});
