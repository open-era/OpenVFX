import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { gatewaySpill, gatewayVeil, watchEye } from '../../shapes/broken-gateway-watch.ts';

type Params = 'span' | 'glowSize' | 'gaze' | 'blink' | 'breath' | 'motes' | 'drift' | 'rubble' | 'spill';

/** Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so the watch breathes cleanly on a loop. */
const PERIOD = 2;
const RELEASE = 0.72;
/** Depth of the extruded stonework in base units. */
const DEPTH = 0.46;
/** Height where the arch curve springs from the two jambs. */
const ARCH_SPRING = 1.82;

/** The stone that sinks away when the play stops: holds, then shrinks shut within the release. */
const SINK = keys([0, 1], [0.55, 1], [1, 0]);

/** Points along a circle about the arch centre (0, ARCH_SPRING), from angle a0 to a1 in degrees, in [right, up]. */
function arc(r: number, a0: number, a1: number, steps: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    out.push([Math.cos(a) * r, ARCH_SPRING + Math.sin(a) * r]);
  }
  return out;
}

// The taller left jamb and arch shoulder, snapped off in a ragged edge near the crown.
const LEFT_GATE: Vec2[] = [
  [-1.52, 0], [-0.92, 0], ...arc(0.92, 180, 72, 8),
  [0.41, 2.79], [0.27, 2.86], [0.44, 2.97], [0.32, 3.05],
  ...arc(1.34, 78, 180, 8),
  [-1.34, 0.26], [-1.52, 0.26],
];

// The shorter right jamb with a broken stub of the arch rising from it.
const RIGHT_GATE: Vec2[] = [
  [0.92, 0], [1.52, 0], [1.52, 0.26], [1.34, 0.26], ...arc(1.34, 0, 40, 5),
  [0.95, 2.62], [0.99, 2.54], [0.84, 2.49], [0.88, 2.41],
  ...arc(0.92, 36, 0, 4),
];

// The broken keystone where it fell at the foot of the arch, resting on the ground.
const FALLEN_STONE: Vec2[] = [
  [-0.45, 0], [0.44, 0], [0.38, 0.20], [0.48, 0.38], [0.20, 0.34], [0.12, 0.54],
  [-0.16, 0.42], [-0.26, 0.60], [-0.38, 0.36], [-0.52, 0.18],
];

