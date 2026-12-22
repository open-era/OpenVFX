import { defineEffect, keys } from '../../core/index.ts';
import { dustFan } from '../../shapes/dust-fan.ts';

const turn = 2 * Math.PI;
const close = { size: keys([0, 1], [0.18, 0.95], [0.78, 0], [1, 0]) };

const makeBuilder = (calm: boolean) => function build(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0]) {
  const { radius, blades, spin, height, spread, curl, streak, count, grain } = fx.p as Record<'radius' | 'blades' | 'spin' | 'height' | 'spread' | 'curl' | 'streak' | 'count' | 'grain', number>;
  const phase = 0.35;
  const speed = calm ? 0 : Math.round(spin);
  const flat = fx.look.solid > 0;
  fx.shape(dustFan, {
    name: 'fan', size: radius, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { angle: u => phase + turn * speed * u, blades: Math.round(blades), pitch: 0.43 }, close,
  });

  // Disconnected sweeps follow the same expanding helix. The trailing ends fray into grains.
  for (let i = 0; i < 7; i++) {
    const offset = (i + 0.25) / 7;
    const lane = 0.83 + 0.16 * Math.cos(i * 2.4);
    const arc = i % 3 === 0 ? 0.19 : 0.105;
    const age = (u: number) => (offset + (calm ? 0 : u)) % 1;
    fx.ribbon({
      name: 'eddies', color: i % 2 ? ['secondary', 'primary'] : ['primary', 'accent'],
      path(s, u) {
        const t = age(u);
        const h = t + arc * (s - 0.5);
        const angle = phase + turn * (curl * h + i * 0.08);
        const r = radius * lane * (0.26 + spread * h);
        return [r * Math.cos(angle) + 0.12 * h * Math.sin(turn * t),
          height * h + 0.23 * r * Math.sin(angle) + 0.13];
      },
      width: u => streak * (i % 3 === 0 ? 1.2 : 0.77) * Math.sin(Math.PI * age(u)),
      taper: s => Math.sin(Math.PI * s) ** 0.58, alpha: flat ? 1 : 0.95,
      close: { size: close.size, alpha: keys([0, 1], [0.17, 1], [0.62, 0], [1, 0]) },
    });
  }

  for (let i = 0; i < 3; i++) {
    const side = i === 0 ? 0 : i === 1 ? 1 : -1;
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: count * fx.intensity / 3,
      life: [1.5, 2],
      speed: [0.16, (side ? 0.82 : 0.62) * spread], spread: side ? 0.91 : 2.3, dir: Math.PI / 2 + side * 1.09,
      gravity: -(calm ? 0.43 : 0.82) * height / 2,
      size: [grain * 0.6, grain * (flat ? 1 : 1.58)], sizeOver: keys([0, 0], [0.18, 1], [0.68, 0.96], [1, 0]),
      color: i === 0 ? 'accent' : i === 1 ? 'primary' : 'secondary', glow: 0.16,
      close: { size: keys([0, 1], [0.42, 0], [1, 0]) },
    });
  }
  fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true });
};

export default defineEffect({
  id: 'wind.fan-dust-swirl', title: 'Dust above a spinning fan', category: 'wind',
  use: 'Place the hub on a floor vent to send a twisting column of dust up from the spinning blades.',
  find: {
    en: ['dust swirls above spinning fan', 'floor fan updraft', 'dusty vent vortex', 'blower lifting dust'],
    zh: ['风扇上方的尘旋', '旋转扇叶扬尘', '通风口上升气流'],
  },
  events: ['charge.release'], kind: 'vortex', objects: ['fan'],
  timing: 'loop', duration: 2, release: 0.52, center: [0, 0.83], extent: 1.8, extentMax: 2.6,
  params: {
    radius: { default: 1.38, min: 1, max: 1.68, about: 'Size of the fan and the mouth of the vortex.' },
    blades: { default: 4, min: 3, max: 6, about: 'Number of curved blades inside the shroud.' },
    spin: { default: 3, min: 1, max: 5, about: 'Full rotor turns in each two-second cycle.' },
    height: { default: 2.05, min: 1.45, max: 2.6, about: 'Height reached by the curling draft.' },
    spread: { default: 0.65, min: 0.36, max: 0.94, about: 'How far the dust fans out at the top.' },
    curl: { default: 2.25, min: 1.4, max: 3.2, about: 'Turns of the dust column from hub to crest.' },
    streak: { default: 0.14, min: 0.075, max: 0.2, about: 'Thickness of the dust caught in each eddy.' },
    count: { default: 48, min: 24, max: 86, about: 'Number of loose grains lifted per second.' },
    grain: { default: 0.061, min: 0.04, max: 0.085, about: 'Size of the largest dust grains.' },
  },
  variants: {
    ceiling: {
      about: 'A wide slow fan overhead lets pale dust spiral down beneath its blades.',
      reverse: true,
      colors: ['#e3d6c8', '#7d6b63', '#fff5e6'],
      params: { radius: 1.05, blades: 5, spin: 2, height: 2.05, spread: 0.74, curl: 2.0, streak: 0.115, count: 46, grain: 0.064 },
      parts: {
        fan: { offset: [0, 2.12], rotation: Math.PI, size: 0.98, colors: ['#5d5566', '#352f3e', '#aaa0b8'] },
      },
    },
    attic: { about: 'A slow three-blade fan stirs coarse dust in a cramped loft.', speed: 0.7, colors: ['#d39b65', '#875143', '#ffdf9e'], params: { spin: 1, blades: 3, height: 1.52, grain: 0.082 } },
    turbine: { about: 'A six-blade extractor drives fine grit into a tight tall column.', params: { blades: 6, spin: 4, spread: 0.38, height: 2.55, count: 80, grain: 0.046 } },
    crosswind: { about: 'Wide loose curls scatter outward from a broad floor grille.', params: { radius: 1.62, spread: 0.91, curl: 1.5, streak: 0.14, count: 32 }, colors: ['#99cddd', '#426988', '#f3e6bc'] },
    spotlight: {
      about: 'A tight warm stage beam picks out bright dust twisting up from a dark fan silhouette.',
      colors: ['#ffe4ac', '#9fc4ff', '#fffaf0'],
      glow: 1.45,
      intensity: 1.12,
      params: { radius: 1.28, spread: 0.44, height: 2.45, curl: 2.7, streak: 0.18, count: 76, grain: 0.054 },
      parts: {
        fan: { colors: ['#1a2338', '#0f1626', '#4e628a'] },
        eddies: { brightness: 1.08 },
        dust: { size: 1.25 },
      },
    },
  },
  build: makeBuilder(false),
  reduced: makeBuilder(true),
});
