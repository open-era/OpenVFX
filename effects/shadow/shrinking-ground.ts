import { defineEffect } from '../../core/index.ts';
import { retreatingShade } from '../../shapes/retreating-shade.ts';

export default defineEffect({
  id: 'shadow.shrinking-ground',
  title: 'Shrinking ground shadow',
  category: 'shadow',
  use: 'Place at the feet of a departing character to let the contact shadow shrink and fade as they lift away.',
  find: {
    en: ['shrinking ground shadow fading out', 'vanishing contact shadow', 'receding cast shadow', 'jump shadow', 'fading oval under feet'],
    zh: ['地面阴影缩小消失', '起跳脚底投影', '椭圆阴影淡出', '收缩的影子'],
  },
  events: ['jump'],
  timing: 'once',
  duration: 0.84,
  extent: 1.15,
  extentMax: 1.65,
  kind: 'shadow',
  objects: [],
  params: {
    radius: { default: 1.1, min: 0.54, max: 1.55, about: 'Starting half-width of the cast shadow.' },
    depth: { default: 0.4, min: 0.23, max: 0.74, about: 'Depth of the oval relative to its width.' },
    softness: { default: 0.55, min: 0.22, max: 0.82, about: 'Width of the diffuse outer band around the shadow.' },
    contact: { default: 0.52, min: 0.32, max: 0.7, about: 'Width of the darkest contact patch relative to the cast.' },
    opacity: { default: 0.92, min: 0.58, max: 1, about: 'Density of the shadow at lift-off.' },
    retreat: { default: 1.4, min: 0.78, max: 2.5, about: 'Higher values hold the initial footprint longer before pulling it in.' },
    cast: { default: 0.12, min: -0.28, max: 0.28, about: 'Offset the penumbra toward or away from the viewer.' },
  },
  variants: {
    ceiling: {
      about: 'A broad, inverted shadow recedes overhead as an object drops away from the ceiling.',
      params: { depth: 0.28, cast: -0.18, contact: 0.6, retreat: 1.9, softness: 0.37 },
      parts: { penumbra: { offset: [0, 0.72] }, umbra: { offset: [0, 0.72] }, contact: { offset: [0, 0.72] } },
    },
    hop: {
      about: 'A small compact shadow contracts quickly for a short, springy jump.',
      speed: 1.55, params: { radius: 0.68, depth: 0.6, retreat: 0.84, softness: 0.26 },
    },
    highSun: {
      about: 'A wide, nearly round shadow fades slowly under a rising aircraft seen from above.',
      speed: 0.69, params: { radius: 1.38, depth: 0.74, softness: 0.8, contact: 0.36, cast: 0.02 },
    },
    tileStripes: {
      about: 'Parallel shadow bands across the floor retract beneath tile edges as the cast shrinks away.',
      params: { radius: 0.86, depth: 0.55, softness: 0.24, contact: 0.62, retreat: 1.5, cast: 0, opacity: 0.98 },
      parts: {
        penumbra: { offset: [-0.34, 0.5], rotation: 0.6, stretch: [2.0, 0.36], size: 0.9 },
        umbra: { rotation: 0.6, stretch: [2.0, 0.3], size: 1.02, delay: 0.05 },
        contact: { offset: [0.34, -0.5], rotation: 0.6, stretch: [2.0, 0.26], size: 1.451, delay: 0.1 },
      },
    },
    doorstep: {
      about: 'A pair of soft shoe shadows sits side by side on the threshold and gradually blurs away as the wearer steps inside.',
      colors: ['#554c46', '#554c46', '#554c46'],
      speed: 0.72,
      params: { radius: 0.68, depth: 0.72, softness: 0.55, opacity: 0.86, retreat: 1.0, cast: 0 },
      parts: {
        penumbra: { offset: [-0.4, 0], rotation: -0.11, stretch: [0.58, 1.5] },
        umbra: { offset: [0.4, 0], rotation: 0.11, stretch: [0.58, 1.5], size: 1.238, opacity: 0.757 },
        contact: { off: true },
      },
    },
  },
  build(fx) {
    const { radius, depth, softness, contact, opacity, retreat, cast } = fx.p;
    const width = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const projection = (name: string, color: 'primary' | 'secondary' | 'accent', span: number,
      offset: number, blur: number, shade: number, strength: number, dur: number) => {
      const tint = fx.recoloured(name);
      fx.shape(retreatingShade, {
        name, space: 'ground', dur, color, glow: 0,
        size: u => width * span * Math.pow(1 - Math.pow(u, retreat), 1.25),
        alpha: u => opacity * (flat ? 1 : strength) * (1 - u * u),
        p: { depth, softness: blur, cast: offset, shade, tint: tint ? 1 : 0, flat: flat ? 1 : 0 },
      });
    };
    projection('penumbra', 'accent', 1, cast, softness, 0.48, 0.56, 0.84);
    projection('umbra', 'primary', 0.94 - softness * 0.24, cast * 0.38, softness, 0.34, 0.74, 0.8);
    projection('contact', 'secondary', contact, -cast * 0.22, 0.44 + softness * 0.57, flat ? 0.19 : 0.3, 0.69, 0.72);
    fx.sound('whoosh', {});
  },
});
