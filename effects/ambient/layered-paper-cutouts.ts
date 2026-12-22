import { defineEffect, ease } from '../../core/index.ts';
import { paperCutout } from '../../shapes/layered-paper-cutouts.ts';

export default defineEffect({
  id: 'ambient.layered-paper-cutouts',
  title: 'Layered colorful paper cutouts',
  category: 'ambient',
  use: 'Play at the centre of a reward or card reveal to stack bright punched paper shapes into a little collage.',
  find: {
    en: ['layered colorful paper cutouts', 'papercraft collage', 'stacked cut paper', 'punched cardstock', 'paper layers pop up', 'scissor cut shapes'],
    zh: ['多层彩色剪纸', '彩纸拼贴', '层叠纸雕', '镂空卡纸', '剪纸贴画'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.6,
  extent: 1.85,
  extentMax: 2.48,
  kind: 'rings',
  objects: [],
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.2, about: 'Half size of the backing sheet before trimming.' },
    sheets: { default: 4, min: 3, max: 6, about: 'Number of paper pieces pressed together.' },
    depth: { default: 0.063, min: 0.02, max: 0.1, about: 'Offset of each shadow beneath its cut edge.' },
    curl: { default: 0.135, min: 0.045, max: 0.17, about: 'Depth of the hand-cut waves around each sheet.' },
    tips: { default: 5, min: 3, max: 8, about: 'Number of lobes and oval punches on each sheet.' },
    punch: { default: 0.057, min: 0.025, max: 0.085, about: 'Width of the small pierced windows around the rim.' },
    stagger: { default: 0.32, min: 0.12, max: 0.5, about: 'Seconds between placing the back and front cutouts.' },
    twist: { default: 0.53, min: 0.1, max: 1.2, about: 'Angle in radians between successive layers.' },
  },
  variants: {
    confetti: { about: 'A quick stack of three bright party cutouts for small prizes.', colors: ['#ff4779','#ffc33e','#20c5ad'], params: { sheets: 3, tips: 8, stagger: 0.17, radius: 1.32 }, speed: 1.3 },
    lagoon: { about: 'Deep blue and jade paper with broad rippling edges for a seaside reveal.', colors: ['#139098','#253785','#71e8c5','#ffdd80'], params: { sheets: 5, tips: 3, curl: 0.17, punch: 0.035, twist: 0.92 } },
    lace: { about: 'A slow fan of six tightly layered sheets with large lace perforations.', colors: ['#fc9e83','#9e3b62','#ffdfb2','#c5678d'], params: { sheets: 6, tips: 7, punch: 0.082, stagger: 0.47, depth: 0.038 }, speed: 0.83 },
  },
  build(fx) {
    const { radius, sheets, depth, curl, tips, punch, stagger, twist } = fx.p as Record<'radius' | 'sheets' | 'depth' | 'curl' | 'tips' | 'punch' | 'stagger' | 'twist', number>;
    const count = Math.round(sheets);
    const k = radius * Math.sqrt(fx.intensity);
    const colors = ['secondary', 'primary', 'accent', 'core'] as const;
    const tilt = fx.rand.range(-0.35, 0.35);
    const layerGap = (0.055 + depth * 1.0) * k;
    for (let i = 0; i < count; ++i) {
      const f = i / (count - 1);
      const at = f * stagger;
      const dur = 1.56 - 0.22 * f - at;
      const side = i % 2 === 0 ? 1 : -1;
      const phase = fx.rand.range(-2.8, 2.8);
      const radiusHere = k * (1 - 0.56 * f);
      const baseZ = (i - (count - 1) * 0.5) * layerGap;
      const open = (u: number) => Math.min(1, u * dur / 0.36);
      const close = (u: number) => Math.min(1, (1 - u) * dur / 0.45);
      const angle = (u: number) => tilt + i * twist + side * twist * ((1 - open(u)) ** 2 - (1 - close(u)) ** 2);
      fx.shape(paperCutout, {
        name: i === 0 ? 'backing' : i === count - 1 ? 'topCutout' : 'inlays',
        at, dur, color: colors[i % colors.length]!, color2: 'core', color3: 'secondary', glow: 0,
        facing: 'upright',
        pos: u => [0, 0, baseZ + (1 - ease.outCubic(open(u))) * 0.16 * k - (1 - close(u)) * 0.09 * k],
        size: u => radiusHere * (ease.outCubic(open(u)) + 0.074 * Math.sin(open(u) * Math.PI)) * close(u) ** 2,
        rot: angle,
        p: { angle, depth, curl, tips: Math.round(tips), punch, phase, front: i === count - 1 ? 1 : 0 },
      });
    }
    fx.sound('hit', { at: stagger, volume: 0.22 });
  },
});
