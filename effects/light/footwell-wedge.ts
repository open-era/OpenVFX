import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  footwellBeam,
  footwellLamp,
  footwellPedals,
  footwellPool,
  footwellShell,
} from '../../shapes/light-footwell-wedge.ts';

type Params = 'reach' | 'spread' | 'lens' | 'flicker' | 'motes' | 'drift' | 'haze' | 'shadow' | 'pad';

// 3 s period: 45 drawings at 15 fps (toon) and 36 at 12 fps (pixel), and both mote lives divide it.
const PERIOD = 3;
// The wedge draws back into the lamp over the release, while the cavity and pedals close shut.
const RELEASE = 0.75;
const ATTACK = 0.4;
// Cavity geometry in effect units: origin on the footwell floor, firewall at +0.95, dash at 1.70, open side at -1.0.
const HALF: readonly [number, number] = [1.05, 0.9];
const QCX = 0;
const QCY = 0.85;
const LX = -0.3;
const LY = 1.6;

/** Shared builder for the normal and the reduced-motion play; `calm` steadies the flicker and stills the dust drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, spread, lens, flicker, motes, drift, haze, shadow, pad } = fx.p;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const phase2 = fx.rand.next();
  const phase3 = fx.rand.next();
  // Seeded breathing wave 0..1 that repeats exactly every period (whole cycles only).
  const wave = (u: number): number =>
    clamp01(0.5 + 0.30 * Math.sin(TAU * (2 * u + phase)) + 0.14 * Math.sin(TAU * (5 * u + phase2)) + 0.06 * Math.sin(TAU * (9 * u + phase3)));
  // Lamp brightness: 1 steady with flicker 0, dipping deeply with flicker 1; reduced motion holds it steady.
  const levelAt = (u: number): number => (calm ? 0.96 : 1 - 0.42 * flicker * wave(u));
  // Close curves: everything is gone well before the release ends, in flat and soft themes alike.
  const shut = keys([0, 1], [0.72, 0]);
  const shutLate = keys([0, 1], [0.8, 0]);
  const drawBack = (e: number): number => 1 - ease.in(clamp01(e / 0.85));
  const fadeOut = keys([0, 1], [0.55, 0]);
  const motesRate = motes * fx.intensity;

  // ---- 1. Recessed footwell cavity (scenery object): back wall, mat and trim, behind the light.
  fx.shape(footwellShell, {
    name: 'well',
    pos: [QCX, QCY],
    size: [HALF[0], HALF[1]],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.16 : 0.05,
    p: { cx: QCX, cy: QCY },
    close: { size: shut, alpha: fadeOut },
  });

  // ---- 2. Warm wedge of light in the well: an upright box of haze on 3D hosts, the fan of light in 2D.
  fx.volume({
    name: 'wedge',
    material: 'holy',
    fallback: footwellBeam,
    pos: [QCX, QCY],
    size: [HALF[0], HALF[1]],
    thickness: 0.62,
    density: (u) => clamp01(haze * 1.15 * (0.78 + 0.22 * levelAt(u))),
    turbulence: 0.5,
    flow: calm ? 0.12 : 0.32,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? 0.55 : 0.12,
    p: { cx: QCX, cy: QCY, lx: LX, ly: LY, len: reach, spread, reach: 1, lev: levelAt, shadow, pad, cover: 1 },
    close: { p: { reach: drawBack, cover: drawBack }, size: shutLate, alpha: fadeOut },
  });

  // The lamp's warm fan unfolding from the lens as the light comes on (once at the start, not every period).
  fx.shape(footwellBeam, {
    name: 'wedge',
    loop: false,
    dur: 0.45,
    pos: [QCX, QCY],
    size: [HALF[0], HALF[1]],
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? 0.62 : 0.14,
    p: {
      cx: QCX,
      cy: QCY,
      lx: LX,
      ly: LY,
      len: reach,
      spread,
      reach: (u) => 0.12 + 0.88 * ease.outCubic(clamp01(u)),
      lev: (u) => 1.12 * levelAt(u),
      shadow,
      pad,
      cover: 1,
    },
  });

  // ---- 3. Warm pool of light on the footwell floor plane (ground contact in 3D, an ellipse at the well floor in 2D).
  fx.shape(footwellPool, {
    name: 'wedge',
    space: 'ground',
    pos: [0.02, 0.28],
    size: [1.06, 0.56],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.45 : 0.1,
    p: { len: reach, reach: 1, lev: levelAt, shadow, pad, cover: 1 },
    close: { p: { cover: drawBack }, size: shutLate, alpha: fadeOut },
  });

  // ---- 4. Brake and accelerator pedals (scenery object) hanging from the dash in front of the wedge.
  fx.shape(footwellPedals, {
    name: 'pedals',
    pos: [QCX, QCY],
    size: [HALF[0], HALF[1]],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.2 : 0.06,
    p: { cx: QCX, cy: QCY, pad, lev: levelAt },
    close: { size: shut, alpha: fadeOut },
  });

  // ---- 5. The courtesy lamp lens under the dash, flush against the ceiling, with the light it throws down.
  fx.shape(footwellLamp, {
    name: 'lamp',
    // Centred 0.12 below the ceiling (y = 1.70), with the quad reaching well above and around the fixture.
    pos: [LX, 1.7 - 0.12 * lens],
    size: [0.52 * lens, 0.34 * lens],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.8 : 0.16,
    p: { lev: (u) => levelAt(u) * 1.04 },
    close: { size: keys([0, 1], [0.7, 0]), p: { lev: drawBack } },
  });
  fx.light({
    name: 'lamp',
    pos: [LX * 0.5, 1.0],
    color: 'primary',
    intensity: (u) => 0.85 * levelAt(u),
    radius: 2.3 * Math.max(0.8, reach),
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- 6. Dust specks turning in the warm wedge. Longest life 1.5 s divides the 3 s period exactly.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: motesRate,
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 0.92, h: 1.1, d: 0.5, at: [0.02, 0.88, 0.05] },
    dir: 0,
    spread: TAU,
    speed: [0.02 * (0.3 + drift), 0.12 * (0.3 + drift)],
    gravity: 0.55,
    drag: 0.85,
    size: soft ? [0.032, 0.062] : [0.04, 0.07],
    sizeOver: keys([0, 0.25], [0.35, 1], [0.8, 1], [1, 0.2]),
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.72, 1], [1, 0]),
    flow: { strength: 0.04 + 0.15 * drift, scale: 0.55, scroll: calm ? 0.15 : 0.55, z: 0.45 * drift },
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.9 : 0.2,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // Sounds: the switch click, a soft lamp hum while lit, and a click as it goes out.
  fx.sound('click', { volume: 0.32, pitch: 1.1 });
  fx.sound('hum', { loop: true, volume: 0.26, pitch: 0.9 });
  fx.sound('click', { when: 'stop', volume: 0.28, pitch: 0.85 });
}

export default defineEffect({
  id: 'light.footwell-wedge',
  title: 'Footwell light wedge',
  category: 'light',
  kind: 'lightcast',
  objects: ['well', 'pedals'],
  needs: ['light'],
  use: 'A warm courtesy light glowing in a recessed car footwell: place it on the footwell floor under the dashboard, with the firewall to the right, and stop it when the door shuts or the cabin dims.',
  find: {
    en: ['footwell light', 'warm light wedge in footwell', 'courtesy light under dash', 'car footwell glow', 'interior footwell lamp', 'warm cabin light wedge', 'pedal well light'],
    zh: ['脚窝灯', '车内地板暖光', '仪表台下暖光', '脚部空间灯光', '脚窝暖光楔形'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [0, 0.86],
  extent: 1.2,
  params: {
    reach: { default: 1, min: 0.55, max: 1.35, about: 'Reach of the light wedge across the footwell; lower draws the light back toward the lamp, higher floods the whole well.' },
    spread: { default: 1, min: 0.65, max: 1.35, about: 'How wide the fan of light opens across the firewall and floor.' },
    lens: { default: 1, min: 0.6, max: 1.4, about: 'Size of the courtesy lamp lens under the dashboard.' },
    flicker: { default: 0.35, min: 0, max: 1, about: 'Depth of the warm lamp flicker; 0 holds a steady light.' },
    motes: { default: 14, min: 0, max: 40, about: 'Dust specks drifting in the light per second; 0 for none.' },
    drift: { default: 0.45, min: 0, max: 1, about: 'How briskly the dust drifts and curls in the beam; 0 lets it hang nearly still.' },
    haze: { default: 0.7, min: 0, max: 1.4, about: 'Thickness of the warm haze filling the beam; 0 for clear air with only the surface light.' },
    shadow: { default: 0.55, min: 0, max: 1, about: 'How deeply the pedals cut their shadow bands across the wedge; 0 for no shadow bands.' },
    pad: { default: 1, min: 0.6, max: 1.4, about: 'Size of the pedal pads and the width of the shadows they cast.' },
  },
  variants: {
    amberCabin: {
      about: 'A classic warm amber courtesy light with a slightly wider reach and soft haze.',
      colors: ['#ffb24a', '#ff7a1e', '#ffe2a8', '#fff6e0'],
      params: { reach: 1.06, spread: 1.05, flicker: 0.5, motes: 16, haze: 0.9 },
    },
    coolLed: {
      about: 'A modern ice-blue LED footwell strip: wide, completely steady and full of drifting dust.',
      colors: ['#4ec3ff', '#7a6bff', '#bfefff', '#eaffff'],
      params: { reach: 1.12, spread: 1.25, flicker: 0, motes: 26, haze: 0.5, shadow: 0.4 },
    },
    dimNight: {
      about: 'A dim narrow night-time glow deep in the well, with few dust specks and a failing warm flicker.',
      params: { reach: 0.7, spread: 0.72, lens: 0.8, flicker: 0.8, motes: 4, drift: 0.2, haze: 0, shadow: 0.75 },
      brightness: 0.85,
    },
    courtesyWide: {
      about: 'A wide, bright courtesy wash when the door opens: big lens, broad fan, heavy haze and plenty of dust.',
      params: { reach: 1.25, spread: 1.3, lens: 1.3, flicker: 0.14, motes: 30, haze: 1.15, shadow: 0.35, pad: 1.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
