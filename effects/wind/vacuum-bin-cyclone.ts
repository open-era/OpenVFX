import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { vacuumCase } from '../../shapes/vacuum-bin-cyclone.ts';

type Controls = 'width' | 'hose' | 'filter' | 'throat' | 'pitch' | 'speed' | 'plume' | 'count' | 'grain';

function build(fx: Fx<Controls>) {
  const { width, hose, filter, throat, pitch, speed, plume, count, grain } = fx.p as Record<Controls, number>;
  const size = 2.2 * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.27, 1], [0.58, 0.36], [0.78, 0]) };
  const clear = { size: keys([0, 1], [0.27, 0]) };
  const casing = { span: width, hose, filter };
  const height = size * 0.865;
  // The casing shrinks around its centre on release, including the spacing between faces.
  let spacing = size;
  fx.sim({ name: 'motor', init: () => ({}), step() {},
    draw(_state, _pen, _t, io) { spacing = size * (io.stopped ? close.size(io.sinceStop / 0.65) : 1); },
  });
  const face = (z: number) => ({ facing: 'upright', pos: () => [0, height, spacing * z] as const } as const);
  const solid = { size, close, pos: [0, 0, height], fallback: 'none', emissive: 0.08, rim: 0.24 } as const;
  const depth = width * 1.18;
  // Each section has its own rounded shoulders; the printed details sit on the front face.
  const caseSection = (w: number, low: number, high: number, corner: number) => ({
    kind: 'extrude', depth, bevel: corner * 0.32,
    outline: [[-w + corner, low], [w - corner, low], [w, low + corner], [w, high - corner],
      [w - corner, high], [-w + corner, high], [-w, high - corner], [-w, low + corner]],
  } as const);
  fx.mesh({ ...solid, name: 'motor', geometry: caseSection(width + 0.04, 0.446, 0.75, 0.072),
    color: 'primary', color2: 'secondary', color3: 'accent' });
  fx.mesh({ ...solid, name: 'motor', geometry: caseSection(width + 0.067, -0.754, -0.51, 0.065),
    color: 'secondary', color2: 'primary', color3: 'accent' });
  const leg = -width - 0.347;
  const pipe: [number, number][] = [];
  for (const side of [1, -1]) {
    const outer = side === 1;
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * (outer ? i : 12 - i) / 12, r = 0.194 + side * hose;
      pipe.push([leg + 0.194 + r * Math.cos(a), 0.294 + r * Math.sin(a)]);
    }
    if (outer) pipe.push([leg - hose, 0.2], [leg + hose, 0.2]);
  }
  fx.mesh({ ...solid, name: 'hose', geometry: { kind: 'extrude', outline: pipe, depth: 2 * hose },
    color: 'secondary', color2: 'primary', color3: 'core' });
  fx.shape(vacuumCase, {
    ...face(hose), name: 'hose', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { ...casing, plane: 0 },
  });
  fx.mesh({ ...solid, name: 'chamber', color: 'primary', color2: 'secondary', color3: 'accent',
    geometry: { kind: 'lathe', segments: 16, profile: [[0.13 - filter * 0.24, 0.5 - 0.82 * filter], [0.14, 0.48]] } });
  fx.shape(vacuumCase, {
    ...face(-depth / 2), name: 'chamber', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...casing, plane: 1 },
  });
  fx.shape(vacuumCase, {
    ...face(0.14), name: 'chamber', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...casing, plane: 4 },
  });

  // Powder traces the centreline; loose lint wanders farther from each turn.
  const phase = fx.rand.next();
  const trips = Math.round(speed);
  const grains = Math.ceil(count * Math.sqrt(fx.intensity) * (fx.reduced ? 0.54 : 1));
  const reduced = fx.reduced;
  for (const lint of [false, true]) {
    const spread = size * (lint ? grain : plume * 0.16);
    const amount = lint ? grains : Math.ceil(64 * pitch);
    const colors = lint ? ['accent', 'primary', 'core'] as const : ['accent', 'primary', 'secondary'] as const;
    for (const [i, color] of colors.entries()) {
      fx.sprites({
        name: lint ? 'lint' : 'cyclone', sprite: lint ? 'disc' : 'puff',
        count: Math.floor((amount + i) / 3), at: 0.2, dur: fx.duration, life: fx.duration, emit: 0,
        from: { shape: 'disc', r: spread }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: spread } },
        size: lint ? size * grain * 1.2 : size * plume * 0.48, alphaOver: 1,
        color, glow: 0.08, close: clear, drag: 24,
        each(p) {
          const travel = reduced ? 0.009 * Math.sin(TAU * p.u) : trips * p.u;
          const t = (p.i + p.r[0]) / p.n - travel;
          const h = t - Math.floor(t);
          const spin = h * pitch + phase + 0.036 * Math.sin(15 * h + TAU * travel);
          const a = TAU * (0.5 - spin + (p.r[1] - 0.5) * (lint ? 0.72 : plume * 0.67));
          const r = size * (width - 0.06) * (throat + (1 - throat) * h * (1.55 - 0.55 * h))
            * (lint ? 0.56 + 0.44 * p.r[2] : 0.94);
          const z = Math.cos(a);
          const lean = size * 0.031 * Math.sin(TAU * (h + phase)) * Math.sin(h * Math.PI);
          p.x += r * Math.sin(a) + lean;
          p.y += height + size * (0.94 * h - 0.5);
          // Only the spherical launch has depth; keep the disc projection on its canvas.
          if (p.z !== 0) p.z += 0.76 * r * z;
          p.size *= (0.7 + 0.6 * p.r[3]) * Math.min(1, 14 * h, 18 * (1 - h));
          p.alpha *= 0.69 + 0.31 * z;
          p.aspect = 1 + 0.85 * Math.abs(z);
          p.rot = -0.32 * z;
        },
      });
    }
  }
  fx.shape(vacuumCase, {
    ...face(depth / 2), name: 'glass', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { ...casing, plane: 3 },
  });
  fx.shape(vacuumCase, {
    ...face(depth / 2 + 0.002), name: 'motor', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...casing, plane: 2 },
  });
  fx.sound('whoosh', { volume: 0.32, pitch: 0.9 });
  fx.sound('rain', { loop: true, volume: 0.27, pitch: 0.65 + trips*0.16 });
  fx.sound('sweep', { when: 'stop', volume: 0.19, pitch: 0.72 });
}

