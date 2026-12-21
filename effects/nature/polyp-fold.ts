import { defineEffect } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { polypColumn, polypMouth } from '../../shapes/polyp-fold.ts';

const duration = 2.4;
function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.polyp-fold',
  title: 'Glowing polyp swelling and folding',
  category: 'nature',
  use: 'Place at the centre of a single reef polyp to show it filling with light and folding its tentacles over its mouth.',
  find: {
    en: ['glowing polyp swelling and folding', 'bioluminescent coral polyp closing', 'anemone folding shut', 'luminous tentacles curl inward', 'inflating coral bud'],
    zh: ['发光珊瑚虫膨胀收拢', '珊瑚单体闭合', '海葵触手向内卷曲', '发光水螅收缩'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 2, extentMax: 2.6,
  kind: 'glow', objects: ['column', 'tentacles', 'mouth'], elemental: true,
  params: {
    radius: { default: 1.92, min: 1.35, max: 2.35, about: 'Overall size of the unfurled polyp in units.' },
    count: { default: 10, min: 7, max: 12, about: 'Number of tentacles around the oral disc.' },
    swell: { default: 0.22, min: 0.13, max: 0.27, about: 'Extra width the cup gains as it fills.' },
    reach: { default: 0.43, min: 0.29, max: 0.52, about: 'How far the tips reach beyond the open rim.' },
    thickness: { default: 0.092, min: 0.064, max: 0.126, about: 'Thickness of each arm and its luminous knob.' },
    foldAt: { default: 0.48, min: 0.36, max: 0.57, about: 'Fraction of the pulse before the tentacles turn inward.' },
    bloom: { default: 0.86, min: 0.5, max: 1, about: 'Spread of the light cast by the swelling mouth.' },
  },
  variants: {
    abyss: { about: 'Long cyan arms fold slowly around a violet deep-water cup.', colors: ['#0aafc1', '#39146f', '#64ffe7', '#e2ffff'], speed: 0.76, params: { count: 10, reach: 0.52, thickness: 0.074, bloom: 1 } },
    alarm: { about: 'A thick orange crown snaps shut at the first sign of danger.', colors: ['#ff723b', '#8b1644', '#ffba32', '#fff7a8'], speed: 1.45, params: { foldAt: 0.36, count: 8, thickness: 0.126, swell: 0.26 } },
    button: { about: 'A small, densely fringed button coral holds its mouth open for longer.', scale: 0.73, params: { count: 12, reach: 0.29, thickness: 0.069, foldAt: 0.57, bloom: 0.58 } },
  },
  build(fx) {
    const { radius, count, swell, reach, thickness, foldAt, bloom } = fx.p as Record<
      'radius' | 'count' | 'swell' | 'reach' | 'thickness' | 'foldAt' | 'bloom', number>;
    const n = Math.round(count);
    const phase = fx.rand.range(0, 2 * Math.PI);
    const k = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const size = (u: number) => k * (0.55 + 0.45 * smooth(u / 0.18)) * (1 - smooth((u - 0.775) / 0.165));
    const fill = (u: number) => smooth(u / 0.35);
    const seal = (u: number) => smooth((u - foldAt) / 0.24);
    const pressure = (u: number) => fill(u) * (1 - smooth((u - foldAt - 0.075) / 0.24));
    const rim = (u: number) => 0.18 + swell * (calm ? 0.7 : 1) * pressure(u) - 0.036 * seal(u);
    const level = (u: number) => -0.06 + (calm ? 0.12 : 0.19) * pressure(u) - 0.08 * seal(u);
    const centre = (u: number): [number, number] => [0, level(u) * size(u)];
    const luminous = (u: number) => 0.18 + 0.82 * pressure(u);
    fx.shape(glow, {
      name: 'aura', dur: duration, size: u => size(u) * bloom * (0.68 + 0.32 * luminous(u)),
      pos: centre, glow: 0.85, color: 'primary', color2: 'accent', alpha: u => 0.44 * luminous(u), p: { power: 1.7 },
    });

    // Draw the far half first. In profile the near arms hang over the lip
    // when open, then roll upwards to meet the far tips above the slit.
    for (let i = 0; i < n; i++) {
      if (i === Math.ceil(n / 2)) {
        fx.shape(polypColumn, {
          name: 'column', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { rim, level, pressure, ribs: n, phase },
        });
        fx.shape(polypMouth, {
          name: 'mouth', dur: duration, size: [u => 1.16 * rim(u) * size(u), u => 0.46 * rim(u) * size(u)],
          pos: centre, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.08,
          p: { open: u => 1 - seal(u), ribs: n, phase },
        });
      }
      const angle = (i + 0.5) * 2 * Math.PI / n + 0.12 * Math.sin(phase);
      const x = Math.cos(angle), z = Math.sin(angle);
      const length = reach * fx.rand.range(0.84, 1.03);
      const curl = fx.rand.range(-0.072, 0.072);
      const delay = 0.045 * (1 - z) + fx.rand.range(-0.014, 0.014);
      const girth = thickness * fx.rand.range(0.9, 1.08);
      const path = (s: number, u: number): [number, number] => {
        const closing = smooth((u - foldAt - delay) / 0.185);
        const fan = (calm ? 0.68 : 1) * (0.24 + 0.76 * fill(u)) * (1 - closing);
        const bow = Math.sin(s * Math.PI);
        const root = 0.86 * rim(u);
        const radial = root * (1 - 0.91 * closing * s * s) + length * fan * s + (0.035 + 0.04 * closing) * bow;
        const wave = curl + (calm ? 0 : 0.039 * Math.sin(8 * u + phase + 3 * angle));
        const lift = s * (0.18 + 0.12 * fan + 0.055 * closing) + bow * (0.095 + wave);
        const drape = Math.max(0, -z) * fan * s * (0.21 + 0.13 * s);
        const height = level(u) + z * (0.38 * radial + 0.19 * fan * s) + lift - drape;
        return [size(u) * (x * radial - z * (wave * s + 0.055 * bow) * (1 - closing)), size(u) * height];
      };
      // Roll a bead into the end of each band, keeping it tangent to the arm
      // as it turns over. The final colour stop lights that bead from within.
      fx.ribbon({
        name: 'tentacles', dur: duration, path, segments: 40,
        width: u => girth * size(u) * (0.86 + 0.26 * pressure(u)),
        alpha: u => smooth((0.94 - u) / 0.064),
        taper: s => {
          const tip = (s - 0.925) / 0.075;
          const bead = 1.07 * Math.sqrt(Math.max(0, 1 - tip * tip));
          return Math.max(bead, (1.22 - 0.77 * s) * (1 - smooth((s - 0.88) / 0.1)));
        },
        color: ['secondary', 'primary', 'primary', 'primary', 'primary', 'primary', 'accent', 'core'], glow: 0.18,
      });
    }
    fx.sound('portal', { pitch: 1.34, volume: 0.13 });
    fx.sound('pop', { at: duration * (foldAt + 0.17), pitch: 0.72, volume: 0.26 });
  },
});
