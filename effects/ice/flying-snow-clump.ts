import { defineEffect, keys } from '../../core/index.ts';
import { packedSnow } from '../../shapes/ice-flying-snow-clump.ts';

export default defineEffect({
  id: 'ice.flying-snow-clump',
  title: 'Flying snow clump shedding dust',
  category: 'ice',
  use: 'Play at the thrower’s hand, pointing along the throw, to send a crumbling snowball through the air.',
  find: {
    en: ['flying snow clump shedding dust', 'thrown snowball', 'snow chunk trailing powder', 'snowball projectile', 'loose snow flaking off in flight'],
    zh: ['飞行中散落雪粉的雪团', '扔雪球', '飞散的雪块', '雪球拖尾', '雪球飞行扬起雪尘'],
  },
  events: ['projectile.fire'],
  timing: 'once', duration: 1.2, extent: 3.15, extentMax: 4.45, center: [2.1, 0.35],
  kind: 'trail', objects: [], elemental: true,
  params: {
    reach: { default: 4.4, min: 3.1, max: 5.6, about: 'Distance travelled from the hand in effect units.' },
    loft: { default: 0.83, min: 0.24, max: 1.6, about: 'Height of the throw above its chord.' },
    radius: { default: 0.65, min: 0.4, max: 0.78, about: 'Radius of the packed clump before it sheds snow.' },
    tumble: { default: 5.3, min: 1.2, max: 10, about: 'Radians of roll over the throw.' },
    roughness: { default: 1, min: 0.35, max: 1.5, about: 'Depth of the knuckles and grain in the crust.' },
    count: { default: 94, min: 38, max: 160, about: 'Number of powder grains shed along the flight.' },
    grain: { default: 0.078, min: 0.053, max: 0.112, about: 'Width scale of dust and crumbs in the wake.' },
    spread: { default: 1.8, min: 0.6, max: 3, about: 'Angle in radians through which snow breaks away.' },
    linger: { default: 0.4, min: 0.24, max: 0.48, about: 'Seconds the finest powder hangs in the air.' },
  },
  variants: {
    fastball: { about: 'A tightly packed, low throw with a thin dust tail.', speed: 1.32, params: { reach: 5.5, loft: 0.29, radius: 0.44, spread: 0.7, count: 52, roughness: 0.45 } },
    loosePowder: { about: 'A fluffy clump disintegrating into a broad plume of powder.', params: { count: 155, spread: 2.95, grain: 0.099, roughness: 1.45, linger: 0.47 } },
    lob: { about: 'A heavy lump tumbling slowly over a high arc.', speed: 0.78, params: { loft: 1.55, radius: 0.76, reach: 3.55, tumble: 2, count: 66 } },
  },
  build(fx) {
    const { reach, loft, radius, tumble, roughness, count, grain, spread, linger } = fx.p as Record<
      'reach' | 'loft' | 'radius' | 'tumble' | 'roughness' | 'count' | 'grain' | 'spread' | 'linger', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 2 * Math.PI);
    const flight = 0.9;
    const r = radius * k;
    const g = grain * k * (1 + 0.86 * fx.look.edge);
    const fan = (calm ? 0.42 : 1) * k;
    fx.motion(age => {
      const u = Math.min(1, age / flight);
      const s = u * (1.18 - 0.18 * u);
      return [reach * (calm ? 0.26 + 0.45 * s : s), loft * 4 * s * (1 - s) * (calm ? 0.45 : 1)];
    });

    // Snow released along the path stays behind the head in a 3D cone. Fine powder hangs longer than the heavy crumbs.
    fx.sprites({
      name: 'dust', sprite: 'puff', world: true, at: 0.045, emit: 0.65,
      depthOffset: (pt) => (pt.r[3]! - 0.5) * (0.9 * r + 1.8 * fan * pt.age),
      count: count * 0.36 * fx.intensity, life: [linger * 0.64, linger],
      from: { shape: 'disc', at: [-0.41 * r, 0], r: 0.54 * r },
      dir: Math.PI, spread, speed: [0.18 * fan, 0.95 * fan], drag: 2.4, gravity: 1.8,
      size: [1.35 * g, 2.75 * g], sizeOver: keys([0, 0.42], [0.27, 1], [0.57, 0.8], [1, 0]),
      color: ['accent', 'accent', 'primary'], alpha: 0.68, alphaOver: u => 1 - u * u, glow: 0,
    });
    fx.sprites({
      name: 'powder', sprite: 'mote', world: true, at: 0.06, emit: 0.645,
      depthOffset: (pt) => (pt.r[3]! - 0.5) * (1.1 * r + 2.4 * fan * pt.age),
      count: count * fx.intensity, life: [linger * 0.55, linger],
      from: { shape: 'disc', at: [-0.38 * r, 0], r: r * 0.77 },
      dir: Math.PI, spread, speed: [0.5 * fan, 2.1 * fan], drag: 2.8, gravity: 3.3,
      size: [0.53 * g, 1.24 * g], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], alphaOver: u => 1 - u * u, glow: 0.12,
    });
    for (const at of [0.16, 0.37, 0.59, 0.755]) {
      fx.sprites({
        name: 'crumbs', sprite: 'puff', world: true, at, emit: 0.05,
        depthOffset: (pt) => (pt.r[3]! - 0.5) * (0.8 * r + 2.6 * fan * pt.age),
        count: 0.055 * count * fx.intensity, life: [0.21, 0.37],
        from: { shape: 'disc', at: [-0.26 * r, r * 0.33 * Math.cos(phase + at * tumble)], r: 0.39 * r },
        dir: Math.PI, spread: spread * 1.22, speed: [0.47 * fan, 1.85 * fan], gravity: 8,
        size: [1.06 * g, 1.88 * g], sizeOver: u => 1 - u * u, spin: [-6, 6],
        color: ['core', 'accent', 'secondary'], glow: 0,
      });
    }
    // The last bit of crust loses cohesion at the tip, rather than vanishing ahead of the wake.
    fx.sprites({
      name: 'crumbs', sprite: 'puff', world: true, at: 0.79, emit: 0.085,
      depthOffset: (pt) => (pt.r[3]! - 0.5) * (0.9 * r + 2.8 * fan * pt.age),
      from: { shape: 'disc', r: r * 0.4 }, count: count * 0.21 * fx.intensity,
      dir: 0, spread: 2.2 + spread, speed: [0.45 * fan, 2.55 * fan], gravity: 6, drag: 2.4,
      life: [0.16, 0.28], size: [0.7 * g, 1.7 * g], sizeOver: u => (1 - u) * (1 + 0.52 * u),
      color: ['core', 'accent', 'secondary'], glow: 0,
    });
    const shape = keys([0, 0], [0.08, 1], [0.48, 0.96], [0.8, 0.83], [0.88, 0.72], [1, 0]);
    fx.shape(packedSnow, {
      name: 'clump', size: u => r * 1.32 * shape(u), dur: flight,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { turn: u => phase + tumble * u * (calm ? 0.16 : 1), roughness },
    });
    fx.sound('whoosh', { at: 0.04, volume: 0.48, pitch: 1.15 });
  },
});
