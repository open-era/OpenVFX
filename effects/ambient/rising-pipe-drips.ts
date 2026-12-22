import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { dripConduit } from '../../shapes/drip-conduit.ts';

type Params = 'span' | 'gauge' | 'spread' | 'rate' | 'radius' | 'buoyancy' | 'stretch' | 'fizz';

// The effect stands on the floor plane in space: the pipe is a solid floating above it and the coolant rises through
// the scene. Everything is lifted by LIFT and the declared centre moves with it, so the 2D picture stays exactly
// where it was.
const LIFT = 0.61;
// A flat 2D host looks down 30 degrees on a ground mesh, foreshortening its vertical extent by cos 30.
const FLAT_COS = Math.sqrt(0.75);
// A ground mesh's screen height mixes its away and height coordinates: 0.5 away + cos 30 height. This factor puts
// the solid pipe's 2D silhouette at the painted card's centre while its 3D axis sits at the same height and depth.
const DEPTH_K = 2 - Math.sqrt(3);

/** A turned metal pipe: rolled end grooves, two raised bolted collars and a cylindrical barrel around its axis. */
function pipeSolid(span: number, gauge: number) {
  // Screen half-heights sit inside the painted card's opaque core (clear of its antialiased edge): barrel 0.54
  // gauge, collars 0.66 gauge and 0.04 of the span either side of their centre.
  const rb = (0.54 * gauge) / FLAT_COS;
  const rc = (0.66 * gauge) / FLAT_COS;
  const rg = 0.85 * rb;
  const re = 0.88 * rb;
  // [x along the pipe in span units, radius in effect units], bottom to top; heights are centred on the pipe.
  const p = (x: number, r: number): [number, number] => [r, x * span];
  const profile: [number, number][] = [
    p(-0.87, re), p(-0.865, rb), p(-0.85, rb), p(-0.845, rg), p(-0.834, rg), p(-0.829, rb),
    p(-0.73, rb), p(-0.72, rc), p(-0.66, rc), p(-0.65, rb),
    p(0.65, rb), p(0.66, rc), p(0.72, rc), p(0.73, rb),
    p(0.829, rb), p(0.834, rg), p(0.845, rg), p(0.85, rb), p(0.865, rb), p(0.87, re),
  ];
  return { kind: 'lathe' as const, profile, segments: 16 };
}

function leak(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const width = p.span * p.spread;
  const shrink = { size: keys([0, 1], [0.32, 0], [1, 0]) };
  const pipeClose = { size: keys([0, 1], [0.19, 0.96], [0.76, 0], [1, 0]) };
  // The solid only shows where the painted face is fully opaque; it drops out over the attack fade and just after a
  // stop, while the painted face still shrinks away as it always did in 2D.
  const meshClose = {
    size: keys([0, 1], [0.19, 0.96], [0.76, 0], [1, 0]),
    alpha: keys([0, 1], [0.04, 0], [1, 0]),
  };
  const r = p.radius / Math.sqrt(fx.look.chunk);
  const lift = p.buoyancy * (calm ? 0.36 : 1);
  // Pipe axis height above the floor in space; its 2D picture sits at the same height.
  const axis = LIFT - 0.63 * p.gauge;
  const depth = -DEPTH_K * axis;
  // Loose coolant fans out through the scene depth as it rises, leaving the 2D sheet untouched.
  const fan = 0.26 * p.span;
  const origin = { shape: 'line' as const, from: [-width, LIFT] as const, to: [width, LIFT] as const };
  // Phases in the original order (-1, 0, 1), so the seeded drawing is unchanged.
  const phases = [fx.rand.next(), fx.rand.next(), fx.rand.next()];

  // ---- The pipe itself: a solid lathe-turned cylinder lying along the seam in space, with raised collars and
  // rolled end grooves. In 3D its axis sits at (height, depth) = (axis, -axis); flat hosts draw its profile
  // silhouette, foreshortened by cos 30, inside the painted card's opaque body so 2D is unchanged.
  fx.mesh({
    name: 'pipe', pos: [0, -depth, axis] as Vec3, size: 1, variation: 0,
    geometry: pipeSolid(p.span, p.gauge), tilt: Math.PI / 2, rot: 0,
    // The painted face fades in over the 0.2 s attack by itself; the solid joins once the face is fully opaque.
    at: 0.2, alpha: keys([0, 0], [0.008, 1]),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.1,
    close: meshClose, fallback: 'none',
  });
  // ---- The painted pipe face, standing upright in the same axis plane in 3D and drawn exactly as before in 2D.
  fx.shape(dripConduit, {
    name: 'pipe', pos: [0, axis, depth], facing: 'upright', size: [p.span, p.gauge],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    close: pipeClose,
  });

  // Condensation clings to the crown even when the airborne drops drift away.
  const bead = (i: number): void => {
    const phase = phases[i + 1]!;
    const w = p.radius * (i === 0 ? 1.7 : 1.2);
    fx.shape(disc, {
      name: 'beads', pos: [i * width * 0.78, LIFT, depth] as Vec3, color: 'secondary', color2: 'core',
      size: [w, u => w * (0.54 + (calm ? 0 : 0.28 * Math.sin((u * (i + 3) + phase) * Math.PI * 2)))],
      p: { radius: 0.86, hole: -0.2, bloom: 0.2 }, glow: 0.08, close: shrink,
    });
  };
  bead(-1);
  bead(0);

  fx.sprites({
    name: 'drips', sprite: 'drop', rate: p.rate * fx.intensity, from: origin,
    life: 1, gravity: -lift, size: [r * 1.02, r * 1.64], aspect: p.stretch, rot: Math.PI / 2,
    sizeOver: keys([0, 0], [0.17, 0.78], [0.33, 1], [0.76, 0.96], [0.93, 0.67], [1, 0]),
    color: ['primary', 'accent', 'core'], glow: 0.14, close: shrink,
    depthOffset: (q) => depth + (q.r[3] - 0.5) * 2 * fan * (0.22 + 0.78 * q.u),
  });
  fx.sprites({
    name: 'bubbles', sprite: 'ring', rate: p.fizz * fx.intensity, from: origin,
    life: 1, gravity: -lift * 0.88, size: [r * 0.81, r * 1.32],
    sizeOver: keys([0, 0], [0.2, 0.65], [0.73, 1], [0.89, 1.12], [1, 0]),
    color: ['accent', 'primary', 'core'], glow: 0.12, close: shrink,
    depthOffset: (q) => depth + (q.r[3] - 0.5) * 2 * fan * 0.85 * (0.25 + 0.75 * q.u),
  });
  // The right-hand bead is drawn after the sprites (beads do not overlap each other) so the sprite layers keep their
  // original indices and seeded trajectories.
  bead(1);
  fx.sound('pop', { at: 0.26, pitch: 1.3, volume: 0.13 });
}