/** Shared builder for the full and the reduced-motion (`calm`) play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, glowSize, gaze, blink, breath, motes, drift, rubble, spill } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const S = span;
  const seed = fx.rand.range(-1, 1);

  // The watch beat: one slow breath and one blink across the cycle; the gaze drifts from side to side.
  const swell = (u: number): number => 0.5 - 0.5 * Math.cos(u * TAU);
  const glowK = (u: number): number => 1 - breath * 0.5 * swell(u);
  const pulse = (u: number): number => 1 + 0.07 * breath * Math.sin(u * TAU);
  const lid = (u: number): number => {
    const d = Math.abs(u - 0.62);
    return d < 0.09 ? ease.smooth(clamp01(1 - d / 0.09)) : 0;
  };
  const open = (u: number): number => 1 - blink * lid(u);
  const lookK = calm ? 0.45 : 1;
  const look = (u: number): number => gaze * lookK * Math.sin(u * TAU + seed * 0.6);

  // ---- 1. Pale light spilling out of the gateway across the floor toward the viewer.
  const spillW = 0.92 * S * spill * k;
  const spillD = 0.62 * S * spill * k;
  fx.shape(gatewaySpill, {
    name: 'spill',
    space: 'ground',
    pos: [0, -0.47 * S, 0.02 * S],
    size: [u => spillW * pulse(u), u => spillD * (0.5 + 0.5 * pulse(u))],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.32,
    p: { flicker: glowK },
    close: { size: SINK },
  });

  // ---- 2. The broken stone gateway: two solid arch halves, the fallen keystone and loose rubble at the foot.
  const stone = { color: 'secondary' as const, color2: 'accent' as const, color3: 'primary' as const, rim: 0.62, emissive: 0.16 };
  const hold = { loop: true, close: { size: SINK } };
  fx.mesh({
    name: 'gateway', ...hold, geometry: { kind: 'extrude', outline: LEFT_GATE, depth: DEPTH, bevel: 0.035 },
    size: S, pos: [0, 0, 0], variation: 0, ...stone, fallback: 'none',
  });
  fx.mesh({
    name: 'gateway', ...hold, geometry: { kind: 'extrude', outline: RIGHT_GATE, depth: DEPTH, bevel: 0.035 },
    size: S, pos: [0, 0, 0], variation: 0, ...stone, fallback: 'none',
  });
  fx.mesh({
    name: 'gateway', ...hold, geometry: { kind: 'extrude', outline: FALLEN_STONE, depth: 0.4, bevel: 0.035 },
    size: S, pos: [0.78 * S, -0.6 * S, 0], rot: -0.55, variation: 0, ...stone, fallback: 'none',
  });
  const chunks = Math.round(rubble * fx.intensity);
  if (chunks > 0) {
    fx.mesh({
      name: 'gateway', ...hold, geometry: 'chunks', count: chunks, size: 0.105 * S, radius: 0.36 * S,
      pos: [1.02 * S, -0.22 * S, 0.09 * S], rot: 0.7, variation: 0.85, speed: 0, lift: 0, gravity: 0, spin: 0,
      ...stone, fallback: 'none',
    });
  }

  // ---- 3. A tall pale veil of light hanging in the broken opening, behind the watching eye.
  fx.shape(gatewayVeil, {
    name: 'veil',
    pos: [0, 1.58 * S, -0.06 * S],
    size: [u => 0.86 * S * k * pulse(u), 1.6 * S * k],
    color: 'accent', color2: 'primary', color3: 'core',
    glow: 0.3,
    p: { flicker: glowK, look: u => look(u) * 0.7 },
    close: { size: SINK },
  });

  // ---- 4. The watcher: a pale eye of light in the opening, blinking and scanning, with a soft light of its own.
  const eyeR = 0.84 * S * k * glowSize;
  fx.shape(watchEye, {
    name: 'watcher',
    pos: [0.02 * S, 1.52 * S, 0.06 * S],
    size: [u => eyeR * pulse(u), u => eyeR * (1 + 0.08 * breath * Math.sin(u * TAU))],
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.38,
    p: {
      open,
      look,
      dilate: u => 0.35 + 0.4 * breath * swell(u),
      glow: glowK,
    },
    close: { size: SINK },
  });
  fx.light({
    name: 'watcher',
    color: 'accent',
    pos: [0, 1.45 * S],
    radius: 3.0 * S * spill,
    intensity: u => 1.05 * glowK(u),
    close: { alpha: keys([0, 1], [0.45, 1], [1, 0]) },
  });

  // ---- 5. Pale specks drifting through the broken gateway in space.
  const driftK = drift * (calm ? 0.45 : 1);
  fx.field({
    name: 'motes',
    sprite: 'mote',
    count: Math.max(1, Math.round(motes * fx.intensity)),
    emit: PERIOD,
    life: [1, PERIOD],
    from3d: { shape: 'box', at: [0, 1.55 * S, 0], w: 1.85 * S, h: 2.3 * S, d: 0.85 * S },
    speed: [0.35 * driftK, 1.3 * driftK],
    drag: 0.65,
    gravity: -0.05,
    flow: { strength: 0.06, scale: 0.9, scroll: 0.55, z: 0.05 },
    size: [0.03 * k, 0.072 * k],
    sizeOver: u => 0.55 + 0.45 * Math.sin(Math.PI * u),
    alphaOver: u => clamp01(u / 0.18) * clamp01((1 - u) / 0.45),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.8 : 0.12,
    close: { size: SINK },
  });

  fx.sound('hum', { loop: true, pitch: 0.72, volume: 0.2 });
  fx.sound('chime', { when: 'stop', pitch: 0.62, volume: 0.16 });
}

export default defineEffect({
  id: 'light.broken-gateway-watch',
  title: 'Broken gateway pale glow',
  category: 'light',
  use: 'Place on the ground where a ruined stone gateway stands open, with a pale eye of light watching through its broken arch.',
  find: {
    en: ['broken gateway pale glow', 'pale eye watching from ruined arch', 'watching glow in broken gate', 'haunted ruined gateway', 'pale watcher in stone archway'],
    zh: ['破损拱门里的苍白目光', '残破门楼下守望的微光', '废墟拱门苍白辉光', '守望的幽光'],
  },
  events: ['teleport.gate', 'portal.open'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.2,
  extentMax: 2.95,
  center: [0, 1.06],
  kind: 'glow',
  objects: ['gateway'],
  params: {
    span: { default: 1, min: 0.78, max: 1.24, about: 'Scale of the whole broken gateway and the opening it encloses.' },
    glowSize: { default: 1, min: 0.62, max: 1.45, about: 'Size of the pale watcher eye and its halo.' },
    gaze: { default: 0.65, min: 0, max: 1, about: 'How far the pupil drifts from side to side each cycle; 0 keeps a still forward gaze.' },
    blink: { default: 0.55, min: 0, max: 0.85, about: 'How far the eyelid closes at each blink; 0 for a steady open eye.' },
    breath: { default: 0.45, min: 0, max: 1, about: 'How much the pale glow swells and dims each cycle; 0 holds it steady.' },
    motes: { default: 44, min: 10, max: 100, about: 'Pale specks drifting through the broken gateway each cycle.' },
    drift: { default: 0.35, min: 0.1, max: 0.7, about: 'How fast the pale specks wander, in units per second.' },
    rubble: { default: 5, min: 0, max: 9, about: 'Loose stone chunks at the broken foot of the gateway; 0 for none.' },
    spill: { default: 1, min: 0.55, max: 1.45, about: 'Reach of the pale light spilling across the floor.' },
  },
  variants: {
    moonlit: {
      about: 'Cool blue moonlight fills the broken arch while the eye watches lazily over wide silver spill.',
      colors: ['#bfe2ff', '#4a5f9e', '#8fb7e8', '#ffffff'],
      speed: 0.8,
      params: { motes: 74, drift: 0.24, spill: 1.28, glowSize: 1.12, gaze: 0.45 },
    },
    deepWatch: {
      about: 'A huge restless eye scans hard and blinks deep in the arch with a dense drift of pale motes.',
      params: { glowSize: 1.4, gaze: 1, blink: 0.82, breath: 0.82, motes: 94, rubble: 8, drift: 0.48 },
      speed: 1.15,
    },
    abandoned: {
      about: 'The watcher is gone and only a faint steady pale haze and a few motes remain in the ruin.',
      params: { breath: 0.12, motes: 16, drift: 0.16, rubble: 2, spill: 0.78 },
      parts: { watcher: { off: true } },
      speed: 0.72,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
