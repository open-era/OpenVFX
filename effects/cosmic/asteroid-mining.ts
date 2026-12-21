import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Role, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { boreHole, oreNugget } from '../../shapes/cosmic-bore.ts';

// One measured cycle: each step of the bore lights in turn, outermost first, and cools while the next lights.
// 2 s is a whole number of frames at both 12 fps (pixel) and 15 fps (toon), so the stepped themes loop exactly.
const PERIOD = 2;
const RELEASE = 0.5;
// The nugget's outline reaches this share of its radius at the left, where the beam enters (see oreNugget).
const FACE = 0.863;
// How far the lumpy outline reaches below the rock's centre, in radii: the solid rock rests on the floor.
const REST = 1.104;
// Where the beam starts, to the left of the nugget.
const SOURCE = -3.3;
const TAU = Math.PI * 2;

// The rock's lumpy outline in shape units (before the mesh's size multiplies it), matching oreNugget's GLSL edge:
// r(a) = rad * (1 + 0.12 sin(3a + 1.3) + 0.07 sin(5a + 2) + 0.05 sin(8a + 1)). Local [right, away, up].
const RAD = 0.74;
function outline(scale: number, turn: number, n: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + turn;
    const r = RAD * scale * (1 + 0.12 * Math.sin(3 * a + 1.3) + 0.07 * Math.sin(5 * a + 2) + 0.05 * Math.sin(8 * a + 1));
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}
// The nugget is a real solid in space: a thick extruded lumpy rock, two smaller lobes proud of its faces for depth
// from the side, and ore flecks cut into its front face. Everything is centred at the batch origin.
const ROCK_DEPTH = 1.0;
const ROCK = { kind: 'extrude' as const, outline: outline(1, 0, 48), depth: ROCK_DEPTH, bevel: 0.16 };
const LOBE_FRONT = { kind: 'extrude' as const, outline: outline(0.6, 1.1, 28), depth: 0.66, bevel: 0.13 };
const LOBE_BACK = { kind: 'extrude' as const, outline: outline(0.56, 2.3, 24), depth: 0.6, bevel: 0.12 };
function discOutline(r: number, n: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}
const FLECK_OUTLINE: Vec2[] = [[0.055, 0.01], [0.02, 0.05], [-0.035, 0.045], [-0.055, 0], [-0.03, -0.045], [0.025, -0.04]];
const FLECK = { kind: 'extrude' as const, depth: 0.16, bevel: 0.012, outline: FLECK_OUTLINE };
// A thin melted plate on the front face around the bore, in the accent role: the heated face of the rock.
const HEAT = { kind: 'extrude' as const, outline: discOutline(0.19, 20), depth: 0.045, bevel: 0.014 };
// Ore flecks on the rock's front face, in rock radii [right, up].
const FLECKS: Vec2[] = [[0.36, 0.3], [0.6, -0.08], [0.13, -0.44], [-0.15, 0.46], [0.32, -0.32]];

type Param = 'beam' | 'melt' | 'grains' | 'fan' | 'size' | 'rings' | 'reach';

