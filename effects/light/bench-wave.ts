import { defineEffect } from '../../core/index.ts';
import type { Fx, ShapeSpec, Vec3 } from '../../core/index.ts';
import { benchSlats, benchSolids } from '../../shapes/bench-wave.ts';

type Control = 'rows' | 'span' | 'gap' | 'breadth' | 'delay' | 'stagger' | 'rake';

/** Both builds share one scene: solid benches standing on the floor and the light wave sweeping their rows. */
function make(fx: Fx<Control>, calm: boolean): void {
  const p = fx.p as Record<Control, number>;
  const n = Math.round(p.rows);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const { span, gap, breadth, delay, stagger, rake } = p;
  const solids = benchSolids(span, rake);
  const reveal = (u: number): number => calm ? Math.min(1, u * 6, (1 - u) * 5) : u;
  for (let i = 0; i < n; i++) {
    const depth = i / (n - 1);
    const perspective = 0.82 + 0.18 * depth;
    const shift = (depth - 0.5) * stagger;
    const lag = depth * delay;
    const rowScale = k * perspective;
    const x = shift * k;
    const yOff = ((n - 1) / 2 - i) * gap * k;
    // The rows stand on the floor and recede in depth. A flat host foreshortens depth by half, so the row
    // whose projected centre lands on yOff stands at twice that distance from the middle of the seating.
    const away = 2 * yOff;
    // The row's frame (back board, legs and feet) and its deep seat plank are two solid parts, both standing
    // on the floor. The frame is the dark timber and the seat carries the bright accent of the painted boards.
    const frame = {
      name: 'benches', at: 0, dur: 1.96, pos: [x, away, 0] as Vec3, size: rowScale, variation: 0, rot: 0.12,
      color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const,
      rim: 0.5, emissive: 0, fallback: 'none' as const,
    };
    const seat = {
      name: 'benches', at: 0, dur: 1.96, pos: [x, away, 0] as Vec3, size: rowScale, variation: 0, rot: 0.12,
      color: 'accent' as const, color2: 'secondary' as const, color3: 'primary' as const,
      rim: 0.45, emissive: 0, fallback: 'none' as const,
    };
    fx.mesh({ ...frame, geometry: solids.frame });
    fx.mesh({ ...seat, geometry: solids.seat });
    // The passing reflection and its wash are laid on the timber: their flat centre registers with the solid's
    // silhouette (same UP stretch), and in space they stand upright on the row's depth at the bench's middle.
    const lightPos: Vec3 = [x, yOff + 0.71 * rowScale * solids.base, solids.center * rowScale];
    const front = (u: number): number => {
      const t = (u - 0.075 - lag) / (0.78 - delay);
      return calm ? 0.15 * Math.sin(3.14 * u + phase) : 2.46 * (t - 0.5) + 0.04 * Math.sin(phase + 5 * t);
    };
    const power = (u: number): number => calm ? Math.sin(Math.PI * u) ** 2 : Math.min(1, u * 6, (1 - u) * 6);
    const shutter = { reveal, rake, still: calm ? 1 : 0, lag };
    const band = { ...shutter, front, power, breadth: breadth * (calm ? 1.8 : 1) };
    const row: ShapeSpec = {
      at: 0, dur: 1.96, space: 'ground', facing: 'upright', pos: lightPos,
      size: [1.16 * span * rowScale, 0.71 * 1.24 * rowScale], color: 'primary',
    };
    fx.shape(benchSlats, { ...row, name: 'wash', color: 'primary', color2: 'accent', glow: 0.38, p: { ...band, layer: 1 } });
    fx.shape(benchSlats, { ...row, name: 'reflections', color: 'core', color2: 'primary', glow: 0.56, p: { ...band, layer: 2 } });
  }
  fx.sound('sweep', { at: 0.17, volume: 0.18, pitch: 0.86 });
}

export default defineEffect({
  id: 'light.bench-wave',
  title: 'Faint light wave across benches',
  category: 'light',
  use: 'Place at the centre of a seating area as a passing light catches the backs and lips of successive benches.',
  find: {
    en: ['faint light wave across benches', 'soft light sweeping over rows of seats', 'glimmer along pews', 'passing reflection on bench slats'],
    zh: ['微弱光波扫过长椅', '座椅间流动的微光', '长凳上的反光', '掠过教堂长椅的光'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.08, extent: 3.08, extentMax: 3.91,
  kind: 'sweep', objects: ['benches'],
  params: {
    rows: { default: 3, min: 2, max: 4, about: 'Number of parallel benches catching the wave.' },
    span: { default: 2.42, min: 1.74, max: 3, about: 'Half length of the closest row including the light spill.' },
    gap: { default: 1.34, min: 1.2, max: 1.72, about: 'Distance from one seat to the next.' },
    breadth: { default: 0.43, min: 0.22, max: 0.75, about: 'Width of the illuminated section on each slat.' },
    delay: { default: 0.17, min: 0.04, max: 0.32, about: 'Fraction of the sweep between the first and last row starting.' },
    stagger: { default: 0.54, min: -0.85, max: 0.85, about: 'Sideways offset of the front row from the rear one.' },
    rake: { default: 0.18, min: -0.24, max: 0.24, about: 'Slope of the seating across the view.' },
  },
  variants: {
    chapel: { about: 'A slow warm gleam along four long ranks of pews.', speed: 0.73, colors: ['#ffce77', '#805036', '#f4ac61'], params: { rows: 4, span: 2.94, delay: 0.29, stagger: 0.1 } },
    moonlit: { about: 'A cloud parts over a pair of short garden benches.', colors: ['#92d8ff', '#365095', '#ad9cff'], params: { rows: 2, span: 1.94, gap: 1.65, breadth: 0.73, rake: -0.18 } },
    aisle: { about: 'A quick narrow glint cuts diagonally through staggered seats.', speed: 1.35, params: { stagger: -0.84, breadth: 0.23, delay: 0.31, gap: 1.51, rake: -0.22 } },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
