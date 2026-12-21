import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { duneBands } from '../../shapes/dune-bands.ts';

type Params = 'width' | 'rows' | 'bend' | 'drift' | 'thickness' | 'lip' | 'ripple';

function draw(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const width = p.width * Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * Math.PI * 2;
  const travel = calm ? 0.08 : 1;
  const part = (name: string, cut: number, main: Role, other: Role, tone: number): void => {
    const tinted = fx.recoloured(name);
    fx.shape(duneBands, {
      name, space: 'ground', size: [width, width * 0.72], glow: 0,
      color: main, color2: other,
      p: {
        rows: 2 * Math.round((p.rows - 1) / 2) + 1, bend: p.bend, phase, drift: p.drift * travel,
        thickness: p.thickness, lip: p.lip, ripple: p.ripple, cut, tone: tinted ? 1 : tone, travel,
      },
      close: { size: keys([0, 1], [0.3, 0.83], [0.72, 0.12], [0.9, 0]) },
    });
  };
  part('lee', 0, 'secondary', fx.recoloured('lee') ? 'secondary' : 'primary', 0.44);
  const painted = fx.recoloured('slopes');
  part('slopes', 1, painted ? 'accent' : 'gold', painted ? 'primary' : 'secondary', 1);
  part('crests', 2, 'accent', fx.recoloured('crests') ? 'primary' : 'gold', 1);
  fx.sound('whoosh', { loop: true, pitch: 0.62, volume: 0.14 });
}

export default defineEffect({
  id: 'earth.dune-bands',
  title: 'Shifting dune bands',
  category: 'earth',
  use: 'Place on a patch of desert ground to show the wind shifting dark bands of sand beneath sunlit ridges.',
  find: {
    en: ['shifting dark dune bands', 'windblown sand ridges', 'moving desert shadows', 'rippling sand dunes'],
    zh: ['流动的暗色沙丘条纹', '风吹沙脊', '沙漠阴影', '沙丘波纹'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.75,
  extent: 3.6, extentMax: 5,
  kind: 'grains', objects: [],
  params: {
    width: { default: 3.6, min: 2.4, max: 5, about: 'Half-width of the dune field in world units.' },
    rows: { default: 5, min: 3, max: 9, about: 'Number of ridges, rounded to an odd count around the middle dune.' },
    bend: { default: 0.12, min: 0.045, max: 0.19, about: 'How far each ridge bows along the wind.' },
    drift: { default: 0.1, min: 0.025, max: 0.18, about: 'Sideways travel of a ridge during a gust as a fraction of the field width.' },
    thickness: { default: 0.9, min: 0.6, max: 1.08, about: 'Breadth of the slip faces relative to the gap between dunes.' },
    lip: { default: 0.075, min: 0.04, max: 0.14, about: 'Width of the glint along each crest.' },
    ripple: { default: 0.65, min: 0.12, max: 1, about: 'Contrast of the fine wind ripples on the slopes.' },
  },
  variants: {
    tide: {
      about: 'Turquoise, indigo and mint bands ripple through shallow water as the current shifts.',
      colors: ['#26cadd', '#203d91', '#afffe8'], speed: 1.6,
      params: { rows: 7, bend: 0.085, thickness: 1.05, ripple: 0.16, lip: 0.11, drift: 0.16 },
    },
    redDesert: {
      about: 'Three broad copper dunes roll slowly across a red desert.',
      colors: ['#ec813b', '#5c2137', '#ffcf76'], speed: 0.68,
      params: { rows: 3, bend: 0.18, drift: 0.06, thickness: 1.04 },
    },
    moonlight: {
      about: 'A field of narrow silver ridges crosses cool violet shadows on a still night.',
      colors: ['#8778ac', '#281c52', '#c8e6ff'], speed: 0.55,
      params: { rows: 9, thickness: 0.69, bend: 0.065, lip: 0.12, drift: 0.035 },
    },
    whiteStripe: {
      about: 'Stark white stripe marks run along the crests of warm golden sand dunes as they slowly shift.',
      speed: 0.68,
      params: { rows: 3, bend: 0.09, drift: 0.05, thickness: 1.04, ripple: 0.16, lip: 0.13 },
      parts: {
        lee: { colors: ['#7a5229'] },
        slopes: { colors: ['#e6b064', '#ffffff'] },
        crests: { colors: ['#ffffff', '#ffffff'] },
      },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
