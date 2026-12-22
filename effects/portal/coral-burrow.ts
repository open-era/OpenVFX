import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { coralBurrow } from '../../shapes/coral-burrow.ts';

type Param = 'radius' | 'aperture' | 'rings' | 'twist' | 'winding' | 'rough' | 'crown' | 'pulse' | 'count' | 'spin';

// Three seconds: a whole number of drawings in both stepped themes (45 at 15 fps toon, 36 at 12 fps pixel).
const PERIOD = 3;
// Outer edge of the reef inside its quad (uv units); the mouth sits at 0.52.
const REACH = 0.9;
const MOUTH = 0.52;

/** One builder for both plays: `calm` holds the light bands still and lets the motes drift slowly inward. */
function burrow(fx: Fx<Param>, calm: boolean): void {
  const { radius, aperture, rings, twist, winding, rough, crown, pulse, count, spin } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const size = (radius / REACH) * k;
  const seed = fx.rand.range(0, 17);
  const phase = fx.rand.next();
  const beats = Math.round(pulse);
  const p = {
    bore: aperture, rings: Math.round(rings), twist: Math.round(twist), winding, rough,
    crown: Math.round(crown), pulse: calm ? 0 : beats, veins: 0.85, travel: 1, phase, seed,
  };
  const close = { size: keys([0, 1], [0.16, 1.04], [0.76, 0]) };

  const zScale = (radius / 2.3) * k;
  const tunnelDepth = 1.05 * zScale;

  // Emit back-to-front so depthWrite-off slices layer like a real receding 3D burrow.
  // 1. The bright aperture at the far end, and in soft styles the light it throws across the mouth.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'opening', size: size * 0.66, close, pos: [0, 0, -tunnelDepth], facing: [0, 0, 1],
      color: 'primary', color2: 'core', glow: 0.7,
      alpha: (u: number) => 0.26 + 0.12 * Math.sin(6.2831853 * (phase + u * p.pulse * 0.5)),
    });
  }
  fx.shape(coralBurrow, {
    name: 'opening', size, close, pos: [0, 0, -tunnelDepth], facing: [0, 0, 1],
    color: 'core', color2: 'primary', glow: 0.72,
    p: { ...p, layer: 2 },
  });
  // 2. Stepped concentric rings of the ribbed tunnel lining receding from the mouth to the far end.
  const slices = 6;
  for (let si = 0; si < slices; si++) {
    const t = si / slices;
    const dLo = si === 0 ? 0 : Math.max(0, t - 0.08);
    const dHi = si === slices - 1 ? 1 : Math.min(1, (si + 1) / slices + 0.24);
    const z = -tunnelDepth * (1 - (si + 0.5) / slices) + 0.02 * zScale;
    fx.shape(coralBurrow, {
      name: 'tunnel', size, close, pos: [0, 0, z], facing: [0, 0, 1],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
      p: { ...p, layer: 1, dLo, dHi },
    });
  }
  // 3. The living reef slab the burrow is bored through (3 stacked slices for rock thickness).
  const reefZ = [-0.24, -0.09, 0.06];
  for (const rz of reefZ) {
    fx.shape(coralBurrow, {
      name: 'reef', size, close, pos: [0, 0, rz * zScale], facing: [0, 0, 1],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.12,
      p: { ...p, layer: 0 },
    });
  }
  // 4. Glowing bulb polyps proud round the mouth lip.
  fx.shape(coralBurrow, {
    name: 'bulbs', size, close, pos: [0, 0, 0.16 * zScale], facing: [0, 0, 1],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.6,
    p: { ...p, layer: 3 },
  });
  fx.light({
    name: 'opening', color: 'primary', radius: radius * 2.4,
    intensity: (u: number) => 0.75 + 0.2 * Math.sin(6.2831853 * (phase + u * p.pulse * 0.5)),
  });
  // 5. Luminous plankton motes spiralling from in front of the lip down into the burrow.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: count * fx.intensity,
    life: [0.75, 1.5], from: { shape: 'ring', r: size * MOUTH * 1.14 }, dir: Math.PI / 2, spread: 1.5,
    speed: [0.05, 0.22], gravity: -0.5, drag: 0.45, wobble: { amp: 0.11, freq: calm ? 0.35 : 0.85 },
    size: [radius * 0.028, radius * 0.062], sizeOver: ramp(0.7, 1.08, ease.out),
    orbit: calm ? [0.1 * spin, 0.24 * spin] : [0.55 * spin, 0.95 * spin],
    pull: { to: [0, 0], over: (u: number) => (calm ? u * 0.75 : u ** 1.15) },
    depthOffset: (pt) => (0.28 - 1.24 * pt.u) * zScale,
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.1, 0.38), glow: 0.95,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.sound('portal', { loop: true, volume: 0.42, pitch: 0.78 });
  fx.sound('water', { loop: true, volume: 0.2, pitch: 1.08 });
}

