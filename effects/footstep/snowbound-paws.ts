import { defineEffect, fade, keys } from '../../core/index.ts';
import { snowPaw } from '../../shapes/snowbound-paws.ts';

export default defineEffect({
  id: 'footstep.snowbound-paws',
  title: 'Paw prints buried in snow',
  category: 'footstep',
  use: 'Place at the middle of an animal trail as falling snow fills the tracks from the oldest print forward.',
  find: {
    en: ['animal tracks buried in snowfall', 'snow covering paw prints', 'wolf trail disappearing in snow', 'pawprints filling with powder', 'snowed over tracks'],
    zh: ['大雪掩埋动物足迹', '雪中的爪印', '积雪覆盖脚印', '逐渐消失的狼爪印'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 3,
  extent: 2.1,
  extentMax: 2.6,
  kind: 'creep',
  objects: [],
  params: {
    radius: { default: 0.72, min: 0.54, max: 0.79, about: 'Half-size of each paw print in the snow.' },
    stride: { default: 1.15, min: 1.02, max: 1.45, about: 'Distance along the trail between consecutive paws.' },
    stagger: { default: 0.39, min: 0.22, max: 0.62, about: 'Sideways offset of alternating paws from the trail centre.' },
    rim: { default: 0.057, min: 0.026, max: 0.086, about: 'Thickness of the packed lip around each indentation.' },
    hold: { default: 0.55, min: 0.17, max: 0.93, about: 'Seconds before powder begins to fill the first print.' },
    count: { default: 96, min: 36, max: 156, about: 'Number of snowflakes passing over the trail.' },
    flake: { default: 0.074, min: 0.047, max: 0.11, about: 'Radius of the largest falling flakes.' },
    drift: { default: 0.42, min: 0.08, max: 0.85, about: 'Sideways speed of the flurry across the tracks.' },
  },
  variants: {
    fox: { about: 'Small close-set fox prints linger beneath a light dusting.', params: { radius: 0.54, stagger: 0.22, count: 40, hold: 0.91 }, colors: ['#8ac7ee', '#355283', '#ecfaff'] },
    whiteout: { about: 'A fast gust of heavy flakes buries the trail almost immediately.', speed: 1.35, params: { hold: 0.17, count: 156, drift: 0.85, flake: 0.1 }, colors: ['#9ce7f9', '#5277a1', '#d3faff'] },
    wolf: { about: 'Large deep tracks with a long stride stand out in moonlight.', params: { stride: 1.44, stagger: 0.55, radius: 0.79, rim: 0.081, drift: 0.09 }, colors: ['#938adf', '#382968', '#87e2ff'] },
    spindrift: { about: 'Wind-blown snow sweeps across the trail and fills each print with fresh powder.', speed: 1.0, wind: 2.0, params: { hold: 0.26, count: 148, drift: 0.85, flake: 0.11, rim: 0.068, radius: 0.75, stride: 1.3 }, colors: ['#cfe7f5', '#4f7594', '#ffffff'], parts: { snowfall: { size: 1.2 } } },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    for (let i = -1; i <= 1; i++) {
      const side = i === 0 ? 1 : -1;
      const x = (0.6 * i * p.stride + 0.8 * side * p.stagger) * k;
      const y = (0.8 * i * p.stride - 0.6 * side * p.stagger) * k;
      const rot = -0.64 - side * 0.14;
      const size = p.radius * k * (1 - 0.07 * i);
      const at = (i + 1) * 0.12;
      const wait = p.hold + (i + 1) * 0.19;
      const dur = wait + 1.35;
      const front = keys([0, -1.28], [wait / dur, -1.28], [1, 1.68]);
      for (const bank of [0, 1]) {
        fx.shape(snowPaw, {
          name: bank ? 'powder' : 'tracks', space: 'ground', pos: [x, y], rot, at, dur,
          size: keys([0, 0], [0.13 / dur, size], [1, size]),
          color: 'primary', color2: bank ? 'core' : 'secondary', color3: 'accent',
          p: { front, bank, grain: 0.43 + i * 0.31, rim: p.rim },
        });
      }
    }
    fx.sound('whoosh', { at: p.hold });
    const flake = p.flake * k * (1 + fx.look.edge * 0.94);
    fx.sprites({
      name: 'snowfall', sprite: 'mote', count: p.count * fx.intensity, emit: 1.87, life: [0.68, 1.02],
      from: { shape: 'box', w: 3.15 * k, h: 2.1 * k, at: [-0.34 * p.drift * k, 0.63 * k] },
      dir: 0, spread: 0, speed: [0.4 * p.drift * k, p.drift * k], gravity: 3.15 * k,
      wobble: { amp: 0.11 * k, freq: 1.35 }, size: [0.52 * flake, flake],
      color: ['accent', 'core', 'primary'], alphaOver: fade(0.13, 0.27), glow: 0.12,
    });
  },
});
