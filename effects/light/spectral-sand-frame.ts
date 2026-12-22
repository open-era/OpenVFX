import { clamp01, defineEffect, keys, type Fx, type Vec3 } from '../../core/index.ts';
import { mirageBorder, sandBank } from '../../shapes/spectral-sand-frame.ts';

type Controls = 'width' | 'height' | 'gap' | 'gauge' | 'shimmer' | 'beats' | 'grains' | 'bank';

function apparition(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { width, height, gap, gauge, shimmer, beats, grains, bank } = fx.p as Record<Controls, number>;
    const dur = fx.duration;
    const seed = fx.rand.range(0, 6.28);
    const k = Math.sqrt(fx.intensity);
    const wobble = shimmer * (calm ? 0.07 : 1);
    const phase = (u: number) => seed + u * (calm ? 1.5 : beats * 4.7);
    const power = (u: number) => {
      const t = u * 6.283 * beats + seed;
      const dip = (0.5 + 0.5 * Math.cos(t + 0.48 * Math.sin(t * 0.61))) ** 3;
      return 1 - Math.min(0.86, 0.7 * wobble) * dip;
    };
    const hover = (u: number) => gap + wobble * 0.045 * Math.sin(phase(u) * 0.47);
    const span = keys([0, 0], [0.06, 0], [0.19, 1], [0.74, 1], [0.86, 0], [1, 0]);
    const rise = keys([0, 0], [0.05, 0], [0.24, 1], [0.73, 1], [0.89, 0], [1, 0]);
    const mound = keys([0, 0], [0.11, 1], [0.78, 1], [0.96, 0], [1, 0]);
    const sandTint = fx.recoloured('sand') ? 'primary' : 'gold';
    const worldFacing: Vec3 = [0, 0, 1];
    fx.shape(sandBank, {
      name: 'sand', dur, facing: worldFacing, pos: [0, 0, 0], size: [u => bank * mound(u), u => 0.36 * mound(u)],
      color: sandTint, color2: 'secondary', color3: 'accent', glow: 0,
      p: { drift: u => phase(u) * 0.29, seed },
    });
    fx.sprites({
      name: 'grains', sprite: 'shard', count: grains * fx.intensity, emit: dur * 0.69,
      from: { shape: 'line', from: [-0.69 * bank, 0.05], to: [0.69 * bank, 0.05] },
      depthOffset: (p) => (p.r[0] - 0.5) * 0.72 * bank + (p.r[1] - 0.5) * 0.22 * p.u,
      dir: 1.32, spread: 0.85, speed: calm ? [0.65, 1.1] : [0.95, 2.3], gravity: calm ? 3 : 4.2,
      life: [0.29, 0.57], size: [0.028, 0.055], spin: [-4, 4], sizeOver: keys([0, 0], [0.2, 1], [0.61, 0.81], [1, 0]),
      color: [fx.recoloured('grains') ? 'primary' : 'gold', 'accent', 'primary'], glow: 0.23,
    });

    // The bottom rail hangs above the crest even as the top unravels back into it.
    fx.shape(mirageBorder, {
      name: 'frame', dur, facing: worldFacing, pos: (u): Vec3 => [0, hover(u) + height * 0.76 * span(u), 0],
      size: [u => width * span(u), u => height * span(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.46,
      alpha: u => fx.look.solid > 0 ? 1 : 0.38 + 0.62 * power(u),
      p: { phase, shimmer: wobble, power, gauge: gauge * k, reach: rise },
    });
    // A second image peels away at the two sides when the frame loses light.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'echoes', dur, segments: 32, head: rise, alpha: span,
        path: (s, u): Vec3 => {
          const a = phase(u) - 9 * s + side;
          const split = 0.12 + wobble * (0.05 * Math.cos(a) + 0.16 * (1 - power(u)));
          const z = side * (0.24 + 0.22 * wobble * (1 - power(u))) * (0.55 + 0.45 * Math.sin(a));
          return [side * width * span(u) * (0.76 + split), hover(u) + height * span(u) * 1.52 * s, z];
        },
        taper: s => Math.sin(Math.PI * s) ** 0.65,
        width: u => gauge * k * span(u) * (0.46 + 0.58 * (1 - power(u))),
        color: ['secondary', 'accent', 'primary'], glow: 0.37,
      });
    }
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'crests', dur, segments: 12, alpha: span,
        path: (s, u): Vec3 => {
          const along = s * 4;
          const x = along < 1 ? along : along < 3 ? 2 - along : along - 4;
          const y = 1 - Math.abs(2 - along);
          const z = 0.14 * span(u) + 0.05 * (1 - Math.abs(x)) * side * span(u);
          return [x * 0.145 * width * span(u), hover(u) + ((side + 1) * 0.76 + y * 0.119) * height * span(u), z];
        },
        taper: () => 1, width: u => gauge * k * 0.7 * span(u) * (side < 0 ? 1 : clamp01((rise(u) - 0.87) * 8)),
        color: ['accent', 'core', 'accent'], glow: 0.32,
      });
    }
    fx.sound('whoosh', { at: 0.12, pitch: 1.36, volume: 0.27 });
    fx.sound('whoosh', { at: dur * 0.74, pitch: 0.69, volume: 0.17 });
  };
}

