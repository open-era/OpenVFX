import { defineEffect, keys, type MeshSpec } from '../../core/index.ts';
import { riverGlints, riverLamp, riverLaunch, riverMist } from '../../shapes/river-fog-lamp.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Role = NonNullable<MeshSpec['color']>;

const BOAT_K = 0.43;
/** Flat 2D hosts project meshes from an elevated camera: height scales by sqrt(3/4) and away adds half up. */
const FLAT_VERTICAL = Math.sqrt(0.75);
/** Lift of the whole diorama above the floor plane in 3D; the effect centre cancels it in 2D framing. */
const LIFT = 0.515;
/** Away offset that keeps the flat 2D projection of the solid boat exactly at the drawing's place. */
const AWAY = 2 * (1 - FLAT_VERTICAL) * LIFT;

function ramp(x: number): number {
  const t = Math.max(0, Math.min(1, (x + 0.19) / 0.3));
  return t * t * (3 - 2 * t);
}

// The launch's side silhouette from the drawn shape, mapped to solid local units: local x is right, y is away
// (the hull's beam) and z stands up. Each part is its own extruded solid, so the 2D view keeps the drawing's
// outline, windows, flag and lamp while the 3D view has real hull width and a cabin, roof and mast in space.
function boatSolids(boat: number): { geometry: MeshSpec['geometry']; color: Role; color2: Role; color3: Role }[] {
  const k = BOAT_K * boat;
  const X = (qx: number): number => (boat * qx - 0.21) / k;
  // 3D height is the drawn y divided by the flat host's vertical foreshortening, so the 2D projection matches.
  const Z = (qy: number): number => (boat * qy + 0.09) / (k * FLAT_VERTICAL);
  const poly = (pts: readonly (readonly [number, number])[]): [number, number][] => pts.map(([x, y]) => [X(x), Z(y)]);
  const deck = (x: number): number => -0.126 + 0.038 * ramp(x);
  const xs = [-0.57, -0.4, -0.19, -0.1, 0, 0.06];
  const band = (lower: number): [number, number][] => xs.map((x) => [x, deck(x) - lower] as [number, number]);
  const extrude = (pts: readonly (readonly [number, number])[], depth: number, bevel: number): MeshSpec['geometry'] =>
    ({ kind: 'extrude', outline: poly(pts), depth, bevel });
  return [
    // hull: raked bow, slightly stepped deck, kick-up stern
    { geometry: extrude([
      [-0.553, -0.275], [-0.045, -0.275], [0.1249, -0.088],
      [0, -0.0996], [-0.10, -0.1178], [-0.19, -0.126], [-0.5947, -0.126],
    ], 0.38, 0.02), color: 'secondary', color2: 'accent', color3: 'core' },
    // rub rail and gunwale stripe just under the deck
    { geometry: extrude([...band(0.021), ...band(0.053).reverse()], 0.395, 0.006),
      color: 'accent', color2: 'secondary', color3: 'core' },
    // pilothouse, wider at its foot
    { geometry: extrude([
      [-0.450014, -0.143], [-0.099986, -0.143], [-0.103694, 0.063], [-0.446306, 0.063],
    ], 0.30, 0.018), color: 'accent', color2: 'secondary', color3: 'core' },
    // roof overhanging the pilothouse
    { geometry: extrude([[-0.484, 0.053], [-0.066, 0.053], [-0.066, 0.093], [-0.484, 0.093]], 0.34, 0.015),
      color: 'secondary', color2: 'accent', color3: 'core' },
    // two lit cabin windows, one solid each
    { geometry: extrude([[-0.402, -0.06], [-0.296, -0.06], [-0.296, 0.036], [-0.402, 0.036]], 0.315, 0.005),
      color: 'core', color2: 'secondary', color3: 'accent' },
    { geometry: extrude([[-0.254, -0.06], [-0.148, -0.06], [-0.148, 0.036], [-0.254, 0.036]], 0.315, 0.005),
      color: 'core', color2: 'secondary', color3: 'accent' },
    // mast and its pennant
    { geometry: extrude([[-0.368, 0.06], [-0.332, 0.06], [-0.332, 0.32], [-0.368, 0.32]], 0.045, 0.006),
      color: 'secondary', color2: 'accent', color3: 'core' },
    { geometry: extrude([[-0.35, 0.202], [-0.56, 0.263], [-0.35, 0.324]], 0.045, 0.005),
      color: 'accent', color2: 'secondary', color3: 'core' },
    // bow lamp stand and its lantern box
    { geometry: extrude([[-0.045, -0.134], [0.005, -0.134], [0.005, -0.004], [-0.045, -0.004]], 0.09, 0.01),
      color: 'secondary', color2: 'accent', color3: 'core' },
    { geometry: extrude([[-0.085, -0.044], [0.029, -0.044], [0.029, 0.044], [-0.085, 0.044]], 0.13, 0.012),
      color: 'secondary', color2: 'accent', color3: 'core' },
  ];
}

