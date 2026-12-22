import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { phaseBlock, phaseGlint, phaseHoop } from '../../shapes/ring-through-block.ts';

type Knobs = 'radius' | 'band' | 'tilt' | 'breadth' | 'height' | 'reach' | 'separation' | 'facets';
const duration = 2;

function pass(fx: Fx<Knobs>, calm: boolean): void {
  const { radius, band, tilt, breadth, height, reach, separation, facets } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * Math.PI * 2;
  const grow = (u: number) => k * ease.smooth(Math.max(0, Math.min(1, u / 0.13, (0.96 - u) / 0.16)));
  const x = (u: number) => reach * (calm ? 0.43 : 1) * (2 * ease.smooth(Math.max(0, Math.min(1, (u - 0.11) / 0.68))) - 1);
  const roll = (u: number) => phase + (calm ? 0.35 : 3.6) * u;
  const inner = radius * (1 - band * 1.02 + 0.14 * separation);
  const shift = (u: number) => (1 - 2 * separation) * x(u);

  // Keep both innerRing halves and the outer ring aligned on one tilted 3D plane passing across the block.
  const ringNormal: [number, number, number] = [0.34, 0.1, 0.935];
  function trim(half: number): void {
    const zHalf = half > 0 ? -0.01 : 0.02;
    fx.shape(phaseHoop, {
      name: 'innerRing', dur: duration, size: u => grow(u) * inner / 0.81,
      pos: u => [grow(u) * shift(u), 0, grow(u) * zHalf], facing: ringNormal,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { roll: u => -roll(u), band: band * (0.76 + 0.2 * separation), tilt: tilt + (0.99 - tilt) * separation, half },
    });
  }
  trim(1);
  fx.shape(phaseHoop, {
    name: 'ring', dur: duration, size: u => grow(u) * radius / 0.81,
    pos: u => [grow(u) * x(u), 0, grow(u) * 0.005], facing: ringNormal,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0,
    p: { tilt, band, roll },
  });
  trim(-1);
  for (const dz of [-0.18, -0.02]) {
    fx.shape(phaseBlock, {
      name: 'block', dur: duration, size: grow, pos: u => [0, 0, grow(u) * dz], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { breadth, height, radius, tilt, travel: x },
    });
  }

  const count = Math.round(facets);
  for (let i = 0; i < count; i++) {
    const angle = (i + 0.18) * Math.PI * 2 / count + phase;
    const offset = fx.rand.next();
    const dx = radius * tilt * Math.cos(angle);
    const dy = radius * Math.sin(angle);
    const dz = 0.025 - (dx * ringNormal[0] + dy * ringNormal[1]) / ringNormal[2];
    fx.shape(phaseGlint, {
      name: 'reflections', dur: duration, pos: u => [grow(u) * (x(u) + dx), grow(u) * dy, grow(u) * dz],
      size: u => {
        const shine = Math.sin(Math.PI * (offset + u * (calm ? 0.5 : 2)));
        const contact = Math.abs(Math.abs(x(u) + dx) - breadth - 0.12);
        const glint = Math.max(0, 1 - contact / 0.28);
        return grow(u) * radius * (0.08 + 0.23 * shine ** 6 + 0.19 * glint);
      },
      rot: angle * 0.25, color: 'accent', color2: 'core', glow: 0.42,
    });
  }
  fx.sound('whoosh', { at: duration * 0.25, volume: 0.43 });
  fx.sound('sparkle', { at: duration * 0.45, volume: 0.68 });
}

export default defineEffect({
  id: 'arcane.ring-through-block',
  title: 'Ring through a solid block',
  category: 'arcane',
  use: 'Place at the centre of a conjuring trick to send a polished hoop through an unbroken block and out the far side.',
  find: {
    en: ['ring passing through solid block', 'hoop through cube', 'impossible penetration trick', 'phasing ring', 'magic linking rings'],
    zh: ['圆环穿过实心方块', '铁环穿方块', '穿透魔术', '魔术连环'],
  },
  events: ['spell.cast'], timing: 'once', duration, extent: 2.87, extentMax: 3.65,
  kind: 'rings', objects: ['block'],
  params: {
    radius: { default: 0.96, min: 0.83, max: 1.12, about: 'Vertical radius of the travelling hoop.' },
    band: { default: 0.16, min: 0.1, max: 0.24, about: 'Thickness of the polished metal band.' },
    tilt: { default: 0.78, min: 0.55, max: 0.98, about: 'Projected width of the hoop relative to its height.' },
    breadth: { default: 0.52, min: 0.34, max: 0.68, about: 'Half width of the solid front face.' },
    height: { default: 0.54, min: 0.35, max: 0.66, about: 'Half height of the block before the top bevel.' },
    reach: { default: 1.72, min: 1.53, max: 2.12, about: 'Distance the hoop travels on each side of the block.' },
    separation: { default: 0, min: 0, max: 1, about: 'Offset of the inner band, from concentric at zero to a full counterpass at one.' },
    facets: { default: 5, min: 2, max: 9, about: 'Number of glinting points around the moving rim.' },
  },
  variants: {
    passingRings: {
      about: 'Two hoops pass through each other in opposite directions for a linking trick.',
      parts: { block: { off: true }, innerRing: { colors: ['#feb642', '#bc431b', '#fff9ca'] } },
      params: { separation: 1, tilt: 0.68, band: 0.19, facets: 3 },
    },
    vault: {
      about: 'A broad brass band passes slowly through a heavy slate block for a locked vault.',
      colors: ['#da9738', '#455483', '#ffda66'], speed: 0.8,
      params: { breadth: 0.66, height: 0.63, band: 0.23, tilt: 0.61, facets: 2 },
    },
    quickSilver: {
      about: 'A narrow silver hoop skips through a low violet block for a quick sleight of hand.',
      colors: ['#8ab6ff', '#713ea7', '#b8fff7'], speed: 1.46,
      params: { tilt: 0.95, height: 0.36, radius: 0.86, band: 0.11, facets: 8 },
    },
  },
  build(fx) { pass(fx, false); },
  reduced(fx) { pass(fx, true); },
});
