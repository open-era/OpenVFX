import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { glassBeads, hydrometerFloat, hydrometerJar, hydrometerLiquid, hydrometerRipples } from '../../shapes/hydrometer-bead-swirl.ts';

type Param = 'radius' | 'beadSize' | 'count' | 'speed' | 'tilt' | 'level' | 'bob' | 'wave';

const JAR: readonly [number, number] = [1.28, 2.45];
const RIPPLE: readonly [number, number] = [0.90, 0.42];
const BEADS: readonly [number, number] = [1.06, 0.66];
const FLOAT: readonly [number, number] = [0.78, 1.85];
const ORBIT_Y = -0.82;
const FLOAT_Y = -0.42;
// 3D-first: the liquid and the hydrometer are turned solids standing in space. Everything is lifted by FLOOR so
// the jar's glass foot rests on the ground at height 0, and the play declares the same centre: flat 2D hosts
// cancel the lift exactly, keeping the 2D projection where it was.
const FLOOR = 2.30;
// Flat 2D hosts draw ground solids from 30 degrees above: heights are foreshortened by cos 30 and depth reads
// half. These two constants line a solid's flat cutout up behind its painted face.
const FLAT_H = Math.sqrt(0.75);
const Z_SLIP = 2 * (1 - FLAT_H);
// Front plane of the painted cards, just in front of the solid liquid's front surface.
const CARD_Z = 0.87;

// The jar, the liquid, the beads and the hydrometer share one play: the full version and the calm reduced-motion one.
function scene(fx: Fx, calm: boolean): void {
  const { radius, beadSize, count, speed, tilt, level, bob, wave } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const flow = calm ? 0.24 : 1;
  const n = Math.max(3, Math.min(8, Math.round(count * k)));
  const bead = beadSize * (0.88 + 0.12 * k);
  const surfaceWave = wave * (calm ? 0.65 : 1);
  const still = calm ? 0.35 : 1;
  const close = { size: keys([0, 1], [0.28, 1], [0.82, 0]) };
  // Solids fade out over the first part of the release, while the cards are still at full size: flat hosts never
  // uncover a shrinking solid beside its shrinking painted face.
  const solidClose = { size: keys([0, 1], [0.28, 1], [0.82, 0]), alpha: keys([0, 1], [0.27, 0]) };
  const bobAmp = bob * still;
  const swayAmp = 0.045 * still;

  // ---- 1. Solid liquid: a turned cylinder filling the lower jar, standing on its foot in space. Its flat cutout
  // sits wholly inside the drawn liquid body (its glow is 0), so flat 2D hosts draw the painted liquid unchanged.
  const liqBottom = -2.12;
  const liqTop = level - surfaceWave - 0.03;
  const liquid: MeshSpec['geometry'] = {
    kind: 'lathe',
    profile: [[0, 0], [0.86, 0], [0.86, liqTop - liqBottom]],
    segments: 24,
  };
  const liqBase = FLOOR + liqBottom;
  fx.mesh({
    name: 'liquid', geometry: liquid, size: 1,
    pos: [0, Z_SLIP * liqBase, liqBase], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: 0.48, rim: 0.55, emissive: 0.16, close: solidClose, fallback: 'none',
  });

  // ---- 2. Solid hydrometer: a turned bulb and stem rocking with the drawn card about the liquid surface. It is
  // built inside the drawn body minus its soft edge and the bob travel, so the painted card hides it in flat hosts.
  const bulbOpaque = 0.315;
  const bulbX = Math.min(0.27, 0.95 * Math.sqrt(Math.max(0.01, bulbOpaque * bulbOpaque - bobAmp * bobAmp)) - 0.02);
  const bulbY2 = Math.max(0.05, 0.95 * (bulbOpaque - bobAmp) - 0.01);
  const bulbZ = bulbY2 / FLAT_H;
  const stemR = 0.04;
  const bulbCentre = FLOAT_Y - 1.13 - level;
  const stemTop = FLOAT_Y + 1.505 - level - 0.02;
  const phiTop = Math.acos(Math.min(0.99, stemR / bulbX));
  const profile: Vec2[] = [];
  const bulbSteps = 7;
  for (let i = 0; i <= bulbSteps; i += 1) {
    const phi = -Math.PI / 2 + (phiTop + Math.PI / 2) * (i / bulbSteps);
    profile.push([bulbX * Math.cos(phi), bulbCentre + bulbZ * Math.sin(phi)]);
  }
  profile.push([stemR, stemTop]);
  const pivot = FLOOR + level;
  // The drawn bulb's centre sits at old effect y FLOAT_Y - 1.13; matching it in the 30-degree flat view fixes the
  // solid's depth slip as Z_SLIP * (FLOOR + FLOAT_Y - 1.13).
  const floatAway = Z_SLIP * (FLOOR + FLOAT_Y - 1.13);
  fx.mesh({
    name: 'hydrometer', geometry: { kind: 'lathe', profile, segments: 20 }, size: 1,
    pos: [0, floatAway, pivot], variation: 0,
    tilt: (u: number) => -swayAmp * Math.sin(TAU * u + phase + 0.9),
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.65, emissive: 0.3, close: solidClose, fallback: 'none',
  });

  fx.shape(hydrometerLiquid, {
    name: 'liquid', pos: [0, FLOOR, CARD_Z], facing: [0, 0, 1], size: JAR, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
    p: { level, wave: surfaceWave, phase, flow, radius, tilt },
  });
  fx.shape(hydrometerRipples, {
    name: 'ripples', pos: [0, level + FLOOR, 0], facing: 'floor', size: RIPPLE, color: 'accent', color2: 'core', color3: 'primary', glow: 0.12, close,
    p: { reach: radius * 0.85 + 0.15, wave: surfaceWave, rate: 0.3333, phase, flow },
  });
  fx.shape(glassBeads, {
    name: 'beads', pos: [0, ORBIT_Y + FLOOR, CARD_Z + 0.05], facing: [0.16, 0, 0.99], size: BEADS, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.1, close,
    p: { radius, bead, tilt, count: n, speed: speed * flow, phase, side: -1 },
  });
  fx.shape(hydrometerFloat, {
    name: 'hydrometer', pos: [0, FLOAT_Y + FLOOR, CARD_Z + 0.07], facing: [0, 0, 1], size: FLOAT, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.05, close,
    p: { bob: bob * still, sway: 0.045 * still, phase, level: level - FLOAT_Y },
  });
  fx.shape(glassBeads, {
    name: 'beads', pos: [0, ORBIT_Y + FLOOR, CARD_Z + 0.09], facing: [-0.16, 0, 0.99], size: BEADS, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.22, close,
    p: { radius, bead, tilt, count: n, speed: speed * flow, phase, side: 1 },
  });
  fx.shape(hydrometerJar, {
    name: 'jar', pos: [0, FLOOR, CARD_Z + 0.03], facing: [0, 0, 1], size: JAR, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.15, close,
  });
  fx.sound('water', { loop: true, volume: 0.24, pitch: 1.06 });
}