function passage(fx: Builder, calm: boolean) {
  const { reach, spread, sweep, fog, ripples, boat, opening, current } = fx.p as Record<'reach' | 'spread' | 'sweep' | 'fog' | 'ripples' | 'boat' | 'opening' | 'current', number>;
  const motion = calm ? 0.14 : 1;
  const scale = 2.4 * Math.sqrt(fx.intensity);
  const envelope = keys([0, 0], [0.11, 1], [0.77, 1], [0.96, 0]);
  const size = (u: number) => scale * envelope(u);
  const bob = (u: number) => 0.015 * motion * Math.sin(12 * u);
  const front = (u: number) => {
    const v = Math.max(0, Math.min(1, (u - 0.12) / opening));
    return reach * (calm ? 0.72 + 0.28 * v : v * (2 - v));
  };
  const optics = {
    bob, spread, reach: front,
    slope: (u: number) => 0.045 + sweep * motion * Math.sin(6.28 * u - 2.3),
  };
  const frame = { dur: 2.8, size };
  fx.shape(riverMist, {
    ...frame, name: 'fog', color: 'accent', color2: 'core', color3: 'primary',
    pos: [0, LIFT, -AWAY],
    p: { ...optics, depth: fog, drift: (u: number) => u * current * motion },
  });
  // The glints are the water surface in front of the boat: they lie flat on the floor plane.
  fx.shape(riverGlints, {
    ...frame, name: 'ripples', color: 'secondary', color2: 'primary', color3: 'core', space: 'ground',
    pos: [0, LIFT, 0.01],
    p: { rows: ripples, phase: (u: number) => u * current * 3 * motion, reach: front },
  });
  const boatSize = (u: number) => size(u) * 0.43 * boat;
  boatSolids(boat).forEach((part, i) => {
    fx.mesh({
      dur: 2.8, name: 'boat', geometry: part.geometry, size: boatSize, pos: [0, AWAY, LIFT],
      color: part.color, color2: part.color2, color3: part.color3, rim: 0.4, emissive: 0,
      fallback: i === 0 ? { shape: riverLaunch, spec: {
        dur: 2.8,
        pos: (u: number): [number, number] => [size(u) * (-0.21 - 0.24 * boat), size(u) * (0.09 + bob(u)) + LIFT],
        size: boatSize,
        color: 'secondary', color2: 'accent', color3: 'core',
      } } : 'none',
    });
  });
  const beamRadius = (u: number) => Math.max(0.28, 0.16 + 0.55 * front(u), 0.1 + front(u) * (spread + 0.24));
  fx.shape(riverLamp, {
    ...frame, name: 'beam', color: 'primary', color2: 'accent', color3: 'core', glow: 0.28,
    pos: (u: number): [number, number, number] => [size(u) * (front(u) * 0.5 - 0.21), size(u) * (0.09 + bob(u)) + LIFT, -AWAY],
    size: (u: number) => size(u) * beamRadius(u),
    p: { radius: beamRadius, slope: optics.slope, spread, reach: front, heat: keys([0, 0.1], [0.1, 0.35], [0.2, 1.2], [0.36, 1], [0.77, 1], [0.96, 0]) },
  });
  fx.sound('whoosh', { at: 0.32, volume: 0.28 });
}

export default defineEffect({
  id: 'light.river-fog-lamp',
  title: 'Boat light clearing river fog',
  category: 'light',
  use: 'Place at the crossing on a misty river as a launch swings its bow light through the fog to reveal a channel.',
  find: {
    en: ['boat light clearing river fog', 'searchlight cutting through mist', 'riverboat headlamp', 'boat beacon on water', 'fog parting over a river'],
    zh: ['船灯驱散江雾', '探照灯穿透河面浓雾', '河上渔船灯光', '水面灯光倒影'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.8, extent: 2.4, center: [0, LIFT],
  kind: 'lightcast', objects: ['boat'],
  params: {
    reach: { default: 1.02, min: 0.66, max: 1.15, about: 'How far the beam cuts into the mist.' },
    spread: { default: 0.19, min: 0.09, max: 0.29, about: 'Width of the cone at its far end.' },
    sweep: { default: 0.115, min: 0.025, max: 0.19, about: 'How far the searchlight tilts as it scans.' },
    fog: { default: 1, min: 0.72, max: 1.45, about: 'Height of the fog bank above the river.' },
    ripples: { default: 8, min: 4, max: 12, about: 'Number of broken rows of reflected light.' },
    boat: { default: 1, min: 0.8, max: 1.18, about: 'Size of the launch relative to its bow lamp.' },
    opening: { default: 0.34, min: 0.17, max: 0.55, about: 'Fraction of the passage spent opening the channel.' },
    current: { default: 1.6, min: 0.5, max: 3, about: 'Drift of the mist and the waves during the passage.' },
  },
  variants: {
    harbour: { about: 'A broad amber harbour light sweeps low through thick blue mist.', colors: ['#ffb44c', '#284476', '#97c9cf', '#fff5c7'], params: { spread: 0.29, sweep: 0.04, fog: 1.4, boat: 1.16 } },
    patrol: { about: 'A tight blue searchlight scans quickly over choppy water.', colors: ['#56dfff', '#364998', '#86aaff'], speed: 1.3, params: { ripples: 12, spread: 0.1, sweep: 0.19, current: 2.8 } },
    marsh: { about: 'A small green ferry lantern slowly opens a short path through still marsh fog.', colors: ['#b2ffa2', '#22555b', '#68b697'], speed: 0.8, params: { boat: 0.82, reach: 0.68, opening: 0.52, ripples: 4, current: 0.55 } },
    caveBuoy: { about: 'A floating amber buoy beacon sweeps a wide beam across a dark cave mouth through cold mist.', colors: ['#ffc56e', '#122836', '#38646f', '#fff2cf'], speed: 0.85, parts: { boat: { off: true } }, params: { reach: 1.12, spread: 0.28, sweep: 0.19, fog: 1.45, ripples: 4, opening: 0.3, current: 1 } },
  },
  build(fx) { passage(fx, false); },
  reduced(fx) { passage(fx, true); },
});
