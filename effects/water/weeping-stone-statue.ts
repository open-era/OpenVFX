import { defineEffect } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { weepingStone } from '../../shapes/weeping-stone.ts';

const tau = Math.PI * 2;
function shut(t: number, start: number, end: number) {
  const q = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return 1 - q * q * (3 - 2 * q);
}

function fountain(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { height, span, wear, width, surge, spray, lift, pool } = fx.p as Record<
      'height' | 'span' | 'wear' | 'width' | 'surge' | 'spray' | 'lift' | 'pool', number>;
    const k = Math.sqrt(fx.intensity);
    const w = width * k;
    const eye = 1.125 * height;
    const bottom = .045;
    const phase = fx.rand.angle();
    const trickle = calm ? .12 : 1;
    const close = { size: (u: number) => shut(u, 0, .34), alpha: (u: number) => shut(u, .18, .34) };
    const drain = { size: (u: number) => shut(u, .21, .87) };
    fx.shape(disc, {
      name: 'pool', space: 'ground', size: [pool, .245 * pool], color: 'secondary', color2: 'primary',
      p: { radius: .93, hole: -.15, bloom: 0 }, glow: 0, close: drain,
    });
    fx.shape(weepingStone, {
      name: 'statue', pos: [0, .965 * height], size: [1.85, height], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { span, wear, mute: fx.recoloured('statue') ? 0 : .79, vein: fx.rand.next(), rise: 1 }, glow: 0,
      close: { p: { rise: u => shut(u, .26, .76) }, size: u => shut(u, .76, .92) },
    });
    for (const sign of [-1, 1]) {
      const x = sign * span * 1.85;
      const angle = phase + sign * 2.1;
      const beat = (u: number) => 1 + surge * trickle * Math.sin(angle + tau * 2 * u);
      // The unbroken film stays on the carving; water separating from it travels out in depth.
      for (const line of [-1, 0, 1]) {
        fx.ribbon({
          name: 'cascades', segments: 23, close, glow: 0,
          path: (s, u) => [x + w * (line * .33 + .055 * Math.sin(13 * s - tau * 3 * u + angle + line) * trickle
            + .09 * sign * Math.sin(Math.PI * s)), eye + (bottom - eye) * s],
          width: u => w * (line === 0 ? .68 : .31) * beat(u),
          taper: s => .7 + .39 * Math.exp(-13 * s) + .48 * s * s,
          color: line < 0 ? 'accent' : line > 0 ? 'secondary' : ['core', 'primary', 'primary', 'accent', 'core'],
        });
      }
      fx.field({
        name: 'runoff', sprite: 'spark', from3d: { shape: 'box', at: [x, eye, .025], w: .77 * w, h: .048, d: .071 },
        rate: (calm ? 12 : 38) * fx.intensity, life: .5, dir: -Math.PI / 2, spread: .26,
        speed: [.55, .75], tilt: .35, gravity: 8 * (eye - .31), size: [.078 * w, .16 * w], aspect: [1.5, 4.2],
        sizeOver: u => Math.min(1, 10 * u, 9 * (1 - u)), color: ['primary', 'core', 'core', 'accent'], glow: .16, close,
      });
      fx.shape(disc, {
        name: 'foam', size: [u => w * 1.35 * beat(u), u => .175 * beat(u)], pos: [x, bottom],
        color: 'primary', color2: 'core', p: { radius: .94, hole: -.15, bloom: 0 }, glow: .08, close,
      });
      // The two lips of the impact curl away from the falling sheet before breaking into spray.
      for (const flank of [-1, 1]) {
        const arc = (u: number) => .84 + .16 * trickle * Math.sin(angle + flank + tau * 4 * u);
        fx.ribbon({
          name: 'foam', segments: 12, close, glow: .06,
          path: (s, u) => [x + flank * (.15 * w + s * (.19 + .086 * lift) * arc(u)),
            bottom + lift * .102 * arc(u) * s * (5 - 4.6 * s)],
          width: u => .39 * w * arc(u), taper: s => (1 - s) * (1 - .44 * s),
          color: ['core', 'primary', 'accent'],
        });
      }
      for (let wave = 0; wave < 2; wave++) {
        const age = (u: number) => (u * (calm ? 1 : 2) + .5 * wave + .23 * sign + 1) % 1;
        fx.shape(ring, {
          name: 'ripples', space: 'ground', pos: [x, 0], size: [.39 * pool, .13 * pool],
          color: 'core', color2: 'accent', glow: 0, close: drain,
          p: { radius: u => .17 + .74 * age(u), width: u => .092 * Math.sin(Math.PI * age(u)), bloom: 0 },
          alpha: u => Math.min(1, 6 * age(u), 6 * (1 - age(u))),
        });
      }
      fx.field({
        name: 'splash', sprite: 'spark', from3d: { shape: 'box', at: [x, bottom + .035, .13], w: w * 1.15, h: .07, d: .24 },
        rate: spray * fx.intensity, life: [.24, 1 / 3], dir: Math.PI / 2, spread: 2.12, tilt: .27,
        speed: [.83 * lift, 1.32 * lift], gravity: 4.45 * lift, dragZ: 1.3, size: [.041 * k, .079 * k], aspect: [1.1, 1.8],
        sizeOver: u => (calm ? .58 : 1) * shut(u, .31, .94), color: ['core', 'accent', 'primary'], glow: .12, close,
      });
    }
    fx.sound('rain', { loop: true, volume: .28 + width * .7 });
  };
}

