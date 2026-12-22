import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

type Param = 'length' | 'width' | 'bend' | 'eddy' | 'turns' | 'flow' | 'glints' | 'shear';

function dye(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const phase = fx.rand.range(0, TAU);
  const power = Math.sqrt(fx.intensity);
  const width = p.width * power;
  const flow = calm ? 1 : Math.round(p.flow);
  const drift = calm ? 0.12 : 1;
  const close = { size: keys([0, 1], [0.62, 0]), alpha: keys([0, 1], [0.45, 1], [0.62, 0]) };
  const layer = { dur: 6, head: 1, tail: 0, space: 'ground' as const, close };
  const tip = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.64);
  const fine = { ...layer, close: { size: keys([0, 1], [0.18, 0.78], [0.4, 0]), alpha: keys([0, 1], [0.28, 1], [0.4, 0]) } };

  // A travelling fold in the water narrows the three seams at different times.
  function riverY(s: number, wave: number) {
    return p.bend * (Math.sin(TAU * (s - 0.03)) + drift * 0.36 * Math.sin(wave));
  }
  function channel(s: number, u: number, bank: number): Vec2 {
    const wave = TAU * (1.65 * s - flow * u) + phase;
    const fold = riverY(s, wave);
    const offset = bank * width * (0.87 + 0.22 * Math.sin(11 * s + phase + bank));
    const shear = p.shear * Math.sin(wave + bank * 1.8) * (calm ? 0.12 : 1);
    return [p.length * (s - 0.5), fold + tip(s) * (offset + shear)];
  }

  // A continuous run of deeper water shows through where the dyes separate.
  fx.ribbon({
    ...layer, name: 'water', segments: 32, width: width * 3.85,
    path: (s, u) => [p.length * (s - 0.5), riverY(s, TAU * (1.65 * s - flow * u) + phase)],
    taper: s => tip(s) ** 0.68 * (0.89 + 0.11 * Math.sin(4 * Math.PI * s + phase)),
    color: ['secondary', 'secondary', 'primary', 'secondary'], alpha: fx.look.solid > 0 ? 1 : 0.5, glow: 0,
  });

  for (const bank of [-1, 1, 0]) {
    fx.ribbon({
      ...layer, name: bank === 0 ? 'current' : 'tributaries', segments: 32,
      path: (s, u) => channel(s, u, bank), taper: s => tip(s) * (1 + 0.2 * Math.sin(s * 15 + bank * 3)),
      width: width * (bank === 0 ? 1.06 : 0.89), glow: 0.08,
      color: bank === 0 ? ['primary', 'primary', 'accent', 'primary'] : bank > 0
        ? ['secondary', 'accent', 'accent', 'secondary'] : ['primary', 'secondary', 'secondary', 'accent'],
    });
  }

  // A sliver peels off the outer edge of each bend and winds back into itself.
  for (const side of [-1, 1]) {
    const anchor = (side > 0 ? 0.29 : 0.72) + fx.rand.range(-0.025, 0.025);
    const path = (s: number, u: number): Vec2 => {
      const pulse = Math.sin(TAU * u * flow + phase + side) * drift;
      const [x, y] = channel(anchor + 0.024 * pulse, u, side);
      const a = s * TAU * (p.turns + 0.14 * pulse);
      const r = p.eddy * (side > 0 ? 1.08 : 0.81) * (1 + 0.12 * pulse);
      const radius = r * (1 - 0.91 * s);
      return [x + radius * Math.sin(a) * 1.32 + r * 0.52 * s, y + side * (r - radius * Math.cos(a))];
    };
    fx.ribbon({
      ...fine, name: 'eddies', path, segments: 48, width: width * 0.73,
      taper: s => (1 - s) ** 0.76, glow: 0.13,
      color: side > 0 ? ['accent', 'primary', 'accent'] : ['secondary', 'primary', 'secondary'],
    });
    fx.ribbon({
      ...fine, name: 'filaments', path, segments: 36, tail: 0.08, head: 0.86,
      width: width * 0.17, taper: tip, color: ['primary', 'core', 'accent'], glow: 0.4,
    });
  }

  const count = Math.max(2, Math.round(p.glints * power));
  for (let i = 0; i < count; i++) {
    const start = (i + fx.rand.next() * 0.5) / count;
    const lane = fx.rand.range(-1.5, 1.5);
    const span = fx.rand.range(0.05, 0.16);
    const progress = (u: number) => (start + (calm ? 0 : flow * u)) % 1;
    fx.ribbon({
      ...fine, name: 'glints', segments: 5,
      path: (s, u) => channel(progress(u) * (1 - span) + span * s, u, lane),
      width: u => width * (fx.look.solid > 0 ? 0.39 : 0.31) * tip(progress(u)), taper: tip,
      color: ['primary', 'core', 'core', 'accent'], glow: 0.55,
    });
  }
  fx.sound('rain', { loop: true, volume: 0.14, pitch: 0.68 });
}

