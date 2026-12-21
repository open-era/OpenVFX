import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { wetSole, wetToes } from '../../shapes/wet-sole.ts';

// Water escapes along the surface at low points of the heel and the ball.
const outlets = [
  [-0.28, 0.117, 1.07], [0.064, -0.81, 0.68], [-0.056, 0.06, 0.59],
  [0.255, -0.71, 0.47], [-0.123, -0.711, 0.36], [-0.413, 0.215, 0.51], [0.366, 0.137, 0.58],
] as const;

type Param = 'width' | 'length' | 'arch' | 'runs' | 'reach' | 'thread' | 'flowTime' | 'dryAt';

export default defineEffect({
  id: 'footstep.damp-footprint', category: 'footstep', title: 'Dripping wet footprint',
  use: 'Place at a wet barefoot step on a sloping surface, with the toes uphill and the water running toward the heel.',
  find: {
    en: ['damp footprint dripping thin lines', 'wet bare footprint', 'dripping footprint', 'water running down a sole print', 'wet toe marks', 'watery footstep'],
    zh: ['潮湿的脚印滴下细细的水线', '湿脚印', '赤脚水印', '脚印滴水', '脚趾水痕'],
  },
  events: ['footstep'], timing: 'once', duration: 2.2, kind: 'drops', objects: [], elemental: true,
  extent: 1.56, extentMax: 2.12, center: [0, -0.24],
  params: {
    width: { default: 1.2, min: 0.89, max: 1.49, about: 'Width scale of the wet sole and spread of the toes.' },
    length: { default: 1.22, min: 1, max: 1.5, about: 'Distance in units from the arch to the toe tips, before rounding.' },
    arch: { default: 1, min: 0.56, max: 1.48, about: 'Width of the outside edge pressed into the surface.' },
    runs: { default: 5, min: 2, max: 7, about: 'Number of separate water trails draining off the print.' },
    reach: { default: 0.87, min: 0.38, max: 1.31, about: 'Travel of the longest water trail in units.' },
    thread: { default: 0.031, min: 0.019, max: 0.052, about: 'Thickness of the water lines and size of the beads at their tips.' },
    flowTime: { default: 0.79, min: 0.44, max: 1.04, about: 'Seconds for the rivulets to reach their full length.' },
    dryAt: { default: 1.22, min: 0.89, max: 1.5, about: 'Seconds before the damp edges start drying inward.' },
  },
  variants: {
    soaked: { about: 'A heavy, broad step drains into seven long streams.', params: { width: 1.44, runs: 7, reach: 1.28, thread: 0.043, dryAt: 1.46 }, colors: ['#27b9cc', '#125579', '#90eff1'] },
    tiptoe: { about: 'A small narrow mark with just two short trickles dries quickly.', scale: 0.78, speed: 1.26, params: { width: 0.96, arch: 0.6, runs: 2, reach: 0.46, dryAt: 0.94 } },
    muddy: { about: 'Thick ochre mud drags slowly down from a flat foot.', colors: ['#bb7846', '#593237', '#efbd74'], params: { arch: 1.46, thread: 0.051, flowTime: 1, reach: 0.58, runs: 3 }, speed: 0.79 },
    drying: { about: 'Wet pad prints dry and fade inward with no trickles running from them.', speed: 0.8, colors: ['#6fe3d2', '#1d6b78', '#d9fff8'], params: { width: 1.4, length: 1, arch: 1.4, dryAt: 0.89 }, parts: { rivulets: { off: true }, beads: { off: true } } },
  },
  build(fx) {
    const { width, length, arch, runs, reach, thread, flowTime, dryAt } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const w = width * k, h = length * k;
    const dry = (t: number) => ease.smooth(clamp01((t - dryAt) / (2.06 - dryAt)));
    const wet = (t: number) => 1 - dry(t);
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    fx.shape(wetSole, {
      name: 'sole', space: 'ground', dur: 2.06, size: [w, h], color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, alpha: flat ? 1 : u => 0.83 * wet(2.06*u),
      p: { arch, press: u => ease.outCubic(clamp01(u*12)), dry: u => dry(2.06*u), ripple: u => phase + 6*u, rim: 0.65 + 12*thread },
    });
    fx.shape(wetToes, {
      name: 'toes', space: 'ground', at: 0.046, dur: 2.02, pos: [0, 0.69*h], size: [0.63*w, 0.37*h],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0, alpha: flat ? 1 : 0.9,
      p: { dryAt, pressure: 0.965 + fx.rand.int(80)/1000 },
    });
    const count = Math.min(outlets.length, Math.max(2, Math.round(runs*k)));
    for (let i = 0; i < count; i++) {
      const [x, y, span] = outlets[i]!;
      const at = 0.115 + 0.047*i + 0.04*Math.sin(phase + i*3.5);
      const dur = 2.04 - at - i*0.027;
      const run = reach*k*span*(0.92 + fx.rand.int(16)/100)*(fx.reduced ? 0.58 : 1);
      const bend = (fx.rand.int(101)/100 - 0.5)*0.06;
      const depth = thread*k*(0.83 + fx.rand.int(36)/100);
      const grow = (u: number) => ease.smooth(clamp01(u*dur / flowTime));
      const size = (u: number) => depth*ease.out(clamp01(u*9))*wet(2.06 - dur*(1-u))**1.65;
      const path = (s: number, u: number): [number, number] => {
        const t = grow(u)*s;
        const drift = bend*t + 0.009*t*Math.sin(12*t + i + phase) + 0.0009*fx.look.wind*t*t;
        return [x*w + drift*k, y*h - run*t*fx.look.gravity];
      };
      fx.ribbon({
        name: 'rivulets', space: 'ground', at, dur, path, segments: 20,
        width: u => size(u)*(fx.look.theme.pixel > 0 ? 1.62 : 1.15),
        taper: s => 0.88 + 0.74*(1-s)**5 + 0.82*s**9, color: ['secondary', 'primary', 'accent'], glow: 0,
      });
      fx.shape(disc, {
        name: 'beads', space: 'ground', at, dur, pos: u => path(1,u), size: [u => 2.12*size(u), u => 2.78*size(u)],
        color: 'primary', color2: 'core', glow: 0.08, p: { radius: 0.63, hole: -0.1, bloom: 0 },
      });
    }
    fx.sound('hit', { volume: 0.16, pitch: 0.69 });
  },
});