export default defineEffect({
  id: 'liquid.hydrometer-bead-swirl',
  title: 'Glass beads circling a hydrometer',
  category: 'liquid',
  use: 'Place over a measuring jar in a lab or potion bench to show glass beads circulating in liquid around a floating hydrometer.',
  find: {
    en: ['glass beads circulating around hydrometer', 'beads swirling around a floating hydrometer', 'hydrometer in a jar of liquid', 'glass beads in a liquid sample', 'laboratory hydrometer swirl'],
    zh: ['玻璃珠绕比重计旋转', '比重计在液体中漂浮', '液体中循环的玻璃珠', '量筒中的比重计', '实验室比重计'],
  },
  events: ['absorb', 'charge.gather'],
  timing: 'loop',
  duration: 3,
  attack: 0,
  release: 0.55,
  extent: 2.5,
  center: [0, FLOOR],
  elemental: true,
  kind: 'orbit',
  objects: ['jar', 'hydrometer'],
  params: {
    radius: { default: 0.64, min: 0.44, max: 0.74, about: 'Radius of the beads orbit around the hydrometer in units.' },
    beadSize: { default: 0.17, min: 0.10, max: 0.20, about: 'Radius of the glass beads in units.' },
    count: { default: 6, min: 4, max: 8, about: 'Number of glass beads circulating around the hydrometer.' },
    speed: { default: 0.22, min: 0.06, max: 0.42, about: 'Circulations per second the beads travel around the hydrometer.' },
    tilt: { default: 0.34, min: 0.16, max: 0.48, about: 'Openness of the orbit ellipse, from a flat ring to a rounder loop.' },
    level: { default: 0.18, min: -0.10, max: 0.62, about: 'Height of the liquid surface in the jar in units.' },
    bob: { default: 0.10, min: 0.04, max: 0.20, about: 'How far the hydrometer bobs up and down in units.' },
    wave: { default: 0.06, min: 0.02, max: 0.12, about: 'Height of the surface waves and ripples in units.' },
  },
  variants: {
    brisk: {
      about: 'A quick swirl of eight small beads around the stem for an agitated sample.',
      params: { count: 8, radius: 0.70, beadSize: 0.12, speed: 0.40, tilt: 0.42, bob: 0.15, wave: 0.09 },
    },
    amber: {
      about: 'A warm amber liquid with a low fill and six heavy slow beads.',
      colors: ['#ffb347', '#a24c12', '#ffe8a8'],
      params: { level: -0.04, beadSize: 0.18, count: 6, speed: 0.12, bob: 0.13 },
    },
    fewBig: {
      about: 'Four large glass beads drifting in a narrow gentle orbit.',
      params: { count: 4, beadSize: 0.20, radius: 0.54, speed: 0.14, tilt: 0.24, bob: 0.17, wave: 0.04 },
    },
    paleRipple: {
      about: 'A pale high-filled sample with wide ripples and a slow broad swirl.',
      colors: ['#7fdcff', '#2f6fae', '#eafcff'],
      params: { level: 0.52, wave: 0.11, speed: 0.16, radius: 0.72, count: 7, tilt: 0.30 },
    },
  },
  build(fx) {
    scene(fx, fx.reduced === true);
  },
});
