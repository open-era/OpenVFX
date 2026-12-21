import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { juicePool, roastingFruit, skinBlister } from '../../shapes/roasting-fruit.ts';

const duration = 2.9;

type Control =
  | 'radius' | 'bake' | 'toast' | 'blisterCount' | 'blisterSize'
  | 'bubbleCount' | 'bubbleSize' | 'steamCount' | 'dropCount' | 'glaze';

export default defineEffect({
  id: 'fire.roasting-fruit',
  title: 'Roasting fruit',
  category: 'fire',
  use: 'Centre on a piece of fruit in an oven or over a fire as its skin blisters, browns and its juices bubble.',
  find: {
    en: ['roasting fruit bubbling and browning', 'fruit skin blistering as it roasts', 'juices bubbling and caramelising', 'baked fruit brown spotted', 'roasted plum syrup', 'oven roasted peach blister'],
    zh: ['烤水果冒泡上色', '果皮起泡焦糖化', '烤制水果汁水冒泡', '水果烤至焦褐'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration,
  center: [0, 0.2],
  extent: 2.0,
  extentMax: 2.65,
  kind: 'bubbles',
  objects: ['fruit'],
  params: {
    radius: { default: 1.35, min: 1.05, max: 1.75, about: 'Half-size of the fruit and the spread of its blisters and syrup.' },
    bake: { default: 0.72, min: 0.5, max: 0.88, about: 'Share of the play until the skin is fully browned.' },
    toast: { default: 0.78, min: 0.42, max: 1, about: 'Depth of the caramelised brown patches on the skin.' },
    blisterCount: { default: 10, min: 4, max: 16, about: 'Number of blisters that rise and pop across the skin.' },
    blisterSize: { default: 0.12, min: 0.085, max: 0.15, about: 'Size of each skin blister relative to the fruit.' },
    bubbleCount: { default: 8, min: 4, max: 12, about: 'Number of juice bubbles that swell and burst in the syrup.' },
    bubbleSize: { default: 0.125, min: 0.085, max: 0.13, about: 'Size of each juice bubble relative to the fruit.' },
    steamCount: { default: 12, min: 5, max: 20, about: 'Number of steam puffs drifting up off the hot fruit.' },
    dropCount: { default: 12, min: 5, max: 22, about: 'Number of hot droplets thrown up by bursting juice.' },
    glaze: { default: 0.85, min: 0.35, max: 1.25, about: 'Strength of the glossy glaze highlight on the skin.' },
  },
  variants: {
    sugarPlum: {
      about: 'A light golden roast with clustered small blisters under a wide glossy glaze.',
      colors: ['#ff9a3c', '#9c3a1a', '#ffe08a', '#fff8e2'],
      params: { toast: 0.52, bake: 0.64, blisterCount: 14, blisterSize: 0.11, glaze: 1.2, bubbleCount: 10 },
    },
    charredPlum: {
      about: 'A slow dark roast with a few big blisters, heavy char and little steam.',
      colors: ['#b85830', '#2a1611', '#e8a05c', '#ffd8a6'],
      speed: 0.86,
      params: { toast: 1, bake: 0.87, blisterCount: 6, blisterSize: 0.15, steamCount: 6, glaze: 0.42, dropCount: 16 },
    },
    syrupBoil: {
      about: 'A small quick roast where the syrup boils over with bubbles, steam and flying drops.',
      colors: ['#ffcf4a', '#a35c16', '#fff0a0', '#fffdf0'],
      scale: 0.8, speed: 1.18,
      params: { radius: 1.08, bake: 0.53, toast: 0.66, bubbleCount: 12, bubbleSize: 0.13, dropCount: 22, steamCount: 18, blisterCount: 5 },
    },
    caramelLadle: {
      about: 'Pale sugar crystals melt over a small mound into bubbling amber caramel with thick steam and flying drops.',
      colors: ['#fff0c6', '#a25415', '#ffbb4d', '#fffdf4'],
      scale: 0.92, speed: 0.94,
      params: { radius: 1.1, bake: 0.68, toast: 0.86, blisterCount: 16, blisterSize: 0.1, bubbleCount: 12, bubbleSize: 0.13, steamCount: 18, dropCount: 20, glaze: 1.25 },
      parts: {
        blisters: { colors: ['#fffdf4', '#ffe6b4', '#ffffff'], size: 0.9 },
        juice: { colors: ['#ffb84a', '#8f4a10', '#fff0bc'] },
        steam: { colors: ['#fff4d4', '#ffd27a', '#b56a22'] },
        droplets: { colors: ['#fff0c2', '#ffb347', '#a25415'] },
      },
    },
  },
  build(fx) {
    const {
      radius, bake, toast, blisterCount, blisterSize, bubbleCount, bubbleSize, steamCount, dropCount, glaze,
    } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const progress = (u: number) => Math.max(0, (u - 0.07) / bake);
    const settle = (u: number) => {
      const s = 1 - ease.smooth(clamp01((u - 0.86) / 0.12));
      return fx.look.theme.pixel > 0 && s < 0.08 ? 0 : s;
    };
    const form = (u: number) => R * (0.55 + 0.45 * ease.outCubic(clamp01(u / 0.12))) * settle(u);
    const glazeOn = (u: number) => clamp01((progress(u) - 0.08) / 0.55);
    const skinSeed = fx.rand.range(0, 40);
    const blisterSeed = fx.rand.range(0, 40);
    const juiceSeed = fx.rand.range(0, 40);
    const leafTilt = fx.rand.range(-0.18, 0.18);

    // The syrup pools behind the fruit so it peeks out around the base.
    fx.shape(juicePool, {
      name: 'juice', dur: duration,
      pos: u => [0, -0.62 * form(u)], size: u => 1.12 * form(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { progress, density: Math.min(1, bubbleCount / 8), size: bubbleSize, seed: juiceSeed },
    });
    fx.shape(roastingFruit, {
      name: 'fruit', dur: duration,
      size: u => form(u),
      color: fx.recoloured('fruit') ? 'primary' : 'gold',
      color2: 'secondary', color3: 'accent', glow: 0,
      p: { bake: progress, toast, glaze: u => glaze * glazeOn(u), seed: skinSeed, leaf: leafTilt },
    });
    fx.shape(skinBlister, {
      name: 'blisters', dur: duration,
      size: u => form(u),
      color: fx.recoloured('blisters') ? 'primary' : 'gold',
      color2: 'secondary', color3: 'accent', glow: 0,
      p: { progress, density: Math.min(1, blisterCount / 12), size: blisterSize, toast, seed: blisterSeed },
    });

    // Steam lifts off the hot crown and drifts upward on negative gravity.
    fx.sprites({
      name: 'steam', sprite: 'puff', at: 0.18, emit: 1.6,
      count: Math.ceil(steamCount * fx.intensity),
      life: [0.50, 0.90],
      from: { shape: 'box', w: R * 1.0, h: R * 0.24, at: [0, R * 0.42] },
      dir: Math.PI / 2, spread: 0.72,
      speed: [0.18 * R, 0.52 * R], gravity: -0.62 * R, drag: 1.15,
      size: [R * 0.10, R * 0.20],
      sizeOver: keys([0, 0.22], [0.25, 0.95], [0.62, 1.12], [1, 0]),
      alphaOver: keys([0, 0.84], [0.22, 1], [0.58, 0.82], [1, 0]),
      alpha: fx.look.edge > 0.2 ? 0.78 : 1,
      color: ['core', 'primary', 'secondary'], glow: 0.1,
    });

    // Hot droplets jump from the bubbling syrup and fall under gravity.
    fx.sprites({
      name: 'droplets', sprite: 'mote', at: 0.28, emit: 1.68,
      count: Math.ceil(dropCount * fx.intensity),
      life: [0.30, 0.55],
      from: { shape: 'disc', r: R * 0.42, at: [0, -R * 0.46] },
      dir: Math.PI / 2, spread: 2.35,
      speed: [R * 0.55, R * 1.25], gravity: 6.5 * Math.sqrt(R), drag: 1.5,
      size: [R * 0.048, R * 0.092],
      aspect: [1, 1.42], spin: [-5, 5],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.65, 0.78], [1, 0]),
      alphaOver: keys([0, 0.85], [0.2, 1], [0.62, 0.8], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.15,
    });

    fx.sound('hiss', { at: 0.08, pitch: 1.02, volume: 0.38 });
    for (let i = 0; i < 5; i++) {
      const at = duration * (0.14 + 0.62 * bake * ((i + 0.5) / 5) + 0.03 * (i % 2));
      fx.sound('bubble', { at, pitch: 0.86 + 0.08 * i, volume: 0.17 });
    }
    fx.sound('pop', { at: duration * (0.07 + bake * 0.78), pitch: 1.14, volume: 0.24 });
  },
});
