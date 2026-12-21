import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Params = 'radius' | 'tufts' | 'length' | 'bend' | 'height' | 'mouth' | 'cuttings' | 'turns';

function build(fx: Fx<Params>) {
  const { radius, tufts, length, bend, height, mouth, cuttings, turns } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const phase = fx.rand.angle();
  const gust = (u: number) => phase + TAU * u;
  const close = {
    size: keys([0, 1], [0.2, 0.92], [0.76, 0]),
    alpha: keys([0, 1], [0.45, 1], [0.76, 0]),
  };
  const count = Math.min(20, Math.round(tufts * k));
  const spin = Math.round(turns);
  const sway = (h: number, u: number) => h * (0.16 + (calm ? 0.03 : 0.21) * Math.sin(gust(u) - 4 * h));

  // Sample a continuous stroke in (right, height, away) coordinates. Its unit
  // depth vector projects upward in the flat view and along -Z in the world.
  const stroke = (spec: {
    name: string; segments: number; color: Role[]; width: number; sizeOver?: (u: number) => number;
    taper: (s: number) => number; path: (s: number, u: number) => [number, number, number];
  }) => {
    const bands = spec.color.length;
    for (const [i, color] of spec.color.entries()) {
      fx.sprites({
        name: spec.name, sprite: 'disc', count: Math.ceil(spec.segments / bands), life: fx.duration, close,
        from: { shape: 'point' }, drag: spec.name === 'grass' ? 18 : 8,
        flight: { from3d: { shape: 'sphere', at: [0, 0, -1], r: 0 } },
        size: spec.width * 0.5, sizeOver: spec.sizeOver ?? 1,
        color, alphaOver: 1, glow: 0.28,
        each(p) {
          const step = 1 / (p.n * bands);
          const s = i / bands + (p.i + 0.5) * step;
          const [x, y, away] = spec.path(s, p.u);
          const [x1, y1, away1] = spec.path(s + 0.5 * step, p.u);
          const dx = x1 - x, dy = y1 - y + 0.3 * (away1 - away);
          const reach = Math.hypot(dx, dy, (away1 - away) * 0.65);
          p.x += k * x;
          p.y += k * (y + (1 + p.z) * 0.3 * away);
          p.z *= k * away;
          p.size *= spec.taper(s);
          p.rot = Math.atan2(dy, dx);
          p.aspect = Math.max(1, 1.65 * k * reach / Math.max(0.01, p.size));
        },
      });
    }
  };

  // Each root stays put. A travelling gust flattens the tips along the ellipse,
  // with the outer leaves of a clump opening on either side of its longest blade.
  const roots = Array.from({ length: count }, (_, i) => (i + fx.rand.range(0.12, 0.88)) * TAU / count);
  const drawGrass = (front: boolean) => {
    for (const a of roots.filter(angle => (Math.sin(angle) < 0) === front)) {
      const r = radius * fx.rand.range(0.78, 1.03);
      const x = r * Math.cos(a);
      const away = r * Math.sin(a);
      const tall = length * fx.rand.range(0.78, 1.14);
      for (const leaf of [-1, 0, 1]) {
        const l = tall * (leaf === 0 ? 1 : fx.rand.range(0.54, 0.85));
        const fan = leaf * fx.rand.range(0.32, 0.53);
        stroke({
          name: 'grass', segments: leaf === 0 ? 12 : 8,
          color: leaf === 0 ? ['secondary', 'primary', 'accent'] : ['secondary', leaf < 0 ? 'accent' : 'primary'],
          width: k * (0.098 + 0.095 * l), taper: s => (1 - s) ** 0.85 * (0.92 + 1.3 * s),
          path(s, u) {
            const wave = Math.sin(2 * a - (calm ? 1 : spin) * gust(u) + s * 1.3);
            const lean = bend * (0.76 + (calm ? 0.04 : 0.29) * wave);
            const sweep = -Math.sin(a) - 0.43 * Math.cos(a);
            const drift = Math.cos(a) - 0.43 * Math.sin(a);
            return [x + l * s * (fan + sweep * lean * s),
              l * s * (1.2 - 0.56 * lean * s), away + l * s * s * drift * lean];
          },
        });
      }
    }
  };
  drawGrass(false);
  const drawVortex = () => {

    // The narrow toe opens into a stack of wind scoops, each with its own
    // travelling highlight. Keep the gaps open so grass shows through the air.
    for (let j = 0; j < 6; j++) {
      const level = j / 6;
      const offset = fx.rand.range(-0.32, 0.32);
      stroke({
        name: 'funnel', segments: 24 + 7 * j,
        color: j % 2 ? ['accent', 'primary', 'secondary'] : ['secondary', 'primary', 'core'],
        width: k * (0.12 + 0.15 * level) * mouth ** 0.5,
        taper: s => Math.sin(Math.PI * s) ** 0.7,
        path(s, u) {
          const t = gust(u) - j * 0.86;
          const h = level + s * 0.17 + (calm ? 0.005 : 0.028) * Math.sin(t);
          const r = mouth * (0.16 + 0.84 * h * h);
          const a = -4.24 + 4.98 * s + offset + (calm ? 0.06 : 0.53) * Math.sin(spin * t);
          return [sway(h, u) + r * Math.cos(a), 0.1 + height * h, r * Math.sin(a)];
        },
      });
    }

    // Two low currents thread the gap between the bent tips and the toe.
    for (const side of [0, Math.PI]) {
      stroke({
        name: 'inflow', segments: 72, color: ['secondary', 'accent', 'primary'],
        width: 0.12 * k, taper: s => Math.sin(Math.PI * s) ** 0.7,
        path(s, u) {
          const a = side + 3.65 * s + (calm ? 0.14 * Math.sin(gust(u)) : gust(u));
          const r = radius * (0.97 - 0.78 * s);
          return [r * Math.cos(a), 0.08 + 0.36 * s * s, r * Math.sin(a)];
        },
      });
    }

    // A clipping comes in from the sward, wraps the toe, then peels upward.
    const n = Math.round(cuttings * Math.min(1.35, k) * (calm ? 0.6 : 1));
    for (let i = 0; i < n; i++) {
      const start = (i + fx.rand.next()) / n;
      const azimuth = fx.rand.angle();
      const reach = fx.rand.range(0.7, 1.06);
      const rise = fx.rand.range(0.36, 0.77);
      const age = (u: number) => calm ? start : (u + start) % 1;
      stroke({
        name: 'cuttings', segments: 11,
        color: i % 2 ? ['primary', 'accent'] : ['accent', 'core'],
        width: k * 0.164, sizeOver: u => Math.sin(Math.PI * age(u)) ** 0.56,
        taper: s => (1 - s) * (0.72 + 2.8 * s),
        path(s, u) {
          const f = age(u);
          const a = azimuth + (calm ? 0.12 * Math.sin(gust(u)) : TAU * spin * f) + s * length * 0.94;
          const h = rise * f * (0.45 + 0.55 * f);
          const r = radius * reach * (1 - 0.77 * f) + 0.5 * mouth * h;
          return [sway(h, u) + r * Math.cos(a),
            0.25 + height * h + length * s * (0.62 - 0.4 * s), r * Math.sin(a)];
        },
      });
    }
  };
  drawVortex();
  drawGrass(true);
  fx.sound('whoosh', { loop: true, volume: 0.44, pitch: 0.72 });
}

