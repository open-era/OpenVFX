import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { partingPage } from '../../shapes/paper-confetti.ts';

type Knob = 'height' | 'columns' | 'fold' | 'hold' | 'speed' | 'flutter' | 'size' | 'weight';

export default defineEffect({
  id: 'celebration.paper-confetti',
  title: 'Paper sheet bursts into confetti',
  category: 'celebration',
  use: 'Play at the centre of a finished task or redeemed ticket to turn its page into a shower of coloured paper.',
  find: {
    en: ['paper sheet bursts into confetti', 'page exploding into paper scraps', 'document breaks apart', 'shred a note into confetti', 'task completed paper burst'],
    zh: ['一张纸爆开彩屑', '纸张炸成彩纸屑', '文件碎裂', '纸页化作缤纷碎片', '完成任务撒彩纸'],
  },
  events: ['achievement', 'level.complete'],
  timing: 'once', duration: 1.95, extent: 3.15, extentMax: 4.2,
  kind: 'spray', objects: ['sheet'],
  params: {
    height: { default: 1.33, min: 0.95, max: 1.65, about: 'Half the height of the original page.' },
    columns: { default: 6, min: 4, max: 9, about: 'Number of cuts across the page, with one more row than columns.' },
    fold: { default: 0.4, min: 0.22, max: 0.56, about: 'Depth of the turned corner relative to page height.' },
    hold: { default: 0.34, min: 0.19, max: 0.5, about: 'Seconds the sheet stays intact before tearing.' },
    speed: { default: 7.5, min: 4, max: 10.2, about: 'Outward launch speed of the fastest pieces.' },
    flutter: { default: 1, min: 0.25, max: 1.6, about: 'How quickly the loose paper rolls and flips.' },
    size: { default: 0.132, min: 0.084, max: 0.17, about: 'Typical half-width of a loose scrap.' },
    weight: { default: 5, min: 2, max: 7, about: 'Downward acceleration of the falling paper.' },
  },
  variants: {
    tickerTape: { about: 'A dense spray of tiny, quick-turning pieces for a big win.', params: { columns: 9, flutter: 1.5, speed: 9.6, size: 0.086 }, colors: ['#00c8ad', '#fa4b7c', '#ffbd28', '#fff4c8'] },
    invitation: { about: 'A formal gold invitation pauses before breaking into broad, floating slips.', params: { columns: 4, hold: 0.49, weight: 2.5, size: 0.116, speed: 4.8 }, colors: ['#ee963e', '#99557c', '#ffcb51', '#fff2dc'] },
    quickNote: { about: 'A small note vanishes with a tight snap for a checklist item.', scale: 0.74, speed: 1.42, params: { hold: 0.2, speed: 4.5, fold: 0.52, columns: 5 } },
  },
  build(fx) {
    const { height, columns, fold, hold, speed, flutter, size, weight } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const turn = fx.rand.range(-0.14, 0.14);
    const c = Math.cos(turn), s = Math.sin(turn);
    const w = Math.round(columns * (calm ? 0.67 : 1)), h = w + 1;
    const r = height * k;
    const sweep = calm ? 0.23 : 0.16;
    const end = hold + sweep * 1.24;
    const press = (u: number) => clamp01(u * end / hold);
    const zoom = (u: number) => r * (calm ? 1 : 1 - 0.105 * Math.sin(Math.PI * press(u)));
    fx.shape(partingPage, {
      name: 'sheet', dur: end, size: [u => zoom(u) * 0.7 / 0.92, u => zoom(u) / 0.92],
      rot: u => turn + (calm ? 0 : 0.12 * (1 - ease.out(press(u)))),
      color: fx.recoloured('sheet') ? 'primary' : 'core', color2: 'secondary', color3: 'accent', glow: 0,
      p: { columns: w, fold, cut: u => (u * end - hold) / sweep },
    });

    // Use the same cell centres as the cutting front, including the clipped corner.
    const roles = ['primary', 'accent', 'secondary', 'core', 'accent', 'primary', 'secondary'] as const;
    const pace = flutter * (calm ? 0.22 : 1);
    const reach = speed * k * (calm ? 0.38 : 1);
    const chip = size * k / (1 + 0.7 * (fx.look.chunk - 1));
    for (let j = 0; j < h; j++) {
      const y = (2 * j + 1) / h - 1;
      const rowWidth = Math.min(w, Math.floor((2.4 - y - fold) * w / 1.4 + 0.5));
      for (let i = 0; i < rowWidth; i++) {
        const x = 0.7 * ((2 * i + 1) / w - 1);
        const stagger = ((3 * i + 5 * j) % 7) / 6;
        const at = hold + (0.8 * Math.hypot(x, y) + 0.24 * stagger) * sweep;
        const a = Math.atan2(y, x) + turn + fx.rand.range(-0.48, 0.48);
        const kick = fx.rand.range(0.14, 1);
        const vx = Math.cos(a) * kick, vy = Math.sin(a) * kick * 0.76 + fx.rand.range(0.08, 0.44);
        const travel = Math.min(1.27, fx.duration - at - 0.08);
        const radius = chip * (calm ? 1.18 : 1) * fx.rand.range(0.74, 1.28);
        const roll = fx.rand.sign() * fx.rand.range(2.2, 7.8) * pace;
        const flip = fx.rand.range(5, 12) * pace;
        const role = roles[(i + j * 3) % roles.length]!;
        fx.sprites({
          name: 'confetti', at, life: [travel * 0.72, travel], count: fx.intensity,
          sprite: 'square', from: { shape: 'point', at: [r * (c * x - s * y), r * (s * x + c * y)] },
          dir: Math.atan2(vy, vx), speed: reach * Math.hypot(vx, vy), spread: 0.21,
          gravity: weight * (calm ? 0.55 : 1), drag: 4.25,
          rot: turn + Math.PI / 2, spin: roll, aspect: [1.28, 2.1], size: radius,
          color: (i + j) % 2 ? role : ['core', role, role, role, role, role, role, role], glow: 0.08,
          sizeOver: keys([0, 1.15], [0.14, 1], [0.68, 0.98], [0.84, 0.8], [1, 0]),
          each(p) {
            const face = 1 - (calm ? 0.22 : 0.71) * (1 - Math.abs(Math.cos(p.age * flip)));
            p.size *= face;
            p.aspect /= face;
            p.rot += 0.48 * Math.sin(p.age * roll * 1.6);
          },
        });
      }
    }
    // Narrow curls from the printed lines lag behind the larger paper faces.
    for (const role of ['secondary', 'accent', 'primary'] as const) {
      fx.sprites({
        name: 'slivers', sprite: 'square', at: hold + sweep * 0.5, emit: sweep * 0.6,
        from: { shape: 'box', w: 0.9 * r, h: 1.1 * r }, count: Math.round(w * fx.intensity),
        dir: Math.PI / 2, spread: 4.6, speed: [0.35 * reach, 0.94 * reach], drag: 4.6,
        gravity: weight, rot: [0, TAU], spin: [-10 * pace, 10 * pace], life: [0.46, 0.89],
        size: [chip * 0.31, chip * 0.54], aspect: [2.4, 4.1], sizeOver: keys([0, 0.7], [0.2, 1], [0.64, 1], [1, 0]),
        color: role, glow: 0.12,
      });
    }
    fx.sound('pop', { at: hold, pitch: 1.18, volume: 0.75 });
    fx.sound('sparkle', { at: hold + sweep, pitch: 1.12, volume: 0.32 });
  },
});
