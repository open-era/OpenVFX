import { defineEffect, fall, keys } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { pillarWax, waxBeads, quietWick, penumbra } from '../../shapes/candle-shadow.ts';

export default defineEffect({
  id: 'fire.candle-shadow',
  title: 'Candle shadow',
  category: 'fire',
  use: 'Place at the foot of a steady candle to cast a soft shadow across a table or shrine.',
  find: {
    en: ['gentle shadow from steady flame', 'candle shadow', 'soft candlelight', 'wax drips', 'burning candle'],
    zh: ['烛影', '烛光', '蜡烛', '滴蜡', '柔和阴影'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: 3,
  release: 0.42,
  attack: 0,
  extent: 1.58,
  center: [0.24, 0.76],
  extentMax: 2.18,
  kind: 'shadow',
  objects: ['candle'],
  elemental: true,
  params: {
    reach: { default: 1.38, min: 0.72, max: 1.94, about: 'Length of the shadow across the table.' },
    pool: { default: 1.42, min: 0.82, max: 1.95, about: 'Radius of light falling around the base.' },
    width: { default: 0.39, min: 0.25, max: 0.53, about: 'Half width of the wax pillar.' },
    height: { default: 0.4, min: 0.27, max: 0.6, about: 'Height of the flame above the wick in half lengths.' },
    sway: { default: 0.1, min: 0.015, max: 0.26, about: 'Sideways flicker of the flame and its shadow.' },
    waxRun: { default: 0.55, min: 0.24, max: 1.29, about: 'How far melted wax runs down the candle.' },
    beads: { default: 3, min: 2, max: 5, about: 'Number of wax trails at the rim.' },
  },
  variants: {
    drippingWax: {
      about: 'A broad candle with long drops of wax running down its sides under a steady flame.',
      params: { waxRun: 1.27, width: 0.52, beads: 5, sway: 0.025 },
    },
    vigil: {
      about: 'A narrow taper with a long shadow and a low flame for a bedside vigil.',
      params: { width: 0.25, reach: 1.9, height: 0.29, pool: 1.78 },
    },
    shrine: {
      about: 'A tall, swaying flame throws bright light onto a shrine.',
      params: { height: 0.58, pool: 1.85, reach: 0.9, sway: 0.25 },
    },
    flickeringWick: {
      about: 'A slim candle with a fast flickering flame and a small pool of light that lets the dark close in around it.',
      params: { width: 0.25, reach: 1.94, pool: 0.82, height: 0.47, sway: 0.26, waxRun: 0.32, beads: 2 },
      speed: 1.35,
    },
  },
  build(fx) {
    const { pool, reach, width, height, sway, waxRun, beads } = fx.p;
    const soft = fx.look.edge > 0.2;
    const close = { size: fall(0.47) };
    const snuff = { size: keys([0, 1], [0.32, 0], [1, 0]) };
    const pulse = (u: number) => Math.sin(6.2831853*u) + 0.38*Math.sin(18.849556*u);
    const flickerSeed = fx.rand.range(-0.04, 0.04);
    const h = height * (0.75 + 0.25 * Math.sqrt(fx.intensity));
    const flameY = 1.16 + h * 0.7;
    // Ground the light pool and swaying shadow flat on the tabletop.
    fx.shape(soft ? glow : disc, {
      name: 'pool', space: 'ground', pos: [0, 0, 0.015], size: [pool, pool*0.33], color: 'secondary', color2: 'primary',
      glow: soft ? 0.7 : 0, alpha: soft ? 0.94 : 1,
      p: soft ? { radius: 0.88, power: 0.95 } : { radius: 0.84, hole: -0.1, bloom: 0 },
      close: { size: keys([0, 1], [0.16, 0.87], [0.48, 0], [1, 0]) },
    });
    fx.shape(penumbra, {
      name: 'shadow', space: 'ground', size: [reach*0.6, width*0.78], glow: 0,
      color: fx.recoloured('shadow', true) ? 'primary' : 'dark',
      pos: u => [reach*0.46, -0.075 + sway*0.1*pulse(u), 0.03], rot: u => -0.12+sway*0.16*pulse(u),
      alpha: soft ? 0.88 : 1, close: snuff,
    });
    if (soft) fx.shape(glow, {
      name: 'flame', pos: [0, flameY, 0], facing: 'camera', size: u => h*(2.05+0.1*pulse(u)),
      color: 'primary', color2: 'secondary', glow: 1, alpha: 0.7, p: { radius: 0.9, power: 1.65 }, close: snuff,
    });
    // Solid wax column tucked inside the painted pillar grounds the candle body in 3D.
    fx.mesh({
      name: 'candle', pos: [0, 0, 0.54], size: 1,
      geometry: {
        kind: 'lathe',
        profile: [[0, -0.47], [width * 0.78, -0.47], [width * 0.78, 0.45], [width * 0.68, 0.47], [0, 0.47]],
        segments: 19,
      },
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.36, emissive: soft ? 0.14 : 0, fallback: 'none', close,
    });
    fx.shape(pillarWax, {
      name: 'candle', pos: [0, 0.54, 0], facing: 'camera', size: [width, 0.67], color: 'primary', color2: 'secondary',
      color3: 'accent', glow: 0, close,
    });
    fx.shape(waxBeads, {
      name: 'wax', pos: [0, 0.54, width * 0.35], facing: 'upright', size: [width, 0.67], color: 'accent', color2: 'core',
      glow: 0, p: { run: waxRun, beads: Math.round(beads) }, close,
    });
    fx.shape(disc, {
      name: 'wick', pos: [0, 1.115, 0], facing: 'camera', size: [0.038, 0.152], rot: 0.1 + flickerSeed, color: 'secondary', color2: 'secondary',
      glow: 0, p: { radius: 0.82, hole: -0.1, bloom: 0 }, close: snuff,
    });
    fx.shape(quietWick, {
      name: 'flame', pos: [0, flameY, 0], facing: 'upright', size: [h*0.71, u => h*(1+sway*0.24*pulse(u))],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.28, p: { sway }, close: snuff,
    });
    fx.shape(quietWick, {
      name: 'flame', pos: [0, flameY, 0], facing: [1, 0, 0], size: [h*0.66, u => h*(0.96+sway*0.24*pulse(u))],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.24, alpha: 0.68, p: { sway }, close: snuff,
    });
    fx.sound('whoosh', { volume: 0.12, pitch: 1.45 });
  },
});
