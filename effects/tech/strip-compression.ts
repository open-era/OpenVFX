import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { stripPress } from '../../shapes/tech-strip-compression.ts';

type Params = 'length' | 'thickness' | 'ribs' | 'depth' | 'span' | 'travel' | 'flatten';
const duration = 1.6;

function press(fx: Fx<Params>, calm: boolean) {
  const { length, thickness, ribs, depth, span, travel, flatten } = fx.p as Record<Params, number>;
  const progress = (u: number) => clamp01((u - 0.08) / travel);
  const front = (u: number) => (2 * progress(u) - 1) * (calm ? 0.18 : 0.99);
  const scale = Math.sqrt(fx.intensity);
  const life = fade(0.09, 0.19);
  const flat = fx.look.solid > 0;
  const loadAt = (u: number) => ease.smooth(clamp01(u / 0.14)) *
    (1 - (1 - flatten) * ease.smooth(clamp01((u - travel - 0.08) / 0.1)));
  const releaseAt = (u: number) => ease.smooth(clamp01((u - travel - 0.08) / 0.11));
  const body = {
    dur: duration,
    space: 'ground' as const,
    size: [length * scale * 1.22 / 1.76, thickness * scale * 1.22 / 1.1] as const,
    alpha: (u: number) => ease.smooth(life(u)),
  };
  const p = {
    span, front, ribs: Math.round(ribs), phase: fx.rand.next(),
    set: flatten, depth: depth * (calm ? 0.7 : 1),
    load: loadAt,
  };
  fx.shape(stripPress, {
    ...body, name: 'strip', pos: [0, 0, 0.015] as Vec3, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...p, layer: 0 },
  });
  fx.shape(stripPress, {
    ...body, name: 'ribs', pos: [0, 0, 0.032] as Vec3, color: 'secondary', color2: 'accent', color3: 'primary',
    p: { ...p, layer: 1 },
  });
  fx.shape(stripPress, {
    ...body, name: 'pressure', pos: [0, 0, 0.055] as Vec3, color: 'accent', color2: 'core', glow: 0.45,
    p: { ...p, layer: 2, release: releaseAt },
  });
  fx.ribbon({
    name: 'pressure', space: 'ground', dur: duration, segments: 18,
    path: (s, u): Vec3 => {
      const fxPos = front(u) * length * scale * 0.5;
      const halfY = thickness * scale * 0.52 * (1 - 0.45 * loadAt(u) * depth * (calm ? 0.7 : 1));
      const y = (s * 2 - 1) * halfY;
      const z = 0.06 + Math.sin(Math.PI * s) * (0.28 + 0.14 * thickness);
      return [fxPos, y, z];
    },
    width: (u) => (flat ? 0.075 : 0.095) * scale * (1 - releaseAt(u)) * ease.smooth(life(u)),
    taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s),
    color: ['accent', 'core', 'accent'],
    alpha: (u) => (flat ? (releaseAt(u) > 0.9 || life(u) < 0.08 ? 0 : 1) : 0.65 * (1 - releaseAt(u)) * ease.smooth(life(u))),
    glow: flat ? 0 : 0.55,
  });
  fx.sound('heavy', { at: 0.1, pitch: 1.3, volume: 0.38 });
  fx.sound('sweep', { at: 0.16, pitch: 0.8, volume: 0.46 });
  fx.sound('hit', { at: duration * (0.08 + travel), pitch: 0.74, volume: 0.28 });
}

export default defineEffect({
  id: 'tech.strip-compression',
  title: 'Compression wave along a strip',
  category: 'tech',
  use: 'Center on a ribbed strip to send a pinching pressure wave along its length to the right.',
  find: {
    en: ['compression wave along strip', 'traveling pinch', 'ribbed band squeeze', 'pressure pulse'],
    zh: ['带状压缩波', '条带挤压', '压力脉冲'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration,
  extent: 3.2,
  extentMax: 4.1,
  kind: 'deform',
  objects: ['strip', 'ribs'],
  params: {
    length: { default: 4.6, min: 3, max: 5.9, about: 'End to end length of the band.' },
    thickness: { default: 1.04, min: 0.65, max: 1.48, about: 'Full thickness before the load arrives.' },
    ribs: { default: 15, min: 7, max: 22, about: 'Number of ribs along the strip.' },
    depth: { default: 0.69, min: 0.34, max: 0.82, about: 'Fraction of the thickness squeezed away.' },
    span: { default: 0.42, min: 0.23, max: 0.72, about: 'Width of the pressure zone relative to the strip.' },
    travel: { default: 0.65, min: 0.42, max: 0.76, about: 'Fraction of the play taken to cross the strip.' },
    flatten: { default: 0.06, min: 0, max: 1, about: 'Permanent flattening behind the wave, 0 for full rebound.' },
  },
  variants: {
    metalPress: {
      about: 'A cold steel strip stays flattened behind a hot rolling pinch.',
      colors: ['#8299b5', '#273a55', '#d4f3ff', '#ffb43c'],
      params: { ribs: 9, thickness: 1.2, flatten: 1, depth: 0.73, span: 0.34 },
    },
    rubber: {
      about: 'A thick red rubber belt springs fully back after a broad squeeze.',
      colors: ['#e04147', '#67153b', '#ff9f65'],
      params: { thickness: 1.44, flatten: 0, span: 0.69, ribs: 8, travel: 0.76 },
    },
    quickPulse: {
      about: 'A quick tight pinch runs through a narrow gold ribbon.',
      colors: ['#ffb526', '#a94817', '#ffef99'],
      params: { thickness: 0.7, depth: 0.48, span: 0.24, ribs: 21, travel: 0.45 },
    },
    fencePulse: {
      about: 'A bright red pulse travels right along a narrow ribbed fence ribbon.',
      colors: ['#59313c', '#251723', '#ff0810', '#ff5542'],
      glow: 1.45,
      params: { length: 5.8, thickness: 0.65, depth: 0.34, span: 0.39, ribs: 7, travel: 0.69, flatten: 0 },
      parts: {
        strip: { stretch: [1, 0.78] },
        ribs: { stretch: [1, 2], opacity: 0.62 },
        pressure: { stretch: [1, 0.74], blend: 'add' },
      },
    },
    ribbonSheen: {
      about: 'A quick bright sheen sweeps cleanly along a flat satin ribbon.',
      colors: ['#c93b62', '#611630', '#f7b2c8', '#ffffff'],
      speed: 1.6,
      glow: 0.7,
      params: { length: 5.4, thickness: 0.65, depth: 0.34, span: 0.56, travel: 0.42, flatten: 0 },
      parts: {
        ribs: { off: true },
        pressure: { stretch: [1, 0.56], opacity: 0.9, blend: 'add' },
      },
    },
    slittedPaper: {
      about: 'A thin cream paper strip with fine slits ripples as a soft wave flexes it along its length.',
      colors: ['#efe4cc', '#7a684c', '#fffaf0', '#e8c98a'],
      params: { length: 5.7, thickness: 0.72, ribs: 22, depth: 0.55, span: 0.72, travel: 0.62, flatten: 0 },
      parts: {
        ribs: { opacity: 0.85 },
        pressure: { off: true },
      },
    },
  },
  build(fx) { press(fx, false); },
  reduced(fx) { press(fx, true); },
});
