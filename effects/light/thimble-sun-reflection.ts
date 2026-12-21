import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { needleGlint, sunMasonry, sunPrint, thimble } from '../../shapes/thimble-sun-reflection.ts';

export default defineEffect({
  id: 'light.thimble-sun-reflection',
  title: 'Thimble flashes sunlight onto a wall',
  category: 'light',
  use: 'Place at a sewing thimble as it tips into the sun and throws a bright oval up the wall to its right.',
  find: {
    en: ['thimble flashes sunlight onto wall', 'sunbeam bouncing off a metal sewing cap',
      'moving reflected spot on brickwork', 'polished metal throwing a sun patch'],
    zh: ['顶针把阳光反射到墙上', '金属顶针闪光', '砖墙上移动的光斑', '反射日光'],
  },
  events: ['ui.ready', 'ui.select'],
  timing: 'once', duration: 1.05,
  kind: 'glints', objects: ['thimble', 'wall'],
  center: [1.32, 0.72], extent: 2.65, extentMax: 3.35,
  params: {
    cap: { default: 0.84, min: 0.58, max: 1.06, about: 'Half-height of the polished sewing cap.' },
    reach: { default: 2.54, min: 2.1, max: 3.12, about: 'Horizontal distance to the masonry.' },
    height: { default: 1.38, min: 0.86, max: 1.95, about: 'Height of the sun patch above the cap.' },
    radius: { default: 0.79, min: 0.52, max: 1.03, about: 'Size of the reflected oval.' },
    sweep: { default: 0.58, min: 0.2, max: 0.87, about: 'Distance the reflection skates up the wall.' },
    flare: { default: 0.88, min: 0.52, max: 1.15, about: 'Length of the star on the metal.' },
    focus: { default: 0.52, min: 0.36, max: 0.67, about: 'Seconds the reflected shaft stays in focus.' },
    dust: { default: 16, min: 6, max: 32, about: 'Number of dust grains caught in the shaft.' },
  },
  variants: {
    pinprick: { about: 'A quick sharp wink from a small cap high on the wall.', speed: 1.36,
      params: { cap: 0.63, height: 1.9, radius: 0.53, focus: 0.37, dust: 7 } },
    afternoon: { about: 'A low amber reflection lingers in dusty afternoon light.', speed: 0.78,
      colors: ['#f9b452', '#884761', '#ffdd7e', '#fff4cf'], params: { height: 0.95, radius: 1, dust: 31, focus: 0.65 } },
    distant: { about: 'A long narrow ray sweeps over distant masonry with no visible source prop.',
      parts: { thimble: { off: true } }, params: { reach: 3.12, sweep: 0.85, flare: 0.58, radius: 0.62 } },
  },
  build(fx) {
    const { cap, reach, height, radius, sweep, flare, focus, dust } = fx.p as Record<
      'cap' | 'reach' | 'height' | 'radius' | 'sweep' | 'flare' | 'focus' | 'dust', number>;
    const tilt = fx.rand.range(-0.16, 0.02);
    const drift = fx.rand.range(-0.16, 0.16);
    const calm = fx.reduced ? 0.24 : 1;
    const strength = Math.min(1.18, Math.sqrt(fx.intensity)) * (fx.reduced ? 0.8 : 1);
    const soft = fx.look.edge > 0.2;
    const scene = keys([0, 0], [0.14, 1], [0.68, 1], [0.83, 0.52], [0.94, 0.055], [0.98, 0]);
    const flash = keys([0, 0], [0.14, 0.86], [0.23, 1], [0.52, 0.74], [0.8, 0.39], [1, 0]);
    const start = 0.18;
    const travel = (u: number) => calm * sweep * (ease.outCubic(u) - 0.64);
    const tx = (u: number) => reach + drift + 0.36 * travel(u);
    const ty = (u: number) => height + travel(u);
    const sx = 0.47 * cap;
    const sy = 0.46 * cap;
    const depth = fx.rand.range(0.85, 1.48);
    const source = [sx, sy, 0] as const;
    const target = [tx(0.3), ty(0.3), depth] as const;

    const propSize = (u: number) => soft ? 1 : Math.sqrt(scene(u));
    const propAlpha = soft ? scene : 1;
    fx.shape(sunMasonry, { name: 'wall', dur: 1, pos: [reach, height], size: u => 1.34 * propSize(u),
      color: 'secondary', color2: 'primary', color3: 'accent', alpha: propAlpha, glow: 0,
      p: { rise: 0.12 + 0.32 * drift } });
    fx.shape(thimble, { name: 'thimble', dur: 1, size: u => cap * propSize(u), color: 'primary', color2: 'secondary',
      color3: 'accent', rot: u => tilt + calm * (0.17 - 0.29 * ease.outCubic(u)), alpha: propAlpha, glow: 0,
      p: { turn: u => -0.28 + calm * 0.58 * ease.outCubic(u) } });

    // Project the source-to-wall segment onto the ribbon plane; suspended grains retain its depth.
    fx.ribbon({ name: 'ray', at: start, dur: focus, segments: 6,
      path: (s, u) => [sx + (tx(u) - sx) * s, sy + (ty(u) - sy) * s],
      width: u => radius * strength * (soft ? 0.45 : 0.17) * flash(u),
      taper: s => 0.16 + s * s, color: ['core', 'accent', 'primary'], alpha: soft ? 0.36 : 1, glow: 0.82 });
    fx.ribbon({ name: 'ray', at: start, dur: focus, segments: 6,
      path: (s, u) => [sx + (tx(u) - sx) * s, sy + (ty(u) - sy) * s],
      width: u => radius * strength * 0.075 * Math.sqrt(flash(u)),
      taper: s => 0.58 + 0.66 * s, color: ['core', 'accent', 'core'], glow: 0.72 });
    fx.shape(sunPrint, { name: 'reflection', at: start, dur: focus, pos: u => [tx(u), ty(u)],
      size: u => radius * strength * Math.sqrt(flash(u)), rot: u => -0.36 + travel(u) * 0.34,
      color: fx.recoloured('reflection') ? 'primary' : 'gold', color2: 'accent', color3: 'core',
      glow: 0.37, alpha: soft ? flash : 1, p: { skew: u => drift - travel(u) * 0.6 } });
    fx.shape(needleGlint, { name: 'glint', at: 0.09, dur: focus, pos: [sx, sy],
      size: u => flare * strength * flash(u), rot: u => tilt + 0.28 + calm * u * 0.42,
      color: 'core', color2: 'accent', glow: 0.84 });
    for (let i = 1; i <= 4; ++i) {
      const s = i / 5;
      fx.field({ name: 'dust', sprite: 'mote', at: 0.14 + s * 0.13, emit: focus * 0.39,
        count: dust * fx.intensity / 4, life: [0.18, 0.36], size: [0.022, 0.047],
        from3d: { shape: 'sphere', r: (0.12 + 0.18 * s) * radius,
          at: [sx + (target[0] - sx) * s, sy + (target[1] - sy) * s, source[2] + depth * s] },
        speed: [0.09, 0.38 * calm], drag: 1.2, sizeOver: fade(0.24, 0.46),
        color: ['accent', 'core', 'primary'], glow: 0.79 });
    }
    fx.sound('shimmer', { at: 0.12, volume: 0.28, pitch: 1.23 });
  },
});
