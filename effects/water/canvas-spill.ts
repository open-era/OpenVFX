import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { ring, disc } from '../../shapes/basic.ts';
import { splash } from '../../shapes/matter.ts';
import { canvasRunoff, wetCanvas } from '../../shapes/canvas-spill.ts';

const duration = 2.4;
const smooth = (t: number) => ease.smooth(clamp01(t));

export default defineEffect({
  id: 'water.canvas-spill', title: 'Canvas tipping out pooled water', category: 'water',
  use: 'Place at the centre of a wet tarp when one side lifts and the trapped rainwater spills over the opposite hem.',
  find: {
    en: ['canvas tipping pouring pooled water', 'tip rainwater off a tarp', 'awning dumping water', 'water spilling from cloth', 'drain a sagging canopy'],
    zh: ['倾斜帆布倒出积水', '篷布排水', '雨棚积水倾泻', '掀起帆布泼水'],
  },
  events: ['water.splash'], kind: 'liquid', objects: ['canvas'], elemental: true,
  timing: 'once', duration, extent: 2.32, extentMax: 2.88,
  params: {
    span: { default: 1.56, min: 1.2, max: 1.87, about: 'Half span of the canvas and the water it carries.' },
    tilt: { default: 0.57, min: 0.3, max: 0.77, about: 'Angle in radians the raised edge reaches while draining.' },
    sag: { default: 0.23, min: 0.07, max: 0.38, about: 'Depth of the fold beneath the trapped water.' },
    width: { default: 0.24, min: 0.12, max: 0.35, about: 'Width of the tongue of water leaving the hem.' },
    pourTime: { default: 0.9, min: 0.58, max: 1.1, about: 'Seconds between overflow and the last water leaving the cloth.' },
    radius: { default: 0.96, min: 0.62, max: 1.36, about: 'Radius of the splash and the widening wet patch.' },
    count: { default: 16, min: 5, max: 30, about: 'Number of droplets thrown from the splash.' },
  },
  variants: {
    trickle: { about: 'A shallow tilt drains the canvas in a fine, slow trickle.', speed: 0.83,
      params: { tilt: 0.31, width: 0.12, count: 5, pourTime: 1.08, radius: 0.65 } },
    cloudburst: { about: 'A full awning tips sharply and dumps a wide sheet into a large splash.',
      params: { span: 1.84, sag: 0.36, width: 0.35, tilt: 0.74, radius: 1.33, count: 29, pourTime: 0.7 } },
    rainFly: { about: 'Clear blue water slides off a small amber tent fly.', parts: { canvas: { colors: ['#f4b74e', '#b85d2e', '#66372a'] } },
      colors: ['#42cafa', '#265fc6', '#79edff', '#ecffff'], params: { span: 1.24, sag: 0.12, tilt: 0.47, count: 10 } },
    edgeRunoff: { about: 'A nearly level tarp sheds a wide, steady curtain of rain water along its hem.',
      speed: 1.12, intensity: 1.2, colors: ['#8fd9f4', '#357fc9', '#c8f1ff', '#f3fdff'],
      parts: { canvas: { colors: ['#93a8b8', '#5b7285', '#3c4d5c'] } },
      params: { span: 1.82, tilt: 0.34, sag: 0.13, width: 0.35, pourTime: 1.1, radius: 0.72, count: 30 } },
  },
  build(fx) {
    const { span, tilt, sag, width, pourTime, radius, count } = fx.p as Record<
      'span' | 'tilt' | 'sag' | 'width' | 'pourTime' | 'radius' | 'count', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const start = 0.55;
    const flight = 0.32;
    const hit = start + flight;
    const end = start + pourTime;
    const life = pourTime + flight;
    const lipX = 0.54, lipY = 0.28, floorY = -1.14;
    const reach = 0.75;
    const target = [lipX + 0.64 * reach, floorY] as const;
    const spread = radius * (0.86 + 0.14 * k);
    const tip = (u: number) => (calm ? 0.65 : 0) + (calm ? 0.35 : 1) * smooth((u * duration - 0.16) / 0.54)
      * (1 - smooth((u * duration - end) / 0.48));
    const angle = (u: number) => -tilt * tip(u);
    const cloth = (u: number) => span * smooth(u / 0.1) * (1 - smooth((u * duration - end - 0.08) / 0.52));
    const drain = (u: number) => smooth((u * duration - start) / pourTime);
    const slide = (u: number) => smooth((u * duration - 0.24) / 0.36);
    // Rotate about the outlet so the water can leave a moving sheet without a gap.
    for (const water of [0, 1]) {
      fx.shape(wetCanvas, {
        name: water ? 'pool' : 'canvas', dur: duration, rot: angle, size: [cloth, u => 0.54 * cloth(u)],
        pos: u => [lipX - 0.76 * cloth(u) * Math.cos(angle(u)),
          lipY + 0.52 * (1 - tip(u)) - 0.76 * cloth(u) * Math.sin(angle(u))],
        color: water ? 'primary' : 'accent', color2: 'secondary', color3: water ? 'core' : 'secondary', glow: 0,
        p: { water, sag: u => sag * (1 - 0.69 * drain(u)), slide, drain,
          phase: u => phase + (water ? (calm ? 0.6 : 9) * u : 0) },
      });
    }

    const puddleTime = duration - hit;
    const patch = (u: number) => spread * ease.outCubic(clamp01(u * 2.1)) * (1 - smooth((u - 0.68) / 0.29));
    fx.shape(disc, { name: 'puddle', at: hit, dur: puddleTime, pos: target, size: [patch, u => 0.23 * patch(u)],
      color: 'primary', color2: 'secondary', glow: 0, p: { radius: 0.92, hole: -0.1, bloom: 0 } });
    for (const at of [hit, hit + pourTime * 0.63]) {
      const wave = (u: number) => spread * (0.23 + 1.06 * ease.out(u));
      fx.shape(ring, { name: 'ripples', at, dur: 0.76, pos: target, size: [wave, u => 0.27 * wave(u)],
        color: 'core', color2: 'primary', glow: 0, alpha: u => 1 - smooth((u - 0.53) / 0.43),
        p: { radius: 0.82, width: u => 0.18 * (1 - u * u), bloom: 0 } });
    }
    fx.shape(canvasRunoff, {
      name: 'stream', at: start, dur: life, pos: [lipX + 0.32 * reach, (lipY + floorY) / 2],
      size: [reach, (lipY - floorY) / 1.42], glow: 0, color: 'primary', color2: 'secondary', color3: 'core',
      p: {
        head: u => clamp01(u * life / flight) ** 2,
        tail: u => clamp01((u * life - pourTime) / flight) ** 2,
        phase: u => phase + u * (calm ? 2 : 24),
        flow: u => width * (0.8 + 0.2 * k) * smooth(u / 0.09) * (1 - smooth((u * life - pourTime * 0.8) / (life - pourTime * 0.8))),
      },
    });
    // A short crown on contact, with a smaller spray as the thinning jet breaks up.
    const rise = spread * (calm ? 0.26 : 0.46);
    fx.shape(splash, { name: 'splashCrown', at: hit, dur: 0.64, pos: [target[0], floorY + 0.56 * rise],
      size: [0.71 * spread, rise], color: 'core', color2: 'primary', color3: 'secondary',
      glow: 0, p: { age: u => u }, alpha: u => 1 - smooth((u - 0.64) / 0.33) });
    for (const burst of [0, 1]) {
      const speed = spread * (calm ? 1.45 : 2.85) * (burst ? 0.69 : 1);
      fx.sprites({ name: 'splashDroplets', at: hit + burst * pourTime * 0.57, emit: 0.12,
        from: { shape: 'point', at: target }, sprite: 'mote', count: count * (burst ? 0.34 : 0.66) * fx.intensity,
        dir: Math.PI / 2, spread: 2.08, speed: [0.58 * speed, speed], gravity: 4.3 * speed, drag: 0.64,
        life: [0.2, 0.39], size: [0.031 * spread, 0.068 * spread], sizeOver: u => 1 - u * u,
        color: ['core', 'primary', 'secondary'], glow: 0.18 });
    }
    fx.sound('whoosh', { at: start, volume: 0.34, pitch: 0.87 });
    fx.sound('pop', { at: hit, volume: 0.48, pitch: 0.76 });
    fx.sound('pop', { at: end + flight - 0.05, volume: 0.21, pitch: 1.34 });
  },
});
