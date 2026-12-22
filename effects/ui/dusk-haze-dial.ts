import { defineEffect, ease, keys } from '../../core/index.ts';
import { duskSky, duskMist, duskScale, duskPointer } from '../../shapes/dusk-haze-dial.ts';

export default defineEffect({
  id: 'ui.dusk-haze-dial',
  title: 'Orange dusk haze dial',
  category: 'ui',
  use: 'Centre this sunset gauge on a time selector when the player confirms a skip to dusk.',
  find: {
    en: ['orange dusk haze dial', 'sunset gauge', 'evening time selector', 'hazy sun clock face', 'twilight meter needle'],
    zh: ['橙色黄昏薄雾表盘', '日落仪表盘', '傍晚时间选择', '晚霞时钟', '暮色指针'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.4,
  extent: 1.7,
  extentMax: 2.2,
  kind: 'sweep',
  objects: ['bezel', 'needle'],
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.15, about: 'Half-size of the complete dial.' },
    divisions: { default: 6, min: 3, max: 9, about: 'Number of intervals between the large scale marks.' },
    sun: { default: 0.26, min: 0.16, max: 0.36, about: 'Radius of the sun relative to the dial.' },
    haze: { default: 1, min: 0.55, max: 1.65, about: 'Thickness of the drifting banks of haze.' },
    sweep: { default: 1.65, min: 0.72, max: 2.5, about: 'Angle in radians swept by the hand as the sun sets.' },
    settle: { default: 0.59, min: 0.38, max: 0.78, about: 'Fraction of the play at which the hand reaches its stop.' },
    reach: { default: 0.75, min: 0.54, max: 0.87, about: 'Length of the pointer relative to the dial.' },
  },
  variants: {
    orangeDusk: { about: 'A large tangerine sun sets behind copper haze for a warm evening change.',
      colors: ['#ff8026', '#59204c', '#ffc150', '#fff3ae'], params: { sun: 0.34, haze: 1.25, settle: 0.7 } },
    blueHour: { about: 'A small cool moon and a slow hand mark the last light of day.',
      colors: ['#659ae5', '#271d57', '#87e1fd', '#ffeddb'], speed: 0.8, params: { sun: 0.17, divisions: 9, sweep: 0.9 } },
    quickRead: { about: 'A compact dial with sparse ticks snaps to the hour for a quick confirmation.',
      scale: 0.78, speed: 1.55, params: { settle: 0.38, divisions: 3, haze: 0.58, reach: 0.85 } },
  },
  reduced(fx) {
    const { radius, divisions, sun, haze, settle, reach } = fx.p as Record<
      'radius' | 'divisions' | 'sun' | 'haze' | 'settle' | 'reach', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.11, r], [0.8, r], [0.96, 0]);
    const scaleP = { divisions: Math.round(divisions), weight: fx.look.theme.pixel > 0 ? 1.34 : 1 };
    fx.shape(duskSky, { name: 'sky', facing: 'upright', pos: u => [0, 0, -0.105 * size(u)],
      size, color: fx.recoloured('sky') ? 'primary' : 'gold',
      color2: 'secondary', color3: 'core', glow: 0, p: { sun, height: 0.1, offset: -0.24 } });
    fx.shape(duskMist, { name: 'haze', facing: 'upright', pos: u => [0, 0, -0.02 * size(u)],
      size, color: 'accent', color2: 'secondary', color3: 'primary',
      glow: 0, p: { depth: haze, drift: u => 0.09 * u } });
    for (const [z, glow] of [[-0.115, 0], [-0.048, 0], [0.018, 0], [0.085, 0.08]] as const) {
      fx.shape(duskScale, { name: 'bezel', facing: 'upright', pos: u => [0, 0, z * size(u)],
        size, color: 'accent', color2: 'secondary', color3: 'core', glow, p: scaleP });
    }
    fx.shape(duskPointer, { name: 'needle', facing: 'upright', pos: u => [0, 0, 0.145 * size(u)],
      size: [size, u => 0.2 * size(u)], rot: 0.42, color: 'accent', color2: 'secondary',
      color3: 'core', glow: 0.04, p: { reach } });
    fx.sound('hit', { at: settle * fx.duration, volume: 0.16, pitch: 1.6 });
  },
  build(fx) {
    const { radius, divisions, sun, haze, sweep, settle, reach } = fx.p as Record<
      'radius' | 'divisions' | 'sun' | 'haze' | 'sweep' | 'settle' | 'reach', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const offset = fx.rand.range(-0.27, -0.12);
    const envelope = keys([0, 0], [0.055, 0.79], [0.12, 1], [0.8, 1], [0.86, 0.93], [0.96, 0]);
    const size = (u: number) => r * envelope(u);
    const elapsed = (u: number) => Math.min(1, Math.max(0, (u - 0.11) / (settle - 0.11)));
    const travel = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * elapsed(u));
    const scaleP = { divisions: Math.round(divisions), weight: fx.look.theme.pixel > 0 ? 1.34 : 1 };
    fx.shape(duskSky, {
      name: 'sky', facing: 'upright', pos: u => [0, 0, -0.105 * size(u)],
      size, color: fx.recoloured('sky') ? 'primary' : 'gold', color2: 'secondary', color3: 'core', glow: 0,
      p: { sun, offset, height: u => 0.32 - 0.28 * travel(u) - 0.06 * u, phase: u => phase + 6 * u },
    });
    fx.shape(duskMist, {
      name: 'haze', facing: 'upright', pos: u => [0, 0, -0.02 * size(u)],
      size, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
      p: { phase, depth: haze, drift: u => 0.66 * u - 0.28 },
    });
    // Stack upright bezel rings back to front to form a solid recessed dial housing around the sky and haze.
    for (const [z, glow] of [
      [-0.115, 0], [-0.093, 0], [-0.071, 0], [-0.049, 0], [-0.027, 0],
      [-0.005, 0], [0.017, 0], [0.039, 0], [0.061, 0], [0.085, 0.08],
    ] as const) {
      fx.shape(duskScale, {
        name: 'bezel', facing: 'upright', pos: u => [0, 0, z * size(u)],
        size, color: 'accent', color2: 'secondary', color3: 'core', glow, p: scaleP,
      });
    }
    const hand = (u: number) => size(u) * ease.outCubic(Math.min(1, u / 0.19));
    const handRot = (u: number) => 0.42 + sweep * (1 - travel(u)) - 0.06 * Math.sin(Math.PI * elapsed(u));
    for (const [z, glow] of [[0.115, 0], [0.135, 0], [0.155, 0.04]] as const) {
      fx.shape(duskPointer, {
        name: 'needle', facing: 'upright', pos: u => [0, 0, z * hand(u)],
        size: [hand, u => 0.2 * hand(u)], rot: handRot,
        color: 'accent', color2: 'secondary', color3: 'core', glow, p: { reach },
      });
    }
    fx.sound('hit', { at: settle * fx.duration, volume: 0.16, pitch: 1.6 });
  },
});
