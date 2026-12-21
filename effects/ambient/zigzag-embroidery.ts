import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { zigzagBands, zigzagKnots } from '../../shapes/zigzag-embroidery.ts';

type Knob = 'teeth' | 'width' | 'depth' | 'thread' | 'sewTime' | 'ravelTime' | 'loose' | 'snips' | 'twist';

const DURATION = 2.95;
const HOLD = 0.4;

export default defineEffect({
  id: 'ambient.zigzag-embroidery',
  title: 'Interlocking zigzag embroidery',
  category: 'ambient',
  use: 'Center on a garment, banner or cloth panel to sew two zigzag threads into an interlocking herringbone seam, hold it, then unravel it into loose threads and falling fray.',
  find: {
    en: ['embroidered zigzags interlock then unravel', 'herringbone stitch embroidery', 'zigzag threads lock and unravel', 'unravelling embroidery seam', 'interlocking chevron stitches'],
    zh: ['刺绣锯齿交织后散开', '人字绣缝合又拆线', '交错锯齿绣线', '绣线锁扣后散开'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 3,
  extentMax: 4.5,
  kind: 'cord',
  objects: [],
  params: {
    teeth: { default: 6, min: 3, max: 10, about: 'Zigzag teeth along the band, rounded to a whole number.' },
    width: { default: 2.35, min: 1.7, max: 3.3, about: 'Half-width of the embroidered band in units.' },
    depth: { default: 0.5, min: 0.32, max: 0.8, about: 'Height of each zigzag tooth in units.' },
    thread: { default: 0.24, min: 0.14, max: 0.34, about: 'Thickness of each twisted thread in units.' },
    sewTime: { default: 1.2, min: 0.75, max: 1.4, about: 'Seconds to sew the zigzags in and slide them into an interlock.' },
    ravelTime: { default: 0.95, min: 0.55, max: 1.1, about: 'Seconds the seam takes to pull loose at the end.' },
    loose: { default: 0.9, min: 0.4, max: 1.4, about: 'How far the loose threads sag and the fray drops in units.' },
    snips: { default: 18, min: 6, max: 36, about: 'Thread snips that fall away as the seam unravels, rounded to a whole number.' },
    twist: { default: 3, min: 1.5, max: 6, about: 'Twist ridges catching the light along each tooth of thread.' },
  },
  variants: {
    mini: { about: 'A small tight row of fine zigzags that sews and unzips quickly.', params: { width: 1.8, depth: 0.34, thread: 0.15, teeth: 9, sewTime: 0.85, ravelTime: 0.6, loose: 0.55, snips: 8, twist: 4 } },
    loose: { about: 'A broad slow seam whose long loose threads unzip and drop a heavy trail of frayings.', params: { width: 3.2, depth: 0.78, thread: 0.32, teeth: 4, sewTime: 1.36, ravelTime: 1.05, loose: 1.35, snips: 34, twist: 1.8 } },
    royal: { about: 'Thick golden and crimson floss twisted into broad ceremonial zigzags.', colors: ['#ffc94a', '#8c1d40', '#fff0b8'], params: { thread: 0.32, twist: 5.5, teeth: 4, depth: 0.72, width: 2.2, snips: 22 } },
    undo: { about: 'Plays the embroidery in reverse, so loose threads knit and lock back into the stitched seam.', reverse: true },
  },
  build(fx) {
    const p = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const teeth = Math.max(2, Math.round(p.teeth));
    const width = p.width * k;
    const depth = p.depth * k;
    const thread = p.thread * k;
    const loose = p.loose * k;
    const gap = thread * 0.95;
    const sepGap = depth + gap;
    const lockSep = depth * 0.18;
    const topUnits = 2 * depth + gap + thread * 0.5;
    const bottomUnits = 1.06 * (depth + gap) + 0.14 * depth + 1.12 * loose * 0.99 + thread * 0.35;
    const halfH = Math.max(topUnits, bottomUnits) + 0.14 * k;
    const halfW = width + thread * 0.5 + 0.15 * k;
    const span = width / halfH;
    const amp = depth / halfH;
    const thick = thread * 0.5 / halfH;
    const open = sepGap * 1.06 / halfH;
    const looseN = loose / halfH;
    const radius = thread * 0.36 / halfH;
    const rev = fx.rand.sign();
    const phase = fx.rand.next();
    const sewTime = p.sewTime;
    const ravelTime = p.ravelTime;
    const ravelStart = Math.min(sewTime + HOLD, DURATION - ravelTime - 0.1);
    const shapeDur = Math.min(DURATION - 0.04, ravelStart + ravelTime + 0.02);
    const run = (u: number) => {
      const t = u * shapeDur;
      const sew = clamp01(t / (sewTime * 0.78));
      const lock = ease.inOut(clamp01((t - sewTime * 0.42) / (sewTime * 0.58)));
      const ravel = ease.inOut(clamp01((t - ravelStart) / ravelTime));
      return { sew, lock, ravel };
    };
    const sep = (u: number) => (sepGap + (lockSep - sepGap) * run(u).lock) / halfH;
    const sew = (u: number) => run(u).sew;
    const ravel = (u: number) => run(u).ravel;
    const flat = fx.look.solid > 0 ? 1 : 0;
    const base = { span, amp, open, teeth, sew, ravel, rev, loose: looseN, phase, flat };
    fx.shape(zigzagBands, {
      name: 'zigzag', dur: shapeDur, size: [halfW, halfH],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35,
      p: { ...base, sep, thick, twist: p.twist },
    });
    fx.shape(zigzagKnots, {
      name: 'knots', dur: shapeDur, size: [halfW, halfH],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.4,
      p: { ...base, sep, radius },
    });
    const glintCount = Math.max(6, Math.round(teeth * 2.2 * fx.intensity));
    const glintSpan = sewTime * 0.82 + HOLD * 0.8;
    const glintLife = Math.min(0.55, sewTime * 0.46);
    fx.sprites({
      name: 'glints', sprite: 'flare', count: glintCount, at: 0.04, emit: glintSpan,
      life: [glintLife * 0.55, glintLife],
      from: { shape: 'box', w: 2 * width * 0.9, h: 2 * depth * 0.95 },
      speed: [0, 0.2], drag: 2,
      size: [0.07 * k, 0.125 * k],
      sizeOver: keys([0, 0.55], [0.25, 1], [0.8, 0.85], [1, 0]),
      alphaOver: fade(0.14, 0.5),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
    const snips = Math.max(4, Math.round(p.snips * fx.intensity));
    const frayLife = ravelTime * 0.82;
    const emitWin = Math.max(0.05, Math.min(ravelTime * 0.8, DURATION - ravelStart - frayLife - 0.06));
    const gravity = 3.12 * loose / (ravelTime * ravelTime);
    fx.sprites({
      name: 'fray', sprite: 'spark', count: snips, at: ravelStart, emit: emitWin,
      life: [frayLife * 0.55, frayLife],
      from: { shape: 'box', w: 2 * width * 0.86, h: 2 * depth * 0.9 },
      dir: -Math.PI / 2, spread: 1.8,
      speed: [0.35 * k, 1.1 * k], gravity, drag: 0.8,
      size: [0.06 * k, 0.11 * k], aspect: [1.8, 3.2], rot: [0, Math.PI * 2], spin: [-5, 5],
      sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]),
      alphaOver: fade(0.06, 0.5),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.25,
    });
    for (let i = 0; i < teeth; i += 1) {
      fx.sound('click', { at: sewTime * (0.14 + 0.68 * i / teeth), volume: 0.16, pitch: 0.82 + 0.1 * i });
    }
    fx.sound('shimmer', { at: sewTime * 0.98, volume: 0.16, pitch: 1.25 });
    fx.sound('sweep', { at: ravelStart, volume: 0.2, pitch: 0.85 });
    fx.sound('click', { at: ravelStart + ravelTime * 0.6, volume: 0.12, pitch: 0.62 });
  },
});