export default defineEffect({
  id: 'portal.coral-burrow',
  title: 'Glowing burrow through coral',
  category: 'portal',
  use: 'Place its mouth over a reef wall or cave opening to show a luminous burrow bored through living coral, its rings pulsing toward the light at the far end.',
  find: {
    en: ['glowing burrow through coral', 'luminous coral tunnel', 'bioluminescent reef passage', 'glowing tunnel in coral reef', 'underwater coral burrow portal'],
    zh: ['穿过珊瑚的发光洞穴', '珊瑚礁发光隧道', '荧光珊瑚通道', '珊瑚洞穴入口', '发光的珊瑚洞'],
  },
  events: ['portal.open', 'teleport.gate'],
  timing: 'loop', duration: PERIOD, attack: 0.3, release: 0.6,
  extent: 2.3, extentMax: 2.9, kind: 'vortex', objects: ['reef'], elemental: true,
  params: {
    radius: { default: 2.3, min: 1.5, max: 2.9, about: 'Half width of the coral burrow including its outer reef.' },
    aperture: { default: 0.16, min: 0.1, max: 0.24, about: 'Radius of the glowing far opening relative to the mouth.' },
    rings: { default: 7, min: 4, max: 11, about: 'Ribbed tunnel rings between the mouth and the opening.' },
    twist: { default: 7, min: 4, max: 11, about: 'Spiral ribs winding round the tunnel wall.' },
    winding: { default: 1.1, min: 0.3, max: 2, about: 'How far the ribs twist from the mouth down to the opening.' },
    rough: { default: 0.6, min: 0.25, max: 1, about: 'Ruggedness of the coral reef silhouette round the burrow.' },
    crown: { default: 12, min: 6, max: 18, about: 'Glowing bulb polyps clustered round the mouth lip.' },
    pulse: { default: 1, min: 0, max: 3, about: 'Bands of light travelling down the burrow per loop; 0 for a steady glow.' },
    count: { default: 20, min: 6, max: 40, about: 'Plankton motes drifting into the burrow each second.' },
    spin: { default: 1, min: 0, max: 2, about: 'Turns the motes make round the burrow as they spiral in; 0 to drift straight in.' },
  },
  variants: {
    abyssal: {
      about: 'Deep blue and violet light drifts through a smoother burrow with a wide far opening.',
      colors: ['#39c7ff', '#221a6e', '#b48cff', '#f2ffff'],
      params: { aperture: 0.22, count: 32, spin: 1.4, rough: 0.4, winding: 1.6 },
    },
    emberNest: {
      about: 'Molten amber rings race along a rough crimson burrow.',
      colors: ['#ff8a2b', '#7c1d2c', '#ffe15c', '#fffbe6'],
      params: { rough: 0.95, pulse: 2, twist: 9, rings: 9, winding: 0.7 },
    },
    tinyBurrow: {
      about: 'A small half-size burrow for a narrow coral crevice, with few rings and bulbs.',
      scale: 0.5, stretch: [1, 1.25],
      params: { aperture: 0.2, rings: 5, crown: 7, count: 10, twist: 5 },
    },
    grandVault: {
      about: 'A broad many-ribbed vault with a crown of eighteen glowing polyps and rushing light.',
      scale: 1.25,
      params: { rings: 11, twist: 11, winding: 2, crown: 18, rough: 1, pulse: 2, count: 38, spin: 2 },
    },
  },
  build: (fx) => burrow(fx, false),
  reduced: (fx) => burrow(fx, true),
});
