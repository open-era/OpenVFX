import { defineEffect } from '../../core/index.ts';
import { jarCast, ledgeShade, potteryShelf, thrownClay } from '../../shapes/pottery-shadows.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function lightShelf(fx: Builder, motion: number) {
  const { height, breadth, depth, sweep, blur, band, spacing, fade } = fx.p as Record<'height' | 'breadth' | 'depth' | 'sweep' | 'blur' | 'band' | 'spacing' | 'fade', number>;
  const phase = fx.rand.range(-0.44, 0.44);
  const sun = (u: number) => sweep * (motion * Math.cos(phase + u * 2 * Math.PI) + (1 - motion) * 0.48);
  const strength = (u: number) => 1 - fade * (0.5 - 0.5 * Math.cos(2 * Math.PI * u)) * motion;
  const plane = { dur: 6, size: 2.55 * Math.sqrt(fx.intensity), glow: 0,
    close: { size: (u: number) => Math.max(0, 1 - u * 1.24) ** 2 } };
  const pots = [
    { x: -spacing, height: 0.69 * height, radius: 0.204 * breadth, neck: 0.54 },
    { x: 0, height: 0.91 * height, radius: 0.21 * breadth, neck: 0.36 },
    { x: spacing, height: 0.52 * height, radius: 0.198 * breadth, neck: 0.77 },
  ];
  for (const pot of pots) {
    fx.shape(jarCast, { ...plane, name: 'wallShadows', color: fx.recoloured('wallShadows') ? 'secondary' : 'dark',
      color2: 'accent', p: { ...pot, sun, blur } });
  }
  fx.shape(potteryShelf, { ...plane, name: 'shelf', color: 'accent', color2: 'secondary', color3: 'core', p: { depth } });
  for (const { x, radius } of pots) {
    fx.shape(ledgeShade, { ...plane, name: 'footShadows', color: fx.recoloured('footShadows') ? 'secondary' : 'dark',
      color2: 'accent', p: { x, radius, sun, strength, depth, blur } });
  }
  for (const pot of pots) {
    fx.shape(thrownClay, { ...plane, name: 'pots', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...pot, sun, band } });
  }
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.08 });
}

export default defineEffect({
  id: 'ambient.pottery-shadows',
  title: 'Shifting clay pot shadows',
  category: 'ambient',
  use: 'Place at the centre of a pottery display to swing the shadows of three clay pots across a shelf and wall.',
  find: {
    en: ['shelf clay pot shadows shifting', 'moving pottery shadows', 'sunlight across earthenware jars', 'pots on a wooden shelf'],
    zh: ['架子上移动的陶罐影子', '陶器投影', '阳光扫过陶罐', '木架上的陶壶'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.65,
  extent: 2.55, kind: 'shadow', objects: ['shelf', 'pots'],
  params: {
    height: { default: 1, min: 0.72, max: 1.07, about: 'Height of the vessels and their shadows above the shelf.' },
    breadth: { default: 1, min: 0.72, max: 1.1, about: 'Width of the bellies of the pots.' },
    depth: { default: 0.2, min: 0.13, max: 0.32, about: 'Depth of the shelf surface under the pots.' },
    sweep: { default: 0.9, min: 0.24, max: 1, about: 'How far the cast shadows swing on either side.' },
    blur: { default: 0.055, min: 0.014, max: 0.092, about: 'Spread of the penumbra away from the clay.' },
    band: { default: 0.085, min: 0.035, max: 0.19, about: 'Width of the painted slip band around the shoulder.' },
    spacing: { default: 0.52, min: 0.46, max: 0.57, about: 'Distance from the tall jar to each neighbour.' },
    fade: { default: 0.36, min: 0.1, max: 1, about: 'How far the contact shadows fade at the far end of the swing.' },
  },
  variants: {
    shelfFade: { about: 'Soft shade fades away and returns on a bare shelf under a passing light.',
      parts: { pots: { off: true }, wallShadows: { off: true } }, colors: ['#c28551', '#40283b', '#d19b6b'],
      params: { depth: 0.32, sweep: 0.35, fade: 1, blur: 0.092, breadth: 1.1 } },
    terracotta: { about: 'Warm clay jars in slow evening light cast long rust-coloured shadows.',
      colors: ['#d67143', '#572636', '#ffcc86'], speed: 0.48, params: { height: 1.06, sweep: 1, band: 0.15 } },
    porcelain: { about: 'Slim blue and white porcelain catches a narrow, sharply focused light.',
      colors: ['#c9e7f4', '#243962', '#368ed7'], params: { breadth: 0.74, spacing: 0.47, sweep: 0.5, blur: 0.02, band: 0.18 } },
    strawMound: { about: 'Low golden straw mounds cast soft, turning shadows across dark packed dirt.',
      colors: ['#d9a441', '#3f2c1a', '#ffe08a'], speed: 0.55,
      parts: {
        shelf: { colors: ['#6b4a2a', '#3a2818', '#8a623c'] },
        wallShadows: { colors: ['#241a10', '#4a3420'] },
      },
      params: { height: 0.72, breadth: 1.1, depth: 0.32, sweep: 1, blur: 0.092, band: 0.035, spacing: 0.46, fade: 0.1 } },
    shrinkingShadows: { about: 'Pot shadows pull in short and blur soft as the shelf light fades and returns.',
      speed: 0.6, params: { blur: 0.092, fade: 1, sweep: 0.62 },
      parts: {
        wallShadows: { size: 0.86, offset: [0, -0.093] },
        footShadows: { size: 0.84, offset: [0, -0.106] },
      } },
  },
  build(fx) { lightShelf(fx, 1); },
  reduced(fx) { lightShelf(fx, 0.13); },
});
