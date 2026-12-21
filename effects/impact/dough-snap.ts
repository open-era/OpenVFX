import { defineEffect, ease, keys } from '../../core/index.ts';
import { pulledDough } from '../../shapes/pulled-dough.ts';

export default defineEffect({
  id: 'impact.dough-snap',
  title: 'Dough snap', category: 'impact',
  use: 'Place at the tear as a baker pulls a strip of dough apart and flour bursts out in a ring.',
  find: {
    en: ['snapping dough sprays flour ring', 'stretch dough until it breaks', 'flour burst', 'pizza dough tear', 'kneading bread', 'powder spray circle'],
    zh: ['拉断面团', '面团扯断撒出一圈面粉', '面粉飞溅', '揉面', '面粉尘环'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.12, extent: 2.28, extentMax: 3.05,
  kind: 'spray', objects: ['dough'],
  params: {
    pullTime: { default: 0.28, min: 0.17, max: 0.39, about: 'Seconds of stretching before the centre tears.' },
    reach: { default: 1.03, min: 0.72, max: 1.24, about: 'Distance from the tear to each grip at full stretch.' },
    thickness: { default: 0.32, min: 0.2, max: 0.42, about: 'Half the thickness of the folded ends.' },
    speed: { default: 8, min: 5.6, max: 10.5, about: 'Launch speed of the flour in units per second.' },
    count: { default: 62, min: 33, max: 92, about: 'Number of flour clumps around the powder front.' },
    puffSize: { default: 0.15, min: 0.09, max: 0.21, about: 'Radius of a soft clump in the flour ring.' },
    grains: { default: 115, min: 54, max: 180, about: 'Number of fine specks that scatter beyond the clumps.' },
  },
  variants: {
    sourdough: {
      about: 'A heavy golden loaf stretches slowly and raises a thick collar of flour.',
      colors: ['#eeb268', '#a25b31', '#fff0c7', '#fffbef'], params: { pullTime: 0.39, thickness: 0.42, count: 87, puffSize: 0.2 },
    },
    noodle: {
      about: 'A thin strand pulled taut in a hurry throws a sparse, fast spray.',
      params: { pullTime: 0.18, thickness: 0.2, reach: 1.23, count: 35, speed: 10, puffSize: 0.1 },
    },
    dumpling: {
      about: 'A small pinched wrapper breaks with a close dusting of fine flour.',
      scale: 0.76, params: { reach: 0.73, speed: 5.8, grains: 170, puffSize: 0.11 },
    },
  },
  build(fx) {
    const { pullTime, reach, thickness, speed, count, puffSize, grains } = fx.p as Record<
      'pullTime' | 'reach' | 'thickness' | 'speed' | 'count' | 'puffSize' | 'grains', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const flight = speed * k * (calm ? 0.65 : 1);
    const life = pullTime + 0.39;
    const pull = (u: number) => ease.inOut(Math.min(1, u * life / pullTime));
    const split = (u: number) => ease.outCubic(Math.min(1, Math.max(0, (u * life - pullTime) / (calm ? 0.21 : 0.12))));
    const release = (u: number) => ease.smooth(Math.max(0, (u * life - pullTime - 0.12) / 0.27));
    const box = reach * 1.16 + thickness * 1.55;
    const tilt = (fx.rand.next() - 0.5) * 0.32;
    fx.shape(pulledDough, {
      name: 'dough', dur: life, size: box * k, rot: tilt, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'core',
      p: {
        phase: fx.rand.angle(), pull, split, retreat: release,
        reach: u => reach * (1 - (calm ? 0.22 : 0.55) * (1 - pull(u)) + 0.1 * split(u)) / box,
        girth: u => thickness * (1.15 - 0.26 * pull(u) + 0.24 * split(u)) * (1 - release(u)) / box,
      },
      alpha: u => 1 - release(u) ** 3,
    });

    // A narrow velocity band keeps a hole in the middle as the puffs swell and roll apart.
    const start = { shape: 'ring' as const, r: 0.085 * k };
    const puff = puffSize * k * (fx.look.solid > 0 ? 0.94 : 1.63);
    fx.sprites({
      name: 'flour', sprite: 'puff', at: pullTime, emit: 0.028, count: count * fx.intensity,
      from: start, speed: [0.89 * flight, 1.05 * flight], drag: 4.8, gravity: 0.65,
      life: [0.42, 0.66], size: [0.68 * puff, 1.34 * puff], spin: [-3, 3],
      color: ['core', 'core', 'accent', 'primary'], glow: 0.02,
      sizeOver: keys([0, 0.27], [0.25, 1], [0.54, 1.12], [1, 0]), alphaOver: u => 1 - u * u,
    });
    fx.sprites({
      name: 'specks', sprite: 'mote', at: pullTime, emit: 0.04, count: grains * fx.intensity,
      from: start, speed: [0.76 * flight, 1.27 * flight], drag: 4.6, gravity: 1.65,
      life: [0.33, 0.68], size: [0.022 * k, 0.062 * k], color: ['core', 'core', 'accent'],
      sizeOver: u => 1 - u ** 3, alphaOver: u => 1 - u * u, glow: 0.12,
    });
    fx.sprites({
      name: 'crumbs', sprite: 'puff', count: 0.16 * count * fx.intensity, at: pullTime + 0.02,
      from: start, speed: [0.23 * flight, 0.59 * flight], gravity: 6.5, drag: 3.9, spin: [-5, 5],
      size: [thickness * 0.14 * k, thickness * 0.32 * k], life: [0.25, 0.53],
      color: ['primary', 'secondary'], sizeOver: u => 1 - u * u, glow: 0,
    });
    fx.feel({ at: pullTime, shake: 0.055 });
    fx.sound('hit', { at: pullTime, pitch: 1.38, volume: 0.46 });
  },
});