export default defineEffect({
  id: 'water.river-dye-curls',
  title: 'Coloured streams curling in a river',
  category: 'water',
  use: 'Centre on a stretch of river with the current pointing right to show dyes mixing in the eddies.',
  find: {
    en: ['coloured streams curling in river', 'colored currents', 'swirling river dye', 'ink in flowing water', 'marbled water eddies'],
    zh: ['河流中卷曲的彩色水流', '染料入水', '河水漩涡', '彩墨流动'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 6, release: 0.72,
  extent: 3.3, extentMax: 4.25,
  kind: 'vortex', objects: [], elemental: true,
  params: {
    length: { default: 6.2, min: 4.6, max: 8, about: 'Length of the visible stretch of river.' },
    width: { default: 0.38, min: 0.24, max: 0.54, about: 'Breadth of each ribbon of dye.' },
    bend: { default: 0.44, min: 0.14, max: 0.72, about: 'Depth of the bends in the current.' },
    eddy: { default: 0.58, min: 0.36, max: 0.8, about: 'Radius of the two bankside eddies.' },
    turns: { default: 1.43, min: 1.05, max: 1.85, about: 'Turns a filament makes before dissolving.' },
    flow: { default: 2, min: 1, max: 4, about: 'Number of downstream sweeps in six seconds.' },
    glints: { default: 9, min: 4, max: 16, about: 'Number of bright ripples gliding over the surface.' },
    shear: { default: 0.17, min: 0.04, max: 0.31, about: 'How far the strands slip across one another.' },
  },
  variants: {
    delta: { about: 'Broad silt bands turn slowly in a muddy estuary.', colors: ['#4facad', '#396384', '#dbaa5b'], params: { width: 0.52, bend: 0.21, flow: 1, eddy: 0.74 } },
    rapids: { about: 'Fast narrow blue currents break into many bright ripples.', colors: ['#149cc4', '#274198', '#76f5ee'], params: { flow: 4, glints: 16, width: 0.27, shear: 0.24, bend: 0.6 } },
    festival: { about: 'Pink and gold pigment makes tight curls in a short reach of water.', colors: ['#f44686', '#7226ce', '#ffc639'], params: { length: 4.8, turns: 1.78, eddy: 0.68, glints: 5 } },
    fogVortex: {
      about: 'Pale river fog drifts slowly and winds into a wide, tight vortex.',
      colors: ['#e4f5f1', '#7fb9c9', '#3f7186'],
      params: { flow: 1, turns: 1.85, eddy: 0.8, width: 0.44, bend: 0.26, shear: 0.1, glints: 4 },
      parts: { glints: { off: true } },
    },
    inkRunoff: {
      about: 'Dark ink streaks run fast and straight through rainwater runoff.',
      colors: ['#1c2c4a', '#080d18', '#9bb0c7'],
      params: { length: 8, width: 0.24, bend: 0.14, eddy: 0.36, turns: 1.05, flow: 3, glints: 4, shear: 0.31 },
    },
  },
  build(fx) { dye(fx, false); },
  reduced(fx) { dye(fx, true); },
});
