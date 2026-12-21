import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { butterPat, butterSheen, butterStreak, griddlePlate } from '../../shapes/butter-streak-on-griddle.ts';

type Knob = 'plate' | 'depth' | 'reach' | 'width' | 'ridges' | 'gloss' | 'sweeps' | 'drag' | 'bubbles' | 'steam';

const DURATION = 2.4;
const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => ease.smooth(unit(x));

export default defineEffect({
  id: 'liquid.butter-streak-on-griddle',
  title: 'Shiny butter streak on griddle',
  category: 'liquid',
  use: 'Play on a flat hot griddle as a pat of butter is dragged across it, leaving a glossy golden streak whose sheen glides along it while it sizzles and steams.',
  find: {
    en: ['shiny butter streak on griddle', 'glossy melted butter smear', 'butter swipe on a hot plate', 'sizzling butter streak', 'streak of melted butter on a flat top'],
    zh: ['铁板上的黄油亮痕', '烤盘上融化的黄油抹痕', '黄油在铁板上滋滋作响', '油亮的黄油拖痕', '平底铁板黄油'],
  },
  events: ['pickup.item', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 2.4,
  center: [0, 0.06],
  kind: 'creep',
  objects: ['griddle'],
  params: {
    plate: { default: 2.0, min: 1.68, max: 2.2, about: 'Half-width of the flat griddle plate.' },
    depth: { default: 0.46, min: 0.34, max: 0.58, about: 'Front-to-back depth of the griddle top relative to its width.' },
    reach: { default: 1.42, min: 1.12, max: 1.62, about: 'Half-length of the butter streak across the griddle.' },
    width: { default: 0.33, min: 0.2, max: 0.4, about: 'Half-thickness of the thickest part of the butter streak.' },
    ridges: { default: 4, min: 2, max: 7, about: 'Swipe ridges running along the butter streak.' },
    gloss: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the wet highlights on the butter.' },
    sweeps: { default: 2, min: 1, max: 3, about: 'Number of sheen passes gliding along the streak.' },
    drag: { default: 0.3, min: 0.18, max: 0.42, about: 'Share of the play spent dragging the pat across the griddle.' },
    bubbles: { default: 16, min: 6, max: 28, about: 'Sizzle bubbles popping along the butter.' },
    steam: { default: 7, min: 3, max: 11, about: 'Steam wisps rising off the hot butter.' },
  },
  variants: {
    ghee: {
      about: 'Rich amber ghee spread into a wide, deeply ridged streak with an extra long sheen.',
      colors: ['#ffc23a', '#a24f14', '#fff0b8', '#fffae6'],
      params: { width: 0.39, ridges: 5, gloss: 1.45, sweeps: 3, drag: 0.34, steam: 9, bubbles: 20 },
    },
    quickSmear: {
      about: 'A thin, small smear swiped across a little plate in a hurry, with one quick pass of shine.',
      scale: 0.86,
      speed: 1.28,
      params: { plate: 1.85, reach: 1.2, width: 0.22, ridges: 2, gloss: 0.8, sweeps: 1, drag: 0.2, bubbles: 8, steam: 4, depth: 0.4 },
    },
    sizzling: {
      about: 'A hot griddle crowded with popping bubbles and thick curling steam around a slow swipe.',
      speed: 0.9,
      params: { bubbles: 28, steam: 11, gloss: 1.3, drag: 0.4, width: 0.37, depth: 0.52 },
      parts: { sizzle: { size: 1.2 }, steam: { size: 1.3 } },
    },
    widePlate: {
      about: 'A big diner griddle with a long, broad, shiny streak across the whole plate.',
      params: { plate: 2.15, depth: 0.58, reach: 1.58, width: 0.39, ridges: 6, gloss: 1.25, sweeps: 2, bubbles: 22, steam: 8 },
    },
  },
  build(fx) {
    const { plate, depth, reach, width, ridges, gloss, sweeps, drag, bubbles, steam } = fx.p as Record<Knob, number>;
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const g = Math.sqrt(fx.intensity);
    const D = DURATION;
    // Sizes scaled by intensity, with the quad half-heights that make the shapes fit their boxes.
    const pW = plate * g;
    const pD = pW * depth;
    const rS = reach * g;
    const wS = width * g;
    const sty = wS * 1.47;
    const aspect = rS / sty;
    // Seeded look of this play.
    const bend = fx.rand.range(-0.09, 0.09);
    const phase = fx.rand.range(0, Math.PI * 2);
    const shearTilt = fx.rand.range(-0.42, -0.2);
    const patTilt = fx.rand.range(-0.32, 0.32);

    // Timing: drag the pat in, let it melt into the head, then glide the sheen along and clear away.
    const dragStart = 0.05;
    const dragEnd = dragStart + drag * D;
    const patEnd = dragEnd + 0.18;
    const sweepEnd = 0.86 * D;
    const sweepStart = Math.min(dragEnd + 0.14, sweepEnd - 0.4);
    const wipeAt = (t: number) => smooth((t - dragStart) / (dragEnd - dragStart));
    const reveal = (t: number) => ease.outCubic(clamp01(t / 0.1));
    const vanish = (t: number) => 1 - smooth((t - 0.86 * D) / (0.12 * D));
    const cyAt = (x: number) => bend * sty * Math.sin(Math.max(-1, Math.min(1, x / (0.9 * rS))) * 1.9 + phase);
    const halfAt = (s: number) => sty * (0.44 + 0.24 * smooth(s));

    // 1. The flat iron griddle plate, an object the effect happens to.
    fx.shape(griddlePlate, {
      name: 'griddle', dur: D,
      size: [(u) => {
        const t = u * D;
        const v = reveal(t) * vanish(t);
        return pW * v;
      }, (u) => {
        const t = u * D;
        const v = reveal(t) * vanish(t);
        return pD * v;
      }],
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.1 : 0.02,
      p: { phase },
    });

    // 2. The glossy butter streak left by the drag: it grows with the swipe, then shrinks cleanly away.
    fx.shape(butterStreak, {
      name: 'streak', dur: D,
      size: [(u) => {
        const t = u * D;
        const v = reveal(t) * vanish(t);
        return rS * v;
      }, (u) => {
        const t = u * D;
        const v = reveal(t) * vanish(t);
        return sty * v;
      }],
      color: 'gold', color2: 'secondary', color3: 'core',
      glow: soft ? 0.22 : 0.04,
      p: { wipe: (u) => wipeAt(u * D), ridges: Math.round(ridges), gloss, phase, bend },
    });

    // 3. The soft pat of butter riding the leading end of the swipe until it melts into the head.
    const patHalf = Math.max(0.14, wS * 0.76);
    const patQuad = patHalf * 1.74;
    const headR = (gg: number) => Math.min(0.44 + 0.24 * smooth(clamp01(gg / 0.3)), 0.864 * aspect * gg);
    const headPos = (gg: number): [number, number] => {
      const cx = Math.max(-1, Math.min(1, 2 * gg - 1));
      const x = -0.9 * rS + 1.8 * rS * gg - headR(gg) * sty;
      return [x, bend * sty * Math.sin(cx * 1.9 + phase)];
    };
    fx.shape(butterPat, {
      name: 'pat', dur: patEnd,
      pos: (u) => {
        const t = u * patEnd;
        const [x, y] = headPos(wipeAt(t));
        const rv = reveal(t);
        return [x * rv, y * rv];
      },
      size: (u) => {
        const t = u * patEnd;
        return patQuad * reveal(t) * ease.outCubic(clamp01(t / 0.075)) * (1 - smooth((t - (patEnd - 0.17)) / 0.17));
      },
      color: 'gold', color2: 'secondary', color3: 'core',
      glow: soft ? 0.2 : 0.04,
      p: {
        melt: (u) => smooth(((u * patEnd) - (patEnd - 0.3)) / 0.3),
        tilt: patTilt,
        gloss,
      },
    });

    // 4. Shiny sheen: a glossy reflection that glides along the wet streak, alternating direction.
    const sheenLen = (0.62 + 0.62 * wS) / 0.66;
    if (calm) {
      // Calm version: one highlight rests on the streak and breathes instead of travelling.
      const x = 0.25 * rS;
      const sLoc = clamp01((x + 0.9 * rS) / (1.8 * rS));
      const h = halfAt(sLoc) * 1.3;
      fx.shape(butterSheen, {
        name: 'shine', dur: D, pos: [x, cyAt(x)],
        size: [(u) => {
          const t = u * D;
          const v = smooth(clamp01((t - dragEnd * 0.7) / (0.25 * D))) * (1 - smooth((t - 0.84 * D) / (0.1 * D)));
          return sheenLen * v;
        }, (u) => {
          const t = u * D;
          const v = smooth(clamp01((t - dragEnd * 0.7) / (0.25 * D))) * (1 - smooth((t - 0.84 * D) / (0.1 * D)));
          return h * v;
        }],
        color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.5 : 0.1,
        p: { tilt: shearTilt },
      });
    } else {
      const n = Math.max(1, Math.min(4, Math.round(sweeps)));
      const sd = Math.max(0.2, (sweepEnd - sweepStart) / n);
      const pulse = keys([0, 0], [0.16, 1], [0.72, 1], [1, 0]);
      for (let i = 0; i < n; i += 1) {
        const dir = i % 2 === 0 ? 1 : -1;
        fx.shape(butterSheen, {
          name: 'shine', at: sweepStart + i * sd, dur: sd,
          pos: (u) => {
            const x = dir * (-0.72 + 1.44 * ease.inOut(clamp01(u))) * rS;
            return [x, cyAt(x)];
          },
          size: [(u) => {
            const v = pulse(u);
            return sheenLen * v;
          }, (u) => {
            const v = pulse(u);
            const x = dir * (-0.72 + 1.44 * ease.inOut(clamp01(u))) * rS;
            const sLoc = clamp01((x + 0.9 * rS) / (1.8 * rS));
            const span = sheenLen / (1.8 * rS);
            const h = Math.min(halfAt(clamp01(sLoc - span)), halfAt(clamp01(sLoc + span)));
            return Math.max(0.05, h * 1.85) * v;
          }],
          color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.6 : 0.1,
          p: { tilt: shearTilt },
        });
      }
    }

    // 5. Little bubbles and glints popping along the hot butter.
    const sizzleAt = dragEnd * 0.68;
    const sizzleEmit = Math.max(0.2, 0.92 * D - sizzleAt - 0.6);
    fx.sprites({
      name: 'sizzle', at: sizzleAt, sprite: soft ? 'flare' : 'mote',
      count: Math.max(3, Math.round(bubbles * fx.intensity)), emit: sizzleEmit,
      life: [0.3, 0.56],
      from: { shape: 'box', w: 1.45 * rS, h: 0.5 * wS, at: [0, 0] },
      speed: [0.03, 0.42], drag: 3,
      size: [0.030 + 0.075 * wS, 0.050 + 0.12 * wS], aspect: [1, 1.45], rot: [0, 3.1],
      spin: soft ? [-1.4, 1.4] : undefined,
      sizeOver: keys([0, 0], [0.2, 1], [0.64, 0.88], [1, 0]),
      alphaOver: soft ? fade(0.1, 0.3) : undefined,
      color: ['core', 'gold', 'gold'], glow: soft ? 0.85 : 0.18,
    });

    // 6. Thin steam wisps lifting off the hot butter.
    const steamAt = dragEnd * 0.55;
    const steamEmit = Math.max(0.2, 0.92 * D - steamAt - 0.72);
    fx.sprites({
      name: 'steam', at: steamAt, sprite: 'puff',
      count: Math.max(2, Math.round(steam * fx.intensity)), emit: steamEmit,
      life: [0.44, 0.68],
      from: { shape: 'box', w: 1.35 * rS, h: 0.55 * wS, at: [0, 0.06] },
      dir: Math.PI / 2, spread: 0.85, speed: [0.18, 0.5], gravity: -2, drag: 1.1,
      size: [0.085 + 0.09 * wS, 0.15 + 0.16 * wS],
      sizeOver: keys([0, 0.25], [0.28, 1], [0.7, 0.95], [1, 0]),
      alphaOver: soft ? fade(0.12, 0.4) : undefined,
      alpha: soft ? 0.55 : 1,
      color: ['primary', 'core', 'core'], glow: soft ? 0.22 : 0.04,
    });

    // Sounds: the swipe, the hiss of the griddle, a sparkle on the sheen and a bubble pop.
    fx.sound('sweep', { at: dragStart, volume: 0.32, pitch: 1.12 });
    fx.sound('hiss', { at: Math.min(dragEnd * 0.8, D * 0.6), volume: 0.22, pitch: 1.25 });
    fx.sound('sparkle', { at: sweepStart + 0.12, volume: 0.24, pitch: 1.15 });
    fx.sound('bubble', { at: dragEnd + 0.32, volume: 0.18, pitch: 1.35 });
  },
});
