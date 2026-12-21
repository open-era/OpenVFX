import { defineEffect, TAU } from '../../core/index.ts';
import { joinery, seamLight } from '../../shapes/drawer-seam-glow.ts';

export default defineEffect({
  id: 'light.drawer-seam-glow', category: 'light', title: 'Warm light leaking between drawers',
  use: 'Place at the centre of a chest of drawers to hint that something luminous is hidden inside.',
  find: {
    en: ['warm light leaking between drawers', 'dresser cracks glowing', 'light seeping through drawer gaps', 'lit cabinet seams'],
    zh: ['抽屉缝里透出暖光', '发光的抽屉柜', '柜子缝隙漏光'],
  },
  kind: 'rim', objects: ['woodwork', 'handles'], events: ['objective'],
  timing: 'loop', duration: 5, release: 0.6, extent: 2, extentMax: 2.6,
  params: {
    width: { default: 2, min: 1.15, max: 2.6, about: 'Half-width of the furniture and its surrounding glow.' },
    height: { default: 1.87, min: 1.35, max: 2.55, about: 'Half-height of the illuminated case.' },
    rows: { default: 4, min: 1, max: 5, about: 'Number of drawer fronts; one makes a single door with light on all four sides.' },
    gap: { default: 0.013, min: 0.005, max: 0.026, about: 'Half-thickness of the exposed sliver of light.' },
    spill: { default: 0.115, min: 0.055, max: 0.19, about: 'Reach of the light across the adjoining bevels.' },
    travel: { default: 0.32, min: 0.08, max: 0.58, about: 'Distance the brightest reflection wanders along each gap.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Number of gentle shifts of the light in five seconds.' },
    hardware: { default: 1, min: 0.7, max: 1.28, about: 'Size of the hanging pulls or door knob.' },
  },
  variants: {
    doorframe: { about: 'A thin rim of warm lamplight escapes around a closed panelled door.',
      params: { rows: 1, width: 1.22, height: 2.15, gap: 0.016, spill: 0.15 },
      colors: ['#ffad49', '#653545', '#ffd780', '#fff3c7'] },
    bedside: { about: 'Two broad drawers in a low nightstand let out a narrow thread of candlelight.',
      params: { rows: 2, width: 1.76, height: 1.37, gap: 0.008, spill: 0.08, hardware: 1.23 },
      colors: ['#ff8840', '#6c2d37', '#ffbd55', '#ffefb0'] },
    frost: { about: 'Five drawers of a tall specimen chest leak bright ice-blue light.',
      params: { rows: 5, width: 1.6, height: 2.2, gap: 0.021, travel: 0.52, cycles: 2 },
      colors: ['#56ceff', '#313976', '#80f3df', '#e5ffff'] },
    closedTill: { about: 'A thin green light traces the seam of a closed cash register drawer without covering its face.',
      params: { rows: 1, width: 2.18, height: 1.35, gap: 0.018, spill: 0.085, travel: 0.24 },
      colors: ['#27e89c', '#192835', '#7bffbe', '#edfff2'],
      parts: { woodwork: { off: true }, handles: { off: true },
        gaps: { stretch: [1, 0.42] }, spill: { stretch: [1, 0.42] } } },
    flatbread: { about: 'Thin amber warmth leaks between stacked layers of warm flatbread, with no cabinet or handles.',
      params: { rows: 3, width: 1.85, height: 1.5, gap: 0.0075, spill: 0.13, travel: 0.22 },
      parts: { woodwork: { off: true }, handles: { off: true } },
      colors: ['#ff9a2a', '#3d1e12', '#ffc45c', '#ffe9a8'] },
  },
  build(fx) {
    const { width, height, rows, gap, spill, travel, cycles, hardware } = fx.p as Record<
      'width' | 'height' | 'rows' | 'gap' | 'spill' | 'travel' | 'cycles' | 'hardware', number>;
    const scale = Math.sqrt(fx.intensity);
    const shared = {
      size: [width * scale, height * scale] as const,
      close: { size: (u: number) => Math.max(0, 1 - (u / 0.82) ** 2) ** 2 },
    };
    const count = Math.round(rows);
    const grain = fx.rand.range(0, 6);
    const phase = fx.rand.range(0, TAU);
    const sweep = (u: number) => phase + TAU * Math.round(cycles) * u;
    const light = { rows: count, gap, spill, travel: fx.reduced ? travel * 0.12 : travel, grain, phase: sweep };
    const soft = fx.look.edge > 0.2;
    const main = (name: string) => fx.recoloured(name) ? 'primary' as const : 'gold' as const;
    const trim = (name: string) => fx.recoloured(name) ? 'accent' as const : 'gold' as const;
    fx.shape(joinery, { ...shared, name: 'woodwork', color: 'secondary', color2: main('woodwork'), color3: 'accent',
      p: { rows: count, grain, hardware, metal: 0, stained: fx.recoloured('woodwork') ? 1 : 0 } });
    fx.shape(seamLight, { ...shared, name: 'spill', color: main('spill'), color2: 'secondary', color3: 'accent',
      glow: soft ? 0.64 : 0, p: { ...light, line: 0 } });
    fx.shape(seamLight, { ...shared, name: 'gaps', color: trim('gaps'), color2: fx.recoloured('gaps') ? 'core' : 'light', color3: 'primary',
      glow: soft ? 0.34 : 0, p: { ...light, line: 1 } });
    fx.shape(joinery, { ...shared, name: 'handles', color: 'secondary', color2: trim('handles'), color3: 'core',
      p: { rows: count, grain, hardware, metal: 1 } });
    fx.sound('chime', { volume: 0.1, pitch: 0.72 });
  },
});