export default defineEffect({
  id: 'water.weeping-stone-statue', title: 'Weeping stone statue', category: 'water',
  use: 'Place at the waterline of a shrine fountain to pour two waterfalls from a carved face into a rippling pool.',
  find: {
    en: ['stone statues crying waterfalls', 'weeping stone idol', 'twin eye cascades', 'tears pouring from carved eyes', 'statue fountain'],
    zh: ['石像流泪成瀑布', '泪水双瀑', '石雕喷泉', '神像双眼流水'],
  },
  events: ['water.splash'], kind: 'spray', objects: ['statue'], elemental: true,
  timing: 'loop', duration: 2, release: .72, center: [0, 1.58], extent: 2.24, extentMax: 2.85,
  params: {
    height: { default: 1.85, min: 1.48, max: 2.17, about: 'Half-height of the stone relief carrying the springs.' },
    span: { default: .29, min: .251, max: .344, about: 'Distance from the nose to each outlet in face radii.' },
    wear: { default: 1, min: .28, max: 1.85, about: 'Strength of pits, chipped edges and the fissure across the crown.' },
    width: { default: .32, min: .14, max: .38, about: 'Thickness of each falling curtain of tears.' },
    surge: { default: .17, min: .035, max: .32, about: 'Fractional swell of the flow with each pulse.' },
    spray: { default: 62, min: 18, max: 112, about: 'Number of splash droplets launched per eye each second.' },
    lift: { default: 2.7, min: 1.5, max: 3.8, about: 'Launch speed of water rebounding at the foot of each fall.' },
    pool: { default: 2.04, min: 1.7, max: 2.58, about: 'Radius of the pool and reach of the crossing waves.' },
  },
  variants: {
    trickle: { about: 'A worn, low shrine sheds thin silver threads into a quiet basin.', speed: .72,
      params: { height: 1.5, width: .14, lift: 1.55, spray: 19, wear: 1.8, pool: 1.72 }, colors: ['#81aaba', '#354457', '#d5edea'] },
    flood: { about: 'Wide torrents pound the foot of a towering monument and throw up heavy spray.',
      params: { height: 2.14, width: .375, lift: 3.74, spray: 106, span: .34, surge: .3, pool: 2.55 }, speed: 1.17 },
    jadeTemple: { about: 'Polished jade and gold frame two bright turquoise channels.',
      parts: { statue: { colors: ['#81c8ac', '#143c43', '#edc476'] } }, colors: ['#32c1bc', '#13557c', '#abffda'],
      params: { wear: .3, span: .258, width: .19, surge: .07 } },
  },
  build: fountain(false), reduced: fountain(true),
});
