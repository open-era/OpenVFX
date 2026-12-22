import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { mirroredShell } from '../../shapes/mirrored-shell.ts';

export default defineEffect({
  id: 'water.firework-reflections', title: 'Fireworks reflected in rippling water', category: 'water',
  use: 'Place at the waterline for a victory display of three fireworks mirrored across a lake.',
  find: {
    en: ['fireworks reflected in rippling water', 'lake fireworks', 'festival fireworks over water', 'shimmering firework reflections', 'harbor celebration'],
    zh: ['烟花映在波光粼粼的水面上', '湖面烟花倒影', '江上焰火', '水上烟花秀', '节庆烟火'],
  },
  events: ['victory'], timing: 'once', duration: 2.2,
  extent: 2.8, extentMax: 3.55, kind: 'reflect', objects: [], elemental: true,
  params: {
    radius: { default: 1.38, min: 1.03, max: 1.69, about: 'Size of the lead firework and its twin on the water.' },
    count: { default: 23, min: 14, max: 34, about: 'Spark trails in the central shell.' },
    width: { default: 0.036, min: 0.023, max: 0.049, about: 'Thickness of each burning trail relative to the shell.' },
    spread: { default: 1.42, min: 1.07, max: 1.81, about: 'Distance from the middle launch to either side launch.' },
    depth: { default: 0.81, min: 0.55, max: 1, about: 'Vertical reach of the reflection relative to the sky.' },
    chop: { default: 0.11, min: 0.02, max: 0.18, about: 'Sideways displacement of the reflected sparks on each wave.' },
    rows: { default: 10, min: 6, max: 15, about: 'Wave bands across one reflected radius.' },
    speed: { default: 1, min: 0.45, max: 1.65, about: 'Drift speed of the ripples.' },
  },
  variants: {
    stillLake: { about: 'A slow, fine starburst hangs over a nearly perfect mirror.', speed: 0.8,
      params: { chop: 0.022, depth: 1, speed: 0.46, width: 0.024, rows: 6 } },
    harborFinale: { about: 'Broad pink and gold shells fill the harbor from bank to bank.',
      colors: ['#ff3876', '#8b48e8', '#ffb434', '#fff3b8'], params: { radius: 1.64, spread: 1.7, count: 32, width: 0.034 } },
    choppyBay: { about: 'Three compact bursts scatter across a windy bay in short turquoise bars.',
      colors: ['#32ded5', '#4064d7', '#abff80'], params: { radius: 1.15, count: 16, depth: 0.61, chop: 0.17, speed: 1.53, rows: 13, width: 0.04 } },
  },
  build(fx) {
    const { radius, count, width, spread, depth, chop, rows, speed } = fx.p as Record<
      'radius' | 'count' | 'width' | 'spread' | 'depth' | 'chop' | 'rows' | 'speed', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const drift = speed * (calm ? 0.21 : 1);
    const phase = fx.rand.next() * Math.PI * 2;
    const flat = fx.look.solid > 0;
    const reach = (spread + radius * 0.66) * k;
    const shore = keys([0, 0], [0.1, 1], [0.61, 0.88], [0.94, 0]);
    for (let j = 0; j < 12; j++) {
      const x = j < 3 ? (j-1)*0.66 : ((j%3)-1)*0.58 + (fx.rand.next()-0.5)*0.38;
      const y = j < 3 ? -0.018*j : -0.04 - (j-2) * 0.063 * depth;
      const length = j < 3 ? 0.32 : 0.09 + 0.14 * fx.rand.next();
      const angle = phase + j * 2.4;
      fx.ribbon({ name: 'wavelets', space: 'ground', dur: 1.94, segments: 10, alpha: flat ? 1 : shore, color: j % 3 === 2 ? 'primary' : 'secondary',
        path: (s, u) => [reach * (x + (2*s-1)*length + 0.04*Math.sin(angle+u*drift*7)),
          k * (y + 0.018*Math.sin(angle+6*s+u*drift*9)), 0.025],
        width: u => k * width * (j === 0 ? 1.75 : 1.28) * shore(u) * (0.8+0.2*Math.cos(angle+u*drift*13)),
        taper: s => Math.sin(Math.PI*s), glow: 0.24 });
    }
    // Stagger the two smaller shells so the last mirror dissolves after the main display.
    for (const [side, at, ratio, dur, burstZ] of [[0, 0.14, 1, 1.57, 0], [-1, 0.43, 0.71, 1.43, -0.62], [1, 0.72, 0.76, 1.44, 0.58]] as const) {
      const r = k * radius * ratio;
      const x = k * spread * side;
      const y = r * (1.01 + 0.09 * fx.rand.next());
      const z = k * burstZ;
      const hue = side === 0 ? 'primary' : side < 0 ? 'accent' : 'secondary';
      const alternate = side === 0 ? 'accent' : side < 0 ? 'secondary' : 'primary';
      const p = {
        phase: phase + fx.rand.next()*3, count: Math.round(count * Math.sqrt(ratio)),
        width: width * (flat ? 1.14 : 1), curl: 0.13,
        span: (u: number) => calm ? 0.48 + 0.22*ease.out(u) : 0.055 + 0.71*ease.outCubic(u),
        live: keys([0, calm ? 0 : 0.82], [0.16, 1], [0.57, 1], [0.94, 0]),
        chop: chop * (calm ? 0.55 : 1), rows: rows*ratio, tide: (u: number) => phase + (at + u*dur)*drift*5,
      };
      fx.shape(mirroredShell, { name: 'reflection', space: 'ground', at, dur, pos: [x, -y*depth, 0.015], size: [r, r*depth],
        color: hue, color2: alternate, color3: 'secondary', p: { ...p, mirror: 1 }, glow: 0.44,
        alpha: flat ? 1 : keys([0, 0.45], [0.19, 0.95], [0.56, 0.84], [0.93, 0]) });
      fx.shape(mirroredShell, { name: 'fireworks', facing: 'upright', at, dur, pos: [x, y, z], size: r,
        color: hue, color2: alternate, color3: 'core', glow: 0.86, p,
        alpha: flat ? 1 : keys([0, 0.65], [0.12, 1], [0.55, 1], [0.93, 0]) });
      const fuse = at - 0.14;
      for (let n = 0; n < 4; n++) {
        const crest = phase + n * 2.38;
        fx.ribbon({ name: 'wavelets', space: 'ground', at: fuse, dur: dur * 0.92, segments: 8, alpha: flat ? 1 : shore, color: n % 2 ? alternate : hue,
          path: (s, u) => [x + r*((s-0.5)*(0.48-0.065*n) + chop*Math.sin(crest+u*drift*7)),
            -y*depth*(0.075 + 0.092*n + 0.018*Math.sin(s*4+u*drift*6+crest)), 0.03],
          width: u => r*width*1.4*shore(u)*(0.72+0.28*Math.sin(crest+u*drift*12)),
          taper: s => Math.sin(Math.PI*s), glow: 0.45 });
      }
      fx.ribbon({ name: 'launch', at: fuse, dur: 0.38, color: ['secondary', hue, 'core'],
        path: s => [x - r*0.12*Math.sin(Math.PI*s+side)* (1-s), y*s, z],
        head: u => calm ? 1 : ease.out(Math.min(1, u*2.7)), tail: u => ease.inOut(u),
        width: u => r*width*1.8*(1-u*u), taper: s => 0.28+0.72*s, glow: 0.62 });
      fx.shape(disc, { name: 'ignition', facing: 'upright', at, dur: 0.44, pos: [x, y, z], color: hue, color2: 'core',
        size: u => r*(calm ? 0.16 : 0.34)*(1-u), glow: 0.92, p: { hole: -0.1, radius: 0.45, bloom: 0.48 } });
      fx.sound('hit', { at: at+0.07, pitch: 0.7/ratio, volume: 0.37*ratio });
    }
  },
});
