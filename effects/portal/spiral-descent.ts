import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { descentWall } from '../../shapes/descent-wall.ts';

function tunnel(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, drop, turns, gauge, lamps, bore, speed } = fx.p as Record<'radius' | 'drop' | 'turns' | 'gauge' | 'lamps' | 'bore' | 'speed', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next();
    const p = { drop, turns, gauge, lamps: Math.round(lamps), bore, phase, travel: calm ? 0 : Math.round(speed) };
    const close = { size: keys([0, 1], [0.18, 0.92], [0.61, 0.21], [0.84, 0]) };
    const outerClose = { size: close.size, alpha: keys([0, 1], [0.22, 0]) };
    for (const h of [0, 0.025, 0.05, 0.075, 0.1, 0.125] as const) {
      fx.shape(descentWall, {
        name: 'shaft', space: 'ground', pos: [0, 0, h], size, close: h === 0 ? close : outerClose,
        color: 'secondary', color2: 'primary', color3: 'accent',
        glow: 0, p: { ...p, layer: 0 },
      });
    }
    fx.shape(descentWall, {
      name: 'helix', space: 'ground', pos: [0, 0, 0.15], size, close, color: 'primary', color2: 'core', glow: 0.52,
      p: { ...p, layer: 1 },
    });
    fx.shape(descentWall, {
      name: 'lamps', space: 'ground', pos: [0, 0, 0.18], size, close, color: 'accent', color2: 'core', glow: 0.48,
      p: { ...p, layer: 2 },
    });
    fx.sound('portal', { loop: true, volume: 0.32 });
  };
}

export default defineEffect({
  id: 'portal.spiral-descent',
  title: 'Descending illuminated spiral tunnel',
  category: 'portal',
  use: 'Place the mouth over a drop shaft or warp entrance to lead the eye down a winding rail of lights.',
  find: {
    en: ['descending illuminated spiral tunnel', 'spiral light shaft', 'glowing helix descent', 'downward wormhole', 'lit vortex tunnel'],
    zh: ['向下延伸的发光螺旋隧道', '螺旋光井', '下沉光廊', '发光漩涡通道'],
  },
  events: ['portal.open'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 2.7, extentMax: 3.6,
  kind: 'lamprow', objects: ['shaft'],
  params: {
    radius: { default: 2.7, min: 1.65, max: 3.6, about: 'Half width of the opening including its soft edge.' },
    drop: { default: 0.36, min: 0.12, max: 0.54, about: 'How far below the mouth the far end appears.' },
    turns: { default: 3, min: 1.8, max: 4.2, about: 'Windings of light between the rim and the exit.' },
    gauge: { default: 0.18, min: 0.11, max: 0.26, about: 'Fraction of the winding spacing occupied by the rail.' },
    lamps: { default: 16, min: 9, max: 26, about: 'Lamp pairs spaced along the length of the tunnel.' },
    bore: { default: 0.105, min: 0.065, max: 0.21, about: 'Radius of the distant aperture relative to the entrance.' },
    speed: { default: 2, min: 1, max: 3, about: 'Whole revolutions of the light rail per loop.' },
  },
  variants: {
    furnace: {
      about: 'Broad molten coils slope into a deep orange foundry chute.',
      colors: ['#ff7828', '#722032', '#ffcc39'], params: { gauge: 0.25, lamps: 11, turns: 2.2, drop: 0.52 },
    },
    iceWell: {
      about: 'A slow blue spiral winds around a wide opening in the ice.',
      colors: ['#61dafa', '#194987', '#b8fff7'], params: { bore: 0.2, speed: 1, drop: 0.18, turns: 3.6 },
    },
    express: {
      about: 'Closely spaced runway lights rush into a narrow transit tube.',
      params: { lamps: 25, speed: 3, turns: 2, gauge: 0.12, bore: 0.075 }, stretch: [0.78, 1],
    },
    rainShaft: {
      about: 'Thin silver-blue raindrops corkscrew fast down a narrow wet stone shaft.',
      colors: ['#a9d4ff', '#1b3247', '#f4fcff'],
      params: { gauge: 0.11, lamps: 13, turns: 4.2, bore: 0.07, drop: 0.5, speed: 3, radius: 2.2 },
      parts: { shaft: { brightness: 0.65 }, helix: { brightness: 0.8 } },
    },
  },
  build: tunnel(false),
  reduced: tunnel(true),
});
