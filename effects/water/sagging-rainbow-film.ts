import { defineEffect, ease } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { filmBead, hangingFilm } from '../../shapes/sagging-rainbow-film.ts';

type Controls = 'span' | 'sag' | 'bow' | 'bands' | 'drain' | 'rim' | 'beads' | 'beadSize' | 'pool' | 'clarity';
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

// The membrane hangs in space as a sheet pinned along its upper edge at the supports (y = 0, z = 0) and swinging
// its sagging belly forward toward the viewer. 2D hosts ignore z and facing, so the flat drawing stays identical.
const LEAN = 0.32;
const RIM_LEAD = 0.012;
const SHEEN_LEAD = 0.024;
const BEAD_LEAD = 0.03;

function sheet(motion: number): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { span, sag, bow, bands, drain, rim, beads, beadSize, pool, clarity } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 2 * Math.PI);
    const life = 2.52;
    const open = (u: number) => ease.outCubic(clamp(u / 0.15)) * (1 - smooth((u - 0.77) / 0.22));
    const reach = (u: number) => span * k * open(u);
    const depth = (u: number) => sag * k * open(u) * (1 - motion * (0.78 * (1 - smooth(u / drain))
      + 0.07 * Math.sin(16 * u) * Math.exp(-2 * u) + 0.22 * smooth((u - 0.72) / 0.17)));
    const belly = (u: number) => pool * (1 - motion * 0.76 * (1 - smooth(u / drain)));
    const point = (x: number, u: number, along: number): [number, number] => {
      const bottom = 1 - belly(u) * (1 - Math.exp(-13 * x * x)) + 0.25 * x * x;
      return [reach(u) * x, -depth(u) * (1 - x * x) * (bow + (bottom - bow) * along)];
    };
    // Height of the membrane's face at a given y: the leaning plane through the pinned top edge.
    const face = (y: number, lead = 0): number => -LEAN * y + lead;
    const faceNormal: Vec3 = [0, LEAN, 1];
    fx.shape(hangingFilm, {
      name: 'film', dur: life, pos: u => [0, -0.5 * depth(u), face(-0.5 * depth(u))],
      facing: faceNormal, size: [u => reach(u) / 0.9, u => depth(u) * 0.62],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
      p: { bow, pool: belly, bands, phase, drift: u => motion * u * 4.4 + phase,
        spectrum: fx.recoloured('film') ? 0 : 1, opacity: clarity },
    });
    for (const edge of [0, 1]) {
      fx.ribbon({
        name: 'meniscus', dur: life, segments: 64,
        path: (s, u): Vec3 => {
          const [x, y] = point(2 * s - 1, u, edge);
          return [x, y, face(y, RIM_LEAD)];
        },
        width: u => rim * k * open(u) * (edge ? 1.2 : 0.7), taper: s => 0.54 + 0.55 * Math.sin(Math.PI * s),
        color: edge ? ['primary', 'secondary', 'accent', 'primary', 'secondary'] : ['accent', 'primary', 'core', 'primary'], glow: 0.24,
      });
    }
    // Broken specular arcs follow the moving surface, not the particles in the air.
    for (const [start, end, level, weight] of [[-0.83, -0.43, 0.72, 1.6], [-0.39, -0.27, 0.77, 0.93],
      [0.23, 0.86, 0.91, 0.86], [-0.6, 0.33, 0.084, 0.7]] as const) {
      fx.ribbon({
        name: 'reflections', dur: life, segments: 24,
        path: (s, u): Vec3 => {
          const [x, y] = point(start + s * (end - start) + 0.065 * motion * Math.sin(7 * u + phase + start), u, level);
          return [x, y, face(y, SHEEN_LEAD + 0.065 * Math.sin(Math.PI * s) * open(u))];
        },
        width: u => rim * weight * k * open(u), taper: s => Math.sin(Math.PI * s),
        color: ['primary', 'core', 'core', 'accent'], glow: 0.56,
      });
    }
    const count = Math.min(9, Math.max(1, Math.round(beads * k)));
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? -1 : 1;
      const source = i === 0 ? 0 : side * (0.34 + 0.6 * (Math.ceil(i / 2) - fx.rand.range(0.15, 0.7)) / Math.ceil((count - 1) / 2));
      const t = fx.rand.range(0.06, 0.32);
      const r = beadSize * k * (i === 0 ? 1 : fx.rand.range(0.32, 0.68));
      const radius = (u: number) => r * open(u) * smooth((u - t) / 0.22);
      const travel = 0.64 - 0.24 * (count - 1) / (count + 2);
      const base = (u: number) => point(source * (1 - travel * motion * smooth((u - t) / 0.68)), u, 1);
      const place = (u: number): Vec3 => {
        const [bx, by] = base(u);
        const y = by - radius(u) * 0.22;
        return [bx, y, face(y, BEAD_LEAD + radius(u) * 0.35)];
      };
      fx.shape(filmBead, {
        name: 'beads', dur: life, pos: place,
        size: [u => 1.25 * radius(u), u => radius(u) * (i === 0 ? 1.7 : 1.25)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.18,
      });
    }
    fx.sound('chime', { at: 0.09, volume: 0.35 });
    fx.sound('pop', { at: 2.1, volume: 0.25 });
  };
}