export default defineEffect({
  id: 'wind.tornado-grass', title: 'Grass twisting around a tornado', category: 'wind',
  use: 'Place at the touchdown point of a twister to bend the turf and pull cut grass around its foot.',
  find: {
    en: ['grass twists around tornado base', 'twister lifting grass blades', 'grass swirling around funnel', 'whirlwind in a meadow'],
    zh: ['龙卷风底部草叶旋转', '旋风卷起草叶', '草丛随风打旋', '草地龙卷风'],
  },
  events: ['weather.storm'], timing: 'loop', duration: 3, release: 0.65,
  center: [0, 1.08], extent: 2.2, extentMax: 3.05, kind: 'vortex', objects: ['grass'], elemental: true,
  params: {
    radius: { default: 1.52, min: 1.1, max: 1.95, about: 'Radius of the grass around the touchdown point.' },
    tufts: { default: 15, min: 8, max: 20, about: 'Number of rooted grass clumps.' },
    length: { default: 0.78, min: 0.48, max: 1, about: 'Length of the tallest grass in each tuft.' },
    bend: { default: 1, min: 0.42, max: 1.37, about: 'How far the tips bow into the rotating wind.' },
    height: { default: 2.68, min: 1.95, max: 3.35, about: 'Height of the visible funnel above the grass.' },
    mouth: { default: 1.12, min: 0.71, max: 1.43, about: 'Radius of the open upper end of the funnel.' },
    cuttings: { default: 12, min: 5, max: 18, about: 'Number of loose blades in the updraft.' },
    turns: { default: 3, min: 2, max: 5, about: 'Whole revolutions of the cut grass per loop.' },
  },
  variants: {
    meadow: { about: 'Long green meadow grass curls around a slender pale funnel.',
      colors: ['#89cd4d', '#237058', '#e1f878'], parts: { funnel: { colors: ['#94cdd0', '#4b8398', '#daffed'] } },
      params: { length: 0.97, tufts: 19, mouth: 0.8, turns: 2 } },
    stubble: { about: 'A fast, low dust devil spins straw over cropped golden stubble.',
      colors: ['#edb23b', '#ae572f', '#fff398'], params: { length: 0.49, height: 1.96, cuttings: 17, turns: 4, radius: 1.22 } },
    gale: { about: 'A wide blue storm presses the grass nearly flat in a rushing spiral.',
      colors: ['#62dbde', '#4855af', '#efffef'], params: { radius: 1.9, bend: 1.36, mouth: 1.42, height: 3.2, turns: 5 } },
  },
  build, reduced: build,
});
