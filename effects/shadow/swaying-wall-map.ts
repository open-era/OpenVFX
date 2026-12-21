import { defineEffect, keys, TAU } from '../../core/index.ts';
import { wallAtlas } from '../../shapes/swaying-wall-map.ts';

// Stand-in height of the wall scene above the floor, in effect units. The solid plate declares the effect as a
// ground layer, so three.js hosts stand its origin on the floor; the scene is lifted by this much and `center`
// moves with it, keeping the flat 2D sheet exactly where it was.
const LIFT = 2.15;
// Depth of the lit wall plane behind the hanging map, in effect units.
const WALL_SEP = 0.8;
const SHADOW_STEP = 0.004;
// Half thickness of the map plate in the drawn shape's own uv units (the quad spans -1..1).
const PLATE_HALF = 0.018;

export default defineEffect({
  id: 'shadow.swaying-wall-map',
  title: 'Swaying wall map shadow',
  category: 'shadow',
  use: 'Centre on a wall where a draught swings a hanging atlas and its cast shadow across a pool of light.',
  find: {
    en: ['wall map swaying shadow', 'hanging map casts a shadow', 'swinging classroom atlas', 'moving scroll shadow'],
    zh: ['墙上地图摇曳的影子', '挂图投影', '教室地图晃动', '卷轴摆动阴影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.3, extentMax: 2.9,
  center: [0, LIFT],
  kind: 'shadow', objects: ['wall', 'caster'],
  params: {
    radius: { default: 2.3, min: 1.5, max: 2.9, about: 'Half-size of the light cast on the wall.' },
    width: { default: 1, min: 0.72, max: 1.12, about: 'Width of the hanging sheet or chair relative to its height.' },
    swing: { default: 0.14, min: 0.03, max: 0.205, about: 'Peak pendulum angle in radians.' },
    throw: { default: 0.22, min: 0.09, max: 0.29, about: 'Distance from the caster to its projected silhouette.' },
    softness: { default: 0.052, min: 0.018, max: 0.094, about: 'Width of the diffuse edge around the shadow.' },
    depth: { default: 0.86, min: 0.46, max: 1, about: 'Darkness inside the cast shadow.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Number of complete swings in four seconds.' },
    profile: { default: 0, min: 0, max: 1, about: 'Choose the silhouette: 0 for a roller map, 1 for a rocking chair.' },
  },
  variants: {
    chair: { about: 'A slatted rocking chair casts a swaying shadow across the wall in lamplight.',
      params: { profile: 1, swing: 0.18, width: 0.94, softness: 0.035 }, parts: { caster: { off: true } },
      colors: ['#e7a466', '#765576', '#ffe5ac'] },
    parchment: { about: 'A narrow parchment chart moves gently close to the wall in the afternoon sun.',
      params: { width: 0.77, swing: 0.055, throw: 0.12, softness: 0.022 }, speed: 0.72,
      colors: ['#d5ac72', '#4d6556', '#ffe9ad'] },
    gust: { about: 'A sudden draught sends a broad chart swinging over a long diffuse shadow.',
      params: { width: 1.09, cycles: 2, swing: 0.2, throw: 0.28, softness: 0.085 },
      colors: ['#6581bc', '#28335a', '#d3efff'] },
  },
  build(fx) {
    const { radius, width, swing, throw: offset, softness, depth, cycles, profile } = fx.p as Record<
      'radius' | 'width' | 'swing' | 'throw' | 'softness' | 'depth' | 'cycles' | 'profile', number>;
    const phase = fx.rand.angle();
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.18, 0.96], [0.55, 0.5], [0.83, 0]) };
    const motion = fx.reduced ? 0.12 : 1;
    const pSwing = swing * motion;
    const turns = fx.reduced ? 1 : Math.round(cycles);
    const chair = Math.round(profile);
    const seat = chair > 0;
    const p = { breadth: width, swing: pSwing, offset, softness, depth, cycles: turns, chair, phase };

    // ---- Built in 3D first: the lit wall is a fixed upright plane behind the hanging map, the cast penumbra
    // and shadow lie just on its face, and the map swings on its own upright plane in front of them, all fixed
    // in the scene so a 45-degree view shows the wall and the swinging sheet at an angle. In flat 2D hosts only
    // x and y are read, so the 2D picture keeps its exact place, size, colour and timing.
    const reach = 0.55 * width + 0.88 * offset + 1.12 * pSwing;
    const framing = seat ? 1 : 1 + 0.73 * Math.max(0, reach - 0.91);
    const pivotY = seat ? -0.49 : 0.62;
    const shiftX = seat ? -0.106 : 0.114;
    const shiftY = seat ? 0.057 : 0.023;
    const Px = shiftX / framing;
    const Pz = (pivotY + shiftY) / framing;
    let casterZ = 0.05;
    if (!seat) {
      // The roller chart is a real solid plate: the drawn sheet's rectangle extruded to a board's thickness,
      // turning about the hanging pin in step with the drawn face. In 3D its face lines up with the drawn chart
      // just behind it. In flat 2D hosts a solid is projected from 30 degrees above (squashed by cos 30 about
      // its own centre), so the plate's `away` coordinate is chosen to centre that squashed silhouette inside the
      // drawn sheet's opaque area, where the drawn face covers it completely; the sheet inset keeps it hidden.
      const f = framing;
      const py = 0.268 * LIFT - 0.00884 * size / f;
      const insetX = 0.024 * f / width + 0.014;
      const insetY = 0.020;
      const halfW = Math.max(0.12, 0.474 - insetX);
      const yLo = -0.400 + insetY;
      const yHi = 0.288 - insetY;
      const q = (y: number): number => (y - pivotY) / f;
      const bx = halfW * width / f;
      casterZ = -py + size * PLATE_HALF + 0.005;
      fx.mesh({
        name: 'caster', size, close: { alpha: keys([0, 1], [0.015, 1], [0.03, 0]) },
        geometry: { kind: 'extrude', outline: [[-bx, q(yLo)], [bx, q(yLo)], [bx, q(yHi)], [-bx, q(yHi)]], depth: 2 * PLATE_HALF },
        pos: [size * Px, py, LIFT + size * Pz],
        tilt: (u: number) => -pSwing * 0.69 * (Math.sin(TAU * u * turns + phase) + 0.075 * Math.sin(2 * (TAU * u * turns + phase) + 0.6)),
        variation: 0, color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.05,
        fallback: 'none',
      });
    }
    const wallZ = casterZ - WALL_SEP;
    const depths = [wallZ, wallZ + SHADOW_STEP, wallZ + 2 * SHADOW_STEP, casterZ];
    for (const [pass, name] of ['wall', 'penumbra', 'shadow', 'caster'].entries()) {
      fx.shape(wallAtlas, {
        name, size, close, color: 'primary', color2: 'secondary', color3: 'accent',
        pos: [0, LIFT, depths[pass]!], facing: 'upright',
        p: { ...p, pass },
      });
    }
    fx.sound('sweep', { volume: 0.075, pitch: 0.68 });
  },
});