export default defineEffect({
  id: 'water.sagging-rainbow-film', category: 'water', title: 'Sagging rainbow water film',
  use: 'Place midway between two wet supports as a thin iridescent membrane stretches under its pooled water and draws shut.',
  find: {
    en: ['rainbow water film sagging', 'drooping soap membrane', 'iridescent liquid sheet', 'water tension bowing between two points'],
    zh: ['彩虹水膜下垂', '虹彩肥皂膜', '水膜下坠', '表面张力水珠'],
  },
  events: ['shield.break'], timing: 'once', duration: 2.6, extent: 2.2, extentMax: 2.9, center: [0, -0.8],
  kind: 'liquid', objects: [],
  params: {
    span: { default: 1.85, min: 1.18, max: 2.48, about: 'Distance from the midpoint to either anchor.' },
    sag: { default: 1.84, min: 0.92, max: 2.52, about: 'Depth of the lowest part of the membrane.' },
    bow: { default: 0.18, min: 0.06, max: 0.46, about: 'Share of the sag followed by the upper edge.' },
    bands: { default: 1.34, min: 0.65, max: 2.4, about: 'Number of interference fringes across the film.' },
    drain: { default: 0.59, min: 0.32, max: 0.76, about: 'Fraction of the play until the sheet reaches its deepest sag.' },
    rim: { default: 0.072, min: 0.045, max: 0.115, about: 'Thickness of the wet edges and reflected streaks.' },
    beads: { default: 5, min: 2, max: 9, about: 'Number of water beads sliding along the lower edge.' },
    beadSize: { default: 0.15, min: 0.09, max: 0.23, about: 'Radius of the largest hanging pearl of water.' },
    pool: { default: 0.16, min: 0.04, max: 0.32, about: 'Depth gathered into the central pocket.' },
    clarity: { default: 0.72, min: 0.4, max: 1, about: 'Strength of the rainbow reflections against the translucent water.' },
  },
  variants: {
    taut: { about: 'A wide shallow sheet held tight between distant supports.', params: { span: 2.44, sag: 1.02, pool: 0.05, beads: 2, bands: 0.8 } },
    heavy: { about: 'A narrow pouch with a large hanging drop just before it gives way.', params: { span: 1.36, sag: 2.43, pool: 0.29, beadSize: 0.22, beads: 7, drain: 0.73 } },
    opal: { about: 'Slow pearl and rose reflections drift down a milky film.', colors: ['#5be4de', '#8e65db', '#ffb0bd'], speed: 0.76, params: { bands: 2.14, rim: 0.105, clarity: 0.95, bow: 0.38 } },
  },
  build: sheet(1), reduced: sheet(0.16),
});
