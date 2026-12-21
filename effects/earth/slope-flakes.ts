import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { shalePlate } from '../../shapes/slope-flakes.ts';

export default defineEffect({
  id: 'earth.slope-flakes',
  title: 'Rock flakes peeling off a slope',
  category: 'earth',
  use: 'Place at the middle of a crumbling bank when a disturbance pries thin plates of rock from its face.',
  find: {
    en: ['rock flakes peeling off slope', 'shale flaking away', 'crumbling hillside', 'slate chips falling', 'rock face spalling'],
    zh: ['岩坡剥落', '岩片脱落', '山坡碎石滑落', '页岩剥离'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.65,
  extent: 2.05,
  extentMax: 2.55,
  center: [0.12, -0.23],
  kind: 'spray',
  objects: ['slope'],
  elemental: true,
  params: {
    count: { default: 5, min: 4, max: 7, about: 'Number of overlapping plates that split away in sequence.' },
    angle: { default: 1.02, min: 0.69, max: 1.32, about: 'Incline of the exposed rock in radians from horizontal.' },
    thickness: { default: 0.105, min: 0.065, max: 0.16, about: 'Thickness of the peeling stone scales and their loose chips.' },
    peel: { default: 0.82, min: 0.42, max: 1.28, about: 'How far each plate hinges out before it snaps free, in radians.' },
    speed: { default: 1.65, min: 1.05, max: 2.15, about: 'Outward speed of the detached flakes.' },
    cascade: { default: 0.49, min: 0.28, max: 0.64, about: 'Seconds for the fracture to run down the slope.' },
    water: { default: 0, min: 0, max: 1, about: 'Width of the rippling water below the flakes, 0 for none.' },
  },
  variants: {
    greenWater: {
      about: 'Green scales peel from a wet bank and drop into blue water.',
      colors: ['#74ca45', '#205949', '#d3f764', '#f0ffcb'],
      params: { water: 1, angle: 1.24, count: 7, thickness: 0.085, speed: 1.38 },
      parts: { waterline: { colors: ['#29b2da', '#15538d', '#85f8ff'] }, ripples: { colors: '#69eeff' } },
    },
    sandstone: {
      about: 'Wide ochre slabs break loose from a shallow sandstone ledge in a quick succession.',
      colors: ['#e48249', '#803c38', '#ffc669'],
      params: { count: 4, angle: 0.73, thickness: 0.155, cascade: 0.3, peel: 1.12 },
    },
    bladeWax: {
      about: 'Line the pale wax crust up with a sawblade so flakes lift off successive teeth and tumble down.',
      colors: ['#f6ce7b', '#96562f', '#ffe4a0', '#fff8dc'],
      params: { count: 7, angle: 0.78, thickness: 0.15, peel: 1.26, speed: 1.08, cascade: 0.62 },
      scale: 1.2,
      parts: { slope: { off: true }, scales: { size: 0.85 }, flakes: { size: 0.74 } },
    },
    slate: {
      about: 'A slow slide of fine silver splinters down a steep slate face.',
      colors: ['#7898b2', '#354057', '#d1e7eb'], speed: 0.83,
      params: { count: 7, angle: 1.31, thickness: 0.068, cascade: 0.63, speed: 1.08 },
    },
    mudClods: {
      about: 'Thick wet mud clods peel slowly off a bare grey rock face and drop heavily.',
      colors: ['#5f3d22', '#2c1a0d', '#8a5a2b', '#d7b47a'],
      params: { count: 4, angle: 0.98, thickness: 0.16, peel: 0.7, speed: 1.1, cascade: 0.58 },
      gravity: 1.3,
      parts: {
        slope: { colors: ['#9b9992', '#5e5c55', '#cfccc0'] },
        scales: { size: 1.35 }, flakes: { size: 1.28 }, grit: { size: 1.2 },
      },
    },
  },
  build(fx) {
    const { angle, thickness, peel, speed, cascade, water } = fx.p;
    const n = Math.round(fx.p.count);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const onFace = (s: number, h: number): [number, number] => [dx * s + dy * h, -dy * s + dx * h];
    const reveal = keys([0, 0], [0.1, 1], [0.68, 1], [1, 0]);
    const bankTime = cascade + 0.78;
    const strata = [
      [0.32, -0.99, 0.89, 0.73, 0.34], [-0.33, -0.56, 1.05, 0.54, -0.09],
      [0.73, -0.33, 0.98, 0.56, 0.19], [-0.49, -0.17, 1.04, 0.36, -0.03],
    ] as const;
    for (const [s, h, length, depth, tilt] of strata) {
      fx.shape(shalePlate, {
        name: 'slope', dur: bankTime, pos: u => onFace(s * reveal(u), h * reveal(u)), rot: -angle + tilt,
        size: [u => length * reveal(u), u => depth * reveal(u)],
        color: h < -0.75 ? 'secondary' : 'primary', color2: 'secondary', color3: h < -0.6 ? 'primary' : 'accent',
        p: { cut: s * 0.73 }, glow: 0,
      });
    }
    const shore = -1.49;
    if (water > 0) {
      fx.ribbon({
        name: 'waterline', dur: 1.57, path: (s, u) => [0.62 + (s - 0.5) * 2.94 * water, shore - 0.07 + 0.023 * Math.sin(19 * s + 7 * u)],
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
        width: u => 0.21 * reveal(u) * water, taper: s => Math.sin(s * Math.PI), segments: 24,
      });
    }
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const s = (f - 0.5) * 2.16;
      const half = (1.78 / n) * (0.9 + 0.16 * Math.sin(4.7 * i));
      const hinge = onFace(s + half, thickness * 0.65);
      const turn = peel * (0.91 + 0.16 * Math.cos(4 * i));
      const rotation = (u: number) => -angle - turn * u * u;
      const center = (u: number): [number, number] => [hinge[0] - half * Math.cos(rotation(u)), hinge[1] - half * Math.sin(rotation(u))];
      const snap = 0.33 + f * cascade;
      const origin = center(1);
      const face = i % 3 === 1 ? 'accent' : 'primary';
      const unfold = (u: number) => Math.max(0, 1 - (1 - u) * snap / 0.24);
      const grow = (u: number) => Math.min(1, u * snap / (bankTime * 0.1));
      fx.shape(shalePlate, {
        name: 'scales', dur: snap,
        pos: u => {
          const [x, y] = center(unfold(u));
          return [x * grow(u), y * grow(u)];
        },
        rot: u => rotation(unfold(u)),
        size: [u => half * grow(u), u => thickness * grow(u)],
        color: face, color2: 'secondary', color3: 'core', p: { cut: f - 0.5 }, glow: 0,
      });
      const flight = Math.sqrt(2 * (origin[1] - shore) / 12);
      const vx = speed * (1.33 + 0.26 * Math.cos(3.62 * i) - 0.16 * f);
      fx.sprites({
        name: 'flakes', at: snap, from: { shape: 'point', at: origin }, count: fx.intensity,
        sprite: 'shard', life: flight + 0.04, dir: 0, spread: 0, speed: vx, gravity: 12,
        size: thickness * (1.3 + 0.88 * fx.look.edge), aspect: Math.max(1.45, half / thickness), rot: rotation(1), spin: [-6, -3],
        each(p) { p.aspect *= 0.7 + 0.3 * Math.abs(Math.cos(p.u * 6)); },
        sizeOver: keys([0, 1], [0.78, 1], [1, 0]), color: [face, 'accent', 'secondary'], glow: 0,
      });
      fx.sprites({
        name: 'grit', at: snap - 0.07, count: 4 * fx.intensity, emit: 0.075, life: [0.21, 0.4],
        from: { shape: 'point', at: hinge }, sprite: 'shard', size: [0.032, 0.069], aspect: [1.1, 2.3],
        dir: 0.21, spread: 0.82, speed: [0.42 * speed, speed], gravity: 9, spin: [-9, 9],
        color: ['accent', 'primary', 'secondary'], sizeOver: ramp(1, 0, ease.in), glow: 0,
      });
      if (water > 0 && (i === 0 || i === Math.floor(n / 2) || i === n - 1)) {
        const impact = snap + flight;
        const x = origin[0] + vx * flight;
        fx.shape(ring, {
          name: 'ripples', at: impact, dur: Math.min(0.26, 1.56 - impact), pos: [x, shore], size: [0.44 * water, 0.096 * water],
          color: 'primary', color2: 'core', glow: 0,
          p: { radius: ramp(0.1, 0.93, ease.out), width: ramp(0.28, 0, ease.in) },
        });
        fx.sprites({
          name: 'ripples', at: impact, from: { shape: 'point', at: [x, shore] }, count: 3 * fx.intensity,
          sprite: 'mote', size: [0.038 * water, 0.068 * water], sizeOver: ramp(1, 0), life: 0.21,
          dir: 1.57, spread: 1, speed: [0.9, 1.55], gravity: 12, color: ['core', 'primary'],
        });
      }
    }
    fx.feel({ at: 0.33, shake: 0.055 });
    fx.sound('hit', { at: 0.31, volume: 0.32, pitch: 1.43 });
    fx.sound('hit', { at: 0.33 + cascade * 0.75, volume: 0.23, pitch: 1.13 });
  },
});