export default defineEffect({
  id: 'ambient.rising-pipe-drips',
  title: 'Rising metal pipe drips',
  category: 'ambient',
  use: 'Place at the top seam of a submerged metal pipe where beads of leaking coolant float upward.',
  find: {
    en: ['rising metal pipe drips', 'reverse gravity leak', 'coolant droplets floating up', 'underwater pipe leak'],
    zh: ['金属管道水滴上升', '反重力漏水', '冷却液水珠上浮', '水下管道漏气'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 2, release: 0.52,
  center: [0, 0.94 + LIFT], extent: 1.85, extentMax: 2.65,
  kind: 'spray', objects: ['pipe'],
  params: {
    span: { default: 1.55, min: 1, max: 2.1, about: 'Half the length of the pipe in units.' },
    gauge: { default: 0.39, min: 0.25, max: 0.55, about: 'Thickness of the pipe and its collars.' },
    spread: { default: 0.48, min: 0.16, max: 0.58, about: 'Share of the pipe length that leaks.' },
    rate: { default: 8, min: 3, max: 16, about: 'Liquid drops escaping each second.' },
    radius: { default: 0.127, min: 0.082, max: 0.18, about: 'Size of the wet beads and loose drops.' },
    buoyancy: { default: 5.2, min: 2.8, max: 6.7, about: 'Upward acceleration of the escaping fluid.' },
    stretch: { default: 1.19, min: 1, max: 1.65, about: 'Length of each drip relative to its width.' },
    fizz: { default: 5, min: 2, max: 19, about: 'Hollow bubbles emerging each second.' },
  },
  variants: {
    metalBubbles: {
      about: 'Air bubbles rise from a thick steel pipe without any liquid drips.',
      params: { gauge: 0.51, fizz: 13, radius: 0.15, spread: 0.56 },
      parts: {
        drips: { off: true }, pipe: { colors: ['#91b2c4', '#344659', '#e7f9ff'] },
        beads: { colors: ['#489aba', '#bcedff'] }, bubbles: { colors: ['#4294bc', '#79dedf', '#29619a'] },
      },
    },
    pinhole: {
      about: 'A narrow jet of small gold droplets escapes a pinhole in a brass line.',
      colors: ['#ffc759', '#883e2b', '#ff9027'], params: { spread: 0.16, radius: 0.09, gauge: 0.26, buoyancy: 6.6, rate: 14 },
    },
    oil: {
      about: 'Large slow green globules float off a leaking oil line.',
      colors: ['#76ce82', '#1f5361', '#cdff65'], speed: 0.72,
      params: { rate: 5, stretch: 1.05, radius: 0.18, buoyancy: 3.6, fizz: 2 },
    },
  },
  build(fx) { leak(fx, false); },
  reduced(fx) { leak(fx, true); },
});