export default defineEffect<Param>({
  id: 'cosmic.asteroid-mining',
  title: 'Tight bore',
  category: 'cosmic',
  kind: 'spray',
  objects: ['nugget'],
  use: 'A mining beam boring into an ore nugget: a thin hot beam, a neat hole whose steps light one after another and molten grains thrown back in a fan. Place it at the foot of the nugget; stop it when the bore is done.',
  find: {
    en: ['mining laser', 'bore', 'drill beam', 'asteroid mining', 'ore nugget', 'laser drill', 'molten grains', 'space mining', 'melting rock'],
    zh: ['采矿激光', '钻孔', '小行星采矿', '矿石', '激光钻', '熔融颗粒', '太空采矿'],
  },
  events: ['ambient.dust', 'fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.4,
  // The nugget stands on the origin and the beam comes from the left, so the square sits a little left and up.
  center: [-1.05, REST],
  // The widest beam, the largest nugget and the farthest, widest fan of grains.
  extentMax: 3.3,
  params: {
    beam: { default: 0.13, min: 0.05, max: 0.4, about: 'Width of the beam, in units: 0.05 a needle of light, 0.4 a thick shaft.' },
    melt: { default: 1, min: 0.2, max: 2, about: 'How brightly the melted face glows: the light round the hole, the heat in the rock and the glow of the grains.' },
    grains: { default: 28, min: 4, max: 70, about: 'Molten grains thrown from the hole each second.' },
    fan: { default: 2, min: 0.8, max: 3, about: 'How wide the fan of grains opens, in radians: 0.8 a narrow jet, 3 nearly every way out of the hole.' },
    size: { default: 1, min: 0.7, max: 1.6, about: 'Size of the ore nugget, and of the hole bored into it.' },
    rings: { default: 4, min: 2, max: 6, about: 'How many measured steps the hole has; each lights in turn. Rounded to a whole number.' },
    reach: { default: 1, min: 0.5, max: 1.8, about: 'How fast and far the grains fly.' },
  },
  variants: {
    plasma: {
      about: 'A violet plasma cutter: a wide beam and a deep glow, with a fan of cool grains.',
      colors: ['#a64dff', '#5a1fb0', '#ff7ad9', '#f2e0ff'], params: { beam: 0.28, melt: 1.6, fan: 2.4 },
    },
    deep: {
      about: 'A deep survey bore on a huge nugget: six slow steps and a narrow, heavy jet of grains.',
      params: { size: 1.5, rings: 6, fan: 1.1, grains: 18, reach: 0.7 }, scale: 0.9,
    },
    needle: {
      about: 'A fine laser needle on a small chip: a thread of beam, few steps and a tiny shower of grains.',
      params: { beam: 0.05, size: 0.75, rings: 2, grains: 10, melt: 0.6, reach: 1.3 },
    },
    smelt: {
      about: 'A white-hot smelter: a glaring melt and a thick spray of grains thrown every way.',
      colors: ['#ff8a1f', '#a32800', '#ffd23c', '#fff6c8'], params: { melt: 2, grains: 60, fan: 3, reach: 1.5 },
    },
    quiet: {
      about: 'Only the beam, the nugget and the hole: no grains and no glow.',
      parts: { grains: { off: true }, dust: { off: true }, melt: { off: true } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const Rn = fx.p.size;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const melt = fx.p.melt;
    const rings = Math.round(fx.p.rings);
    const reach = fx.p.reach;

    // The nugget: a quad this much bigger than its radius, and where its face meets the beam.
    const NQ = Rn / 0.74;
    // The rock rests on the floor: its centre is one REST radius above the effect origin.
    const H = REST * Rn;
    // The bore sits on the rock's front face, turned a little toward the beam; the beam slants to meet it in space.
    const holeX = -0.48 * Rn;
    const zFront = 0.5 * ROCK_DEPTH * NQ;
    const holeZ = zFront + 0.095 * Rn;
    const emitterZ = 0.3 * Rn;
    const bore: Vec2 = [holeX, H];
    const mouth = 0.3 * Rn;
    // The bore's quad: its mouth is a share (0.5) of the quad's half-size.
    const BQ = 2 * mouth;
    const shut = { size: (e: number) => 1 - ease.in(e) };
    // Standing parts shrink over the release; their colours are roles, so a game's colours reach them all.
    const hot: Role = fx.look.backdrop === 'light' ? 'primary' : 'core';
    // The nugget trembles a little under the beam: a whole number of shakes per period, so the loop joins.
    const tremble = (u: number): Vec2 => [0.012 * Math.sin(TAU * 11 * u), 0.012 * Math.sin(TAU * 13 * u + 1)];
    const rockTurn = (u: number) => 0.02 * Math.sin(TAU * 11 * u);
    const rockTilt = (u: number) => 0.014 * Math.sin(TAU * 13 * u + 1);

    // The rock: a thick solid with its exact lumpy outline, real through-thickness, bevel and shaded faces. In flat
    // hosts the old ore drawing stands in for its silhouette, so 2D keeps the flecks and the heated face.
    const rockColours = { color: 'secondary', color2: 'accent', color3: 'accent', rim: 0.45, emissive: 0.12, variation: 0 } as const;
    fx.mesh({
      name: 'nugget', geometry: ROCK, size: NQ, pos: [0, 0, H], rot: rockTurn, tilt: rockTilt, close: shut,
      ...rockColours,
      fallback: {
        shape: oreNugget,
        spec: {
          name: 'nugget', size: NQ, pos: (u) => { const t = tremble(u); return [t[0], H + t[1]]; },
          color: 'secondary', color2: 'accent', color3: 'accent', close: shut,
          p: { rad: 0.74, spotX: holeX / NQ, spotY: 0, heat: clamp01(0.25 + 0.35 * melt), fleck: Math.max(0.014, 0.012 * chunk) },
        },
      },
    });
    // Two smaller lobes, one proud of the front face and one of the back, break the slab's outline in depth.
    fx.mesh({
      name: 'nugget', geometry: LOBE_FRONT, size: NQ, pos: [0.24 * Rn, -0.42 * Rn, H - 0.05 * Rn],
      rot: rockTurn, tilt: rockTilt, close: shut, ...rockColours, rim: 0.38, fallback: 'none',
    });
    fx.mesh({
      name: 'nugget', geometry: LOBE_BACK, size: NQ, pos: [-0.08 * Rn, 0.4 * Rn, H + 0.1 * Rn],
      rot: rockTurn, tilt: rockTilt, close: shut, ...rockColours, rim: 0.38, fallback: 'none',
    });
    // Ore flecks set into the front face, in the accent role as before.
    for (const [fx_, fy] of FLECKS) {
      fx.mesh({
        name: 'nugget', geometry: FLECK, size: NQ, pos: [fx_ * Rn, -0.62 * Rn, H + fy * Rn],
        rot: rockTurn, tilt: rockTilt, close: shut,
        color: 'accent', color2: 'primary', color3: 'accent', rim: 0.2, emissive: 0.25, variation: 0, fallback: 'none',
      });
    }
    // The heated face round the bore: a thin melting plate proud of the front face, accent as oreNugget's hot patch.
    fx.mesh({
      name: 'nugget', geometry: HEAT, size: NQ, pos: [holeX, -0.505 * NQ, H],
      rot: rockTurn, tilt: rockTilt, close: shut,
      color: 'accent', color2: 'accent', color3: 'accent', rim: 0.28, emissive: 0.22, variation: 0, fallback: 'none',
    });

    // Heat spreading over the rock round the hole, for themes with soft light.
    if (!flat) {
      fx.shape(glow, {
        name: 'melt', pos: [holeX + 0.06 * Rn, H, holeZ + 0.03 * Rn], size: 1.5 * Rn, color: 'primary', color2: 'accent',
        glow: 1, close: shut, alpha: (u) => clamp01(0.24 * melt * (0.85 + 0.15 * Math.sin(TAU * 4 * u))), p: { power: 1.7 },
      });
    }

    // The hole lies on the rock's front face, its normal leaning a little left toward the beam.
    fx.shape(boreHole, {
      name: 'hole', pos: [holeX, H, holeZ], facing: [-0.16, 0, 0.987], size: BQ, color: hot, color2: 'accent',
      color3: 'secondary', close: shut,
      p: { mouth: 0.5, squash: 0.55, rings, melt, line: Math.max(0.02, 0.016 * chunk) },
    });

    // The beam: a thin shaft from its emitter to the bottom of the hole, hot where it lands, slanting in depth.
    const half = fx.p.beam * Math.sqrt(chunk);
    fx.ribbon({
      name: 'beam', segments: 12, color: ['primary', 'core'], glow: 1, taper: () => 1,
      width: (u) => half * (1 + 0.08 * Math.sin(TAU * 8 * u)),
      path: (s) => {
        const x = SOURCE + (bore[0] + 0.05 * Rn - SOURCE) * s;
        return [x, H, emitterZ + (holeZ - emitterZ) * s];
      },
      close: { size: shut.size, alpha: (e) => 1 - ease.in(e) },
    });
    // Where the beam leaves its emitter: a soft light, or in flat themes a solid disc.
    fx.shape(flat ? disc : glow, {
      name: 'beam', pos: [SOURCE + 0.15, H, emitterZ], size: 0.35 + 0.8 * half, color: 'primary', color2: hot,
      glow: 1, alpha: flat ? 1 : 0.8, close: shut,
      p: flat ? { radius: 0.6, bloom: 0 } : { power: 1.4 },
    });

    // Molten grains thrown back from the hole in a fan, falling as they go, fanned out in depth too.
    fx.sprites({
      name: 'grains', sprite: 'spark', rate: fx.p.grains * n, life: [0.3, 0.5],
      from: { shape: 'disc', r: 0.05, at: [holeX - 0.05 * Rn, H] },
      flight: { from3d: { shape: 'sphere', at: [holeX - 0.05 * Rn, H, holeZ + 0.02 * Rn], r: 0.05 }, tilt: 0, dragZ: 1.1, flowZ: 0.12 },
      dir: Math.PI, spread: fx.p.fan, speed: [2.2 * reach, 5 * reach], gravity: 4, drag: 1.1,
      size: [0.05, 0.09], aspect: [1.8, 3.5], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: [hot, 'primary', 'accent', 'accent'], glow: clamp01(0.45 + 0.4 * melt), close: { size: keys([0, 1], [0.4, 0]) },
    });
    // Cooler rock dust drifting off the face, lifting away in depth as well.
    fx.sprites({
      name: 'dust', sprite: 'puff', rate: 0.22 * fx.p.grains * n, life: [0.6, 1],
      from: { shape: 'disc', r: 0.1, at: [holeX - 0.05 * Rn, H] },
      flight: { from3d: { shape: 'sphere', at: [holeX - 0.05 * Rn, H, holeZ + 0.02 * Rn], r: 0.1 }, tilt: 0, dragZ: 1.4, flowZ: 0.08 },
      dir: Math.PI, spread: Math.min(3, fx.p.fan + 0.4), speed: [0.4, 1.1 * reach], gravity: -0.2, drag: 1.4,
      size: [0.1, 0.18], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]), alphaOver: pix ? undefined : fade(0.1, 0.5), color: ['secondary', 'accent'], glow: 0.1,
      close: { size: keys([0, 1], [0.4, 0]) },
    });

    fx.light({ name: 'melt', pos: bore, color: 'primary', intensity: (u) => 0.6 + 0.3 * melt * (0.5 + 0.5 * Math.sin(TAU * 4 * u)), radius: 3 * Rn + 1 });
    fx.sound('charge', { loop: true, volume: 0.35 });
  },
});
