import { defineEffect } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { clamp01 } from '../../core/curve.ts';
import { skateDeck, skateInlay, skateWheel } from '../../shapes/rolling-board-stripe.ts';

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** The same kick curve the deck and inlay shaders use, in their unit-coordinate space. */
function kickAt(x: number): number {
  const t = Math.max(0, (Math.abs(x) - 0.64) / 0.31);
  return t * t * 0.30;
}

/**
 * Closed side silhouette of the deck in effect units (right, up), matching the drawn grip shape's outline:
 * a rounded, kicked stadium with p_depth half-thickness and a thin ply edge below its centre line.
 */
function deckOutline(length: number, halfHeight: number, depth: number): Vec2[] {
  const xMax = 0.79 + depth / 2.65;
  const xs: number[] = [0, 0.18, 0.36, 0.52, 0.64, 0.70, 0.75, 0.79];
  const cap = 8;
  for (let k = 1; k <= cap; k++) xs.push(0.79 + (k / cap) * (depth / 2.65));
  const reach = (x: number): number => {
    const ax = Math.abs(x);
    if (ax <= 0.79) return depth;
    const u = ((ax - 0.79) * 2.65) / depth;
    return depth * Math.sqrt(Math.max(0, 1 - u * u));
  };
  const top = (x: number): number => kickAt(x) + reach(x);
  const bottom = (x: number): number => kickAt(x) - 0.16 - reach(x);
  const axis = [...xs.slice().reverse().map((x) => -x), ...xs.slice(1)];
  const pts: Vec2[] = [];
  for (const x of axis) pts.push([x * length, top(x) * halfHeight]);
  for (const x of axis.slice().reverse()) pts.push([x * length, bottom(x) * halfHeight]);
  return pts;
}

/** A wheel's side outline in effect units, centred on its truck position in the deck's own frame. */
function wheelOutline(a: number, axle: number, radius: number, n = 14): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    pts.push([a + Math.cos(ang) * radius, -axle + Math.sin(ang) * radius]);
  }
  return pts;
}

