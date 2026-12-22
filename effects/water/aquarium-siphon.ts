import { defineEffect, keys } from '../../core/index.ts';
import { siphonHose } from '../../shapes/aquarium-siphon.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

// The effect stands in space above the floor: everything is lifted by LIFT in 3D and `center` carries the same lift
// so flat 2D hosts keep every pixel where it was. A flat host looks down 30 degrees on a ground mesh, so a solid's
// height y in space lands on the painted height only when its depth recedes by DEPTH_K * y; that shear puts the
// solid hose in the same tilted plane as the upright painted face.
const LIFT = 1.59;
const DEPTH_K = 2 - Math.sqrt(3);
// The solid hose stays a little thinner than the painted tube it sits inside in 2D, so the painted face covers its
// flat silhouette completely. The wider flared intake and the level outlet show more of their body in space.
const INTAKE_SCALE = 0.75;
const NECK_SCALE = 0.68;
const ELBOW_SCALE = 0.62;
const OUTLET_SCALE = 0.72;
const RIB = [0.95, 1.02, 0.9, 1.02, 0.9, 1.02, 0.9, 1.02, 0.95];

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Radius of the painted siphon tube at distance `run` along its centreline, matching the shape shader. */
const hoseRadius = (run: number, bore: number): number => {
  const neck = 1 - smooth(0.22, 0.44, run);
  const collar = 1 - smooth(0.045, 0.055, Math.abs(run - 0.44));
  const flute = smooth(0.53, 0.65, run);
  const ridge = 0.5 + 0.5 * Math.cos(56 * run);
  return bore * (1 + 0.34 * neck + 0.24 * collar + flute * (0.12 * ridge - 0.1));
};

