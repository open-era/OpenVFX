import { defineEffect } from '../../core/index.ts';
import { mistStandard, partedMist } from '../../shapes/mist-banner.ts';

function sweep(start: number, end: number, age: number) {
  const t = Math.min(1, Math.max(0, (age - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'smoke.mist-banner',
  title: 'Banner emerging from mist',
  category: 'smoke',
  use: 'Play at the center of a newly claimed stronghold to raise a victory banner through parting fog.',
  find: {
    en: ['banner emerging from mist', 'victory flag rising through fog', 'heraldic standard reveal', 'mist parts around a pennant'],
    zh: ['雾中浮现的旗帜', '战旗从薄雾中升起', '迷雾散开露出旌旗', '胜利旗帜'],
  },
  events: ['victory'],
  timing: 'once', duration: 2.4, extent: 2.1, extentMax: 2.55,
  kind: 'fog', objects: ['banner'], elemental: true,
  params: {
    size: { default: 1.88, min: 1.45, max: 2.23, about: 'Half-size of the raised standard in units.' },
    width: { default: 0.44, min: 0.32, max: 0.56, about: 'Cloth half-width relative to the banner size.' },
    point: { default: 0.31, min: 0.08, max: 0.48, about: 'Depth of the pointed cut along the lower hem.' },
    flutter: { default: 0.076, min: 0.015, max: 0.14, about: 'Sideways bend in the free end of the cloth.' },
    rise: { default: 0.46, min: 0.29, max: 0.61, about: 'Fraction of the play spent raising the flag.' },
    radius: { default: 2.08, min: 1.7, max: 2.52, about: 'Reach of the parted fog banks in units.' },
    depth: { default: 0.31, min: 0.18, max: 0.43, about: 'Thickness of the rolling mist relative to its reach.' },
    count: { default: 16, min: 5, max: 32, about: 'Number of dew sparks carried above the mist.' },
  },
  variants: {
    royal: { about: 'A broad crimson and gold standard rises slowly from a deep bank of fog.',
      colors: ['#dc284c', '#481036', '#ffc655', '#fff4c4'], params: { width: 0.55, rise: 0.58, depth: 0.4, flutter: 0.026 } },
    frost: { about: 'A slender ice pennant ripples above a flurry of cold sparks.',
      colors: ['#58c9fe', '#233675', '#a2fff7'], params: { width: 0.33, point: 0.47, count: 31, flutter: 0.12 } },
    rally: { about: 'A quick square flag reveal with shallow fog for a smaller victory.',
      speed: 1.4, params: { size: 1.52, radius: 1.72, depth: 0.2, rise: 0.31, point: 0.09, count: 7 } },
    gale: { about: 'A broad storm-torn teal flag whips and snaps through a deep bank of pale fog.',
      colors: ['#2f7f8f', '#16303a', '#d6f0ea', '#f7fffd'], speed: 1.3,
      params: { width: 0.5, flutter: 0.14, rise: 0.34, radius: 2.5, depth: 0.43, count: 30 } },
    glacier: { about: 'An orange standard lowers and vanishes into closing ice-blue mist as the play rewinds.',
      reverse: true, speed: 0.95,
      colors: ['#a9e6ff', '#2c5d80', '#d9f6ff', '#ffffff'],
      parts: { banner: { colors: ['#ff7a14', '#b8420a', '#ffe9b8'] } },
      params: { width: 0.4, rise: 0.5, radius: 1.95, depth: 0.36, count: 22, flutter: 0.09 } },
  },
  build(fx) {
    const { size, width, point, flutter, rise, radius, depth, count } = fx.p as
      Record<'size' | 'width' | 'point' | 'flutter' | 'rise' | 'radius' | 'depth' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const motion = fx.reduced ? 0.22 : 1;
    const hoist = (u: number) => sweep(0.055, rise, u);
    const leave = (u: number) => 1 - sweep(0.81, 0.96, u);
    const lower = (u: number) => 1 - sweep(0.69, 0.92, u);
    const bank = (front: boolean) => {
      const offset = front ? 0.04 : 0;
      fx.shape(partedMist, {
        name: front ? 'mist' : 'haze', dur: 2.4,
        size: u => radius * k * sweep(offset, offset + 0.16, u) * (1 - sweep(front ? 0.7 : 0.62, 0.96, u)),
        color: 'secondary', color2: front ? 'accent' : 'primary', color3: 'core',
        alpha: fx.look.solid > 0 ? 1 : front ? 0.96 : 0.68,
        p: {
          drift: u => motion * u * (front ? 4.8 : 3.2), phase: phase + (front ? 3.4 : 0),
          gap: u => sweep(0.13, rise + 0.18, u) * lower(u) * (front ? 1 : 0.58),
          depth: depth * (front ? 1 : 1.2), level: u => (front ? -0.18 : 0.02) - 0.2 * hoist(u) * lower(u),
        },
      });
    };
    bank(false);
    fx.shape(mistStandard, {
      name: 'banner', dur: 2.4, size: u => size * k * leave(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { span: width, point, wave: flutter * motion, hoist: u => hoist(u) * lower(u), phase: u => phase + motion * 9 * u },
    });
    bank(true);
    fx.sprites({
      name: 'dew', sprite: 'mote', at: 0.32, emit: 0.87, count: count * fx.intensity,
      from: { shape: 'line', from: [-0.58 * radius * k, -0.42 * k], to: [0.58 * radius * k, -0.42 * k] },
      life: [0.54, 0.94], gravity: -2.6 * k, drag: 0.7, speed: [0.08, 0.35],
      size: [0.04 * k, 0.082 * k], sizeOver: u => Math.sin(Math.PI * u),
      color: ['primary', 'core', 'accent'], glow: 0.64,
    });
    fx.sound('hit', { at: rise * 2.4, volume: 0.28 });
  },
});
