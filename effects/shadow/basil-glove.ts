import { defineEffect, keys } from '../../core/index.ts';
import { basilGlove } from '../../shapes/basil-glove.ts';

export default defineEffect({
  id: 'shadow.basil-glove',
  title: 'Basil shadows on a glove',
  category: 'shadow', kind: 'shadow', objects: ['glove'],
  use: 'Centre on a gardening glove lying on a potting bench to slide the shadow of a basil sprig across its palm.',
  find: {
    en: ['basil shadows sliding across glove', 'broad herb leaf shadows', 'dappled shade on a gardening glove', 'moving basil sprig silhouette'],
    zh: ['罗勒叶影滑过手套', '香草叶片投影', '园艺手套上的斑驳树影', '摇曳的罗勒叶影'],
  },
  events: ['objective'], timing: 'loop', duration: 6, release: 0.5,
  extent: 2, extentMax: 2.6,
  params: {
    radius: { default: 2, min: 1.35, max: 2.6, about: 'Half-size of the glove and its receiving surface.' },
    travel: { default: 0.31, min: 0.12, max: 0.42, about: 'Sideways sweep as a share of the patch radius.' },
    tilt: { default: 0.52, min: -0.38, max: 0.86, about: 'Angle of the sprig from vertical in radians.' },
    blade: { default: 1, min: 0.72, max: 1.12, about: 'Length of each basil leaf relative to its stem.' },
    breadth: { default: 0.32, min: 0.23, max: 0.36, about: 'Half-width of a leaf relative to its length.' },
    shade: { default: 0.8, min: 0.52, max: 0.94, about: 'Strength of the shade across the fabric.' },
    flutter: { default: 0.14, min: 0.03, max: 0.29, about: 'Angular flex of each leaf in the breeze.' },
    cuff: { default: 0.24, min: 0.15, max: 0.34, about: 'Height of the ribbed wrist band.' },
  },
  variants: {
    greenhouse: { about: 'Close broad leaves sway slowly across a tan canvas glove.', speed: 0.72,
      colors: ['#e4ba75', '#785435', '#fff2c0'], params: { blade: 1.12, breadth: 0.36, travel: 0.22, tilt: -0.3 } },
    gust: { about: 'Small leaves sweep quickly over a blue rubber glove in a gust.', speed: 1.45,
      colors: ['#4eb8db', '#294086', '#aafaf1'], params: { travel: 0.41, blade: 0.77, flutter: 0.28, cuff: 0.31 } },
    noon: { about: 'A short dark shadow rocks over a red glove under overhead sun.',
      colors: ['#ed6545', '#79344b', '#ffc68a'], params: { tilt: 0.04, shade: 0.94, travel: 0.15, flutter: 0.06, breadth: 0.26 } },
  },
  build(fx) {
    const { radius, travel, tilt, blade, breadth, shade, flutter, cuff } = fx.p as Record<
      'radius' | 'travel' | 'tilt' | 'blade' | 'breadth' | 'shade' | 'flutter' | 'cuff', number>;
    const phase = fx.rand.range(-0.67, 0.67);
    const skew = fx.rand.range(-0.09, 0.09);
    const calm = fx.reduced ? 0.22 : 1;
    const turn = (u: number) => phase + 2 * Math.PI * u;
    const close = { size: keys([0, 1], [0.24, 0.88], [0.67, 0], [1, 0]) };
    // Use one floor coordinate system so the cast stays registered as the camera moves.
    for (const [layer, name] of ['glove', 'stem', 'leafShade'].entries()) {
      fx.shape(basilGlove, {
        name, space: 'ground', dur: fx.duration, size: radius * Math.sqrt(fx.intensity), close,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          layer, cuff, blade, breadth, shade, bare: fx.partOff('glove') ? 1 : 0,
          slide: u => travel * calm * (Math.sin(turn(u)) + 0.09 * Math.sin(2 * turn(u) + 0.8)),
          lean: u => tilt + skew + 0.1 * calm * Math.cos(turn(u) + 0.4),
          flex: u => flutter * calm * Math.sin(2 * turn(u) + skew),
          curl: u => flutter * calm * Math.sin(3 * turn(u) + 1.3),
        },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.055, pitch: 0.61 });
  },
});
