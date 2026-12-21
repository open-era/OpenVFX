import { defineEffect, fall } from '../../core/index.ts';
import { sweptPowder, unearthedTreads } from '../../shapes/dust-wipe-reveal.ts';

export default defineEffect({
  id: 'footstep.dust-wipe-reveal',
  title: 'Dust wipe reveals fading footprints',
  category: 'footstep',
  use: 'Play on the ground between two hidden boot prints when a player brushes dust off a clue.',
  find: {
    en: ['dust wiped revealing fading prints', 'brush dust off footprints', 'uncover boot tracks', 'shoe tread fading away'],
    zh: ['拂去灰尘显现脚印', '尘土下的鞋印', '渐隐的足迹', '扫开浮尘'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 2.4,
  extent: 2,
  extentMax: 2.65,
  kind: 'grains',
  objects: [],
  params: {
    radius: { default: 1.85, min: 1.3, max: 2.45, about: 'Half width of the dusty ground patch in units.' },
    sweep: { default: 0.88, min: 0.54, max: 1.16, about: 'Seconds for the brush edge to cross both prints.' },
    stride: { default: 0.29, min: 0.17, max: 0.37, about: 'Stagger of the two soles along the wipe.' },
    shoe: { default: 0.38, min: 0.29, max: 0.44, about: 'Length of each boot relative to the patch width.' },
    tracks: { default: 3.6, min: 2, max: 5, about: 'Number of tread grooves per half sole.' },
    bank: { default: 0.075, min: 0.04, max: 0.14, about: 'Thickness of the ridge of swept powder.' },
    grain: { default: 1, min: 0.62, max: 1.85, about: 'Coarseness of the clumps in the dust.' },
    count: { default: 30, min: 12, max: 60, about: 'Loose specks thrown from the moving ridge.' },
    linger: { default: 0.5, min: 0.2, max: 0.76, about: 'Seconds the uncovered prints stay intact before crumbling.' },
  },
  variants: {
    desert: { about: 'A heavy bank of ochre sand rolls away from deeply grooved boots.', colors: ['#e58e3a', '#9a522c', '#ffda82'], params: { grain: 1.7, bank: 0.13, tracks: 4.8, count: 54 } },
    frost: { about: 'Fine ice powder clears slowly from a pair of widely spaced tracks.', colors: ['#69dbe6', '#597dc8', '#cefffa'], params: { grain: 0.65, sweep: 1.13, stride: 0.36, linger: 0.73 } },
    fleeting: { about: 'A quick flick reveals close, small prints that vanish almost immediately.', speed: 1.35, params: { shoe: 0.3, stride: 0.19, sweep: 0.55, linger: 0.22, count: 14 } },
    thaw: {
      about: 'A thick bank of snow is swept away to expose bright green grass in the shape of two boot prints.',
      colors: ['#52c241', '#f3f9ff', '#d4ef79'],
      params: { grain: 0.63, bank: 0.12, sweep: 0.92, stride: 0.32, shoe: 0.44, tracks: 5, count: 40, linger: 0.68 },
      parts: {
        dust: { colors: ['#ffffff', '#d2e9ff'] },
        ridge: { colors: ['#ffffff', '#c7e4ff'] },
        prints: { colors: ['#52c241', '#2f8a2e', '#d4ef79'] },
        grains: { colors: ['#ffffff', '#e8f5ff', '#a8d8ff'] },
      },
    },
  },
  build(fx) {
    const { radius, sweep, stride, shoe, tracks, bank, grain, count, linger } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const start = 0.1;
    const end = 2.28;
    // The sweep clears the last toe before the bank exits the ground patch.
    const fadeAt = start + sweep * 0.8 + linger;
    const position = (t: number) => {
      const x = Math.max(0, Math.min(1, (t - start) / sweep));
      return -1.1 + 2.32 * x * (1.35 - 0.35 * x);
    };
    const clearTime = start + sweep;
    const front = (u: number) => position(u * clearTime);
    fx.shape(unearthedTreads, {
      name: 'prints', space: 'ground', size, dur: end, glow: 0,
      color: 'primary', color2: 'accent', color3: 'secondary',
      p: { shoe, tracks, stride, front: u => position(u * end),
        wear: u => 1.12 * Math.max(0, (u * end - fadeAt) / (end - fadeAt)) },
    });
    fx.shape(sweptPowder, {
      name: 'dust', space: 'ground', size, dur: clearTime, glow: 0,
      color: 'secondary', color2: 'primary', p: { front, grain, bed: 0.56 },
    });
    fx.shape(sweptPowder, {
      name: 'ridge', space: 'ground', size, dur: clearTime, glow: 0,
      color: 'accent', color2: 'primary', p: { front, grain, bank, bed: 0.56 },
    });
    // The brush kicks a final pocket of loose dust out of the gap between soles.
    fx.sprites({
      name: 'grains', space: 'ground', at: start + sweep * 0.36, emit: sweep * 0.09,
      sprite: 'mote', count: count * fx.intensity, dir: 0, spread: 1.42,
      speed: [size * 1.2, size * 3.6], drag: 3, gravity: -1.2,
      life: [0.16, 0.4], size: [0.013 * size, 0.032 * size], sizeOver: fall(0.15),
      color: ['accent', 'primary', 'secondary'], glow: 0.16,
    });
    fx.sound('whoosh', { at: start });
  },
});
