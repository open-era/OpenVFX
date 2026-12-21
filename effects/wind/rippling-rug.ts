import { defineEffect, keys } from '../../core/index.ts';
import { ripplingRug } from '../../shapes/rippling-rug.ts';

function weave(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p as Record<'length' | 'depth' | 'waves' | 'border' | 'tassels' | 'fringe' | 'lift' | 'surge', number>;
  const strength = Math.sqrt(fx.intensity);
  const cloth = {
    size: p.length * strength,
    glow: 0,
    close: { size: keys([0, 1], [0.16, 0.96], [0.68, 0.17], [0.86, 0]) },
  };
  const fold = {
    depth: p.depth, waves: p.waves, trim: p.border, knots: Math.round(p.tassels), fringe: p.fringe,
    lift: p.lift * (calm ? 0.23 : 1), breeze: calm ? 0.55 : 1,
    phase: (u: number) => Math.PI * 2 * (calm ? u : 2*u + p.surge*Math.sin(2*Math.PI*u)),
  };
  // Stand the rug in space as a billowing curtain of upright panels. Each panel carries the
  // same woven drawing cut to its own slice of the weave (so the 2D projection is unchanged),
  // and its plane turns in depth along a polyline of gust folds, meeting its neighbours exactly.
  const S = cloth.size;
  const slices = 5;
  // Uneven slice edges keep the seams off every preview's pixel grid.
  const edges = [-1, -0.5718, -0.1984, 0.2182, 0.6040, 1];
  // Every panel turns by the same yaw angle, positive or negative along the fold wave, so the
  // pleats keep one curvature and the curtain stays centered and watertight in space.
  const yawAmp = 0.58 * (calm ? 0.72 : 1) * (0.85 + 0.15 * (p.lift - 0.055) / (0.18 - 0.055));
  const cs = Math.cos(yawAmp), sn = Math.sin(yawAmp);
  const spin = fx.rand.angle();
  const signs: number[] = [];
  for (let k = 0; k < slices; k += 1) {
    const gx = (edges[k]! + edges[k + 1]!) / 2;
    const anchor = Math.max(-1, Math.min(1, gx / 0.69));
    signs.push(Math.cos(Math.PI * p.waves * anchor + spin) >= 0 ? 1 : -1);
  }
  const pts: [number, number][] = [[-S * cs, 0]];
  for (let k = 0; k < slices; k += 1) {
    const last = pts[pts.length - 1]!;
    const w = edges[k + 1]! - edges[k]!;
    pts.push([last[0] + S * w * cs, last[1] + S * w * sn * signs[k]!]);
  }
  const zMid = (Math.min(...pts.map(q => q[1])) + Math.max(...pts.map(q => q[1]))) / 2;
  for (const q of pts) q[1] -= zMid;
  const panels = [] as { pos: [number, number, number]; facing: [number, number, number]; size: [number, number]; x0: number; x1: number; cut0: number; cut1: number }[];
  for (let k = 0; k < slices; k += 1) {
    const a = edges[k]!, b = edges[k + 1]!;
    const s = signs[k]!;
    const pz = pts[k]![1];
    // The slice's picture coordinate gx maps to world X = S*cs*gx; the quad is centered on the
    // picture origin so its 2D mapping is gx = x/S exactly, as the whole drawing was.
    const hg = Math.max(Math.abs(a), Math.abs(b)) / 0.9;
    const posZ = pz - S * sn * s * a;
    panels.push({ pos: [0, 0, posZ], facing: [-sn * s, 0, cs], size: [S * hg, S], x0: -hg, x1: hg, cut0: a, cut1: b });
  }
  const cut = (name: string, color: 'core' | 'secondary' | 'accent', color2: 'accent' | 'primary' | 'secondary', color3: 'accent' | 'core', layer: number) => {
    for (const f of panels) {
      fx.shape(ripplingRug, {
        ...cloth, name, color, color2, color3, pos: f.pos, facing: f.facing, size: f.size,
        p: { ...fold, layer, x0: f.x0, x1: f.x1, cut0: f.cut0, cut1: f.cut1 },
      });
    }
  };
  cut('fringe', 'core', 'accent', 'accent', 2);
  cut('weave', 'secondary', 'primary', 'accent', 0);
  cut('diamonds', 'accent', 'secondary', 'core', 1);
  fx.shape(ripplingRug, { ...cloth, name: 'gusts', color: 'secondary', color2: 'primary', color3: 'primary', pos: [0, 0, 0.3 * (S / 2.2)], facing: [0, 0, 1], p: { ...fold, layer: 3 } });
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true });
}

export default defineEffect({
  id: 'wind.rippling-rug',
  title: 'Rug rippling in the wind',
  category: 'wind',
  use: 'Place at the centre of a fringed rug to let gusts lift its weave in travelling folds.',
  find: {
    en: ['rug rippling from wind', 'windblown carpet', 'billowing woven rug', 'fluttering tassels', 'flying carpet'],
    zh: ['风吹地毯起伏', '飘动的地毯', '飞毯', '流苏随风摆动'],
  },
  kind: 'deform',
  objects: ['weave', 'diamonds', 'fringe'],
  events: ['weather.storm'],
  timing: 'loop', duration: 3, release: 0.5,
  extent: 2.2, extentMax: 2.9,
  params: {
    length: { default: 2.2, min: 1.55, max: 2.9, about: 'Half span of the rug and the breeze around it, in units.' },
    depth: { default: 0.34, min: 0.25, max: 0.41, about: 'Width across the weave as a share of the span.' },
    lift: { default: 0.13, min: 0.055, max: 0.18, about: 'How high the passing gust lifts the loose end.' },
    waves: { default: 1.55, min: 0.78, max: 2.35, about: 'Number of rolling folds from one end to the other.' },
    surge: { default: 0.08, min: 0.01, max: 0.21, about: 'How much the wind speeds up and eases off each cycle.' },
    border: { default: 0.105, min: 0.07, max: 0.14, about: 'Width of the double woven border.' },
    tassels: { default: 11, min: 6, max: 16, about: 'Number of knotted tassels on each end.' },
    fringe: { default: 0.105, min: 0.06, max: 0.145, about: 'Length of the free threads beyond each hem.' },
  },
  variants: {
    runner: { about: 'A narrow crimson runner with a low rolling wave for a draughty hall.', colors: ['#c54345', '#651b35', '#efb653', '#ffeabe'], params: { depth: 0.25, lift: 0.07, waves: 1.1, tassels: 7 }, speed: 0.72 },
    flyingCarpet: { about: 'A broad indigo carpet with gold knots and a deep billow for a flying mount.', colors: ['#7450cf', '#312060', '#ffb342', '#fff4bb'], params: { depth: 0.4, lift: 0.18, waves: 0.95, fringe: 0.14 }, speed: 1.24 },
    doormat: { about: 'A small plain mat with short, choppy ripples for a windy doorstep.', scale: 0.68, colors: ['#cf9862', '#713b2c', '#ffdc91'], parts: { diamonds: { off: true } }, params: { waves: 2.25, border: 0.075, fringe: 0.065, lift: 0.09 } },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});
