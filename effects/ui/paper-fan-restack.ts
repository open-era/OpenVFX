import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { fanLetter } from '../../shapes/paper-fan-restack.ts';

const step = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

function build(fx: Fx) {
  const { pairs, width, spread, reach, depth, hold, fold, lines } = fx.p as Record<
    'pairs' | 'width' | 'spread' | 'reach' | 'depth' | 'hold' | 'fold' | 'lines', number>;
  const wings = Math.round(pairs);
  const scale = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const sweep = calm ? 0.37 : 1;
  const startClose = 0.74 + hold;
  const endClose = startClose + 0.49;
  const zoom = (t: number) => scale * ease.outCubic(Math.min(1, t / 0.24)) * step((fx.duration - 0.055 - t) / 0.34);
  const lead = fx.rand.sign();
  const lean = fx.rand.range(-0.056, 0.056);

  // Lay down the outer leaves first. Each pair swings about the foot of the stack,
  // sliding a little farther out along the arc to expose the next letterhead.
  for (let i = 2 * wings; i >= 0; i--) {
    const side = i === 0 ? 0 : (i % 2 ? lead : -lead);
    const rank = Math.ceil(i / 2) / wings;
    const name = i === 0 ? 'cover' : side < 0 ? 'leftPages' : 'rightPages';
    const delay = (1 - rank) * 0.12 + (side === lead ? 0.035 : 0);
    const turn = side * rank * spread * fx.rand.range(0.97, 1.03);
    const splay = (t: number) => {
      const open = step((t - 0.14 - delay) / 0.45);
      const close = step((t - startClose - 0.15 + delay) / 0.34);
      return open * (1 - close) * sweep;
    };
    const angle = (t: number) => (turn + lean) * splay(t);
    const level = (0.5 - i / (2 * wings)) * depth;
    // 3D-first: each letter stands upright in the scene as a real sheet, stacked back in depth
    // with the cover nearest the viewer, and each pair turned outward and leaning back a little
    // like a hand of papers fanned open in space. Flat 2D hosts ignore z and facing and keep the
    // original picture; the fan also bows back in z as it opens so 0 and 45 degrees differ in the subject.
    const yaw = side * rank * spread * 0.20;
    const leanBack = 0.05 + rank * 0.10;
    const facing: [number, number, number] = [Math.sin(yaw) * Math.cos(leanBack), Math.sin(leanBack), Math.cos(yaw) * Math.cos(leanBack)];
    const tinted = fx.recoloured(name);
    const stock = i === 0 ? 'primary' : side < 0 ? 'accent' : 'secondary';
    const print = stock === 'secondary' ? 'primary' : 'secondary';
    const dur = fx.duration;
    fx.shape(fanLetter, {
      name, dur, glow: 0, facing,
      size: [u => zoom(u * dur) * width, u => zoom(u * dur) * 1.18],
      rot: u => angle(u * dur),
      pos: u => {
        const t = u * dur;
        const a = angle(t);
        const f = splay(t);
        const k = zoom(t);
        const offset = level * (1 - f);
        const settle = calm ? 0 : 0.065 * Math.sin(Math.PI * step((t - endClose + 0.06) / 0.18));
        const stackZ = level * 1.8 - rank * f * 0.34;
        return [k * (offset * 0.48 - 0.84 * Math.sin(a) - side * rank * reach * f),
          k * (offset + 0.84 * (Math.cos(a) - 1) + (0.32 * rank - 0.08) * f - settle),
          k * stackZ];
      },
      color: tinted ? stock : 'core', color2: tinted ? print : 'secondary',
      color3: side < 0 ? 'primary' : 'accent',
      p: { fold, lines: Math.round(lines), rag: fx.rand.range(0, 1), curl: u => 0.1 * Math.sin(Math.PI * splay(u * dur)) * sweep },
    });
  }
  fx.sound('hit', { at: 0.19, pitch: 1.85, volume: 0.1 });
  fx.sound('hit', { at: endClose, pitch: 1.3, volume: 0.23 });
}

export default defineEffect({
  id: 'ui.paper-fan-restack', category: 'ui', title: 'Papers fanning out then restacking',
  use: 'Play at the centre of a file when a player previews its pages and closes it again.',
  find: {
    en: ['papers fanning out then restacking', 'fan open and close a stack of papers', 'spread documents and gather them back', 'page fan preview', 'reshuffle paperwork'],
    zh: ['纸张扇形展开再叠回', '文件展开收拢', '纸页散开后重新叠齐', '预览一叠信件'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 2.24, extent: 2.32, extentMax: 2.84,
  kind: 'sweep', objects: ['rightPages', 'leftPages', 'cover'],
  params: {
    pairs: { default: 3, min: 1, max: 4, about: 'Pairs of sheets opening on either side of the front letter.' },
    width: { default: 0.84, min: 0.62, max: 1.08, about: 'Half-width of each page before cutting its margins.' },
    spread: { default: 0.93, min: 0.48, max: 1.23, about: 'Angle in radians from the centre to the outermost leaf.' },
    reach: { default: 0.36, min: 0.12, max: 0.68, about: 'Extra sideways slide of the outer sheets as they open.' },
    depth: { default: 0.34, min: 0.18, max: 0.54, about: 'Visible thickness of the closed stack.' },
    hold: { default: 0.28, min: 0.08, max: 0.43, about: 'Seconds the open fan pauses before gathering back in.' },
    fold: { default: 0.34, min: 0.19, max: 0.47, about: 'Size of the turned corner on every page.' },
    lines: { default: 4, min: 2, max: 5, about: 'Printed lines beneath the heading on each letter.' },
  },
  variants: {
    dispatch: { about: 'Three broad urgent notices flick apart and shut in a hurry.', speed: 1.38, params: { pairs: 1, width: 1.03, hold: 0.09, spread: 0.72, lines: 2 } },
    archive: { about: 'A thick sheaf of nine letters opens in a wide arc for inspection.', colors: ['#fff3cf', '#56647d', '#d88955'], params: { pairs: 4, spread: 1.2, depth: 0.52, hold: 0.43, reach: 0.59 } },
    receipts: { about: 'Five narrow receipts with small turned corners make a tidy compact fan.', colors: ['#d4fff2', '#2f6473', '#58c8aa'], params: { width: 0.62, spread: 0.54, pairs: 2, fold: 0.2, lines: 5 } },
    fabricSamples: { about: 'Blue fabric sample cards spread wide and hold open like a swatch book fanning out.', colors: ['#e6f2ff', '#0b3b8c', '#0080ff'], params: { pairs: 3, width: 0.96, spread: 1.16, reach: 0.55, depth: 0.44, hold: 0.43, fold: 0.19, lines: 2 } },
  },
  build, reduced: build,
});
