import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { feedFlare, relayDish } from '../../shapes/tech-dish-antenna-flash.ts';

type Param = 'dishSize' | 'tilt' | 'radius' | 'width' | 'flashSize' | 'travel' | 'count';

function transmit(fx: Fx<Param>, calm: boolean) {
  const { dishSize, tilt, radius, width, flashSize, travel, count } = fx.p;
  const scale = Math.sqrt(fx.intensity);
  const soft = fx.look.solid === 0;
  const size = keys([0, calm ? 1 : 0.78], [0.12, 1], [0.67, 1], [0.8, 0.87], [0.96, 0]);
  const dish = (u: number) => dishSize * scale * size(u);
  const start = 0.115;
  const charge = keys([0, 0], [0.14, 1], [0.48, 0]);
  const slices = [-0.18, -0.12, -0.06, 0, 0.06, 0.12, 0.18];
  for (const zf of slices) {
    fx.shape(relayDish, {
      name: 'antenna', dur: 0.86, size: dish, facing: 'upright',
      pos: u => [-0.28 * dish(u), -0.26 * dish(u), zf * 0.5 * dish(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: soft ? fall(0.66) : 1,
      p: { tilt, charge, part: 1 },
    });
  }
  fx.shape(relayDish, {
    name: 'antenna', dur: 0.86, size: dish, facing: 'upright',
    pos: u => [-0.28 * dish(u), -0.26 * dish(u), 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: soft ? fall(0.66) : 1,
    p: { tilt, charge, part: 2 },
  });

  const waves = Math.round(count);
  const reach = scale * radius;
  for (let i = 0; i < waves; i++) {
    const lead = i === 0;
    const white = fx.recoloured('rings', true) ? 'primary' : 'core';
    const thin = keys([0, 0.25], [0.19, 1], [0.89, 0.12], [0.96, 0]);
    fx.shape(ring, {
      name: 'rings', at: start + i * 0.086, dur: travel * (1 - 0.09 * i),
      size: reach * (1 - i * 0.16), facing: 'upright',
      pos: u => [0, 0, (0.06 + (0.62 - 0.14 * i) * ease.outCubic(u)) * reach * 0.5],
      color: lead ? white : 'accent', color2: lead ? white : 'primary',
      alpha: soft ? fall(0.47) : 1, glow: 0,
      p: {
        radius: ramp(calm ? 0.56 : 0.08, 0.91, ease.outCubic),
        width: u => width * (lead ? 1 : 0.7) * thin(u),
        bloom: soft ? 0.65 : 0,
      },
    });
  }

  const flare = flashSize * scale * (calm ? 0.69 : 1);
  fx.shape(feedFlare, {
    name: 'flash', at: start - 0.045, dur: 0.39, facing: 'upright',
    pos: [0, 0, 0.04 * flare],
    size: keys([0, 0.04], [0.16, flare], [0.45, flare * 0.51], [1, 0]),
    rot: fx.rand.range(-0.26, 0.26),
    color: fx.recoloured('flash', true) ? 'primary' : 'core', color2: 'primary',
    glow: soft ? 0.68 : 0, p: { aperture: ramp(0.34, 0.12) },
  });
  fx.light({ name: 'flash', at: start, dur: 0.27, color: 'primary', radius: 2 * flare, intensity: fall() });
  fx.sound('sweep', { pitch: 1.65, volume: 0.26 });
  fx.sound('pop', { at: start, pitch: 1.8, volume: 0.42 });
}

export default defineEffect({
  id: 'tech.dish-antenna-flash',
  title: 'Dish antenna ring flash',
  category: 'tech',
  use: 'Place the origin at the antenna feed when a satellite link sends a pulse.',
  find: {
    en: ['dish antenna white ring flash', 'satellite uplink pulse', 'parabolic radio transmitter', 'radar dish ping'],
    zh: ['卫星天线白色光圈闪烁', '雷达天线脉冲', '无线电发射'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once',
  duration: 0.93,
  extent: 1.78,
  extentMax: 2.45,
  kind: 'rings',
  objects: ['antenna'],
  params: {
    dishSize: { default: 1.2, min: 0.77, max: 1.46, about: 'Size of the reflector and pedestal about the feed.' },
    tilt: { default: 0.7, min: 0.37, max: 1.02, about: 'Dish angle in radians from upright.' },
    radius: { default: 1.74, min: 1.05, max: 2.39, about: 'Reach of the outer transmission ring.' },
    width: { default: 0.12, min: 0.06, max: 0.21, about: 'Thickness of each ring relative to its reach.' },
    flashSize: { default: 0.89, min: 0.43, max: 1.56, about: 'Length of the flash rays at the feed.' },
    travel: { default: 0.49, min: 0.28, max: 0.64, about: 'Seconds for the leading ring to disperse.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of rings in the transmission.' },
  },
  variants: {
    whiteFlash: {
      about: 'A single white flash for a point of light with no dish or rings.',
      colors: '#ffffff', objects: false, parts: { rings: { off: true }, flash: { speed: 0.61 } },
      params: { flashSize: 1.56 },
    },
    distantAmber: {
      about: 'A distant amber signal flashes with a warm halo that fades to a point.',
      objects: false, glow: 1.3,
      parts: { rings: { off: true }, flash: { speed: 0.6, colors: '#ff9f12' } },
      params: { flashSize: 1.35 },
    },
    distress: {
      about: 'Three wide amber rings announce a distress transmission.',
      colors: ['#ff8938', '#921538', '#ffe967'], params: { count: 3, width: 0.2, radius: 2.35 },
    },
    shortRange: {
      about: 'A low blue dish sends one quick pulse to a nearby receiver.',
      colors: '#469cff', params: { count: 1, tilt: 1, travel: 0.32, radius: 1.14, flashSize: 0.52 },
    },
    dawnSilhouette: {
      about: 'A dark dish stands silhouetted against a warm sunrise glow with no transmission rings.',
      glow: 1.5,
      parts: {
        antenna: { colors: { primary: '#241020', secondary: '#140a18', accent: '#c96a36' } },
        rings: { off: true },
        flash: {
          colors: { core: '#ffc978', primary: '#ff6f2a' }, size: 1.3, speed: 0.5,
        },
      },
      params: { dishSize: 1.42, tilt: 0.62, flashSize: 1.5 },
    },
  },
  build(fx) { transmit(fx, false); },
  reduced(fx) { transmit(fx, true); },
});
