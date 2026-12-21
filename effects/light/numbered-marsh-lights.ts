import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { MARSH, marshScene } from '../../shapes/numbered-marsh-lights.ts';

const duration = 4.4;
const { waterY, t0, inDur, outStagger, outDur, poolDepth } = MARSH;

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function paint(fx: Builder, calm: number) {
  const { count, spacing, arch, hover, size, digit, glow, sweep, hold, reeds, motes, start } = fx.p as Record<
    'count' | 'spacing' | 'arch' | 'hover' | 'size' | 'digit' | 'glow' | 'sweep' | 'hold' | 'reeds' | 'motes' | 'start',
    number
  >;
  const n = Math.round(count);
  const nr = Math.round(reeds);
  const nm = Math.round(motes);
  const st = Math.round(start);
  const seed = fx.rand.range(0, 1);

  const halfRow = ((n - 1) / 2) * spacing;
  const haloR = size * (1.25 + 0.7 * glow);
  const hinge = Math.max(
    halfRow + size * 1.1 + 0.25 + 0.62,
    halfRow + haloR + 0.12,
    halfRow + size * 1.32 * (1.3 + 0.25 * glow) + 0.12,
    halfRow + size * 1.5 + 0.55 + 0.05,
    waterY + hover + arch + 0.72 * size + 0.1 + digit + 0.1,
    -waterY + poolDepth + 0.2,
  );
  const span = hinge + 0.05;

  const shared = { count: n, spacing, arch, hover, size, glow, sweep, hold, reeds: nr, seed, calm };
  const tEnd = t0 + sweep + hold + outStagger + outDur;
  const common = { dur: duration, size: span, alpha: (u: number) => clamp01((tEnd - u * duration) / 0.12) };
  fx.shape(marshScene, {
    ...common, name: 'pool', color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.45,
    p: { ...shared, layer: 0 },
  });
  fx.shape(marshScene, {
    ...common, name: 'reeds', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...shared, layer: 1 },
  });
  fx.shape(marshScene, {
    ...common, name: 'wisps', color: 'secondary', color2: 'primary', color3: 'core', glow: 0.85,
    p: { ...shared, layer: 2 },
  });

  for (let i = 0; i < n; i += 1) {
    const f = i / (n - 1);
    const x = (i - (n - 1) / 2) * spacing;
    const wy = waterY + hover + arch * (1 - (2 * f - 1) ** 2);
    const tIn = t0 + f * sweep;
    const tOut = t0 + sweep + hold + (1 - f) * outStagger;
    const label = String((i + st) % 10);
    const numY = wy + 0.72 * size + 0.1 + digit * 0.5;

    fx.text({
      name: 'numbers', text: label, dur: duration, color: 'core',
      pos: (u) => {
        const t = u * duration;
        const rise = 1 - ease.outCubic(clamp01((t - tIn) / inDur));
        return [x, numY + 0.1 * rise];
      },
      size: (u) => {
        const t = u * duration;
        if (t <= tIn || t >= tOut + outDur) return 0;
        const xIn = clamp01((t - tIn) / inDur);
        const inK = ease.outCubic(xIn);
        const pop = calm ? 1 : 1 + 0.22 * Math.sin(Math.PI * xIn) * (1 - xIn);
        let outK = 1;
        if (t > tOut) {
          const e = clamp01((t - tOut) / outDur);
          outK = 1 - e * e * (3 - 2 * e);
        }
        return digit * inK * pop * outK;
      },
    });

    if (nm > 0) {
      fx.sprites({
        name: 'motes', at: tIn + 0.02, emit: 0.12, count: Math.max(1, Math.round(nm * fx.intensity)),
        from: { shape: 'point', at: [x, wy + 0.15] }, sprite: 'spark',
        life: [0.7, 1.25], dir: Math.PI / 2, spread: 1.3, speed: [0.25, 0.9],
        gravity: -0.5, drag: 1.7,
        ...(calm ? {} : { wobble: { amp: 0.1, freq: 2.2 } }),
        size: [0.055, 0.1], aspect: [1.1, 1.7], sizeOver: (u) => 1 - u * u,
        color: ['core', 'accent', 'primary'], alphaOver: (u) => 1 - u * u, glow: 0.85,
      });
    }
    fx.sound('sparkle', { at: tIn, pitch: 0.78 + 0.3 * f, volume: 0.18 });
  }
  fx.sound('chime', { at: t0 + sweep + hold + 0.1, pitch: 0.9, volume: 0.14 });
}

