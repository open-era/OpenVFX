import { defineEffect, type Fx } from '../../core/index.ts';
import { flightSuit, sunVisor, starField } from '../../shapes/cosmic-astronaut-flip.ts';

const duration = 4.2;
type Controls = 'radius' | 'turnTime' | 'drift' | 'reach' | 'tuck' | 'lens' | 'stars' | 'wake';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function build(fx: Fx<Controls>) {
  const { radius, turnTime, drift, reach, tuck, lens, stars, wake } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const tilt = fx.rand.range(-0.12, 0.12);
  const turn = (u: number) => smooth((u * duration - 0.32) / turnTime);
  const rotation = (u: number) => calm ? -Math.PI + 0.13 * (1 - turn(u))
    : (1 - turn(u)) * tilt - Math.PI * turn(u);
  const pose = (u: number) => Math.sin(phase + 5.2 * u) * (calm ? 0.13 : 1);
  const float = (u: number) => drift * k * (calm ? 0.1 : 1) * (2 * u - 1);
  const bob = (u: number) => drift * k * 0.38 * pose(u);
  const size = (u: number) => k * radius * smooth(u / 0.105) * smooth((0.975 - u) / 0.145);

  // The rendered card faces the raised camera of the lit floor view at azimuth 0; turning the scene to 45°
  // turns the whole figure in space instead of showing the same billboard.
  const face: [number, number, number] = [0, 0.47, 1];
  const yawFace = (yaw: number): [number, number, number] => [Math.sin(yaw), 0.47, Math.cos(yaw)];

  // Fixed points in the distance make the slow, weightless roll legible. Three depth planes place them around
  // the figure like a shallow star shell rather than one flat backdrop.
  const count = Math.max(3, Math.round(stars * fx.intensity * (calm ? 0.6 : 1)));
  const starSize = 1.17 * k * radius;
  const starDepths = [-0.09, -0.17, -0.26];
  for (let i = 0; i < starDepths.length; i += 1) {
    fx.shape(starField, {
      name: 'starlight', at: 0.08, dur: duration - 0.31, size: starSize,
      color: 'accent', color2: 'core', glow: 0.38,
      pos: [0, 0, (starDepths[i] as number) * starSize],
      p: { count, phase, shimmer: calm ? 0 : 1, layers: starDepths.length, layer: i },
    });
  }

  // Two tapering arcs follow the helmet and boots only while the suit is turning. Each arc trails behind the
  // turning figure in depth, its tail furthest back and the two sides on slightly different planes.
  const age = (t: number) => (0.32 + t * turnTime) / duration;
  for (const sign of [-1, 1]) {
    fx.ribbon({
      name: 'wake', at: 0.32, dur: turnTime, segments: 26,
      path: (s, t) => {
        const u = age(t);
        const a = rotation(u) + Math.PI / 2 + (1 - s) * (calm ? 0.24 : 1.18);
        const r = sign * (0.91 + 0.065 * (1 - s)) * size(u);
        const z = (-0.05 - 0.26 * (1 - s) + 0.035 * sign) * size(u);
        return [float(u) + Math.cos(a) * r, bob(u) + Math.sin(a) * r, z];
      },
      width: t => size(age(t)) * wake * Math.sin(Math.PI * smooth(t)) * (calm ? 0.38 : 1),
      taper: s => Math.sin(Math.PI * s) * (0.26 + s),
      color: ['secondary', 'primary', 'accent'], glow: 0.45,
    });
  }

  // The suited figure stands in space as five depth slices of the same drawing: the backpack sits furthest
  // back, each pair of limbs turns slightly outward at its own depth, the torso holds the middle and the
  // helmet with its radio leads at the front. Flat hosts ignore z and facing, so the 2D view is unchanged.
  const bend = (u: number) => tuck * (0.54 + 0.46 * Math.sin(Math.PI * turn(u)));
  const slice = (part: number, z: (u: number) => number, facing: [number, number, number]) => ({
    dur: duration, size, rot: rotation,
    pos: (u: number): [number, number, number] => [float(u), bob(u), z(u) * size(u)],
    facing, glow: 0,
    name: 'suit', color: 'primary' as const, color2: 'secondary' as const, color3: 'core' as const,
    p: { reach, bend, rock: pose, part },
  });
  fx.shape(flightSuit, slice(0, u => -0.055 - 0.016 * turn(u), face));
  fx.shape(flightSuit, slice(1, () => -0.026, yawFace(-0.22)));
  fx.shape(flightSuit, slice(2, () => 0, face));
  fx.shape(flightSuit, slice(3, () => 0.026, yawFace(0.22)));
  fx.shape(flightSuit, slice(4, u => 0.05 + 0.014 * turn(u), face));
  fx.shape(sunVisor, {
    dur: duration, size, rot: rotation, facing: face, glow: 0,
    pos: (u: number): [number, number, number] => [float(u), bob(u), (0.082 + 0.026 * turn(u)) * size(u)],
    name: 'visor', color: 'accent', color2: 'secondary', color3: 'core',
    p: { lens, sweep: u => 2 * turn(u) - 1 },
  });
  fx.sound('sparkle', { at: 0.15, volume: 0.23, pitch: 0.72 });
}

export default defineEffect({
  id: 'cosmic.astronaut-flip', title: 'Astronaut half-turn', category: 'cosmic',
  use: 'Play at the midpoint of a spacewalk as a drifting astronaut slowly rolls to a helmet-down stop.',
  find: {
    en: ['astronaut slowly flipping upside down', 'weightless astronaut tumble', 'zero gravity spacewalk', 'spacesuit half turn', 'cosmonaut drifting headfirst'],
    zh: ['宇航员缓慢翻转倒立', '太空行走', '航天员失重翻身', '宇航服倒转漂浮'],
  },
  events: ['jump'], timing: 'once', duration, extent: 1.9, extentMax: 2.52,
  kind: 'figure', objects: ['suit', 'visor'],
  params: {
    radius: { default: 1.55, min: 1.08, max: 2.02, about: 'Scale of the suited figure and its surrounding stars.' },
    turnTime: { default: 2.94, min: 1.85, max: 3.27, about: 'Seconds from first tilt to the inverted pose.' },
    drift: { default: 0.25, min: 0.03, max: 0.54, about: 'Distance to either side of the centre during the pass.' },
    reach: { default: 0.58, min: 0.12, max: 0.92, about: 'How far the arms stretch away from the backpack.' },
    tuck: { default: 0.66, min: 0.15, max: 1, about: 'Knee bend as the boots swing over the helmet.' },
    lens: { default: 1, min: 0.68, max: 1.15, about: 'Height of the reflective faceplate.' },
    stars: { default: 9, min: 4, max: 15, about: 'Number of distant pinpricks framing the roll.' },
    wake: { default: 0.064, min: 0.024, max: 0.11, about: 'Thickness of the arcs tracing the turn.' },
  },
  variants: {
    freefall: { about: 'A quick, tightly tucked somersault with a broad wake.', params: { turnTime: 1.92, reach: 0.14, tuck: 1, wake: 0.083 } },
    deepSpace: { about: 'A small explorer drifts through a dense field of cold stars.', colors: ['#679fd1', '#424481', '#4bfcff', '#e2faff'], params: { radius: 1.12, stars: 15, drift: 0.53, turnTime: 3.24 } },
    sunrise: { about: 'A close view of a stretched-out suit with a copper sunrise in the visor.', colors: ['#ff9846', '#43345d', '#ffd54f', '#fff4da'], params: { radius: 1.92, lens: 1.14, reach: 0.89, tuck: 0.17, stars: 5 } },
  },
  build, reduced: build,
});
