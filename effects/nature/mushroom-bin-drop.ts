import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { pickerBin, spottedPileus } from '../../shapes/mushroom-bin-drop.ts';

const smooth = (t: number) => ease.smooth(clamp01(t));

export default defineEffect({
  id: 'nature.mushroom-bin-drop', category: 'nature', title: 'Bin tips out a mushroom cap',
  use: 'Play at the landing spot when a harvest bin tips out a single spotted mushroom cap.',
  find: {
    en: ['tilting bin dropping mushroom cap', 'bucket tips out a toadstool', 'mushroom cap tumbles out', 'empty harvest pail', 'spores on landing'],
    zh: ['倾斜的桶倒出蘑菇盖', '菌盖从篮子里掉落', '蘑菇落地弹起', '孢子飞散'],
  },
  events: ['spawn'], timing: 'once', duration: 2.4, center: [-0.84, 1.37], extent: 1.95, extentMax: 2.36,
  kind: 'debris', objects: ['bin', 'cap'],
  params: {
    binSize: { default: 0.94, min: 0.78, max: 1.09, about: 'Size of the picking bin around its pivot.' },
    radius: { default: 0.68, min: 0.51, max: 0.82, about: 'Radius of the loose mushroom cap.' },
    tilt: { default: 1.44, min: 1.16, max: 1.78, about: 'Tip angle of the bin in radians.' },
    release: { default: 0.85, min: 0.67, max: 0.99, about: 'Seconds until the cap clears the lip.' },
    crown: { default: 0.87, min: 0.68, max: 1.03, about: 'Height of the dome relative to its width.' },
    spots: { default: 1, min: 0.62, max: 1.29, about: 'Size of the pale scales on the cap.' },
    bounce: { default: 0.19, min: 0.06, max: 0.33, about: 'Height of the first rebound in effect units.' },
    spores: { default: 20, min: 8, max: 36, about: 'Number of spores shaken off at contact.' },
  },
  variants: {
    flyAgaric: { about: 'A plump scarlet cap with large cream spots falls from a teal bin.', colors: ['#22968c','#283258','#e13727','#fff1c6'], params: { radius: 0.81, spots: 1.22, crown: 1 } },
    quickPick: { about: 'A small golden button drops quickly with barely a bounce.', speed: 1.24, colors: ['#946239','#483228','#efac21','#fff5ca'], params: { release: 0.68, radius: 0.53, bounce: 0.07, spores: 10 } },
    springy: { about: 'A broad violet cap springs high in a shower of mint spores.', params: { tilt: 1.75, crown: 0.69, bounce: 0.32, spores: 36 }, colors: ['#4bdaab','#402454','#bb65ef','#cdffd9'] },
  },
  build(fx) {
    const { binSize, radius, tilt, release, crown, spots, bounce, spores } = fx.p as Record<
      'binSize' | 'radius' | 'tilt' | 'release' | 'crown' | 'spots' | 'bounce' | 'spores', number>;
    const calm = fx.reduced;
    const dur = fx.duration;
    const phase = fx.rand.range(-0.085, 0.085);
    const lean = fx.rand.range(-0.11, -0.035);
    const tip = calm ? tilt * 0.76 : tilt;
    const pivot = -1.62;
    const height = calm ? 1.28 : 1.59;
    const angle = (t: number) => lean + (tip - lean) * smooth((t/release - 0.18)/0.82) * smooth((release + 0.61 - t)/0.48);
    const appear = (t: number) => ease.outCubic(clamp01(t/0.23));
    const bin = (t: number) => binSize * appear(t) * smooth((release + 0.99 - t)/0.45);
    const b = { name: 'bin', dur, pos: [pivot, height] as const, size: (u: number) => 1.18 * bin(u*dur),
      rot: (u: number) => -angle(u*dur), color: 'primary' as const, color2: 'secondary' as const, color3: 'core' as const };
    const view = (u: number) => 0.22 + 0.13*smooth(angle(u*dur)/1.6);
    const reach = 0.64 * binSize + 0.42 * radius;
    const startX = pivot + reach * Math.sin(tip);
    const startY = height + reach * Math.cos(tip);
    const floor = fx.look.floor?.y ?? 0;
    const foot = 0.645 * radius;
    const gap = Math.max(0.01, startY - floor - foot);
    const gravity = 7.6 * fx.look.gravity;
    const flight = Math.sqrt(2*gap/7.6);
    const impact = gravity > 0 ? Math.sqrt(2*gap/gravity) : Infinity;
    const land = release + impact;
    const hop = (calm ? 0.15 : 1) * bounce;
    const airborne = Math.min(0.43, Math.sqrt(8 * hop / Math.max(0.01, gravity)));
    const xAt = (s: number) => startX * (1 - s/flight) + 0.5 * fx.look.wind * s*s;
    const rise = (t: number) => {
      const f = clamp01((t-land)/airborne);
      return 4 * hop * f * (1-f);
    };
    const capSize = (t: number) => radius * appear(t) * smooth((dur - 0.09 - t)/0.38);
    const capPos = (u: number): [number,number] => {
      const t = u * dur;
      if (t < release) {
        const a = angle(t);
        const r = (0.64 * binSize + radius * (0.11 + 0.31*smooth((t/release-0.68)/0.32))) * appear(t);
        return [pivot + r*Math.sin(a), height + r*Math.cos(a)];
      }
      const s = Math.min(impact, t-release);
      return [xAt(s), startY - gravity*s*s*0.5 + rise(t) - (t >= land ? foot - 0.645*capSize(t) : 0)];
    };
    const turn = (u: number) => {
      const t = u*dur;
      const roll = smooth((t-release)/Math.min(impact,0.72));
      return -Math.min(tip, t < release ? angle(t) : tip) * (1-roll) + (calm ? 0 : 0.27*Math.sin(roll*Math.PI) + 0.24*rise(t)/hop);
    };
    const shade = (u: number) => capSize(u*dur) * (1.12 - 0.62*clamp01(capPos(u)[1]-floor));
    fx.shape(disc, { name: 'shadow', space: 'ground', dur, pos: u => [capPos(u)[0], 0],
      size: [shade, u => shade(u)*0.23], color: 'dark', color2: 'secondary', alpha: 0.43, p: { radius: 0.92, hole: -0.1, bloom: 0 } });
    fx.shape(pickerBin, { ...b, p: { view } });
    fx.shape(spottedPileus, { name: 'cap', dur, pos: capPos, size: u => capSize(u*dur), rot: turn,
      color: 'accent', color2: 'secondary', color3: 'core', p: { crown, fleck: spots, phase,
        exposed: u => 0.31 + 0.45*smooth((u*dur-release+0.15)/0.24),
        view: u => 0.19 + 0.14*Math.abs(Math.sin(turn(u))) } });
    fx.shape(pickerBin, { ...b, p: { front: 1, view } });
    if (land < dur - 0.36) {
      const x = xAt(impact);
      fx.shape(ring, { name: 'contact', space: 'ground', at: land, dur: 0.32, pos: [x,0],
        size: [radius*1.55, radius*0.51], color: 'accent', color2: 'primary',
        p: { radius: u => 0.26 + 0.62*ease.out(u), width: u => 0.14*(1-u), bloom: 0.2 }, alpha: u => 1-u*u });
      for (const side of [-1, 1]) {
        fx.field({ name: 'spores', at: land, emit: 0.065, count: Math.ceil(spores*fx.intensity/2), sprite: 'mote',
          from3d: { shape: 'sphere', at: [x + side*radius*0.51, floor+0.15, 0], r: 0.14 },
          dir: Math.PI/2 - side*0.76, spread: 1.18, tilt: side*0.25,
          speed: calm ? [0.9, 1.8] : [1.9, 3.6], gravity: 5.6, drag: 1.7, dragZ: 1.2,
          life: [0.2, Math.min(0.5,dur-land-0.15)], size: [0.035,0.073], sizeOver: u => 1-u*u,
          color: ['core','accent','primary'], glow: 0.46 });
      }
      fx.sound('hit', { at: land, volume: 0.34 });
      fx.signal('land', land);
    }
    fx.sound('hit', { at: release, volume: 0.15 });
  },
});
