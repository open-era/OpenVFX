import { defineEffect, ease, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { clinker } from '../../shapes/ember-douse.ts';

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export default defineEffect({
  id: 'water.ember-douse',
  title: 'Water dousing hot embers',
  category: 'water',
  use: 'Play at the centre of a bed of live coals when a pour of water snuffs them out in a hiss of steam.',
  find: {
    en: ['water dousing embers into steam', 'put out a campfire', 'quench glowing coals', 'steam rising from wet ashes', 'extinguish a fire with water'],
    zh: ['浇水熄灭余烬', '扑灭篝火', '炭火遇水冒蒸汽', '浇灭炭火'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 1.95, extent: 1.68, extentMax: 2.22, center: [0, 0.83],
  kind: 'vapour', objects: ['coals'], elemental: true,
  params: {
    radius: { default: 1, min: 0.68, max: 1.26, about: 'Radius of the ember bed and the distance swept by the pour.' },
    width: { default: 0.22, min: 0.11, max: 0.36, about: 'Thickness of the incoming sheet of water.' },
    sweep: { default: 0.4, min: 0.25, max: 0.56, about: 'Seconds for water to cross the bed from left to right.' },
    spray: { default: 21, min: 9, max: 39, about: 'Number of bright beads thrown back off the coals.' },
    steam: { default: 24, min: 12, max: 42, about: 'Number of steam puffs released along the wet front.' },
    billow: { default: 0.27, min: 0.16, max: 0.36, about: 'Half-width of a rolling pocket of steam.' },
    rise: { default: 1.5, min: 0.9, max: 1.95, about: 'Speed of the steam leaving the wet coals.' },
  },
  variants: {
    trickle: { about: 'Pour a thin trickle slowly over a few stubborn embers.', params: { radius: 0.72, width: 0.11, sweep: 0.56, spray: 9, steam: 12, billow: 0.18 } },
    bucket: { about: 'Dump a bucket across a broad fire pit in one heavy splash.', params: { radius: 1.22, width: 0.35, sweep: 0.26, spray: 39, steam: 39, billow: 0.34 } },
    smoulder: { about: 'Leave a slow blanket of mist over deep red coals.', speed: 0.8, params: { rise: 0.92, billow: 0.35, steam: 32, spray: 12 }, parts: { coals: { colors: ['#572925', '#ff451b', '#ffd35a'] }, steam: { colors: ['#a3bec9', '#6c8193', '#d9e7ec'] } } },
  },
  build(fx) {
    const { radius, width, sweep, spray, steam, billow, rise } = fx.p as Record<'radius' | 'width' | 'sweep' | 'spray' | 'steam' | 'billow' | 'rise', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const hit = 0.28;
    const jet = hit + sweep;
    const phase = fx.rand.range(0, 6.28);
    const warm = fx.recoloured('coals') ? 'primary' : 'bad';
    const heart = fx.recoloured('coals') ? 'accent' : 'gold';
    // Stagger the two banks. Each ember loses its incandescence at the local arrival time.
    for (let i = 0; i < 5; i++) {
      const x = ((i - 2) * 0.38 + fx.rand.range(-0.03, 0.03)) * r;
      const z = fx.rand.range(-0.1, 0.1) * r;
      const size = r * fx.rand.range(0.39, 0.5);
      const contact = hit + sweep * clamp(0.5 + x / (1.55 * r));
      const dur = contact + fx.rand.range(0.53, 0.74);
      fx.shape(clinker, {
        name: 'coals', space: 'ground', dur, pos: [x, z], rot: fx.rand.range(-0.6, 0.6),
        size: u => size * (1 - ease.outCubic(clamp((u - 0.67) / 0.33))),
        color: 'secondary', color2: warm, color3: heart, glow: 0.15,
        p: { heat: u => (0.94 + 0.06 * Math.sin(phase + i + 16 * u)) * clamp((contact + 0.12 - u * dur) / 0.13), grain: fx.rand.range(1, 18) },
      });
    }
    // A water parcel moves down the arc for hit seconds. Only its point of origin
    // in time determines where it will land, so the trailing end never swings back.
    for (const side of [0, -1, 1]) {
      fx.ribbon({
        name: 'pour', dur: jet, segments: 22,
        head: u => clamp(u * jet / hit), tail: u => clamp((u * jet - sweep) / hit),
        path: (s, u) => {
          const front = clamp((u * jet - hit * s) / sweep);
          const target = (front - 0.5) * 1.55 * r;
          const ripple = Math.sin(phase + s * 12 - u * 19);
          return [-1.14 * k * (1 - s) + s * target + width * k * (side * 0.34 + ripple * 0.09),
            k * (1.94 * (1 - s * s) + 0.04 + 0.03 * side * ripple)];
        },
        width: u => k * width * (side === 0 ? 1 : 0.15) * Math.min(1, (1 - u) * 9),
        taper: s => 0.8 + 0.24 * Math.cos(phase + 9 * s),
        color: side === 0 ? ['primary', 'core', 'core', 'accent'] : ['accent', 'primary', 'core'], glow: 0.08,
      });
    }
    fx.field({ name: 'sparks', sprite: 'spark', count: Math.ceil(18 * fx.intensity), emit: hit,
      from3d: { shape: 'box', at: [0, 0.1 * k, 0], w: r * 1.68, h: 0.14 * k, d: 0.36 * r },
      dir: 1.57, spread: 1.6, tilt: 0.12, speed: [0.45 * k, 1.35 * k], gravity: -1.1 * k, drag: 1,
      life: [0.18, 0.38], size: [0.034 * k, 0.063 * k], aspect: 1.7, sizeOver: u => 1 - u * u,
      color: fx.recoloured('sparks') ? ['core', 'accent', 'primary'] : ['core', 'gold', 'bad'], glow: 0.8 });
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.58 * r;
      const z = fx.rand.range(-0.13, 0.13) * r;
      const at = hit + sweep * (0.08 + j * 0.41);
      const tilt = (j - 1) * 0.23;
      fx.shape(ring, { name: 'ripples', space: 'ground', pos: [x, z], at, dur: 0.44,
        size: [0.74 * r, 0.46 * r], color: 'primary', color2: 'core', alpha: u => 1 - u * u,
        p: { radius: ramp(0.08, 0.88, ease.outCubic), width: ramp(0.14, 0.012, ease.outCubic) } });
      fx.field({ name: 'spray', sprite: 'mote', at, emit: 0.09, count: Math.round(spray * fx.intensity / 3),
        from3d: { shape: 'sphere', at: [x, 0.09 * k, z], r: 0.105 * r },
        dir: 1.57 + (1 - j) * 0.36, spread: 2.12, tilt, speed: [2.7 * k, 4.25 * k], gravity: 12 * k, drag: 1.3,
        life: [0.24, 0.43], size: [0.055 * k, 0.094 * k], sizeOver: u => 1 - u ** 3,
        color: ['core', 'accent', 'accent'], glow: 0.4 });
      const plume = k * billow * (fx.look.solid > 0 ? 1.07 : 1.78);
      fx.field({ name: 'steam', sprite: 'puff', at: at + 0.025, emit: 0.24, count: Math.round(steam * fx.intensity / 3),
        from3d: { shape: 'sphere', at: [x, 0.12 * k, z], r: 0.2 * r },
        dir: 1.57 - tilt, spread: 0.92, tilt: -tilt, speed: [0.46 * rise * k, rise * k], gravity: -1.65 * k, drag: 0.88,
        flow: { strength: 0.42 * k, scale: 0.48, scroll: 1.4, z: 0.26 * k },
        life: [0.63, 0.88], size: [0.48 * plume, plume], spin: [-2.4, 2.4],
        sizeOver: u => (0.34 + 0.97 * ease.outCubic(u)) * (1 - u ** 5), alphaOver: u => 0.94 * (1 - u ** 3),
        color: ['secondary', 'primary', 'accent', 'core'], material: 'steam', glow: 0.06 });
    }
    fx.sound('pop', { at: hit, pitch: 0.78, volume: 0.48 });
    fx.sound('whoosh', { at: hit + 0.06, pitch: 1.5, volume: 0.55 });
  },
});
