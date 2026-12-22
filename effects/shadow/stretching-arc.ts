import { defineEffect } from '../../core/index.ts';
import { arcClearing, arcStone, arcUmbra } from '../../shapes/stretching-arc.ts';

const duration = 4;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

function cast(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const size = 2.6 * Math.sqrt(fx.intensity);
  const tilt = fx.rand.range(-0.06, 0.06);
  const scale = (u: number) => size * smooth(u / 0.11) * smooth((0.985 - u) / 0.15);
  const sweep = (u: number) => smooth((u - 0.05) / p.travel!);
  const angle = (u: number) => tilt + p.arc! * (calm ? 0.14 + 0.24 * sweep(u) : 2 * sweep(u) - 1);
  const sun = (u: number) => Math.sin(angle(u));
  const reach = (u: number) => p.length! * (calm ? 0.67 + 0.13 * sweep(u) : 0.26 + 0.74 * smooth((u - 0.09) / 0.73));

  fx.shape(arcClearing, {
    name: 'ground', space: 'ground', dur: duration, size: scale,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { radius: p.radius!, grain: p.grain!, sun },
  });
  fx.shape(arcUmbra, {
    name: 'shadow', space: 'ground', dur: duration, size: scale,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { angle, reach, width: p.width!, softness: p.softness! },
  });
  fx.shape(arcStone, {
    name: 'rock', dur: duration, size: scale,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { breadth: p.width!, height: p.height!, sun },
  });
  fx.sound('sweep', { at: 0.28, volume: 0.24, pitch: 0.65 });
}

export default defineEffect({
  id: 'shadow.stretching-arc',
  title: 'Stretching shadow sweeping in an arc',
  category: 'shadow', kind: 'shadow', objects: ['ground', 'rock'],
  use: 'Place at the foot of a stone to show time passing as its short shadow swings wide and lengthens across the ground.',
  find: {
    en: ['stretching shadow sweeping in arc', 'rock shadow sweeping slow arc', 'lengthening cast shadow', 'sundial time lapse', 'moving sunlight on stone'],
    zh: ['弧形扫过的影子', '逐渐拉长的投影', '岩石的影子缓慢转动', '日晷延时'],
  },
  events: ['level.start'], timing: 'once', duration, extent: 2.6, extentMax: 2.6,
  params: {
    length: { default: 0.79, min: 0.49, max: 0.9, about: 'Final length of the cast shadow relative to the patch.' },
    arc: { default: 1.12, min: 0.43, max: 1.45, about: 'Angle in radians swept on each side of the centre line.' },
    travel: { default: 0.83, min: 0.48, max: 0.94, about: 'Fraction of the play spent turning before the sun settles.' },
    width: { default: 0.15, min: 0.1, max: 0.23, about: 'Half width of the stone and the root of its shadow.' },
    height: { default: 0.36, min: 0.19, max: 0.54, about: 'Height of the chipped crown above the foot of the stone.' },
    softness: { default: 0.055, min: 0.012, max: 0.105, about: 'Spread of the penumbra towards the distant end.' },
    radius: { default: 0.94, min: 0.68, max: 1, about: 'Sideways spread of the sunlit ground.' },
    grain: { default: 9, min: 4, max: 15, about: 'Number of small grit cells across each half of the clearing.' },
  },
  variants: {
    slowRock: {
      about: 'A broad low boulder casts a slowly turning shadow across warm sandstone.',
      speed: 0.46, colors: ['#e5ac6e', '#755170', '#ffe9af'],
      params: { width: 0.22, height: 0.245, travel: 0.92, arc: 1.02, grain: 6 },
    },
    winterSpire: {
      about: 'A tall sliver of rock draws a narrow blue shadow over icy ground.',
      colors: ['#94cded', '#395498', '#f6fcff'], params: { height: 0.53, width: 0.105, length: 0.89, arc: 0.68 },
    },
    fastDusk: {
      about: 'A quick wide swing marks a sudden shift to dusk on a bare floor.',
      speed: 1.6, parts: { ground: { off: true } }, params: { arc: 1.43, travel: 0.64, width: 0.19, height: 0.43 },
    },
    cinderLane: {
      about: 'A long shadow stretches across a red cinder track flecked with pale chalk.',
      speed: 0.9, colors: ['#b45336', '#35201d', '#e9d3b2'],
      parts: { rock: { colors: ['#cdb9a1', '#4a3a34', '#f3e8d5'] } },
      params: { grain: 15, radius: 1, length: 0.9, arc: 1.2, width: 0.14, height: 0.33, softness: 0.072, travel: 0.88 },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
