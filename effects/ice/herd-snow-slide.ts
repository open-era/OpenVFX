import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { oxSnowpack, snowMuskOx } from '../../shapes/herd-snow-slide.ts';

const duration = 2;
const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1,v));
  return t*t*(3-2*t);
};

export default defineEffect({
  id: 'ice.herd-snow-slide',
  title: 'Snow sliding off a huddled herd',
  category: 'ice',
  use: 'Place at the feet of a winter herd as musk oxen stir and shed their snow in a cascade.',
  find: {
    en: ['snow slides off huddled herd', 'musk oxen shedding snow', 'snow slipping from animal backs', 'clumps of powder sliding down fur'],
    zh: ['积雪从挤在一起的兽群身上滑落', '麝牛群抖落积雪', '动物背上的雪块滑下'],
  },
  events: ['hit.light'],
  timing: 'once', duration,
  extent: 2.45, extentMax: 3.15, center: [0, .92],
  kind: 'grains', objects: ['herd'],
  params: {
    herdSize: { default: 3, min: 1, max: 3, about: 'Number of snow-covered animals, from a lone ox to a family of three.' },
    spacing: { default: 1.02, min: .77, max: 1.17, about: 'How far the two flanking oxen crowd in around the calf.' },
    depth: { default: 1, min: .62, max: 1.46, about: 'Thickness of the scalloped snow blankets.' },
    reach: { default: .63, min: .31, max: .93, about: 'Sideways travel of the snow over each shoulder.' },
    slideTime: { default: .64, min: .42, max: .85, about: 'Seconds from the first slip to each soft landing.' },
    count: { default: 13, min: 5, max: 26, about: 'Loose grains scattered by each landing.' },
    spray: { default: 1.45, min: .72, max: 2.1, about: 'Speed of the little fans of powder.' },
    drift: { default: .78, min: .52, max: 1.02, about: 'Width of each heaped drift after the slide.' },
  },
  variants: {
    smallPile: { about: 'A small loose pile of snow slips down without the herd.', scale: .85, parts: { herd: { off: true } }, params: { herdSize: 1, depth: 1.4, reach: .83, count: 9, spray: 1.1, slideTime: .68 }, colors: ['#98d9fc','#538dcc','#e3f8ff'] },
    deepFreeze: { about: 'Deep blue crusts creep down the flanks and settle in heavy banks.', speed: .8, params: { depth: 1.45, slideTime: .83, drift: 1, count: 8 }, colors: ['#66c6db','#304777','#c2eefe'] },
    flurry: { about: 'A brisk shake casts thin snow out in wide fans of powder.', speed: 1.25, params: { depth: .7, reach: .9, count: 25, spray: 2, slideTime: .44 } },
    roofSlide: { about: 'A thick slab of roof snow breaks loose and slips off the eave into a soft drift.', scale: 1.3, speed: .78, intensity: 1.3, stretch: [1.35, .9], parts: { herd: { off: true } }, params: { herdSize: 1, depth: 1.46, reach: .93, slideTime: .85, count: 26, spray: 2.1, drift: 1.02 }, colors: ['#c2e0ff','#28456b','#6fa3d9'] },
    tippedLoad: { about: 'A loose load of snow tips out in one fast tumble and bursts into a wide spray of powder.', scale: 1.18, speed: 1.05, intensity: 1.5, density: 1.4, stretch: [1.15, .92], parts: { herd: { off: true }, powder: { size: 4.5 }, drifts: { size: 1.1 } }, params: { herdSize: 1, depth: 1.42, reach: .9, slideTime: .52, count: 26, spray: 2.1, drift: 1.02 }, colors: ['#f4faff','#7aa6d8','#ffd27a'] },
  },
  build(fx) {
    const { spacing, depth, reach, slideTime, count, spray, drift } = fx.p;
    const number = Math.round(fx.p.herdSize);
    // 3D staging: the huddle stands in space. The flanking oxen sit back behind the calf and turn
    // slightly inward, each snow blanket hangs on its own plane in front of the coat it slides off,
    // the drifts lie on the floor, and the powder fans through depth around each landing. Only z,
    // facing and depth offsets are added; the flat view ignores them, so its position, size,
    // colour and timing are unchanged.
    const group = number === 1
      ? [ { x: -.36, y: .88, side: 1, r: 1.08, start: .25, z: .06, yaw: .1 } ]
      : [
          { x: -spacing*(number === 2 ? .68 : 1), y: 1, side: -1, r: 1.01, start: .25, z: -.46, yaw: .31 },
          { x: spacing*(number === 2 ? .68 : 1), y: 1.08, side: 1, r: 1.07, start: .43, z: -.34, yaw: -.33 },
          { x: 0, y: .61, side: 1, r: .82, start: .6, z: .36, yaw: .05 },
        ].slice(0,number);
    for (const { x, y, side, r, start, z, yaw } of group) {
      const progress = (u: number) => smooth((duration*u-start)/slideTime);
      const show = (u: number) => smooth(.42+u*9)*(1-smooth((u-.76)/.2));
      const heave = (u: number) => Math.sin(progress(u)*Math.PI);
      const bank = x + side*reach*r;
      const floor = y-.73*r;
      const land = start+slideTime;
      const facing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
      const snowYaw = yaw + side*.20;
      const snowFacing: Vec3 = [Math.sin(snowYaw), 0, Math.cos(snowYaw)];
      fx.shape(snowMuskOx, {
        name: 'herd', dur: duration, facing,
        pos: (u): Vec3 => [x, y-.76*r*(1-show(u)), z + .05*r*heave(u)], size: u => r*show(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { tilt: u => -side*(.045+.08*heave(u)), nod: u => -.11*heave(u) },
      });
      fx.shape(oxSnowpack, {
        name: 'snow', dur: duration, facing: snowFacing,
        pos: (u): Vec3 => [x+side*reach*r*progress(u), y+r*(.57-1.3*progress(u)**1.65-1.33*(1-show(u))),
          z + r*(.32 + .14*heave(u) + .12*progress(u))],
        size: u => r*show(u)*(1-.23*progress(u))*(1-smooth((duration*u-land+.06)/.19)),
        color: 'core', color2: 'primary', color3: 'accent', glow: 0,
        p: { depth, lean: u => side*.38*heave(u), settle: u => number === 1 ? 1 : smooth((progress(u)-.6)/.4) },
      });
      fx.shape(oxSnowpack, {
        name: 'drifts', dur: duration, space: 'ground', pos: [bank,floor],
        size: u => drift*r*smooth((duration*u-land+.1)/.18)*(1-smooth((u-.8)/.17)),
        color: 'core', color2: 'primary', color3: 'accent', glow: 0,
        p: { depth: depth*.75, lean: 0, settle: 1 },
      });
      fx.sprites({
        name: 'powder', at: land-.09, sprite: 'puff', count: count*fx.intensity,
        from: { shape: 'line', from: [bank-.34*r,floor+.11], to: [bank+.34*r,floor+.11] }, emit: .1, life: [.25,.44],
        dir: Math.PI*.5, spread: 2.15, speed: [spray*.62,spray*1.23], gravity: 5.2,
        size: [.06,.14], sizeOver: keys([0,.45],[.24,1],[.62,.67],[1,0]),
        color: ['core','accent','primary'], glow: .12,
        depthOffset: p => z + (p.r[3] - .5) * .76 * (.35 + .65*p.u),
      });
    }
    fx.sound('whoosh', { at: .26 });
    fx.sound('hit', { at: .25+slideTime });
  },
});
