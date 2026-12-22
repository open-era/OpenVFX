import { bump, defineEffect, ease, fall, keys } from '../../core/index.ts';
import { mahjongTile, tileGlint } from '../../shapes/mahjong-slide.ts';

export default defineEffect({
  id: 'ui.mahjong-slide', category: 'ui', title: 'Sparkling mahjong tiles',
  use: 'Play at the centre of a meld when two five-circle tiles slide in to meet the centre dragon.',
  find: {
    en: ['mahjong tiles sliding inward sparkling', 'mahjong tile match', 'glinting tiles slide together', 'dragon and circle tiles', 'sparkling meld'],
    zh: ['麻将牌向内滑动闪光', '麻将牌合拢', '红中和五筒', '麻将配对闪耀'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 1.18, extent: 3.3, extentMax: 4.65,
  kind: 'glints', objects: ['circles', 'dragon'],
  params: {
    tileSize: { default: 0.94, min: 0.7, max: 1.22, about: 'Size of the three tiles and their finished row.' },
    travel: { default: 1.24, min: 0.45, max: 1.95, about: 'Distance each outer tile slides to reach its neighbour.' },
    slide: { default: 0.51, min: 0.33, max: 0.65, about: 'Seconds before the tiles click together.' },
    lean: { default: 0.14, min: 0.02, max: 0.32, about: 'Opening tilt in radians before the sides straighten.' },
    mark: { default: 1, min: 0.72, max: 1.16, about: 'Scale of the inlaid circles and dragon character.' },
    depth: { default: 0.16, min: 0.08, max: 0.29, about: 'Thickness of the coloured backing below the glaze.' },
    glint: { default: 0.57, min: 0.32, max: 0.77, about: 'Reach of each four-point reflection.' },
    count: { default: 9, min: 3, max: 18, about: 'Number of loose flecks thrown from each joint.' },
  },
  variants: {
    jade: { about: 'Deep jade backs and vermilion inlays on a slow, long approach.', colors: ['#169673', '#064445', '#dc3426', '#fff6d8'], params: { travel: 1.8, slide: 0.65, depth: 0.25 } },
    quick: { about: 'A compact, quick confirmation with a short slide and just a few reflections.', params: { travel: 0.75, tileSize: 0.73, slide: 0.34, count: 4, glint: 0.35 }, speed: 1.4 },
    jackpot: { about: 'Large golden reflections and a shower of sparks for a winning hand.', colors: ['#efa921', '#7a2918', '#ec495f', '#fff4c8'], params: { glint: 0.57, count: 18, lean: 0.3, tileSize: 1.12 } },
  },
  build(fx) {
    const { tileSize, travel, slide, lean, mark, depth, glint, count } = fx.p as Record<
      'tileSize' | 'travel' | 'slide' | 'lean' | 'mark' | 'depth' | 'glint' | 'count', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const r = tileSize * k;
    const dur = 1.12;
    const wash = keys([0, 0.74], [0.1, 1], [0.71, 1], [0.765, 1.04], [0.91, 0.28], [0.98, 0], [1, 0]);
    const rebound = keys([0, 0], [0.065, 0.065], [0.17, 0]);
    const wobble = fx.rand.range(0.88, 1.12);
    const gap = (t: number) => (calm ? 0.18 : 1) * k * (travel * (1 - ease.inOut(Math.min(1, t / slide))) + rebound(t - slide));
    const leanAt = (t: number) => (calm ? 0 : lean * wobble * (1 - ease.out(Math.min(1, t / slide))));
    const row = (t: number) => r * wash(t / dur);
    const column = (t: number) => 1.29 * row(t) + gap(t);

    const slab = (t: number) => Math.max(0.14, depth * 1.4) * row(t);
    const tileZ = (side: number, t: number) => (calm ? 0 : (side === 0 ? 0.16 : -0.16) * (gap(t) / Math.max(0.45, travel)));

    // Give each sliding tile a layered backing slab so the meld reads as thick upright pieces in 3D.
    for (const side of [-1, 0, 1]) {
      const offset = fx.rand.range(-0.025, 0.025);
      for (const back of [1, 0.5]) {
        fx.shape(mahjongTile, {
          name: side === 0 ? 'dragon' : 'circles', dur, facing: 'upright',
          pos: u => {
            const t = u * dur;
            return [side * column(t), side === 0 ? 0.62 * gap(t) : 0, tileZ(side, t) - back * slab(t)];
          },
          rot: u => side * leanAt(u * dur), size: u => row(u * dur),
          color: side === 0 ? 'accent' : 'secondary', color2: 'primary', color3: 'core', glow: 0,
          p: { dragon: side === 0 ? 1 : 0, mark, depth, back, shine: -2 },
        });
      }
      fx.shape(mahjongTile, {
        name: side === 0 ? 'dragon' : 'circles', dur, facing: 'upright',
        pos: u => {
          const t = u * dur;
          return [side * column(t), side === 0 ? 0.62 * gap(t) : 0, tileZ(side, t)];
        },
        rot: u => side * leanAt(u * dur), size: u => row(u * dur),
        color: side === 0 ? 'accent' : 'secondary', color2: 'primary', color3: 'core',
        p: { dragon: side === 0 ? 1 : 0, mark, depth, back: 0,
          shine: u => calm ? -2 : (u * dur - slide - 0.09 * side - offset) * 5.8 },
      });
    }

    for (const side of [-1, 1]) {
      const at = slide * fx.rand.range(0.07, 0.29);
      const life = slide * 0.67;
      const peak = bump(0.43);
      // The first reflections ride the outer corners all the way in, rather than drifting with the flecks.
      fx.shape(tileGlint, {
        name: 'glints', at, dur: life, color: 'core', color2: 'accent', glow: 0.85,
        pos: u => {
          const t = at + life * u;
          const a = leanAt(t);
          const x = 0.56 * Math.cos(a) - 0.73 * Math.sin(a);
          const y = 0.73 * Math.cos(a) + 0.56 * Math.sin(a);
          return [side * (column(t) + row(t) * x), row(t) * y, tileZ(side, t) + 0.06 * k];
        },
        size: u => glint * k * peak(u), rot: u => side * (calm ? 0 : 0.42 * (u - 0.5)),
      });
      const contact = bump(0.28);
      fx.shape(tileGlint, {
        name: 'glints', at: slide + side * 0.061, dur: 0.36, color: 'core', color2: 'primary', glow: 0.9,
        pos: [side * 0.645 * r, 0.78 * r, 0.08 * k], size: u => 1.35 * glint * k * contact(u),
      });
      fx.sprites({
        name: 'flecks', at: slide, emit: 0.07, count: count * fx.intensity, sprite: 'flare',
        from: { shape: 'point', at: [side * 0.645 * r, 0.68 * r] }, dir: Math.PI / 2 - side * 0.34, spread: 2.5,
        depthOffset: p => (p.r[3] - 0.5) * 0.55 * k * p.u + 0.05 * k,
        life: [0.22, 0.42], speed: calm ? [0.4, 1.5] : [1.5, 5], gravity: 4, drag: 2.6,
        size: [0.105 * k, 0.205 * k], sizeOver: fall(0.42), color: ['accent', 'primary', 'secondary'], glow: 0.55,
      });
    }
    fx.sound('hit', { at: slide, pitch: 1.65, volume: 0.38 });
    fx.feel({ at: slide, shake: 0.045 });
  },
});
