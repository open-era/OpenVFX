import { defineEffect, ease } from '../../core/index.ts';
import { vineBlade, vineStone } from '../../shapes/vine-rune-awakening.ts';

const rise = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'nature.vine-rune-awakening',
  title: 'Vines lighting carved runes',
  category: 'nature',
  use: 'Place at the centre of a shrine floor when a creeping vine wakes the carved stones in order.',
  find: {
    en: ['vines lighting carved runes', 'growing ivy activates stone glyphs', 'vine touching runestones', 'enchanted roots tracing a seal'],
    zh: ['藤蔓点亮雕刻符文', '常春藤激活石刻', '藤蔓生长依次唤醒符石'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.6, elemental: true,
  extent: 2.65, extentMax: 3.25, kind: 'strips', objects: ['stones'],
  params: {
    span: { default: 2.18, min: 1.95, max: 2.63, about: 'Distance from the centre to either end of the vine.' },
    radius: { default: 0.77, min: 0.56, max: 0.88, about: 'Half size of each engraved slab.' },
    arch: { default: 0.72, min: 0.25, max: 1.12, about: 'Height of the middle stone above the outer pair.' },
    thickness: { default: 0.14, min: 0.085, max: 0.22, about: 'Width of the creeping stem.' },
    leaf: { default: 0.39, min: 0.26, max: 0.47, about: 'Half length of an unfurled leaf.' },
    travel: { default: 1.53, min: 1.06, max: 1.85, about: 'Seconds for the growing tip to cross the shrine.' },
    cut: { default: 0.074, min: 0.054, max: 0.098, about: 'Width of the inlaid lines relative to each stone.' },
    count: { default: 12, min: 4, max: 22, about: 'Pollen grains released by each contact.' },
  },
  variants: {
    ivy: { about: 'Broad green ivy slowly wakes a row of gold inscriptions.', colors: ['#50dc82','#16483a','#ffe97b'], params: { leaf: 0.42, arch: 0.32, travel: 1.82 } },
    bramble: { about: 'A thorny wine-red stem runs quickly through a steep arch.', colors: ['#f54274','#542345','#ffbe6b'], params: { leaf: 0.26, thickness: 0.21, arch: 1.1, travel: 1.12 } },
    moonGarden: { about: 'Slender silver leaves scatter a shower of cool pollen.', colors: ['#85acff','#34378c','#adfff4'], params: { span: 2.55, count: 22, thickness: 0.09, cut: 0.095 } },
  },
  build(fx) {
    const { span, radius, arch, thickness, leaf, travel, cut, count } = fx.p as Record<
      'span' | 'radius' | 'arch' | 'thickness' | 'leaf' | 'travel' | 'cut' | 'count', number>;
    const ground = { space: 'ground' } as const;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const end = fx.duration;
    const opening = 0.09;
    const arrival = (s: number) => opening + travel*s;
    const close = (t: number) => rise((end - 0.08 - t)/0.44);
    const stemLife = end-0.08;
    const head = (u: number) => Math.min(1, Math.max(0,(stemLife*u-opening)/travel));
    // Ground coordinates are right and away. Both the contact and the roots of the leaves
    // use the very same path parameter as the moving tip, even when the arch is restyled.
    const path = (s: number): [number, number] => [span*(2*s-1),
      -0.64 + arch*(0.2 + 0.8*Math.cos((s-0.5)*Math.PI*3)) + 0.09*Math.sin(6*Math.PI*s+phase)];
    for (let i = 0; i < 3; i++) {
      const s = 0.18 + i*0.32;
      const [x, y] = path(s);
      const at = arrival(s);
      const r = radius * (i === 1 ? 1.1 : 0.96);
      const size = (u: number) => r*rise(end*u/0.24)*close(u*end);
      const pos = (u: number): [number, number] => [x, y+0.71*size(u)];
      fx.shape(vineStone, { ...ground, name: 'stones', pos, size, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { rune: i, cut } });
      fx.shape(vineStone, { ...ground, name: 'runes', pos, size, color: 'accent', color2: 'primary', color3: 'core',
        p: { rune: i, cut, layer: 1, charge: u => rise((u*end-at)/0.28) }, glow: 0.74 });
      fx.field({ ...ground, name: 'pollen', sprite: 'mote', at, count: count*fx.intensity, emit: 0.09,
        from3d: { shape: 'sphere', at: [x,y,0.06], r: thickness*0.55 },
        life: [0.32,0.56], speed: fx.reduced ? [0.3,0.72] : [0.95,2.5], drag: 2.3, gravityZ: 1.3,
        size: [0.036,0.075], sizeOver: u => (1-u*u)*k, color: ['core','accent','primary'], glow: 0.82 });
      fx.sound('hit', { at, pitch: 1.1+i*0.26, volume: 0.18 });
    }
    const stem = { ...ground, name: 'stem', path, head, segments: 52, dur: stemLife,
      alpha: (u: number) => rise((stemLife-u*stemLife)/0.31),
      taper: (s: number) => 1.16-0.17*s, glow: 0.05 };
    fx.ribbon({ ...stem, width: u => thickness*1.4*close(u*stemLife)*k, color: 'secondary' });
    fx.ribbon({ ...stem, width: u => thickness*0.76*close(u*stemLife)*k, color: ['primary','accent','primary','accent'] });
    fx.ribbon({ ...stem, name: 'bud', tail: u => Math.max(0,head(u)-0.052),
      alpha: u => rise((arrival(1)+0.2-u*stemLife)/0.2),
      width: u => thickness*1.22*k*rise((arrival(1)+0.2-u*stemLife)/0.2), color: ['accent','core'], glow: 0.82 });
    for (const s of [0.065,0.28,0.385,0.61,0.73,0.93]) {
      const [x,y] = path(s);
      const tilt = (s<0.5 ? 2.04 : 1.12) + fx.rand.range(-0.17,0.17);
      const length = leaf*fx.rand.range(1.75,2.28);
      const at = arrival(s);
      const growth = (u: number) => rise((end*u-at)/0.26)*close(end*u);
      fx.shape(vineBlade, { ...ground, name: 'leaves', pos: [x,y], size: u => length*growth(u),
        rot: u => tilt + (fx.reduced ? 0 : 0.43*(1-growth(u))),
        color: s<0.3 || s>0.7 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        p: { bend: fx.rand.range(0.09,0.27) } });
    }
    fx.sound('whoosh', { at: opening, pitch: 0.74, volume: 0.24 });
  },
});
