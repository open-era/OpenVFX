import { defineEffect, fade, keys, TAU, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { wellFrame, wellMist } from '../../shapes/wooden-well-frame.ts';

const ELEV = 0.8660254;
const DEP = 0.5;
const DURATION = 3;
const RELEASE = 2 / 3;
const CURB_H = 0.42;

type Param = 'span' | 'height' | 'wellR' | 'wheelR' | 'timber' | 'sway' | 'cycles' | 'turn' | 'ropeSwing' | 'dust' | 'mist';

function scene(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const grain = fx.rand.range(0, 13);
  const cycles = Math.max(1, Math.round(p.cycles));
  const calmK = calm ? 0.35 : 1;

  // A gust envelope once per loop and the sway itself, both periodic so the loop closes cleanly.
  const env = (u: number): number => 0.62 + 0.38 * Math.cos(TAU * u + phase * 0.7);
  const leanAt = (u: number): number => p.sway * calmK * env(u) * Math.sin(TAU * cycles * u + phase);
  const pitchAt = (u: number): number => -0.55 * leanAt(u);
  const spinAt = (u: number): number => -p.turn * calmK * env(u) * Math.sin(TAU * cycles * u + phase - 0.55);
  const swingAt = (u: number): number => -p.ropeSwing * calmK * env(u) * Math.sin(TAU * cycles * u + phase - 1.15);

  // One square quad around the whole timber frame, shared by every piece so the joints line up in three dimensions.
  const topH = CURB_H + p.height + 0.42;
  const halfX = Math.max(p.span * 1.42 + (p.height + 0.42) * p.sway + 0.42, p.wellR * 1.08 + 0.2, 0.95);
  const topY = ELEV * topH + 0.3;
  const botY = -DEP * p.wellR * 1.18 - 0.22;
  const quadY = (topY + botY) * 0.5;
  const quadL = Math.max(halfX, (topY - botY) * 0.5) + 0.08;
  const close = { size: (u: number): number => Math.max(0, 1 - u * u) };
  const frame = {
    pos: [0, quadY] as [number, number], size: [quadL, quadL] as [number, number], close, glow: 0,
  };
  const base = {
    lean: (u: number) => leanAt(u), pitch: (u: number) => pitchAt(u), spin: (u: number) => spinAt(u),
    swing: (u: number) => swingAt(u), span: p.span, height: p.height, wellR: p.wellR, curbH: CURB_H,
    wheelR: p.wheelR, timber: p.timber, quadL, quadY, grain,
  };

  // 1. The stone curb and dark shaft of the well, still while the timber frame rocks above it.
  fx.shape(wellFrame, {
    ...frame, name: 'well', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...base, part: 0, lean: 0, pitch: 0, spin: 0, swing: 0 },
  });

  // 2. The rim cap: a real ring mesh on the ground plane, with a flat ring fallback for hosts without 3D meshes.
  fx.mesh({
    name: 'well', geometry: 'ring3', pos: [0, 0, CURB_H], size: p.wellR, count: 1, variation: 0.02,
    rot: 0, tilt: 0, speed: 0, lift: 0, gravity: 0, spin: 0, drag: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.08, alpha: 1, close,
    fallback: {
      shape: ring, spec: {
        pos: [0, ELEV * CURB_H], size: p.wellR, color: 'primary', color2: 'secondary', glow: 0, close,
        p: { radius: 0.88, width: 0.18, bloom: 0 },
      },
    },
  });

  // 3. Damp air rising out of the shaft as a volume, with a soft wisp shape where volumes are not ray-marched.
  const mistK = p.mist * (calm ? 0.8 : 1);
  fx.volume({
    name: 'mist', material: 'steam', fallback: wellMist, dur: 1.5,
    pos: (u: number) => [0.16 * Math.sin(TAU * u + phase) + 0.07 * Math.sin(TAU * u * 0.5 + phase), ELEV * CURB_H + 0.16 + 0.78 * u],
    size: (u: number) => (0.42 + 0.2 * u) * (0.7 + 0.35 * mistK),
    thickness: 0.85, density: 0.45 + 0.55 * mistK, turbulence: 0.9 * mistK, flow: 0.5,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.18,
    alpha: keys([0, 0], [0.22, 0.62], [0.62, 0.5], [1, 0]),
    p: { width: 0.62 + 0.45 * mistK, phase },
    close: { size: (u: number) => Math.max(0, 1 - u * 2.4) },
  });

  // 4. Two timber posts with diagonal braces.
  fx.shape(wellFrame, {
    ...frame, name: 'posts', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...base, part: 1 },
  });

  // 5. Crossbeam across the post tops.
  fx.shape(wellFrame, {
    ...frame, name: 'beam', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...base, part: 2 },
  });

  // 6. Pulley wheel with spokes and hub, turning with the rope.
  fx.shape(wellFrame, {
    ...frame, name: 'pulley', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...base, part: 3 },
  });

  // 7. Hemp rope over the pulley, down into the shaft and tied off on the right post.
  fx.shape(wellFrame, {
    ...frame, name: 'rope', color: 'accent', color2: 'core', color3: 'secondary',
    p: { ...base, part: 4 },
  });

  // 8. Hanger straps, axle pin and crank handle in front of the wheel.
  fx.shape(wellFrame, {
    ...frame, name: 'pulley', color: 'secondary', color2: 'accent', color3: 'core',
    p: { ...base, part: 5 },
  });

  // 9. Windblown dust motes and loose wood flecks drifting through the frame in three dimensions.
  const dustK = p.dust * fx.intensity;
  fx.field({
    name: 'dust', sprite: 'mote', rate: dustK, life: [0.5, 1],
    from3d: { shape: 'box', at: [0, 1.15, 0], w: 2.2, h: 2.2, d: 1.4 },
    dir: 0, spread: 0.5, speed: [0.3 * k, 0.95 * k], drag: 0.45, gravity: 0.16, gravityZ: 0.04,
    flow: { strength: 0.22, scale: 0.8, scroll: 0.9, z: 0.1 },
    size: [0.04, 0.09], sizeOver: (u: number) => 0.7 + 0.3 * Math.sin(Math.PI * u),
    alphaOver: fade(0.18, 0.35), color: ['core', 'primary', 'accent'], glow: 0.55,
    close: { size: (u: number) => Math.max(0, 1 - u * 3) },
  });
  fx.field({
    name: 'dust', sprite: 'shard', rate: dustK * 0.32, life: [0.5, 1],
    from3d: { shape: 'box', at: [0, 1.7, 0], w: 2.2, h: 1.3, d: 1.0 },
    dir: 0, spread: 0.45, speed: [0.5 * k, 1.4 * k], drag: 0.6, gravity: 0.7, gravityZ: 0.08,
    rot: [0, TAU], spin: [-5, 5], size: [0.055, 0.11], alphaOver: fade(0.15, 0.3),
    color: ['accent', 'primary', 'secondary'], glow: 0.12,
    close: { size: (u: number) => Math.max(0, 1 - u * 3) },
  });

  fx.sound('wind', { loop: true, volume: 0.26, pitch: 0.72 });
  for (let i = 0; i < cycles; i++) {
    fx.sound('click', { at: DURATION * (0.5 + i) / cycles, pitch: 0.36 + 0.04 * i, volume: 0.14 });
  }
}

