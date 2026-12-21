import { defineEffect, ease, TAU } from '../../core/index.ts';
import { deskLight, lamplitFolio, readingLight } from '../../shapes/lamplit-pages.ts';

export default defineEffect({
  id: 'light.lamplit-pages', category: 'light', title: 'Swaying lamplight over fluttering pages',
  use: 'Place at the spine of an open book on a desk when a draught rocks the pendant lamp and lifts the pages.',
  find: {
    en: ['swaying lamplight over fluttering pages', 'swinging reading lamp', 'breeze riffling an open book', 'moving pool of light on paper'],
    zh: ['摇曳的灯光照在翻动的书页上', '吊灯摇摆', '微风吹动书页', '书桌上的光斑'],
  },
  events: ['ambient.dust'], kind: 'glow', objects: ['binding', 'pages', 'pendant'],
  timing: 'loop', duration: 4, release: 0.58, attack: 0.22,
  center: [0, 0.95], extent: 2.35, extentMax: 2.55,
  params: {
    swing: { default: 0.27, min: 0.09, max: 0.36, about: 'Swing of the pendant from vertical in radians.' },
    radius: { default: 1.12, min: 0.73, max: 1.24, about: 'Radius of the light cast onto the desk.' },
    shade: { default: 1, min: 0.72, max: 1.28, about: 'Size of the fluted lampshade and bulb.' },
    flutter: { default: 0.36, min: 0.09, max: 0.5, about: 'Lift of the free page corners in a draught.' },
    lag: { default: 1.78, min: 0.42, max: 3.1, about: 'Delay of the right leaf behind the left in radians.' },
    breadth: { default: 1, min: 0.72, max: 1.1, about: 'Width of the open book relative to its binding.' },
    depth: { default: 0.95, min: 0.72, max: 1.04, about: 'Distance along the spine of the book.' },
    rows: { default: 5, min: 3, max: 8, about: 'Lines of type on each fluttering page.' },
    dust: { default: 12, min: 3, max: 24, about: 'Dust motes entering the lamplight per second.' },
  },
  variants: {
    oldLibrary: { about: 'A brass pendant washes wide parchment leaves with amber light.',
      colors: ['#ffba51', '#623538', '#edb587', '#fff1c1'], speed: 0.78, params: { breadth: 1.09, radius: 1.23, swing: 0.15, dust: 20 } },
    storm: { about: 'A sharp gust whips both leaves under a cold swinging light.',
      colors: ['#74caff', '#3c3c89', '#9daaff', '#f5fbff'], speed: 1.32, params: { swing: 0.36, flutter: 0.5, lag: 2.9, radius: 0.86 } },
    pocketDiary: { about: 'A small lamp and a narrow pool pick out a few lines in a pocket diary.',
      params: { breadth: 0.74, depth: 0.79, rows: 3, shade: 0.74, radius: 0.78, swing: 0.17, dust: 5 } },
  },
  build(fx) {
    const { swing, radius, shade, flutter, lag, breadth, depth, rows, dust } = fx.p as Record<
      'swing' | 'radius' | 'shade' | 'flutter' | 'lag' | 'breadth' | 'depth' | 'rows' | 'dust', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.18 : 1;
    const phase = fx.rand.range(-0.6, 0.6);
    const ripple = fx.rand.range(0, TAU);
    const angle = (u: number) => motion*swing*Math.sin(TAU*u + phase);
    const spot = (u: number) => 3.15*Math.tan(angle(u));
    const lift = (u: number, delay: number) => {
      const wave = TAU*u*4 + ripple - delay;
      return flutter*(0.41 + motion*(0.36*Math.sin(wave) + 0.18*Math.sin(1.5*wave+phase)));
    };
    const strength = (u: number) => 0.96 + motion*0.04*Math.cos(3*TAU*u+ripple);
    const close = { size: (u: number) => 1-ease.smooth(Math.min(1,u/0.88)) };
    const light = { spot, reach: radius, strength };
    fx.shape(deskLight, { name: 'pool', space: 'ground', size: [2.5*k,1.25*k], color: 'primary', color2: 'core',
      color3: 'secondary', glow: 0.42, p: light, close });
    // Project the ray from the pivot onto the desk; each page shades its own curved surface.
    const lamp = { angle, shade, reach: radius/1.6, strength };
    fx.shape(readingLight, { name: 'beam', pos: [0,1.6*k], size: 1.6*k, color: 'primary', color2: 'core',
      glow: 0.68, p: { ...lamp, beam: 1 }, close });
    const book = { ...light, breadth, depth, rows: Math.round(rows) };
    fx.shape(lamplitFolio, { name: 'binding', space: 'ground', size: [2*k,1.35*k], color: 'secondary', color2: 'primary',
      color3: 'accent', glow: 0, p: { ...book, cover: 1 }, close });
    fx.shape(lamplitFolio, { name: 'pages', space: 'ground', size: [2*k,1.35*k], color: 'secondary', color2: 'accent',
      color3: 'core', glow: 0, p: { ...book, left: u => lift(u,0), right: u => lift(u,lag) }, close });

    fx.field({ name: 'dust', sprite: 'mote', rate: dust*fx.intensity, life: [0.65,1],
      from3d: { shape: 'box', at: [0,1.24*k,0], w: 1.5*k, h: 1.5*k, d: 0.94*k },
      speed: [0.04*k,0.19*k*motion+0.04*k], gravity: 0.19*k, drag: 0.8, dragZ: 0.6,
      size: [0.019*k,0.041*k], sizeOver: u => Math.sin(Math.PI*u), color: ['primary','core','accent'], glow: 0.65, close });
    fx.shape(readingLight, { name: 'pendant', pos: [0,1.6*k], size: 1.6*k, color: 'secondary', color2: 'primary',
      color3: 'core', glow: 0, p: lamp, close });
    for (const side of [-1,1]) {
      fx.light({ name: 'pool', color: 'primary', radius: radius*k, pos: [side*0.74*k,0.55*k],
        intensity: u => (0.55+0.41*side*spot(u))*strength(u)*k });
    }
    fx.sound('whoosh', { volume: 0.12, pitch: 1.4 });
  },
});
