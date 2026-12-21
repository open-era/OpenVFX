import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { woodSeam } from '../../shapes/wood-seam.ts';

const duration = 1.8;

export default defineEffect({
  id: 'heal.wood-seam', title: 'Wood seam closing', category: 'heal',
  use: 'Place at the centre of a broken floorboard as the split softens and the wood grain knits back together.',
  find: {
    en: ['wood seam blurring and closing', 'mend a split plank', 'wood grain blending across a crack', 'repair broken floorboard', 'timber joint sealing'],
    zh: ['木板接缝模糊并闭合', '修补开裂木板', '木纹融合', '修复地板裂缝', '木头断口愈合'],
  },
  events: ['ui.ready'], timing: 'once', duration, extent: 2.05, extentMax: 2.7,
  kind: 'sweep', objects: ['plank'],
  params: {
    span: { default: 2, min: 1.48, max: 2.6, about: 'Half length of the field containing both broken ends.' },
    breadth: { default: 1.55, min: 1.1, max: 2.05, about: 'Half depth of the plank field along the join.' },
    gap: { default: 0.13, min: 0.055, max: 0.2, about: 'Initial separation of the broken ends relative to the length.' },
    teeth: { default: 0.08, min: 0.022, max: 0.14, about: 'Depth of the interlocking splinters along the split.' },
    grain: { default: 5.2, min: 3, max: 8, about: 'Growth bands per half depth of the plank.' },
    blur: { default: 0.14, min: 0.045, max: 0.24, about: 'Breadth of the soft focus along the closing lips.' },
    seal: { default: 0.93, min: 0.61, max: 1.1, about: 'Seconds for the repair to reach both ends and sharpen.' },
    count: { default: 16, min: 4, max: 34, about: 'Number of loose fibres lifted from the joint.' },
  },
  variants: {
    oak: { about: 'A wide split closes slowly through heavy golden oak.', colors: ['#d79446', '#572812', '#ffd38b'],
      params: { gap: 0.19, seal: 1.09, teeth: 0.128, grain: 3.7, breadth: 1.96 } },
    maple: { about: 'A fine hairline in pale maple disappears with a quick polish.', colors: ['#f3c887', '#a15729', '#ffefc0'],
      params: { gap: 0.06, seal: 0.64, teeth: 0.03, grain: 7.5, count: 5, blur: 0.07 } },
    driftwood: { about: 'A weathered narrow board sheds a flurry of fibres as its edges blend.', colors: ['#95adaa', '#374353', '#fbe4ae'],
      params: { span: 2.46, breadth: 1.13, teeth: 0.136, blur: 0.23, count: 32 } },
  },
  build(fx) {
    const { span, breadth, gap, teeth, grain, blur, seal, count } = fx.p as Record<
      'span' | 'breadth' | 'gap' | 'teeth' | 'grain' | 'blur' | 'seal' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const cover = keys([0, 0], [0.06, 0.88], [0.105, 1], [0.79, 1], [0.87, 0.72], [0.968, 0]);
    const progress = (u: number) => 1.24 * clamp01((u * duration - 0.23) / seal) - 0.08;
    const p = { gap: gap * (fx.reduced ? 0.62 : 1), teeth, grain, blur, phase, progress };
    const board = { space: 'ground' as const, dur: duration,
      size: [(u: number) => k * span * cover(u), (u: number) => k * breadth * cover(u)] as const };
    const dyed = fx.recoloured('plank');
    fx.shape(woodSeam, { ...board, name: 'plank', color: dyed ? 'primary' : 'gold',
      color2: dyed ? 'secondary' : 'bad', color3: dyed ? 'accent' : 'core', p });
    fx.shape(woodSeam, { ...board, name: 'join', color: fx.recoloured('join') ? 'primary' : 'core',
      color2: 'secondary', color3: fx.recoloured('join') ? 'accent' : 'gold', glow: 0.06,
      p: { ...p, trace: 1 } });
    fx.field({ name: 'fibres', sprite: 'shard', count: count * fx.intensity, at: 0.23 + seal * 0.29,
      emit: seal * 0.39, life: [0.23, 0.45], size: [0.026 * k, 0.056 * k], aspect: [1.6, 2.9],
      from3d: { shape: 'box', w: gap * span * k, h: 0.07 * k, d: breadth * k * 1.19, at: [0, 0.04*k, 0] },
      dir: Math.PI / 2, spread: 2.36, tilt: 0.28, speed: [0.67*k, 2.1*k], gravity: 4.6*k, drag: 1.1,
      spin: [-6, 6], sizeOver: keys([0, 0.25], [0.19, 1], [0.61, 0.82], [1, 0]), color: ['core', 'accent', 'primary'] });
    const contact = 0.23 + seal * 0.68;
    fx.signal('joined', contact);
    fx.sound('hit', { at: contact, volume: 0.28, pitch: 0.82 });
    fx.feel({ at: contact, shake: 0.035 });
  },
});
