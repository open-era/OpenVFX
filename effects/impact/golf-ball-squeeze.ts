import { defineEffect, ease, keys } from '../../core/index.ts';
import { golfCover } from '../../shapes/golf-cover.ts';

export default defineEffect({
  id: 'impact.golf-ball-squeeze',
  title: 'Golf ball squeeze',
  category: 'impact',
  use: 'Play at the centre of a golf ball when a squeeze sends bright pressure ripples across its dimpled cover.',
  find: {
    en: ['squeezed golf ball ripples brightly', 'golf ball compression', 'dimpled ball squash and rebound', 'bright waves on a golf ball'],
    zh: ['高尔夫球挤压发光', '高尔夫球表面波纹', '凹点球压扁回弹', '球面光波'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once', duration: 1.2, extent: 1.62, extentMax: 2.35,
  kind: 'rings', objects: ['ball'], elemental: true,
  params: {
    radius: { default: 1, min: 0.6, max: 1.36, about: 'Radius of the ball before pressure is applied.' },
    squeeze: { default: 0.36, min: 0.16, max: 0.49, about: 'Fraction of the height lost under pressure.' },
    rows: { default: 14, min: 9, max: 19, about: 'Rows of round dimples from pole to pole.' },
    pit: { default: 0.4, min: 0.26, max: 0.45, about: 'Dimple radius as a fraction of the spacing.' },
    speed: { default: 1, min: 0.84, max: 1.38, about: 'Travel speed of the ripples across the cover.' },
    breadth: { default: 0.105, min: 0.055, max: 0.16, about: 'Half-width of the leading crest in radians.' },
    spacing: { default: 0.51, min: 0.39, max: 0.72, about: 'Arc in radians between successive crests.' },
    flecks: { default: 8, min: 3, max: 16, about: 'Glints shed from each side as the equator bulges.' },
  },
  variants: {
    softPractice: { about: 'A soft training ball with wide dimples buckles deeply and recovers slowly.',
      speed: 0.8, params: { squeeze: 0.49, rows: 9, speed: 0.86, breadth: 0.15, flecks: 3 }, colors: ['#ffb944', '#a94420', '#ffed69', '#fffceb'] },
    powerDrive: { about: 'A hard drive sheds a fan of bright sparks from a tightly packed violet shell.',
      speed: 1.26, params: { rows: 18, flecks: 16, spacing: 0.4, speed: 1.32, squeeze: 0.24 }, colors: ['#8b74f7', '#342079', '#ff73eb', '#fcfaff'] },
    tap: { about: 'A small ball gives a light twitch and fine, widely spaced waves without loose sparks.',
      params: { radius: 0.65, squeeze: 0.16, spacing: 0.7, breadth: 0.06 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { radius, squeeze, rows, pit, speed, breadth, spacing, flecks } = fx.p as Record<
      'radius' | 'squeeze' | 'rows' | 'pit' | 'speed' | 'breadth' | 'spacing' | 'flecks', number>;
    const calm = fx.reduced;
    const R = radius * Math.sqrt(fx.intensity);
    const turn = fx.rand.angle();
    const load = calm ? keys([0, 0], [0.28, 0.46], [0.72, 0]) :
      keys([0, 0], [0.092, 0], [0.22, 1], [0.3, 0.94], [0.43, -0.31], [0.54, 0.13], [0.65, -0.04], [0.76, 0]);
    const press = (u: number) => squeeze * load(u);
    const size = (u: number) => R / 0.93 * ease.outCubic(Math.min(1, u / 0.13)) * ease.smooth(Math.min(1, (1-u) / 0.26));
    // Counterstretch both transverse axes to keep the ball's volume on rebound.
    const sizeX = (u: number) => size(u) / Math.sqrt(1 - press(u));
    const sizeY = (u: number) => size(u) * (1 - press(u));
    fx.shape(golfCover, { name: 'ball', size: [sizeX, sizeY], dur: fx.duration,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { press, turn, rows: Math.round(rows), pit } });
    fx.shape(golfCover, { name: 'ball', size: [sizeX, sizeY], dur: fx.duration,
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { press, turn, rows: Math.round(rows), pit, sockets: 1 } });
    fx.shape(golfCover, { name: 'ripples', size: [sizeX, sizeY], dur: fx.duration,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.68,
      p: { press, wave: 1, front: u => (u - 0.15) * speed * (calm ? 4.1 : 6.35), gap: spacing,
        echoes: calm ? 0 : 2, breadth } });
    for (const side of [-1, 1]) {
      const reach = R / Math.sqrt(1 - press(0.22));
      fx.field({ name: 'flecks', at: 0.25, emit: 0.09, count: Math.round(flecks * fx.intensity),
        sprite: 'spark', from3d: { shape: 'box', at: [side * reach * 0.94, 0, 0], w: R * 0.08, h: R * 0.5, d: R * 0.42 },
        dir: side < 0 ? Math.PI : 0, spread: 2.3, speed: [0.95*R, (calm ? 1.1 : 2.25)*R], drag: 4,
        life: [0.18, 0.37], size: [0.046*R, 0.078*R], aspect: [1.65, 2.8], sizeOver: u => 1-u*u,
        color: ['core', 'accent', 'secondary'], glow: 0.8 });
    }
    fx.sound('hit', { at: 0.24, pitch: 1.24, volume: 0.55 });
    fx.feel({ shake: 0.06 });
  },
});