const draw = (fx: Parameters<Builder>[0], calm: boolean) => {
  const { radius, depth, bore, bend, curl, count, flake, current, pull } = fx.p as Record<
    'radius' | 'depth' | 'bore' | 'bend' | 'curl' | 'count' | 'flake' | 'current' | 'pull', number
  >;
  const k = Math.sqrt(fx.intensity);
  const tau = Math.PI * 2;
  const shut = keys([0, 1], [0.28, 0.9], [0.8, 0]);
  const seed = fx.rand.range(0, 1) * tau;
  const laps = calm ? 1 : Math.round(pull);
  const coil = calm ? curl * 0.42 : curl;
  // The suction helix winds around the vertical axis through the hose mouth; its 2D view is the x/y projection.
  const point = (t: number, phase: number, lane: number): [number, number, number] => {
    const h = 1 - t;
    const r = (bore * 0.42 + (radius - bore * 0.42) * h ** 1.65) * lane;
    const a = phase + tau * coil * t;
    return [k * r * Math.cos(a), LIFT + k * (-depth * h + 0.23 * r * Math.sin(a) * h), k * r * Math.sin(a) * 0.92];
  };

  // Short, broken sections of the same helix the loose flakes ride into the mouth.
  for (let i = 0; i < 6; i++) {
    const phase = seed + (i % 2) * Math.PI * 0.42;
    const lane = i % 2 ? 0.77 : 1;
    const at = (u: number) => (i / 6 + u * laps) % 1;
    fx.ribbon({
      name: 'current', dur: 3, segments: 20,
      path: (s, u) => point(at(u) - Math.min(0.29, at(u)) * (1 - s), phase, lane),
      width: u => current * k * Math.min(1, at(u) * 7, (1 - at(u)) * 9),
      taper: s => Math.sin(Math.PI * s) ** 0.75,
      color: i % 2 ? ['secondary', 'primary'] : ['primary', 'core'],
      close: { size: shut, alpha: shut },
    });
  }

  // The siphon itself: solid lathe-turned pieces following the drawn centreline in space, each with a profile that
  // stays inside the painted tube in 2D: straight flared intake, five short elbow sections and the ribbed outlet.
  // Their 3D centres sit on the tilted plane through the effect origin, level with the painted face.
  const hosePos = (cx: number, cy: number): [number, number, number] => {
    const y = LIFT + k * cy;
    return [k * cx, DEPTH_K * y, y];
  };
  const hoseSolid = (profile: [number, number][], segments: number, cx: number, cy: number, tilt: number): void => {
    fx.mesh({
      name: 'hose', pos: hosePos(cx, cy), size: 1, geometry: { kind: 'lathe', profile, segments },
      tilt, color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.12,
      close: { alpha: keys([0, 1], [0.02, 0], [1, 0]) }, fallback: 'none',
    });
  };
  const solidRadius = (run: number, scale: number): number => k * scale * hoseRadius(run, bore);

  // Flared glass intake, split into a lower flare and an upper neck with its collar.
  hoseSolid(
    [[solidRadius(0, INTAKE_SCALE), -0.14 * k], [solidRadius(0.14, INTAKE_SCALE), 0],
      [solidRadius(0.28, INTAKE_SCALE), 0.14 * k]],
    5, 0, 0.14, 0,
  );
  hoseSolid(
    [0.28, 0.36, 0.41, 0.44, 0.49, 0.52].map((run): [number, number] => [
      solidRadius(run, NECK_SCALE), (run - 0.40) * k,
    ]),
    5, 0, 0.40, 0,
  );
  // Quarter-turn elbow: short straight sections along the bend, tilted through the horizontal-to-vertical turn.
  const arms = 5;
  const da = Math.PI / 2 / arms;
  for (let j = 0; j < arms; j++) {
    const alpha = (j + 0.5) * da;
    const cx = bend * (1 - Math.cos(alpha));
    const cy = 0.52 + bend * Math.sin(alpha);
    const rad = solidRadius(0.52 + bend * alpha, ELBOW_SCALE);
    const half = bend * Math.sin(da / 2) * k;
    const tilt = Math.atan(Math.sqrt(0.75) * Math.tan(alpha));
    hoseSolid([[rad, -half], [rad, half]], 5, cx, cy, tilt);
  }
  // Ribbed outlet hose lying level, out to the right. It stops a little short of the painted cut end so its flat
  // silhouette stays inside the painted tube's opaque core.
  const endX = 1.43;
  const len = (endX - bend) * k;
  hoseSolid(
    RIB.map((rib, j) => [k * OUTLET_SCALE * bore * rib, -len / 2 + (j * len) / (RIB.length - 1)] as [number, number]),
    4, (bend + endX) / 2, 0.52 + bend, Math.PI / 2,
  );

  fx.shape(siphonHose, {
    name: 'hose', dur: 3, size: 1.7 * k, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    pos: [0, LIFT, -DEPTH_K * LIFT], facing: [0, DEPTH_K, 1],
    p: { bore, bend }, close: { size: keys([0, 1], [0.32, 1], [0.76, 0]) },
  });

  // Give every chip its own tumble and orbit, but keep its centre on the suction path.
  const n = Math.round(count * fx.intensity * (calm ? 0.65 : 1));
  for (let i = 0; i < n; i++) {
    const phase = seed + fx.rand.range(0, 1) * tau;
    const lane = 0.5 + fx.rand.range(0, 1) * 0.55;
    const start = (i + fx.rand.range(0, 1)) / n;
    const size = flake * k * (0.53 + fx.rand.range(0, 1) * 0.6);
    const at = (u: number) => (start + u * laps) % 1;
    const scale = (t: number) => size * Math.min(1, t * 9, (1 - t) * 8) * (1 - 0.35 * t);
    fx.ribbon({
      name: 'debris', dur: 3, segments: 4,
      path: (s, u) => {
        const t = at(u);
        const [x, y, z] = point(t, phase, lane);
        const a = phase + t * tau * (calm ? 0.5 : 2);
        const d = (s - 0.5) * scale(t) * 2.6;
        return [x + d * Math.cos(a), y + d * Math.sin(a), z + d * Math.sin(a + phase) * 0.85];
      },
      width: u => scale(at(u)) * 1.55,
      taper: s => 0.28 + 0.72 * Math.sin(Math.PI * s),
      color: i % 3 ? ['accent', 'accent', 'core'] : ['secondary', 'primary'],
      close: { size: keys([0, 1], [0.43, 0]), alpha: keys([0, 1], [0.43, 0]) },
    });
  }
  for (let i = 0; i < Math.round(fx.p.bubbles! * fx.intensity); i++) {
    const phase = seed + fx.rand.range(0, tau);
    const offset = fx.rand.range(0, 1);
    const at = (u: number) => (offset + u * laps) % 1;
    const radiusAt = (t: number) => k * (0.055 + 0.022 * (i % 3)) * Math.min(1, t * 7, (1 - t) * 7);
    fx.ribbon({
      name: 'bubbles', dur: 3, segments: 12,
      path: (s, u) => {
        const t = at(u);
        const [x, y, z] = point(t, phase, 0.93);
        const a = tau * s;
        return [x + radiusAt(t) * Math.cos(a), y + radiusAt(t) * Math.sin(a), z + radiusAt(t) * Math.sin(a) * 0.9];
      },
      width: u => radiusAt(at(u)) * 0.56, color: ['primary', 'core', 'secondary', 'primary'],
      close: { size: shut, alpha: shut },
    });
  }
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.24, pitch: 1.3 });
};

