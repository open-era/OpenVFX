import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { waxFracture } from '../../shapes/wax-fracture.ts';

function phase(u: number, start: number, end: number) {
  return ease.smooth(Math.min(1, Math.max(0, (u - start) / (end - start))));
}

// Rolled meniscus wax medallion lying flat on the table (radius inside the 0.85 oval).
const WAX_PUCK = {
  kind: 'lathe' as const,
  segments: 24,
  profile: [
    [0, 0], [0.48, 0], [0.525, 0.014], [0.53, 0.036],
    [0.505, 0.054], [0.46, 0.06], [0, 0.06],
  ] as readonly Vec2[],
};

// Tapered bottle cork and the wax cap wrapped around its lip, centred around the play origin.
const CORK_SHIFT = 0.57;
const CORK_STOPPER = {
  kind: 'lathe' as const,
  segments: 24,
  profile: ([
    [0, 0], [0.405, 0], [0.455, 0.39], [0.5, 0.75], [0.475, 0.79], [0, 0.79],
  ] as readonly Vec2[]).map(([r, y]): Vec2 => [r, y - CORK_SHIFT]),
};

const CORK_WAX_CAP = {
  kind: 'lathe' as const,
  segments: 24,
  profile: ([
    [0, 0.68], [0.515, 0.68], [0.555, 0.725], [0.55, 0.8], [0.49, 0.84], [0, 0.84],
  ] as readonly Vec2[]).map(([r, y]): Vec2 => [r, y - CORK_SHIFT]),
};

function rimPoint(a: number, seed: number, ripple: number, s: number, inset: number, z: number): Vec3 {
  const fringe = Math.sin(5 * a + seed) + 0.54 * Math.sin(8 * a - seed) + 0.35 * Math.cos(13 * a + seed);
  const r = Math.max(0.25, 0.777 + ripple * fringe - inset);
  return [Math.cos(a) * r * s, Math.sin(a) * r * 0.85 * s, z];
}