export default defineEffect({
  id: 'light.spectral-sand-frame', title: 'Spectral frame above sand', category: 'light',
  use: 'Place at the foot of a dune where a hollow frame of wavering light appears briefly above the sand.',
  find: {
    en: ['flickering spectral frame above sand', 'ghostly rectangle hovering over a dune', 'desert mirage doorway', 'shimmering phantom window', 'sand apparition'],
    zh: ['沙地上方闪烁的幽灵边框', '沙丘上的幻影之门', '沙漠海市蜃楼', '悬空发光窗框'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.6, center: [0, 1.16], extent: 1.72, extentMax: 2.23,
  kind: 'rim', objects: ['sand'], elemental: true,
  params: {
    width: { default: 1.05, min: 0.69, max: 1.43, about: 'Half-width of the shimmering image including its outer echoes.' },
    height: { default: 1.22, min: 0.78, max: 1.52, about: 'Vertical reach of the frame above its lower rail.' },
    gap: { default: 0.54, min: 0.36, max: 0.79, about: 'Height of the lower rail above the sand.' },
    gauge: { default: 0.092, min: 0.055, max: 0.135, about: 'Thickness of the luminous rails and diamond crests.' },
    shimmer: { default: 0.94, min: 0.22, max: 1.32, about: 'Strength of the refraction and the dips in light.' },
    beats: { default: 4.5, min: 1.5, max: 6, about: 'Number of flickers over the life of the apparition.' },
    grains: { default: 68, min: 18, max: 128, about: 'Number of sand grains stirred by the apparition.' },
    bank: { default: 1.49, min: 1.06, max: 1.86, about: 'Half-width of the sand bank below the image.' },
  },
  variants: {
    moonGate: { about: 'A tall silver doorway hovers high and almost still in the night air.',
      colors: ['#7adfff', '#5367b8', '#c9fff3'], params: { width: 0.74, height: 1.47, gap: 0.74, shimmer: 0.3, grains: 24 } },
    heatHaze: { about: 'A low and wide copper window ripples in a gust of hot sand.',
      colors: ['#ffb958', '#b44845', '#ffeb98'], params: { width: 1.39, height: 0.84, gap: 0.4, shimmer: 1.3, grains: 122, bank: 1.83 } },
    lostRelic: { about: 'A small heavy jade frame pulses slowly without its secondary image.',
      colors: ['#65f5ba', '#226984', '#e7f884'], params: { gauge: 0.132, width: 0.8, height: 0.87, beats: 2, bank: 1.14 }, parts: { echoes: { off: true } } },
    carvingPreview: { about: 'A crisp pale-blue ghost outline hovers high over a warm wooden blank, like a preview of the cut.',
      colors: ['#bfe9ff', '#5f8bd6', '#ffffff'], params: { width: 0.95, height: 1.24, gap: 0.78, gauge: 0.074, shimmer: 0.28, beats: 2, grains: 22, bank: 1.62 },
      parts: { sand: { colors: ['#8f6a46', '#5c3f28', '#bd9a70'] }, grains: { colors: ['#b08a63', '#7a5838', '#dbc09a'] } } },
  },
  build: apparition(false), reduced: apparition(true),
});