export default defineEffect({
  id: 'water.aquarium-siphon',
  title: 'Aquarium siphon',
  category: 'water',
  use: 'Place the intake at the gravel vacuum mouth while collecting tank debris, then stop it or set a hold for a single pickup.',
  find: {
    en: ['aquarium hose sucking debris swirl', 'gravel vacuum', 'fish tank cleaning', 'siphon suction vortex', 'underwater filter intake'],
    zh: ['鱼缸换水', '虹吸管吸走杂物', '吸砂器', '水下吸力漩涡', '水族箱清洁'],
  },
  events: ['pickup.item'],
  timing: 'loop', duration: 3, release: 0.55,
  center: [0, LIFT], extent: 1.8, extentMax: 2.35,
  kind: 'vortex', objects: ['hose'],
  params: {
    radius: { default: 1.32, min: 0.78, max: 1.8, about: 'Outer radius of the spiral near the gravel.' },
    depth: { default: 1.32, min: 0.88, max: 1.78, about: 'Distance below the mouth where debris starts to lift.' },
    bore: { default: 0.16, min: 0.11, max: 0.22, about: 'Inside radius of the pickup hose.' },
    bend: { default: 0.68, min: 0.38, max: 0.91, about: 'Bend radius of the flexible outlet.' },
    curl: { default: 1.38, min: 0.72, max: 2.1, about: 'Turns each chip makes before entering the tube.' },
    bubbles: { default: 7, min: 3, max: 12, about: 'Air bubbles entrained in the water around the debris.' },
    count: { default: 28, min: 14, max: 42, about: 'Number of suspended flakes and grains.' },
    flake: { default: 0.098, min: 0.052, max: 0.133, about: 'Size of the tumbling debris.' },
    current: { default: 0.1, min: 0.045, max: 0.14, about: 'Thickness of the curved water streaks.' },
    pull: { default: 2, min: 1, max: 3, about: 'Number of complete suction passes per cycle, rounded to whole passes.' },
  },
  variants: {
    plantedTank: { about: 'A slow intake catches large green scraps from a planted tank.', colors: ['#49d2bd', '#166d79', '#aad646'], params: { flake: 0.11, pull: 1, count: 17 } },
    sandCloud: { about: 'A broad current pulls a cloud of fine sand out of the gravel.', colors: ['#88dfff', '#366497', '#efa849'], params: { radius: 1.75, count: 42, flake: 0.053, curl: 1.9 } },
    narrowJet: { about: 'A slim hose draws a tight, fast jet from between rocks.', params: { radius: 0.8, depth: 1.7, bore: 0.115, pull: 3, current: 0.045 }, speed: 1.2 },
    glowingStream: {
      about: 'Bright luminous water glows and rushes fast through the siphon bend.',
      colors: ['#35e9ff', '#0a6bd6', '#eaffff'],
      glow: 2.4, brightness: 1.1, saturation: 1.3, speed: 1.35,
      params: { current: 0.14, pull: 3, curl: 1.75, count: 16, flake: 0.062, bubbles: 10 },
      parts: {
        current: { glow: 3, brightness: 1.18, size: 1.32, colors: ['#3ff2ff', '#0a86e0', '#eaffff'] },
        hose: { glow: 2.2, brightness: 1.18, opacity: 0.72, colors: ['#2bd4ff', '#0a78c8', '#e6fdff'] },
        debris: { density: 0.44, size: 0.72, opacity: 0.75 },
        bubbles: { glow: 2.4, brightness: 1.35, size: 1.1 },
      },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