export default defineEffect({
  id: 'light.numbered-marsh-lights',
  title: 'Numbered marsh lights sequence',
  category: 'light',
  use: 'Place over a marshy pool when a numbered row of wisps should light up one by one in order.',
  find: {
    en: ['numbered marsh lights sequence', 'numbered wisps lighting in order', 'marsh lantern row counting up',
      'swamp lights ignite one by one', 'sequential floating lights over reeds'],
    zh: ['编号沼泽灯火依次亮起', '沼泽鬼火按顺序点亮', '带数字的湿地灯火', '芦苇间的编号灯火序列'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration,
  extent: 4.4,
  extentMax: 5.9,
  kind: 'lamprow',
  objects: ['pool', 'reeds'],
  elemental: true,
  needs: ['text'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of numbered marsh lights along the row.' },
    spacing: { default: 1.3, min: 1.0, max: 1.5, about: 'Distance between neighbouring lights.' },
    size: { default: 0.72, min: 0.45, max: 0.9, about: 'Half-height of each floating wisp.' },
    hover: { default: 0.95, min: 0.65, max: 1.25, about: 'Height of the wisp row above the water line.' },
    arch: { default: 0.34, min: 0, max: 0.75, about: 'Rise of the middle lights above the ends.' },
    digit: { default: 0.8, min: 0.5, max: 1.0, about: 'Height of the numeral above each light.' },
    glow: { default: 1, min: 0.55, max: 1.4, about: 'Reach of the soft light around each wisp.' },
    sweep: { default: 1.7, min: 1, max: 1.95, about: 'Seconds from the first ignition to the last.' },
    hold: { default: 1.25, min: 0.65, max: 1.45, about: 'Seconds the whole row stays lit.' },
    reeds: { default: 7, min: 2, max: 8, about: 'Reed stems growing along the bank.' },
    motes: { default: 6, min: 2, max: 12, about: 'Fireflies lifted from each light as it ignites.' },
    start: { default: 1, min: 1, max: 9, about: 'First numeral in the sequence, wrapping after nine.' },
  },
  variants: {
    bog: {
      about: 'Four big murky green lights close together in thick reeds, igniting slowly.',
      colors: ['#7dff6b', '#1f5a45', '#e9ffb0'],
      params: { count: 4, spacing: 1.4, size: 0.86, arch: 0.2, sweep: 1.85, hold: 1.3, reeds: 8, motes: 10 },
      speed: 0.85,
    },
    chase: {
      about: 'Six small orange lights race along a high arch in a quick chase.',
      colors: ['#ff8a3c', '#5b1e4d', '#ffe08a'],
      params: { count: 6, spacing: 1.05, size: 0.5, arch: 0.62, sweep: 1.05, hold: 0.95, reeds: 3, motes: 4 },
      speed: 1.25,
    },
    skyRow: {
      about: 'Wisps and big numerals alone over a high arc, with no pool, reeds or fireflies.',
      colors: ['#6ad4ff', '#2b3c94', '#fff0a6'],
      params: { count: 5, spacing: 1.45, size: 0.6, hover: 1.05, arch: 0.7, digit: 1.0, sweep: 1.35, hold: 1.4, motes: 2 },
      parts: { pool: { off: true }, reeds: { off: true }, motes: { off: true } },
    },
  },
  build(fx) { paint(fx, 0); },
  reduced(fx) { paint(fx, 1); },
});
