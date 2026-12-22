import { defineEffect, keys } from '../../core/index.ts';
import { gasSac } from '../../shapes/gas-sac.ts';

function layers(span: number, radius: number, neck: number, bend: number, swell: number,
  curls: number, rush: number, intensity: number, calm: boolean) {
  const box = span + 1.46 * radius;
  const size = box * Math.sqrt(intensity);
  const turn = (u: number) => 2 * Math.PI * u;
  const phase = calm ? (u: number) => 0.42 * Math.sin(turn(u)) : turn;
  const drift = calm ? (u: number) => (0.24 + rush * 0.35) * Math.sin(turn(u))
    : (u: number) => 2 * (turn(u) - rush * Math.sin(turn(u)));
  const p = { span: span / box, radius: radius / box, neck: neck / box, bend: bend / box,
    swell: calm ? 0.25 * swell : swell, curls, phase, drift };
  const close = { size: keys([0, 1], [0.2, 0.92], [0.66, 0.17], [0.85, 0], [1, 0]) };
  return [
    { name: 'membrane', size, close, color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, layer: 0 } },
    { name: 'vapour', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: calm ? 0.24 : 0.34, p: { ...p, layer: 1 } },
    { name: 'current', size, close, color: 'accent', color2: 'core', glow: calm ? 0.54 : 0.78, p: { ...p, layer: 2 } },
  ] as const;
}

// 3D-first: the two gas sacs stand upright in space as two hinged halves of the cavity, their outer
// edges swept back while the shared throat seam stays on the centre line, so the pair folds like an
// open book facing the viewer and the two chambers turn differently as the camera orbits. The three
// passes sit at three depths: the skin is set back, the vapour fills the middle and the glowing
// current rides forward between them. Flat hosts ignore facing and z and draw the same two halves in
// the same place, so the 2D sheet is unchanged.
const SAC_YAW = 0.24;
const HALVES = [-1, 1] as const;
const DEPTH: Record<string, number> = { membrane: -0.05, vapour: 0, current: 0.05 };

function drawSacs(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { span, radius, neck, bend, swell, curls, rush } = fx.p as Record<
    'span' | 'radius' | 'neck' | 'bend' | 'swell' | 'curls' | 'rush', number>;
  for (const layer of layers(span, radius, neck, bend, swell, curls, rush, fx.intensity, calm)) {
    const z = DEPTH[layer.name] ?? 0;
    for (const side of HALVES) {
      fx.shape(gasSac, {
        ...layer,
        pos: [0, 0, z * layer.size] as [number, number, number],
        facing: [side * Math.sin(SAC_YAW), 0, Math.cos(SAC_YAW)] as [number, number, number],
        p: { ...layer.p, side },
      });
    }
  }
}

export default defineEffect({
  id: 'smoke.gas-sac-flow',
  title: 'Glowing gas flowing between sacs',
  category: 'smoke',
  use: 'Place midway between a creature’s paired air sacs to show luminous vapour squeezing from left to right.',
  find: {
    en: ['glowing gas flowing between sacs', 'bioluminescent gas transfer', 'breathing bladders', 'vapour passing through a membrane tube', 'pulsing air sacs'],
    zh: ['发光气体在气囊之间流动', '气囊输气', '生物发光气囊', '呼吸气囊', '脉动的气体导管'],
  },
  events: ['debuff.poison', 'charge.gather'],
  timing: 'loop',
  duration: 3,
  release: 0.55,
  extent: 2.4,
  extentMax: 2.9,
  elemental: true,
  kind: 'vapour',
  objects: ['membrane'],
  params: {
    span: { default: 1.24, min: 1.04, max: 1.59, about: 'Distance from the centre to either sac.' },
    radius: { default: 0.72, min: 0.54, max: 0.84, about: 'Resting breadth of each air sac.' },
    neck: { default: 0.23, min: 0.15, max: 0.32, about: 'Inside radius of the passage between sacs.' },
    bend: { default: 0.17, min: -0.26, max: 0.33, about: 'Signed height of the two bends in the passage.' },
    swell: { default: 0.15, min: 0.05, max: 0.22, about: 'How far each sac stretches on an intake.' },
    curls: { default: 3.6, min: 2.2, max: 6.8, about: 'Number of bright rolling folds across the flow.' },
    rush: { default: 0.35, min: 0.1, max: 0.85, about: 'How sharply the gas speeds up with each contraction.' },
  },
  variants: {
    venom: { about: 'Fast lime fumes squeeze through a tight kink in a venom gland.', colors: ['#97eb38', '#145545', '#ffd044'], speed: 1.4, params: { bend: 0.31, neck: 0.16, curls: 6.2 } },
    bellows: { about: 'A heavy pair of amber bellows trades broad, slow waves of gas.', colors: ['#fa794a', '#9b2847', '#ffdb61'], speed: 0.67, params: { radius: 0.82, swell: 0.22, curls: 2.3, neck: 0.31 } },
    siphon: { about: 'A slender violet siphon carries a long stream between distant pouches.', colors: ['#ab79ff', '#4927a7', '#51eee8'], params: { span: 1.57, radius: 0.56, bend: -0.23, rush: 0.78 } },
    mussel: { about: 'Two deep-sea mussel siphons swell and glow in a slow, steady rhythm.', colors: ['#4fd8ff', '#1c2f6e', '#b6fff0'], speed: 0.5, glow: 2, params: { span: 1.04, radius: 0.84, neck: 0.32, bend: 0, swell: 0.22, curls: 2.2, rush: 0.1 }, parts: { current: { off: true }, vapour: { opacity: 0.55 } } },
  },
  build(fx) {
    drawSacs(fx, false);
    fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true });
  },
  reduced(fx) {
    drawSacs(fx, true);
    fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true });
  },
});
