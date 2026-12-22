import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { burst } from '../../shapes/basic.ts';
import { flexingStratum } from '../../shapes/flexing-stratum.ts';

function build(fx: Fx) {
  const { span, layers, spacing, bend, waves, travel, frost, glint } = fx.p as
    Record<'span' | 'layers' | 'spacing' | 'bend' | 'waves' | 'travel' | 'frost' | 'glint', number>;
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(layers);
  const calm = fx.reduced;
  const start = fx.rand.range(-1.2, 1.2);
  const freq = Math.PI * waves;
  const smooth = (t: number) => {
    const f = Math.max(0, Math.min(1, t));
    return f * f * (3 - 2 * f);
  };

  // The lower plates trail the top one by a fraction of a crest. Compress
  // the gaps on the rising side without letting adjacent plates cross.
  for (let i = 0; i < count; i++) {
    const row = (count - 1) / 2 - i;
    const at = 0.032 * i;
    const dur = fx.duration - at - 0.04 * (count - i - 1);
    const grain = fx.rand.range(0.8, 9.2);
    const reach = fx.rand.range(0.84, 0.94) - 0.024 * Math.abs(row);
    const depth = spacing * fx.rand.range(0.33, 0.39);
    const grow = (u: number) => smooth(u / 0.17) * smooth((0.97 - u) / 0.23);
    const height = (u: number) => k * grow(u);
    const width = (u: number) => span * k * Math.sqrt(grow(u));
    const phase = (u: number) => start - row * 0.10 + travel * (calm ? 0.55 : 6.283) * (at + dur * u) / fx.duration;
    const flex = (u: number) => bend * (calm ? 0.52 : 1) * (0.24 + 0.76 * smooth(u / 0.32) * smooth((1 - u) / 0.37));
    const centre = (u: number) => row * spacing * k * Math.sqrt(grow(u));
    // Step the stacked shelves back-to-front in Z (top plate behind, bottom plate forward) to match painter's order in 3D.
    const z = -row * 0.26 * k;
    const pos = (u: number): [number, number, number] => [0, centre(u), z];
    const rimePos = (u: number): [number, number, number] => [0, centre(u), z + 0.025 * k];
    const p = { phase, waves: freq, bend: flex, depth, span: reach, grain, frost };
    fx.shape(flexingStratum, {
      name: 'plates', at, dur, size: [width, height], pos, facing: 'upright', p,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    });
    fx.shape(flexingStratum, {
      name: 'rime', at, dur, size: [width, height], pos: rimePos, facing: 'upright', p: { ...p, lip: i === 0 ? 1.65 : 0.56 },
      color: 'core', color2: 'accent', glow: 0.42,
    });

    // A short star catches on a fixed facet when the bend reaches it.
    const x = fx.rand.range(-0.69, 0.69);
    const peak = 0.27 + i * 0.38 / (count - 1) + fx.rand.range(-0.04, 0.04);
    const lip = depth * (1 - 0.26 * x * x + 0.10 * Math.cos(x * 8 + grain));
    fx.shape(burst, {
      name: 'glints', at, dur, facing: 'camera', pos: u => {
        const a = x * freq - phase(u);
        const lift = flex(u) * (Math.sin(a) + 0.16 * Math.sin(2 * a - 0.7)) * (1 - 0.38 * x * x);
        return [x * width(u), centre(u) + (lift + lip) * height(u), z + 0.06 * k];
      },
      size: u => glint * height(u) * smooth(1 - Math.abs(u - peak) / (calm ? 0.22 : 0.135)),
      color: 'core', color2: 'primary', glow: 0.72, rot: 0.12 * row,
      p: { spikes: 4, sharp: 2.1, inner: 0.23, jitter: 0, radius: 0.96 },
    });
  }
  fx.sound('sweep', { volume: 0.38, pitch: 0.74 });
  fx.sound('sparkle', { at: 0.49, volume: 0.32, pitch: 1.24 });
}

export default defineEffect({
  id: 'ice.flexing-strata', category: 'ice', title: 'Frozen layers bending like waves',
  use: 'Centre on a frozen ledge as a spell sends a rolling bend through stacked sheets of ice.',
  find: {
    en: ['frozen layers bending like waves', 'ice sheets flexing', 'undulating glacier strata', 'rippling ice shelf', 'buckling frost layers'],
    zh: ['冰层像波浪一样弯曲', '冰层起伏', '冰川波动', '层叠冰浪', '冰面弯曲'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.1, elemental: true,
  kind: 'deform', objects: [], extent: 2.55, extentMax: 3.35,
  params: {
    span: { default: 2.5, min: 1.8, max: 3.3, about: 'Half span of the frozen shelf in units.' },
    layers: { default: 4, min: 3, max: 6, about: 'Number of stacked ice plates.' },
    spacing: { default: 0.43, min: 0.32, max: 0.56, about: 'Distance between the centres of neighbouring sheets.' },
    bend: { default: 0.52, min: 0.22, max: 0.65, about: 'Height of a crest above the resting plate.' },
    waves: { default: 1.55, min: 0.85, max: 2.35, about: 'Number of undulations across the shelf.' },
    travel: { default: 1.15, min: 0.5, max: 1.8, about: 'How many wavelengths the bend travels during the spell.' },
    frost: { default: 0.38, min: 0.2, max: 0.72, about: 'Thickness of the frosted lip relative to a half plate.' },
    glint: { default: 0.29, min: 0.15, max: 0.42, about: 'Radius of a glint on a raised facet.' },
  },
  variants: {
    glacier: { about: 'Six broad strata roll slowly under a deep glacier.', speed: 0.72, params: { layers: 6, span: 3.2, waves: 0.96, travel: 0.7 } },
    tremor: { about: 'A tight ripple races along three thin sheets.', speed: 1.25, params: { layers: 3, waves: 2.3, travel: 1.75, spacing: 0.34 } },
    snowcap: { about: 'Thick white rims and larger glints mark a low snow-covered shelf.', params: { frost: 0.7, glint: 0.35, bend: 0.26, spacing: 0.52 } },
  },
  build, reduced: build,
});
