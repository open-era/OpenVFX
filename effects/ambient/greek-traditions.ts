import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';

/** Seconds the whole play takes: the wall comes up, gets its strokes, dries, and thins away over the last 0.4 s. */
const DURATION = 3;
/** When the wall is gone. Everything is back to nothing by the end. */
const LEAVE = 2.55;
/** Seconds one stroke of the brush takes to cross the wall. */
const STROKE = 0.32;
/** When the first stroke starts, after the dawn light has reached the wall. */
const FIRST = 0.3;
/** Half the width of the wall at the default span, in units. */
const HALF = 1.5;

export default defineEffect({
  id: 'ambient.greek-traditions',
  title: 'Lime wash morning',
  category: 'ambient',
  kind: 'creep',
  objects: ['wall'],
  use: 'A house wall is being whitewashed at dawn. Play it over the wall of a house, a courtyard or a shrine when it is painted, restored or reveals itself, or as a scene dressing for a village at sunrise.',
  find: {
    en: ['lime wash', 'whitewash', 'white wall', 'brush strokes', 'painting a wall', 'greek island', 'village morning', 'repaint', 'plaster', 'wall renewal'],
    zh: ['石灰水刷墙', '白墙', '刷墙', '希腊岛屿', '粉刷', '清晨', '墙面修复', '白色石灰'],
  },
  events: ['level.start', 'checkpoint', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.1,
  elemental: true,
  params: {
    brushWidth: { default: 0.55, min: 0.25, max: 0.95, about: 'Width of the brush: how thick each stroke of lime wash lies on the wall, in units.' },
    strokes: { default: 4, min: 2, max: 7, about: 'Strokes the brush makes down the wall, back and forth. Rounded to a whole number.' },
    dryTime: { default: 0.7, min: 0.25, max: 1.2, about: 'Seconds the wash stays wet and glossy behind the brush before it dries to chalk.' },
    wallTint: { default: 0.7, min: 0.25, max: 1, about: 'How strongly the sun-baked colour of the bare wall shows under the wash: 0.25 a faint stain, 1 a full wall.' },
    cracks: { default: 4, min: 1, max: 9, about: 'Old hairline cracks in the wall that the wash covers. Rounded to a whole number.' },
    splatter: { default: 4, min: 1, max: 10, about: 'Flecks of lime flicked off the brush at the end of each stroke.' },
    wobble: { default: 0.06, min: 0, max: 0.25, about: 'How much the strokes wave: 0 gives ruler-straight bands, 0.25 a loose, hand-made sweep.' },
    span: { default: 1, min: 0.7, max: 1.3, about: 'Width of the wall, as a share of the usual.' },
  },
  variants: {
    aegean: {
      about: 'A blue-washed wall: warm plaster washed over in a bright sea blue.',
      colors: ['#c8a373', '#6b4a2a', '#2f7be0', '#f4f9ff'], params: { strokes: 5, dryTime: 0.9 },
    },
    rose: {
      about: 'A pink-washed house: a quick, light rose wash that leaves few flecks.',
      colors: ['#d09585', '#7a3d33', '#ff8fb0', '#fff1ee'], params: { splatter: 2, wallTint: 0.9, brushWidth: 0.7 },
    },
    rush: {
      about: 'A hurried repaint: a few quick, loose strokes over a patchy wall.',
      speed: 1.5, params: { strokes: 3, wobble: 0.22, dryTime: 0.3, splatter: 9 },
    },
    thick: {
      about: 'A heavy coat: a broad brush that is slow to dry, with only a few cracks left to cover.',
      params: { brushWidth: 0.95, strokes: 3, dryTime: 1.2, cracks: 2 },
    },
    bare: {
      about: 'Just the strokes: no bare wall and no old cracks, for laying over your own wall art.',
      parts: { wall: { off: true }, cracks: { off: true } },
    },
  },
  source: 'greek-traditions/lime-wash-morning',
  build(fx) {
    const { brushWidth: bw, dryTime, wallTint, splatter, wobble, span } = fx.p;
    const n = Math.round(fx.p.strokes);
    const crackCount = Math.round(fx.p.cracks);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const own = fx.recoloured();
    const W = HALF * span;

    // Strokes are laid from the top down, spaced so the group fits the wall; many wide strokes overlap.
    const gap = n > 1 ? Math.min(0.85 * bw, (2 - bw) / (n - 1)) : 0;
    const H = Math.max(1.5, gap * (n - 1) + bw + 0.35);
    const rows = Array.from({ length: n }, (_, i) => ({
      y: ((n - 1) / 2 - i) * gap,
      from: i % 2 === 0 ? 1 : -1,
      at: FIRST + i * Math.min(0.22, 1.25 / n),
    }));
    /** How much of the wall's play is left: 1 until it leaves, then thinning to 0 by the end. */
    const stay = (t: number): number => (t <= LEAVE ? 1 : Math.max(0, 1 - (t - LEAVE) / (DURATION - LEAVE - 0.08)));
    /** A path across the wall at height y, running from -W to W (or back, when `from` is -1), with the brush's wave. */
    const sweep = (y: number, from: number, phase: number) => (s: number): Vec2 => {
      const x = (s * 2 - 1) * W * from;
      return [x, y + wobble * Math.sin(s * 5.2 + phase) * (0.6 + bw)];
    };

    // The bare wall, a sun-baked band that rises first and thins last. It is the colour a game calls `gold`.
    const wallAlpha = soft ? 0.18 + 0.5 * wallTint : 1;
    fx.ribbon({
      name: 'wall', dur: DURATION, path: (s) => [(s * 2 - 1) * (W + 0.15), 0], head: 1, tail: (u) => 1 - stay(u * DURATION), taper: () => 1,
      width: (u) => H * Math.min(1, u / 0.07) * stay(u * DURATION) * (flat ? 0.55 + 0.45 * wallTint : 1),
      color: own ? ['gold', 'secondary', 'accent'] : 'gold', alpha: wallAlpha, glow: 0.2, segments: 4,
    });

    // The old cracks: hairlines drawn before the wash, gone when a stroke has crossed them.
    for (let c = 0; c < crackCount; c += 1) {
      const x0 = fx.rand.range(-W * 0.85, W * 0.85);
      const y0 = fx.rand.range(-H * 0.4, H * 0.4);
      const len = fx.rand.range(0.7, 1.3);
      const a0 = fx.rand.range(-0.5, 0.5) + (fx.rand.sign() > 0 ? 0 : Math.PI);
      const jit = [0, 1, 2, 3, 4].map(() => fx.rand.range(-0.7, 0.7));
      const pts: Vec2[] = [];
      let x = x0;
      let y = y0;
      for (let j = 0; j < 5; j += 1) {
        pts.push([x, y]);
        const a = a0 + (jit[j] ?? 0);
        x += (Math.cos(a) * len) / 4;
        y += (Math.sin(a) * len) / 4;
      }
      pts.push([x, y]);
      const crack = (s: number): Vec2 => {
        const f = Math.min(0.9999, Math.max(0, s)) * (pts.length - 1);
        const i = Math.floor(f);
        const a = pts[i] ?? [0, 0];
        const b = pts[i + 1] ?? a;
        const r = f - i;
        return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
      };
      // When the nearest stroke reaches it.
      const row = rows.reduce((best, r) => (Math.abs(r.y - y0) < Math.abs(best.y - y0) ? r : best), rows[0] ?? { y: 0, from: 1, at: FIRST });
      const covered = row.at + STROKE * 0.75;
      fx.ribbon({
        name: 'cracks', dur: DURATION, path: crack, head: 1, tail: (u) => Math.min(1, Math.max(0, (u * DURATION - covered) / 0.12)), taper: (s) => Math.sin(Math.PI * s) ** 0.5,
        width: (u) => (pix ? 0.07 : 0.06) * Math.min(1, u / 0.1) * (u * DURATION < covered ? 1 : Math.max(0, 1 - (u * DURATION - covered) / 0.12)),
        color: own ? 'secondary' : 'dark', alpha: 0.85, glow: 0, segments: 10,
      });
    }

    // The lime wash itself, one layer per stroke: the brush sweeps across, then the chalk body stays until the end.
    rows.forEach((r, i) => {
      const dur = DURATION - r.at;
      const t = (u: number): number => r.at + u * dur;
      const reach = (u: number): number => ease.outCubic(Math.min(1, (u * dur) / STROKE));
      const path = sweep(r.y, r.from, i * 1.7);
      fx.ribbon({
        name: 'lime', at: r.at, dur, path, head: reach, tail: (u) => 1 - stay(t(u)), taper: (s) => Math.min(1, 0.7 + s * 1.5),
        width: (u) => bw * Math.min(1, ((u * dur) / STROKE) * 4) * stay(t(u)),
        color: ['core', 'core'], alpha: soft ? 0.92 : 1, glow: 0.25, segments: 20,
      });
      // The wet gloss, bright and a little narrower, which dries out behind the brush.
      const wetEnd = Math.min(LEAVE - 0.05, r.at + STROKE + dryTime);
      fx.ribbon({
        name: 'gloss', at: r.at, dur: wetEnd - r.at, path, head: (u) => ease.outCubic(Math.min(1, (u * (wetEnd - r.at)) / STROKE)),
        tail: 0,
        width: (u) => bw * 0.62 * Math.min(1, ((u * (wetEnd - r.at)) / STROKE) * 4) * Math.max(0, 1 - ((u * (wetEnd - r.at) - STROKE) / dryTime) ** 3),
        taper: () => 1, color: ['accent', 'core', 'accent'], alpha: soft ? 0.7 : 1, glow: 0.9, segments: 20,
      });
      // Flecks flicked off where the stroke ends.
      fx.sprites({
        name: 'flecks', sprite: 'mote', count: splatter * fx.intensity, at: r.at + STROKE * 0.85, emit: 0.1, life: [0.35, 0.65],
        from: { shape: 'point', at: [r.from * W, r.y] },
        dir: r.from > 0 ? 0.3 : Math.PI - 0.3, spread: 1.4, speed: [0.8, 2.4], gravity: 5, drag: 0.6,
        size: pix ? [0.06, 0.1] : [0.06, 0.12], sizeOver: fall(0.5), color: ['core', 'core', 'accent'], glow: 0.5,
      });
      fx.sound('sweep', { at: r.at, pitch: 0.75 + 0.05 * (i % 3), volume: 0.35 });
    });

    // The dawn: soft light coming over the wall's top corner; flat themes draw a ring of light.
    const sun: Vec2 = [-W * 0.85, H * 0.62];
    if (soft) {
      fx.shape(glow, {
        name: 'dawn', dur: 1.6, pos: sun, size: ramp(0.5, 1.1, ease.outCubic), color: 'gold', color2: 'core', alpha: bump(0.3),
        p: { radius: 0.95, power: 1.7 },
      });
    } else {
      fx.shape(ring, {
        name: 'dawn', dur: 0.9, pos: sun, size: 0.8, color: 'gold', color2: 'core', alpha: fall(0.2, ease.out),
        p: { radius: ramp(0.2, 0.95, ease.outCubic), width: ramp(0.18, 0.03, ease.out) },
      });
    }
    fx.light({ name: 'dawn', at: 0, dur: 1.8, pos: sun, color: 'gold', intensity: (u) => 1.1 * bump(0.3)(u), radius: 3.5 });
    fx.sound('sparkle', { at: Math.min(LEAVE - 0.3, (rows[rows.length - 1]?.at ?? FIRST) + STROKE + dryTime), volume: 0.4 });
  },
});
