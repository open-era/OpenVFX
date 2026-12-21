import { defineEffect, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { lanternMist, ventLantern } from '../../shapes/lantern-fog-sparks.ts';

const turn = 2 * Math.PI;

export default defineEffect({
  id: 'light.lantern-fog-sparks',
  title: 'Lantern dropping sparks through fog',
  category: 'light',
  use: 'Place at the bottom vent of a hanging lantern to let its embers fall through a rolling bank of fog.',
  find: {
    en: ['lantern drops sparks through fog', 'hanging lantern shedding embers', 'sparks falling through mist', 'foggy lantern', 'lamp raining cinders'],
    zh: ['提灯火星穿过浓雾', '灯笼落火星', '雾中吊灯', '余烬落入薄雾'],
  },
  events: ['weather.fog', 'fire.burn'],
  timing: 'loop', duration: 2, release: 0.7,
  center: [0, -1.15], extent: 3.35, extentMax: 4.45,
  kind: 'drops', objects: ['lantern'], elemental: true,
  params: {
    lanternSize: { default: 1.08, min: 0.76, max: 1.38, about: 'Height and width of the lantern around its lower vent.' },
    count: { default: 26, min: 10, max: 48, about: 'Number of hot sparks in the falling stream.' },
    spread: { default: 1.35, min: 0.45, max: 2.1, about: 'Sideways speed of sparks leaving the vent.' },
    fall: { default: 8.5, min: 6.6, max: 10.4, about: 'Downward acceleration of the embers in units per second squared.' },
    sparkSize: { default: 0.091, min: 0.059, max: 0.125, about: 'Thickness of each bright falling streak.' },
    fogWidth: { default: 2.95, min: 1.9, max: 4.1, about: 'Half span of the rolling mist below the lamp.' },
    fogDepth: { default: 0.98, min: 0.56, max: 1.4, about: 'Vertical thickness of each drifting fold of fog.' },
    drift: { default: 0.48, min: 0.12, max: 0.95, about: 'How far the mist rolls back and forth in each cycle.' },
  },
  variants: {
    watchfire: { about: 'A large amber lantern casts a broad shower over a low violet haze.', colors: ['#ff9c39', '#704267', '#ffdc69', '#fff5c4'], params: { lanternSize: 1.34, spread: 2, count: 44, fogDepth: 0.61 } },
    marsh: { about: 'A small green ghost light drops isolated sparks into deep, slow river fog.', colors: ['#5fefd4', '#24427c', '#94ff92'], speed: 0.72, params: { lanternSize: 0.82, count: 13, fogDepth: 1.38, fogWidth: 3.8, fall: 6.9 } },
    shower: { about: 'A tight, fast stream of fine cinders pours through a narrow wisp.', params: { count: 48, spread: 0.55, sparkSize: 0.062, fall: 10.2, fogWidth: 2, fogDepth: 0.65 }, speed: 1.2 },
  },
  build(fx) {
    const { lanternSize, count, spread, fall, sparkSize, fogWidth, fogDepth, drift } = fx.p as Record<
      'lanternSize' | 'count' | 'spread' | 'fall' | 'sparkSize' | 'fogWidth' | 'fogDepth' | 'drift', number>;
    const phase = fx.rand.angle();
    const flat = fx.look.solid > 0;
    const motion = fx.reduced ? 0.32 : 1;
    const lifetime = fx.reduced ? 2 : 1;
    const breath = (u: number) => motion * Math.sin(phase + turn*u);
    const close = { size: keys([0, 1], [0.3, 0.82], [0.76, 0], [1, 0]) };
    const gather = { size: keys([0, 1], [0.2, 0.95], [0.6, 0], [1, 0]) };
    const shut = { size: keys([0, 1], [0.33, 0], [1, 0]) };
    const lampY = 0.65 * lanternSize;

    // The back fold catches the light; the nearer fold crosses only part of the shower.
    for (const near of [false, true]) {
      const side = near ? -1 : 1;
      fx.shape(lanternMist, {
        name: near ? 'veil' : 'fog',
        pos: u => [side * (0.09 * fogWidth + drift * 0.48 * breath(u)), (near ? -1.82 : -1.36) + 0.09 * breath(u)],
        size: [fogWidth * (near ? 0.87 : 1), fogDepth * (near ? 0.75 : 1)],
        color: 'secondary', color2: near ? 'accent' : 'primary', color3: 'core',
        alpha: flat ? 1 : near ? 0.68 : 0.84, glow: 0.04, close: near ? gather : close,
        p: { flat: flat ? 1 : 0, offset: u => phase + side * drift * breath(u), phase: u => side * 2.2 + 0.34 * motion * Math.cos(turn*u + phase) },
      });
      fx.sprites({
        name: near ? 'cinders' : 'sparks', sprite: near ? 'mote' : 'spark',
        rate: count * (near ? 0.42 : 1) * fx.intensity / lifetime, life: [0.86 * lifetime, lifetime],
        from: { shape: 'line', from: [-0.15 * lanternSize, 0], to: [0.15 * lanternSize, 0] },
        dir: 0, spread: 0, speed: [-spread / lifetime, spread / lifetime], gravity: fall / (lifetime * lifetime),
        size: [sparkSize * (near ? 0.69 : 0.78), sparkSize * (near ? 1 : 1.23)],
        sizeOver: keys([0, 0.32], [0.15, 0.8], [0.69, 1.06], [0.92, 0.95], [1, 0]),
        velocityStretch: near ? 0 : { amount: 0.42, max: 3.3 },
        color: near ? ['core', 'primary', 'accent'] : ['core', 'accent', 'core', 'primary'],
        alphaOver: keys([0, 0.6], [0.15, 1], [0.9, 1], [1, 0]), glow: 0.84, close: shut,
      });
    }
    fx.shape(glow, {
      name: 'radiance', pos: [0, lampY], size: u => lanternSize * (flat ? 0.77 : 1.32) * (1 + 0.06 * breath(u)),
      color: 'primary', alpha: flat ? 0.43 : 0.7, glow: 0.85, close,
    });
    fx.shape(ventLantern, {
      name: 'lantern', pos: [0, lampY], size: lanternSize, color: 'primary', color2: 'secondary', color3: 'core',
      p: { flicker: u => 0.11 * motion * Math.sin(phase + 3 * turn*u), heat: u => 1 + 0.17 * breath(2*u) }, close,
    });
    fx.sound('fire', { loop: true, volume: 0.24, pitch: 1.15 });
  },
});
