import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { depositBox, depositNote, depositShine } from '../../shapes/paper-slip-box.ts';

const duration = 1.65;
function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x*x*(3-2*x);
}

function deposit(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, depth, breadth, length, lines, feed, tilt, light } = fx.p as
      Record<'radius' | 'depth' | 'breadth' | 'length' | 'lines' | 'feed' | 'tilt' | 'light', number>;
    const hand = fx.rand.sign();
    const angle = hand * fx.rand.range(0.68, 1.05) * tilt;
    const bend = fx.rand.range(-0.13, 0.13);
    const phase = fx.rand.range(0, Math.PI*2);
    const mouth = breadth + 0.081;
    const start = 0.17;
    const seated = start + feed;
    const entry = calm ? -0.27*length : 0.124;
    const slide = (u: number) => smooth((u-start)/feed);
    const pulse = (u: number) => Math.sin(Math.PI*smooth((u-seated+0.08)/0.25));
    const size = (u: number) => radius * (0.88+0.12*Math.sqrt(fx.intensity)) *
      (calm ? 1 : 0.80+0.20*smooth(u/0.13)-0.034*pulse(u)) * (1-smooth((u-0.79)/0.19));
    const glow = (u: number) => light*(0.57+0.15*Math.sin(8*u+phase)+0.27*pulse(u));
    const slices = 10;
    for (let i = slices - 1; i >= 0; i--) {
      const f = i / (slices - 1);
      const back = i > 0;
      fx.shape(depositBox, {
        name: 'carton', dur: duration, facing: 'upright',
        pos: u => [0, 0, -f * 0.62 * depth * size(u)],
        size,
        color: back ? 'secondary' : 'primary',
        color2: 'secondary',
        color3: back ? 'primary' : 'accent',
        glow: 0,
        p: { depth, mouth, warmth: back ? u => glow(u) * 0.35 : glow, spark: pulse },
      });
    }
    fx.shape(depositNote, {
      name: 'paper', dur: duration, facing: 'upright',
      pos: u => [0, 0, 0.04 * depth * size(u)],
      size, color: fx.recoloured('paper', true) ? 'primary' : 'core',
      color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        half: breadth, length, lines: Math.round(lines),
        bottom: u => entry-(entry+length+0.045)*slide(u),
        lean: u => angle*(calm ? 0.08 : (1-slide(u))*(0.77+0.23*Math.cos(12*u))),
        curl: u => (calm ? 0.01 : bend+0.10*hand*Math.sin(9*u))*(1-slide(u)),
      },
    });
    fx.shape(depositShine, {
      name: 'glints', dur: duration, facing: 'upright',
      pos: u => [0, 0, 0.09 * depth * size(u)],
      size, color: 'accent', color2: 'core', glow: 0.52,
      p: { mouth, gleam: u => 0.28+(calm ? 0.24 : 0.88)*pulse(u),
        drift: u => (calm ? 0 : 0.14)*smooth((u-seated+0.08)/0.25) },
    });
    fx.sound('hit', { at: seated*duration, pitch: 1.65, volume: 0.19 });
  };
}

export default defineEffect({
  id: 'ui.paper-slip-box', title: 'Paper slips into a box', category: 'ui',
  use: 'Center the slot on a submission button when a player files a document or casts a ballot.',
  find: {
    en: ['paper slips into box', 'insert a ballot', 'sheet slides through slot', 'submit a paper form', 'suggestion box'],
    zh: ['纸张滑入盒子', '纸条投入箱子', '投票入箱', '提交表单', '意见箱'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 2, extentMax: 2.4,
  kind: 'peel', objects: ['carton'],
  params: {
    radius: { default: 2, min: 1.4, max: 2.4, about: 'Overall half-size of the sheet and carton in units.' },
    depth: { default: 0.51, min: 0.34, max: 0.66, about: 'Depth of the folded carton walls.' },
    breadth: { default: 0.31, min: 0.22, max: 0.39, about: 'Half-width of the note and the matching slot.' },
    length: { default: 0.64, min: 0.43, max: 0.74, about: 'Length of the page above the opening.' },
    lines: { default: 3, min: 2, max: 5, about: 'Number of lines printed underneath the heading.' },
    feed: { default: 0.43, min: 0.29, max: 0.54, about: 'Fraction of the play spent sliding through the slot.' },
    tilt: { default: 0.22, min: 0.05, max: 0.38, about: 'Initial sideways lean before the page straightens.' },
    light: { default: 0.38, min: 0.08, max: 1, about: 'Light transmitted through the folded walls.' },
  },
  variants: {
    warmGlow: { about: 'A lamp shines through the folded paper box without a document in the slot.',
      colors: { primary: '#ff922e', secondary: '#aa3516', accent: '#fff3a3', core: '#fff8dd' },
      parts: { paper: { off: true } }, params: { light: 1, depth: 0.64, breadth: 0.22 }, speed: 0.7 },
    ticket: { about: 'A short narrow ticket slips quickly into a shallow violet box.',
      colors: ['#ad72ff','#492585','#ffc353'], params: { length: 0.43, breadth: 0.22, depth: 0.34, feed: 0.3, lines: 2 }, speed: 1.2 },
    letter: { about: 'A broad letter straightens slowly above a deep green filing box.',
      colors: ['#28cc99','#125659','#a9ffca'], params: { breadth: 0.38, length: 0.72, depth: 0.62, lines: 5, tilt: 0.32, feed: 0.53 } },
  },
  build: deposit(false), reduced: deposit(true),
});
