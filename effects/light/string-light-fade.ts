import { defineEffect } from '../../core/index.ts';
import { stringBloom, stringFilament, stringPearls } from '../../shapes/string-light-fade.ts';

export default defineEffect({
  id: 'light.string-light-fade',
  title: 'Warm light fading along a string',
  category: 'light',
  use: 'Centre on the cord of a hanging reward when it is collected to let the light go out from left to right.',
  find: {
    en: ['warm light fading along string', 'fairy lights going out', 'golden thread dimming', 'string lights fading in sequence'],
    zh: ['沿绳索渐暗的暖光', '逐盏熄灭的灯串', '金线余晖'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 2,
  extent: 2.45,
  extentMax: 3.25,
  kind: 'lamprow',
  objects: ['cord'],
  params: {
    span: { default: 3.9, min: 2.6, max: 5.2, about: 'Distance between the two ends of the string.' },
    sag: { default: 0.85, min: 0.2, max: 1.5, about: 'Drop from the ends to the belly of the cord.' },
    count: { default: 7, min: 1, max: 10, about: 'Number of pools of light spaced along the thread.' },
    radius: { default: 0.135, min: 0.085, max: 0.24, about: 'Radius of each bright pearl of light.' },
    halo: { default: 0.52, min: 0.28, max: 0.85, about: 'How far the light spills past each pearl.' },
    width: { default: 0.056, min: 0.032, max: 0.11, about: 'Thickness of each twisted strand.' },
    strands: { default: 1, min: 1, max: 6, about: 'Number of interwoven strands forming the cradle under the lights.' },
    stagger: { default: 0.48, min: 0.05, max: 0.6, about: 'Fraction of the play between the first and last dimming lights.' },
  },
  variants: {
    nest: {
      about: 'One broad amber light fades over a little nest of woven strands.',
      params: { count: 1, span: 2.65, sag: 0.68, strands: 6, width: 0.08, halo: 0.85, radius: 0.24, stagger: 0.1 },
      colors: ['#ffae39', '#954121', '#ffe174', '#fff6cb'],
    },
    frost: {
      about: 'A taut silver-blue thread goes dark quickly as a frost charm breaks.',
      params: { count: 10, sag: 0.23, radius: 0.095, stagger: 0.58, width: 0.035 },
      colors: ['#61deff', '#3051b9', '#a1fffa', '#ffffff'], speed: 1.45,
    },
    festoon: {
      about: 'Five large rose lights linger together in a deep swoop at the end of a celebration.',
      params: { count: 5, radius: 0.2, sag: 1.45, stagger: 0.12, halo: 0.66 },
      colors: ['#ff546c', '#982253', '#ffbd70', '#fff2b1'], speed: 0.8,
    },
    relight: {
      about: 'A string of warm bulbs brightens one by one along the strand, relighting in sequence after a blackout.',
      reverse: true, speed: 0.9,
      params: { count: 8, sag: 0.75, radius: 0.16, halo: 0.66, stagger: 0.6, width: 0.048 },
      colors: ['#fff0b8', '#ffa63a', '#fffbe6', '#ffffff'],
    },
    paleStrand: {
      about: 'A pale silver thread braided from a few strands fades out of sight along its length with no lights left on it.',
      params: { span: 4, sag: 0.95, width: 0.075, strands: 3, stagger: 0.6 },
      parts: { lights: { off: true }, aureole: { off: true } },
      colors: ['#e2f0ff', '#8fb3d4', '#e8f4ff', '#ffffff'],
    },
    stitch: {
      about: 'A row of small gold stitches dims along a broad, nearly straight strap with the faintest glow.',
      params: { count: 10, span: 3, sag: 0.2, radius: 0.09, halo: 0.28, width: 0.11, strands: 1, stagger: 0.58 },
      colors: ['#ffd700', '#b37b1a', '#ffe45c', '#fff2b0'],
    },
  },
  build(fx) {
    const { span, sag, count, radius, halo, width, strands, stagger } = fx.p;
    const size = span * 0.5 + 0.5;
    const power = Math.sqrt(fx.intensity);
    const p = {
      span: span * 0.5 / size, sag: sag / size, count: Math.round(count), radius: radius * power / size,
      halo: halo * power / size, width: width / size, strands: Math.round(strands), stagger,
    };
    const common = { dur: 2, size, p, facing: 'upright' as const, alpha: (u: number) => Math.min(1, Math.max(0, (0.96 - u) / 0.08)) };
    fx.shape(stringBloom, {
      ...common, name: 'aureole', pos: [0, 0, -0.14], color: fx.recoloured('aureole') ? 'primary' : 'gold',
      color2: fx.recoloured('aureole') ? 'secondary' : 'gold',
      glow: 0.82,
    });
    fx.shape(stringFilament, {
      ...common, name: 'cord', pos: [0, 0, 0], color: fx.recoloured('cord') ? 'secondary' : 'gold',
      color2: fx.recoloured('cord') ? 'primary' : 'gold', color3: 'core', glow: 0,
    });
    fx.shape(stringPearls, {
      ...common, name: 'lights', pos: [0, 0, 0.06], color: fx.recoloured('lights') ? 'accent' : 'gold',
      color2: 'core', color3: fx.recoloured('lights') ? 'primary' : 'gold', glow: 0.34,
    });
    fx.sound('sparkle', { volume: 0.24, pitch: 0.8 });
  },
});