export default defineEffect({
  id: 'destruction.cooling-wax-cracks',
  title: 'Red wax cracking as it cools',
  category: 'destruction',
  use: 'Place over a fresh seal as its shine dies down and branching cracks open in the cooling wax.',
  find: {
    en: ['red wax cracking as cooling', 'cooling wax cracks', 'sealing wax splitting', 'brittle wax seal', 'cracked wax imprint'],
    zh: ['红蜡冷却开裂', '火漆封印裂开', '封蜡凝固裂纹', '蜡印龟裂'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4,
  extent: 1.55, extentMax: 2.45,
  kind: 'branch', objects: ['wax'],
  params: {
    radius: { default: 1.46, min: 0.95, max: 1.86, about: 'Half size of the poured seal in game units.' },
    forks: { default: 4, min: 2, max: 6, about: 'Number of faults branching from the main split.' },
    gap: { default: 0.026, min: 0.014, max: 0.049, about: 'Opening of the split relative to the seal.' },
    ripple: { default: 0.052, min: 0.015, max: 0.085, about: 'Depth of the lobes at the poured edge.' },
    cooling: { default: 0.54, min: 0.35, max: 0.72, about: 'Fraction of the play before the hot sheen has gone.' },
    onset: { default: 0.23, min: 0.1, max: 0.38, about: 'Fraction of the play before the first crack starts.' },
    cork: { default: 0, min: 0, max: 1, about: 'Seal support: 0 for a flat seal without chips, 1 for a flaking cap on a cork.' },
  },
  variants: {
    offCork: { about: 'A red cap cracks and sheds flakes to expose the end of a cork stopper.',
      params: { cork: 1, gap: 0.041, forks: 5, onset: 0.15, cooling: 0.43 },
      colors: ['#ed2733', '#790e22', '#ff9b55'], parts: { stopper: { colors: ['#d29555', '#63391e', '#ffdda0'] } } },
    corkSeal: { about: 'Glossy red wax loses its shine as it hardens around a bottle cork.',
      speed: 0.95, params: { cork: 1, ripple: 0.044, onset: 0.38, cooling: 0.46, gap: 0.014, forks: 2 },
      colors: ['#aa0c20', '#42091b', '#ff7944'], parts: {
        stopper: { speed: 1.16, size: 0.94, colors: ['#dca263', '#704024', '#ffe0a1'] },
        wax: { stretch: [1, 1.1] }, sheen: { stretch: [1, 1.1] },
        cracks: { off: true }, flakes: { off: true },
      } },
    hairline: { about: 'A smooth, small seal cools slowly before two fine splits creep across it.',
      speed: 0.78, params: { radius: 1.12, ripple: 0.021, forks: 2, gap: 0.015, onset: 0.36, cooling: 0.69 } },
    coolingTar: { about: 'A pool of black tar loses its oily shine as it cools and splits into branching cracks.',
      speed: 0.86, glow: 0.12, colors: ['#38393b', '#2c2b2a', '#393b3e'],
      params: { radius: 1.54, ripple: 0.075, forks: 6, gap: 0.034, onset: 0.36, cooling: 0.43 },
      parts: {
        wax: { stretch: [1.16, 0.72] },
        sheen: { stretch: [1.16, 0.72], colors: ['#797e84', '#48494a', '#d4dae0'] },
        cracks: { stretch: [1.16, 0.72], colors: ['#151619', '#050508', '#70737a'] },
      } },
    blackCherry: { about: 'Dark cherry wax sets abruptly into a web of deep fissures.',
      speed: 1.3, colors: ['#b01c49', '#460927', '#ff9066'], params: { ripple: 0.08, forks: 6, gap: 0.043, onset: 0.12, cooling: 0.36 } },
  },
  build(fx) {
    const { radius, forks, gap, ripple, cooling, onset, cork: support } = fx.p as Record<
      'radius' | 'forks' | 'gap' | 'ripple' | 'cooling' | 'onset' | 'cork', number>;
    const cork = Math.round(support);
    const seed = fx.rand.range(1, 30);
    const scale = radius * Math.sqrt(fx.intensity);
    const heat = (u: number) => 1 - phase(u, 0.025, cooling);
    const spread = (u: number) => phase(u, onset, onset + 0.36);
    const peel = (u: number) => cork * phase(u, onset + 0.24, onset + 0.48);
    const size = (u: number) => scale * (0.95 + 0.05 * heat(u)) * (1 - phase(u, 0.79, 0.975));
    const p = { seed, heat, spread, gap, forks: Math.round(forks), ripple, cork, peel };
    const toned = fx.recoloured('wax');
    const sheenToned = fx.recoloured('sheen');
    const cracksToned = fx.recoloured('cracks');
    if (cork > 0) {
      const dyed = fx.recoloured('stopper');
      const corkPos: Vec3 = [0, 0, 0];
      fx.mesh({
        name: 'stopper', dur: fx.duration, geometry: CORK_STOPPER, size,
        color: dyed ? 'primary' : 'gold', color2: dyed ? 'secondary' : 'bad', color3: 'core',
        variation: 0, rot: 0, emissive: 0, rim: 0.16,
        fallback: { shape: waxFracture, spec: { name: 'stopper', dur: fx.duration, size: [size, u => size(u) * cork], color: dyed ? 'primary' : 'gold', color2: dyed ? 'secondary' : 'bad', color3: 'core', p: { ...p, layer: 0 } } },
      });
      fx.shape(waxFracture, {
        name: 'stopper', dur: fx.duration, pos: corkPos, facing: 'camera', size: [size, u => size(u) * cork],
        color: dyed ? 'primary' : 'gold', color2: dyed ? 'secondary' : 'bad', color3: 'core', glow: 0, p: { ...p, layer: 0 },
      });
      fx.mesh({
        name: 'wax', dur: fx.duration, geometry: CORK_WAX_CAP, size,
        color: toned ? 'primary' : 'bad', color2: toned ? 'secondary' : 'bad', color3: toned ? 'accent' : 'gold',
        variation: 0, rot: 0, emissive: 0, rim: 0.24,
        fallback: { shape: waxFracture, spec: { name: 'wax', dur: fx.duration, size, color: toned ? 'primary' : 'bad', color2: toned ? 'secondary' : 'bad', color3: toned ? 'accent' : 'gold', glow: 0, p: { ...p, layer: 1, dyed: toned ? 1 : 0 } } },
      });
      fx.shape(waxFracture, {
        name: 'wax', dur: fx.duration, pos: [0, 0, 0.015 * scale], facing: 'camera', size,
        color: toned ? 'primary' : 'bad', color2: toned ? 'secondary' : 'bad', color3: toned ? 'accent' : 'gold', glow: 0,
        p: { ...p, layer: 1, dyed: toned ? 1 : 0 },
      });
      fx.shape(waxFracture, {
        name: 'sheen', dur: fx.duration, pos: [0, 0, 0.025 * scale], facing: 'camera', size,
        color: sheenToned ? 'primary' : 'bad', color2: sheenToned ? 'accent' : 'gold', color3: 'core',
        glow: 0.32, p: { ...p, layer: 2 },
      });
      fx.shape(waxFracture, {
        name: 'cracks', dur: fx.duration, pos: [0, 0, 0.035 * scale], facing: 'camera', size,
        color: cracksToned ? 'primary' : 'bad', color2: 'secondary', color3: cracksToned ? 'accent' : 'gold',
        p: { ...p, layer: 3 },
      });
    } else {
      fx.mesh({
        name: 'wax', dur: fx.duration, geometry: WAX_PUCK, size,
        color: toned ? 'primary' : 'bad', color2: toned ? 'secondary' : 'bad', color3: toned ? 'accent' : 'gold',
        variation: 0, rot: 0, emissive: 0, rim: 0.22,
        fallback: { shape: waxFracture, spec: { name: 'wax', dur: fx.duration, size, color: toned ? 'primary' : 'bad', color2: toned ? 'secondary' : 'bad', color3: toned ? 'accent' : 'gold', p: { ...p, layer: 1, dyed: toned ? 1 : 0 } } },
      });
      // Stepped poured-wax edge hugging every wavy lobe beneath the painted seal face.
      const skirtBase = (z: number, inset: number, color: 'primary' | 'secondary' | 'bad', glow: number, width: number) => {
        fx.ribbon({
          name: 'wax', dur: fx.duration, space: 'ground', segments: 72,
          path: (t, u) => rimPoint(t * Math.PI * 2, seed, ripple, size(u), inset, z * scale),
          width: u => width * size(u), taper: () => 1,
          color, glow, alpha: u => (size(u) > 0.005 ? 0.92 : 0),
        });
      };
      skirtBase(0.018, 0.098, toned ? 'secondary' : 'bad', 0, 0.118);
      skirtBase(0.042, 0.088, toned ? 'primary' : 'bad', 0, 0.105);
      fx.shape(waxFracture, {
        name: 'wax', dur: fx.duration, space: 'ground', pos: [0, 0, 0.064 * scale], size,
        color: toned ? 'primary' : 'bad', color2: toned ? 'secondary' : 'bad', color3: toned ? 'accent' : 'gold', glow: 0,
        p: { ...p, layer: 1, dyed: toned ? 1 : 0 },
      });
      fx.shape(waxFracture, {
        name: 'sheen', dur: fx.duration, space: 'ground', pos: [0, 0, 0.07 * scale], size,
        color: sheenToned ? 'primary' : 'bad', color2: sheenToned ? 'accent' : 'gold', color3: 'core',
        glow: 0.32, p: { ...p, layer: 2 },
      });
      fx.ribbon({
        name: 'sheen', dur: fx.duration, space: 'ground', segments: 24,
        path: (t, u) => rimPoint(1.15 + t * 2.35, seed, ripple, size(u), 0.106, (0.072 + 0.003 * heat(u)) * scale),
        width: u => (0.012 + 0.022 * heat(u)) * size(u),
        taper: q => Math.sin(q * Math.PI),
        color: sheenToned ? 'accent' : 'gold', glow: 0.25,
        alpha: u => 0.72 * Math.min(1, heat(u) * 2.4) * (size(u) > 0.005 ? 1 : 0),
      });
      fx.shape(waxFracture, {
        name: 'cracks', dur: fx.duration, space: 'ground', pos: [0, 0, 0.077 * scale], size,
        color: cracksToned ? 'primary' : 'bad', color2: 'secondary', color3: cracksToned ? 'accent' : 'gold',
        p: { ...p, layer: 3 },
      });
    }
    if (cork > 0) {
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.21;
        fx.sprites({
          name: 'flakes', at: (onset + 0.285 + i * 0.024) * fx.duration, sprite: 'shard',
          from: { shape: 'point', at: [x * scale, 0.18 * scale] }, depthOffset: (i - 2) * 0.09 * scale, count: 3 * cork * fx.intensity,
          dir: x < 0 ? 2.94 : 0.2, spread: 1.05, speed: [0.78 * scale, 1.35 * scale],
          gravity: 9.8 * scale, drag: 0.7, life: [0.32, 0.43], size: [0.045 * scale, 0.082 * scale],
          sizeOver: u => 1 - phase(u, 0.53, 1), aspect: [1.15, 1.57],
          color: fx.recoloured('flakes') ? ['primary', 'secondary'] : 'bad',
        });
      }
    }
    fx.sound('hit', { at: (onset + 0.07) * fx.duration, volume: 0.28, pitch: 1.58 });
    fx.sound('hit', { at: (onset + 0.21) * fx.duration, volume: 0.16, pitch: 1.86 });
  },
});