export default defineEffect({
  id: 'wind.vacuum-bin-cyclone', category: 'wind', title: 'Vacuum cleaner dust cyclone',
  use: 'Place at the wheels of a running bagless vacuum cleaner to show dust spiralling inside its clear bin.',
  find: {
    en: ['dust vortex inside vacuum cleaner', 'vacuum cleaner dust cyclone', 'lint spinning in a dust cup', 'bagless vacuum canister', 'cyclonic dust separator'],
    zh: ['吸尘器内的灰尘旋涡', '吸尘器集尘杯', '尘盒里的旋风', '旋风除尘器'],
  },
  events: ['absorb', 'ambient.dust'], kind: 'vortex', objects: ['hose', 'chamber', 'glass', 'motor'],
  timing: 'sustained', duration: 4, release: 0.65, center: [0, 1.903], extent: 2.2, elemental: true,
  params: {
    width: { default: 0.437, min: 0.32, max: 0.478, about: 'Half-width of the collector and the cyclone it holds.' },
    hose: { default: 0.062, min: 0.042, max: 0.09, about: 'Bore of the corrugated intake and wand.' },
    filter: { default: 0.28, min: 0.15, max: 0.42, about: 'Depth of the pleated separator under the motor.' },
    throat: { default: 0.29, min: 0.14, max: 0.58, about: 'Bottom radius as a fraction of the upper dust orbit.' },
    pitch: { default: 2.65, min: 1.55, max: 3.8, about: 'Number of windings between intake and bin floor.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole trips down the funnel per four-second cycle.' },
    plume: { default: 0.128, min: 0.07, max: 0.192, about: 'Thickness of the curling powder bands.' },
    count: { default: 48, min: 16, max: 80, about: 'Number of lint clumps carried through the spiral.' },
    grain: { default: 0.021, min: 0.012, max: 0.029, about: 'Size of individual specks inside the chamber.' },
  },
  variants: {
    fineDust: {
      about: 'A dense, fast sand-coloured cyclone for a bin filling with fine powder.',
      colors: ['#4eaec4', '#203553', '#dd9849', '#fff0bc'], params: { count: 80, grain: 0.014, speed: 3, pitch: 3.6, plume: 0.17 },
    },
    fluff: {
      about: 'Slow tufts of pale lint tumble around a broad plum collector.',
      colors: ['#bd70be', '#432665', '#f1b9a4', '#fff9e7'], params: { width: 0.47, grain: 0.029, count: 26, pitch: 1.7, speed: 1, throat: 0.58 },
    },
    compact: {
      about: 'A small narrow vacuum with a tight green spiral for a portable cleaner.',
      scale: 0.74, colors: ['#40c4a2', '#164462', '#bce642'], params: { width: 0.326, hose: 0.045, filter: 0.18, count: 34, throat: 0.17 },
    },
  },
  build, reduced: build,
});
