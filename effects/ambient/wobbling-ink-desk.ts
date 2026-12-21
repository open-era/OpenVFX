import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { writingDesk, manuscript, deskQuill, inkGlass, inkBlot } from '../../shapes/wobbling-ink-desk.ts';

type Param = 'span' | 'depth' | 'rock' | 'tempo' | 'bottle' | 'feather' | 'count' | 'spill';

function build(fx: Fx<Param>) {
  const { span, depth, rock, tempo, bottle, feather, count, spill } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced ? 0.22 : 1;
  const knot = fx.rand.range(-1.08, 1.13);
  const inkX = fx.rand.range(-0.58, -0.42) * span;
  const phase = fx.rand.range(0, TAU);
  const pen = fx.rand.range(0.27, 0.46);
  const ease = (v: number) => {
    const t = Math.min(1, Math.max(0, v));
    return t*t*(3-2*t);
  };
  const size = (u: number) => k*ease(u/0.09)*ease((0.96-u)/0.23);
  const beat = (u: number) => TAU*tempo*(u-0.09);
  const force = (u: number) => calm*ease((u-0.065)/0.095)*Math.exp(-3.2*Math.max(0,u-0.21));
  const tilt = (u: number) => rock*force(u)*Math.sin(beat(u));
  // Roll about the low foot, then project the receding edge along the same axis as the plank shader.
  const point = (u: number, x: number, h: number, z: number): [number, number] => {
    const a = tilt(u), c = Math.cos(a), s = Math.sin(a);
    const px = x + z*0.11/depth, py = h + (z+depth)*0.5;
    return [size(u)*(c*px-s*py), size(u)*(s*px+c*py+Math.abs(s)*(span-0.29)+s*0.11)];
  };
  const top = 1.33;
  const well = (u: number) => point(u, inkX, top+0.26*bottle, 0);
  const mouth = (u: number) => point(u, inkX, top+0.48*bottle, 0);
  const sway = (u: number) => pen+tilt(u)+force(u)*rock*1.87*Math.sin(beat(u)-1.17);
  const dims = (w: number, h: number): [(u: number) => number, (u: number) => number] => [u => w*size(u), u => h*size(u)];

  fx.shape(disc, { name: 'shadow', space: 'ground', size: dims(span*1.32, depth*0.56),
    color: fx.recoloured('shadow') ? 'secondary' : 'dark', alpha: 0.47, glow: 0,
    p: { radius: 0.85, bloom: 0, hole: -0.1 } });
  fx.shape(writingDesk, { name: 'desk', pos: u => point(u,0,0.99-depth/2,0), rot: tilt,
    size: dims(2.25,1.13), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { span, depth, knot } });
  fx.shape(manuscript, { name: 'letter', pos: u => point(u,0.34*span,top,0), rot: tilt,
    size: dims(span*0.48,depth*0.54), color: 'accent', color2: 'core', color3: 'secondary', glow: 0 });
  fx.shape(inkGlass, { name: 'inkwell', pos: well, rot: tilt, size: dims(0.36*bottle,0.325*bottle),
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { slosh: u => 0.56*force(u)*Math.sin(beat(u)-1.3) } });
  fx.shape(deskQuill, { name: 'quill', pos: u => {
    const [x,y] = mouth(u);
    const r = size(u)*feather*0.413;
    return [x-r*Math.sin(sway(u)),y+r*Math.cos(sway(u))];
  }, size: dims(0.17*feather,0.48*feather), rot: sway, color: 'accent', color2: 'primary', color3: 'core', glow: 0 });

  // A pair of kicks throws ink forward out of the neck. The sheet wicks it up after the first arc.
  for (let i = 0; i < 2; i++) {
    const start = 0.09+(0.31+0.91*i)/tempo;
    const [x,y] = mouth(start);
    const speed = (i === 0 ? 6.6 : 5.15)*k*(0.62+0.38*calm)*span/1.61;
    fx.sprites({ name: 'droplets', at: start*fx.duration, count: Math.round(count*fx.intensity*(i ? 0.6 : 1)),
      sprite: 'mote', emit: 0.045, from: { shape: 'point', at: [x,y] },
      flight: { from3d: { shape: 'sphere', at: [x,y,0], r: 0.045*k }, tilt: 0.16, dragZ: 0.28 },
      dir: 0.52, spread: 0.41, speed: [0.68*speed,speed], gravity: 15*k, drag: 0.28,
      life: [0.39,0.52], size: [0.041*k,0.081*k], sizeOver: u => 1-ease((u-0.6)/0.4),
      color: ['secondary','secondary','accent'], glow: 0 });
  }
  const soak = (u: number) => spill*size(u)*ease((u-0.09-0.31/tempo-0.155)/0.11);
  fx.shape(inkBlot, { name: 'stain', pos: u => point(u,span*0.155,top,-depth*0.16), rot: tilt,
    size: [u => 0.43*soak(u),u => 0.28*depth*soak(u)],
    color: 'secondary', color2: 'accent', glow: 0, p: { phase } });
  fx.sound('hit', { at: 0.09*fx.duration, pitch: 0.74, volume: 0.32 });
  fx.sound('hit', { at: (0.09+0.5/tempo)*fx.duration, pitch: 1.12, volume: 0.17 });
}

export default defineEffect({
  id: 'ambient.wobbling-ink-desk', title: 'Wobbling wooden desk with ink', category: 'ambient',
  use: 'Place at floor level between the front feet when a jolt rocks a writing desk and spills ink on a letter.',
  find: {
    en: ['wobbling wooden desk with ink', 'shaking writing table', 'rocking desk splashing ink onto paper', 'quill and inkwell', 'ink blot on a letter'],
    zh: ['摇晃的木书桌', '墨水瓶溅出墨汁', '羽毛笔晃动', '信纸上的墨渍'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.35, extent: 2.36, extentMax: 2.74, center: [0,1.44],
  kind: 'jolt', objects: ['shadow','desk','letter','inkwell','quill'],
  params: {
    span: { default: 1.61, min: 1.33, max: 1.91, about: 'Half the width of the plank top.' },
    depth: { default: 0.55, min: 0.42, max: 0.72, about: 'Depth of the writing surface in projection.' },
    rock: { default: 0.17, min: 0.07, max: 0.24, about: 'Peak angle of the rocking frame in radians.' },
    tempo: { default: 3.8, min: 3, max: 5.1, about: 'Number of oscillations before the desk settles.' },
    bottle: { default: 1, min: 0.74, max: 1.25, about: 'Size of the glass inkwell.' },
    feather: { default: 1, min: 0.68, max: 1.21, about: 'Length and breadth of the quill.' },
    count: { default: 13, min: 5, max: 24, about: 'Number of ink beads in the first splash.' },
    spill: { default: 1, min: 0.55, max: 1.45, about: 'Spread of the wet blot on the letter.' },
  },
  variants: {
    oak: { about: 'A broad oak desk takes a slow knock and spills dark ink.', colors: ['#d5914b','#673a2e','#ffca69','#ffedbd'],
      params: { span: 1.88, tempo: 3.1, rock: 0.1 }, parts: { stain: { colors: '#282046' }, droplets: { colors: '#392668' } } },
    school: { about: 'A compact school desk rocks fast under a short pen.', scale: 0.82, params: { span: 1.34, feather: 0.71, bottle: 0.8, tempo: 5, count: 7 } },
    overturned: { about: 'A hard blow throws a shower of ink from a large pot.', params: { rock: 0.24, bottle: 1.23, spill: 1.43, count: 23 }, speed: 1.19 },
  },
  build, reduced: build,
});