export default defineEffect({
  id: 'ambient.wooden-well-frame',
  title: 'Wooden well pulley frame swaying',
  category: 'ambient',
  use: 'Place over a courtyard well to rock its timber pulley frame and hanging rope in the wind, pushing dust and a little damp mist out of the shaft.',
  find: {
    en: ['wooden well pulley frame swaying', 'swaying well frame', 'timber well support rocking in wind', 'old well pulley creaking in breeze', 'well crossbeam rocking'],
    zh: ['木井架摇晃', '井口木架和滑轮随风摇摆', '老水井辘轳架晃动', '木井架滑轮', '风中摇摆的木井架'],
  },
  events: ['ambient.dust', 'weather.storm'],
  timing: 'loop', duration: DURATION, release: RELEASE,
  center: [0, 0.95], extent: 2.05, extentMax: 2.45,
  kind: 'jolt', objects: ['posts', 'beam', 'pulley', 'well', 'rope'],
  params: {
    span: { default: 0.92, min: 0.72, max: 1.12, about: 'Half the spacing between the two timber posts in units.' },
    height: { default: 1.83, min: 1.45, max: 2.2, about: 'Height of the posts from the stone rim to the crossbeam in units.' },
    wellR: { default: 1.25, min: 1, max: 1.5, about: 'Outer radius of the stone well curb in units.' },
    wheelR: { default: 0.42, min: 0.3, max: 0.54, about: 'Radius of the pulley wheel in units.' },
    timber: { default: 0.26, min: 0.2, max: 0.34, about: 'Thickness of the squared timbers and the pulley straps.' },
    sway: { default: 0.095, min: 0.02, max: 0.14, about: 'Peak lean of the frame in radians to either side.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Complete sway cycles per loop, rounded to a whole number.' },
    turn: { default: 0.75, min: 0.15, max: 1.8, about: 'Peak rocking turn of the pulley wheel in radians.' },
    ropeSwing: { default: 0.1, min: 0.02, max: 0.2, about: 'Pendulum swing of the hanging rope in radians.' },
    dust: { default: 34, min: 6, max: 64, about: 'Windblown dust motes drifting past the frame each second.' },
    mist: { default: 0.55, min: 0.15, max: 1, about: 'Strength of the damp mist rising from the well shaft.' },
  },
  variants: {
    gale: {
      about: 'A cold blue-grey storm wind rocks the frame hard and fast, whipping dust across the yard.',
      colors: ['#9fb6c9', '#3d4759', '#e8f6ff'],
      speed: 1.15, params: { sway: 0.12, cycles: 3, dust: 56, mist: 0.8, turn: 1.3, ropeSwing: 0.18 },
    },
    oldOak: {
      about: 'Heavy dark oak timbers rock slowly and broadly with barely any dust in the air.',
      colors: ['#b67b45', '#4a2a15', '#ffd48a'],
      speed: 0.85, params: { timber: 0.34, span: 1.06, height: 2.05, cycles: 1, sway: 0.095, dust: 12, ropeSwing: 0.12 },
    },
    mistyDawn: {
      about: 'A cool pale dawn frame rocks gently while thick mist pours out of the well mouth.',
      colors: ['#cfe2dc', '#5c7680', '#f2fffb'],
      speed: 0.8, params: { mist: 1, dust: 6, cycles: 1, sway: 0.05, ropeSwing: 0.05, turn: 0.35 },
    },
    dryWind: {
      about: 'A dry gusty afternoon spins the light pulley quickly and scatters a cloud of wood flecks.',
      colors: ['#dca75e', '#7a4e24', '#fff0c2'],
      speed: 1.3, params: { dust: 64, mist: 0.15, cycles: 4, sway: 0.11, turn: 0.4, wheelR: 0.52, timber: 0.22 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