export default defineEffect({
  id: 'vehicle.rolling-board-stripe',
  title: 'Brightening stripe on a rolling board',
  category: 'vehicle',
  use: 'Play at the centre of a skateboard as it picks up speed and its deck stripe lights from tail to nose.',
  find: {
    en: ['brightening stripe on rolling board', 'skateboard boost', 'longboard light strip', 'glowing deck stripe', 'skateboard acceleration'],
    zh: ['滑板加速', '滑行中逐渐亮起的灯带', '滑板发光条纹', '长板灯带'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.5, extent: 2.05, extentMax: 2.65, center: [0, 0.74],
  kind: 'pathpulse', objects: ['deck', 'wheels'],
  params: {
    length: { default: 1.48, min: 1.12, max: 1.8, about: 'Half-length of the deck and its stripe.' },
    depth: { default: 0.4, min: 0.32, max: 0.49, about: 'Visible depth of the grip surface.' },
    wheel: { default: 0.205, min: 0.15, max: 0.26, about: 'Radius of the two visible wheels.' },
    travel: { default: 1.18, min: 0, max: 1.8, about: 'Distance rolled; 0 keeps the stripe centred on game art.' },
    band: { default: 0.14, min: 0.08, max: 0.2, about: 'Thickness of the illuminated centre stripe.' },
    charge: { default: 0.54, min: 0.27, max: 0.7, about: 'Fraction of the play spent lighting the strip.' },
    lines: { default: 3, min: 1, max: 5, about: 'Number of short road streaks passing under the board.' },
  },
  variants: {
    cruiser: { about: 'A long deck with big wheels builds up a wide, steady light.', speed: 0.8,
      params: { length: 1.78, wheel: 0.25, band: 0.19, charge: 0.69, lines: 1 } },
    sprint: { about: 'A compact board fires a narrow stripe in a quick dash.', speed: 1.4, hue: 85,
      params: { length: 1.18, travel: 1.78, charge: 0.28, band: 0.09, lines: 5 } },
    inlay: { about: 'Only the racing stripe lights up, ready to overlay a moving deck.',
      objects: false, parts: { streaks: { off: true } }, params: { travel: 0, band: 0.2 } },
  },
  build(fx) {
    const { length, depth, wheel, travel, band, charge, lines } = fx.p as
      Record<'length' | 'depth' | 'wheel' | 'travel' | 'band' | 'charge' | 'lines', number>;
    const roll = travel * (fx.reduced ? 0.14 : 1);
    const phase = fx.rand.angle();
    const tilt = fx.rand.range(0.09, 0.17);
    const halfHeight = length / 2.65;
    const axle = (depth + 0.17) * halfHeight + wheel * 0.59;
    // Solid proportions. The board rolls on the floor: the lowest tyre touches y = 0, so the deck centre rides at h.
    const tyre = wheel * 0.89;
    const deckW = 0.4 * length;
    const tyreW = wheel * 0.62;
    const track = deckW * 0.35;
    const h = length * 0.63 * Math.sin(tilt) + axle * Math.cos(tilt) + tyre;
    const size = (u: number) => smooth(u / 0.13) * smooth((0.98 - u) / 0.19);
    const x = (u: number) => roll * (u * (0.52 + 0.48 * u) - 0.44);
    const point = (u: number, a: number, b: number): [number, number] => [
      x(u) + size(u) * (a * Math.cos(tilt) - b * Math.sin(tilt)),
      h + size(u) * (a * Math.sin(tilt) + b * Math.cos(tilt)),
    ];
    const power = (u: number) => smooth((u - 0.08) / (charge * 0.8)) * smooth((0.94 - u) / 0.15);
    const ribbonFade = (u: number) => smooth((0.92 - u) / 0.13);
    // Solid deck and wheels: extruded planks and tyres with real width along the depth axis.
    fx.mesh({
      name: 'deck',
      geometry: { kind: 'extrude', outline: deckOutline(length, halfHeight, depth), depth: deckW, bevel: 0.012 },
      pos: [0, 0, h], radius: (u) => x(u), tilt: -tilt, variation: 0,
      size: (u) => size(u),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.36, emissive: 0.06,
      fallback: 'none',
    });
    for (const sign of [-1, 1]) {
      for (const side of [-1, 1]) { // -1 is the near side, toward the viewer
        const near = side < 0;
        fx.mesh({
          name: 'wheels',
          geometry: { kind: 'extrude', outline: wheelOutline(sign * length * 0.63, axle, tyre), depth: tyreW, bevel: tyre * 0.14 },
          pos: [0, side * track, h], radius: (u) => x(u), tilt: -tilt, variation: 0,
          size: (u) => size(u),
          color: near ? 'accent' : 'secondary', color2: near ? 'secondary' : 'primary', color3: near ? 'core' : 'accent',
          rim: near ? 0.5 : 0.36, emissive: near ? 0.12 : 0.05,
          fallback: 'none',
        });
      }
    }
    const count = Math.max(1, Math.round(lines * Math.sqrt(fx.intensity)));
    for (let i = 0; i < count; i++) {
      const offset = fx.rand.range(0, 0.16) + i / count;
      const span = length * fx.rand.range(0.32, 0.64);
      const pass = (u: number) => (offset + u * (fx.reduced ? 0.2 : 1.6)) % 1;
      const lane = ((i + 0.5) / count - 0.5) * deckW * 1.45;
      fx.ribbon({
        alpha: ribbonFade,
        name: 'streaks', segments: 4, color: ['secondary', 'accent'], glow: 0.32,
        path: (s, u): Vec3 => {
          const sz = size(u);
          const a = (0.71 - pass(u) * 1.6) * length + (s - 0.5) * span;
          const b = -axle - wheel - 0.045 - i * 0.078;
          const y = Math.max(0.045, h + sz * (a * Math.sin(tilt) + b * Math.cos(tilt)));
          return [x(u) + sz * (a * Math.cos(tilt) - b * Math.sin(tilt)), y, sz * (lane + (s - 0.5) * 0.05)];
        },
        width: (u) => 0.069 * size(u) * Math.sin(Math.PI * pass(u)), taper: (s) => Math.sin(Math.PI * s),
      });
    }
    for (const sign of [-1, 1]) {
      fx.ribbon({
        alpha: ribbonFade,
        name: 'wheels', segments: 3, color: ['secondary', 'primary'],
        path: (s, u): Vec3 => {
          const sz = size(u);
          const a = sign * length * (0.63 - 0.045 * s);
          const b = -axle + s * (wheel * 0.66 + halfHeight * 0.13);
          const z = (1 - s) * (track + sz * tyreW * 0.5 + 0.018) + s * (sz * deckW * 0.5 + 0.018);
          return [x(u) + sz * (a * Math.cos(tilt) - b * Math.sin(tilt)), h + sz * (a * Math.sin(tilt) + b * Math.cos(tilt)), z];
        },
        width: (u) => wheel * 0.85 * size(u), taper: (s) => 0.62 + 0.38 * s,
      });
      fx.shape(skateWheel, {
        name: 'wheels', facing: 'upright',
        pos: (u: number): Vec3 => {
          const p = point(u, sign * length * 0.63, -axle);
          return [p[0], p[1], track + size(u) * tyreW * 0.5 + 0.008];
        },
        size: (u) => wheel * size(u),
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { turn: (u) => sign * phase - x(u) / wheel },
      });
    }
    // Deck art and glowing stripe ride on the near face of the solid deck.
    fx.shape(skateDeck, {
      name: 'deck', facing: 'upright',
      pos: (u): Vec3 => [x(u), h, size(u) * deckW * 0.5 + 0.008],
      rot: tilt,
      size: [(u: number) => length * size(u), (u: number) => halfHeight * size(u)] as const,
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, p: { depth },
    });
    fx.shape(skateInlay, {
      name: 'stripe', facing: 'upright',
      pos: (u): Vec3 => [x(u), h, size(u) * deckW * 0.5 + 0.016],
      rot: tilt,
      size: [(u: number) => length * size(u), (u: number) => halfHeight * size(u)] as const,
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.55,
      p: { band: band * Math.pow(fx.intensity, 0.28), power,
        front: (u) => fx.reduced ? 1.1 : -0.91 + 1.97 * smooth((u - 0.09) / charge) },
    });
    fx.sound('hit', { at: 0.15, volume: 0.18, pitch: 1.4 });
  },
});
