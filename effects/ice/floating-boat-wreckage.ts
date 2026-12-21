import { defineEffect, keys } from '../../core/index.ts';
import {
  brokenBow, shipsHelm, floePrism, hullWake, inkless,
  BOW_SOLID, BOW_PORT_A, BOW_PORT_B, HELM_RIM, HELM_STAR,
} from '../../shapes/floating-boat-wreckage.ts';

// Once the effect carries solids it stands on the floor at y = 0 in a three.js scene. The whole composition keeps
// its drawn shape and is lifted by LIFT; the framing centre moves with it so the 2D sheet stays in place.
const LIFT = 2;
// Flat floor hosts show solids from 30 degrees up: height appears at cos 30 deg. Placing each solid's depth at
// KZ * height makes its 2D projection land on its drawn position while the body keeps its true height in 3D.
const KZ = 2 * (1 - Math.sqrt(0.75));

// Far ice sits above the hull in the view, near ice overlaps the waterline below it.
const bergs: [number, number, number, number][] = [
  [-0.04, 0.87, 1.15, -0.16], [-1.18, -0.58, 0.83, 0.29], [1.3, 0.84, 0.81, -0.33],
  [0.45, -0.85, 0.92, 0.17], [-0.58, 0.74, 0.67, 0.42], [1.17, -0.69, 0.61, -0.37],
  [-1.38, 0.74, 0.55, 0.04], [-0.38, -1.14, 0.52, -0.22], [0.62, 1.06, 0.64, -0.29],
];
export default defineEffect({
  id: 'ice.floating-boat-wreckage',
  title: 'Boat wreckage in floating ice crystals',
  category: 'ice',
  use: 'Place at the waterline after a heavy collision and set a hold for the broken bow and wheel to bob among floating ice crystals.',
  find: {
    en: ['boat parts floating ice crystals', 'shipwreck debris in ice', 'frozen ship wheel and broken hull', 'crystal floes bobbing on water'],
    zh: ['漂浮的船只残骸与冰晶', '冰海沉船碎片', '破船头和船舵', '水面浮冰闪光'],
  },
  events: ['hit.heavy'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 1.97, extentMax: 2.55, center: [0, LIFT],
  elemental: true, kind: 'debris', objects: ['bow', 'helm'],
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of free ice crystals around the wreck.' },
    radius: { default: 1, min: 0.87, max: 1.2, about: 'Spread of the ice around the two boat parts.' },
    crystalSize: { default: 0.51, min: 0.36, max: 0.64, about: 'Height of the larger ice prisms above the surface.' },
    bowSize: { default: 0.96, min: 0.74, max: 1.12, about: 'Size of the piece of hull with portholes.' },
    wheelSize: { default: 0.64, min: 0.46, max: 0.78, about: 'Radius of the drifting wheel including its grips.' },
    heave: { default: 0.115, min: 0.035, max: 0.2, about: 'How far the swell lifts each floating piece.' },
    roll: { default: 0.23, min: 0.065, max: 0.48, about: 'Angle through which the wreckage rocks in the current.' },
    wake: { default: 0.88, min: 0.56, max: 1.15, about: 'Width of water rings at the feet of the crystals.' },
  },
  variants: {
    packIce: { about: 'Large closely packed shards crowd a small remnant of hull.', params: { count: 9, crystalSize: 0.64, bowSize: 0.76, wheelSize: 0.5, radius: 0.93 } },
    stillHarbor: { about: 'A prominent wheel barely rocks among a few distant floes in sheltered water.', speed: 0.68, params: { count: 3, radius: 1.19, roll: 0.07, heave: 0.04, wheelSize: 0.78 } },
    nightSquall: { about: 'Violet ice and strong rolling swells mark a storm at night.', colors: ['#57d8ff', '#383a95', '#bf8aff', '#ecfcff'], speed: 1.45, params: { heave: 0.2, roll: 0.48, wake: 1.12, count: 7 } },
  },
  build(fx) {
    const p = fx.p;
    const scale = Math.sqrt(fx.intensity);
    const turn = Math.PI * 2;
    const calm = (fx as typeof fx & { reduced?: boolean }).reduced ? 0.2 : 1;
    const phase = fx.rand.range(0, 1) * turn;
    const close = { size: keys([0, 1], [0.24, 0.9], [0.81, 0], [1, 0]) };
    const swell = (u: number, a: number) => Math.sin(turn * u * 2 + a) * 0.72 + Math.sin(turn * u + a) * 0.28;
    // [x right, y height, z depth toward the viewer]; a 2D host reads the first two axes and ignores z.
    const drift = (x: number, y: number, a: number, depth: number) => (u: number): [number, number, number] => [
      scale * (x + calm * 0.093 * Math.cos(turn * u + a)),
      LIFT + scale * (y + calm * p.heave * swell(u, a)),
      depth,
    ];
    // Mesh placement is [right, away, height]; away is -z. A solid's depth sits on the tilted floating plane.
    const solidAt = (x: number, y: number): [number, number, number] => {
      const x2 = scale * x;
      const y2 = LIFT + scale * y;
      const z3 = KZ * y2;
      return [x2, -z3, y2];
    };
    const n = Math.round(p.count);
    const ice = bergs.slice(0, n).map(([x, y, h, tilt], i) => ({
      x: x * p.radius, y: y * p.radius, h: h * p.crystalSize,
      tilt, phase: phase + 2.4 * i + fx.rand.range(0, 1) * 0.6,
    }));
    for (const [x, y, h, a, py] of [
      [0.44, -0.39, p.bowSize, phase + 1.9, -0.09], [-0.72, -0.31, p.wheelSize, phase, 0.035],
    ] as const) {
      const depth = KZ * (LIFT + scale * py);
      fx.shape(hullWake, {
        name: 'ripples', pos: drift(x, y, a, depth), size: h * scale * p.wake,
        color: 'primary', color2: 'secondary', close, facing: 'floor',
        p: { swell: u => calm * swell(u, a) },
      });
    }
    const crystals = (far: boolean) => {
      for (const b of ice.filter(piece => (piece.y > 0) === far)) {
        const depth = KZ * (LIFT + scale * b.y);
        fx.shape(floePrism, {
          name: 'crystals', pos: drift(b.x, b.y, b.phase, depth), size: scale * b.h,
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0.08, close, facing: 'upright',
          p: {
            tilt: u => b.tilt + p.roll * calm * 0.55 * Math.cos(turn * u + b.phase),
            wake: u => 0.52 + 0.39 * p.wake + 0.075 * calm * swell(u, b.phase + 0.8),
            gleam: u => 1.28 * Math.cos(turn * u + b.phase),
          },
        });
      }
    };
    crystals(true);
    const bowPos = solidAt(0.44, -0.09);
    const bowDrift = drift(0.44, -0.09, phase + 1.9, 0);
    const bowRoll = (u: number) => 0.12 + 0.62 * p.roll * calm * swell(u, phase + 0.5);
    const bowSize = p.bowSize * scale;
    fx.mesh({
      name: 'bow', geometry: BOW_SOLID, size: bowSize, pos: bowPos,
      rot: 0, tilt: u => -bowRoll(u), variation: 0, close,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.05,
      fallback: { shape: brokenBow, spec: {
        pos: bowDrift, size: bowSize, rot: bowRoll,
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0, close,
      } },
    });
    for (const geometry of [BOW_PORT_A, BOW_PORT_B]) {
      fx.mesh({
        name: 'bow', geometry, size: bowSize, pos: bowPos,
        rot: 0, tilt: u => -bowRoll(u), variation: 0, close,
        color: 'core', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.18,
        fallback: { shape: inkless, spec: { size: bowSize, color: 'core' } },
      });
    }
    const helmPos = solidAt(-0.72, 0.035);
    const helmDrift = drift(-0.72, 0.035, phase, 0);
    const helmRoll = (u: number) => 0.28 + p.roll * calm * Math.sin(turn * u + phase);
    const helmSize = p.wheelSize * scale;
    fx.mesh({
      name: 'helm', geometry: HELM_STAR, size: helmSize, pos: helmPos,
      rot: 0, tilt: u => -helmRoll(u), variation: 0, close,
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.65, emissive: 0.06,
      fallback: { shape: shipsHelm, spec: {
        pos: helmDrift, size: helmSize, rot: helmRoll,
        color: 'accent', color2: 'primary', color3: 'core', glow: 0, close,
      } },
    });
    fx.mesh({
      name: 'helm', geometry: HELM_RIM, size: helmSize, pos: helmPos,
      rot: 0, tilt: u => -helmRoll(u), variation: 0, close,
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.65, emissive: 0.06,
      fallback: { shape: inkless, spec: { size: helmSize, color: 'accent' } },
    });
    crystals(false);
    fx.sound('chime' as Parameters<typeof fx.sound>[0], {});
  },
});
