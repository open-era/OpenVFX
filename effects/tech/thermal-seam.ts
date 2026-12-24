import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role, Vec3 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { scorch } from '../../shapes/matter.ts';
import { rime } from '../../shapes/tech-thermal-seam.ts';

type Param = 'length' | 'seamWidth' | 'glowSize' | 'embers' | 'vapour' | 'frost' | 'rise' | 'pulse';

const DURATION = 2;
const RELEASE = 1.2;

// A long chamfered rail lying on the ground: outline in [right, up], thickness across depth.
const RAIL: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-1, 0], [1, 0], [1, 0.05], [0.9, 0.1], [-0.9, 0.1], [-1, 0.05]],
  depth: 0.2,
  bevel: 0.012,
};
const RAIL_TOP = 0.1;

/** Shrink-close by a curve so stood layers vanish solidly before the release ends in every theme. */
function shut(span: number): { size: (e: number) => number } {
  return { size: (e: number): number => Math.max(0, 1 - ease.in(Math.min(1, e / span))) };
}

function make(fx: Fx<Param>): void {
  const { length: L, seamWidth, glowSize, embers, vapour, frost, rise, pulse } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  // Per-play variation so two plays never draw the same frame.
  const phase = fx.rand.next();
  const rimeRot = fx.rand.range(-0.5, 0.5);
  const scarRot = fx.rand.range(-0.6, 0.6);
  const beadTurn = fx.rand.sign() * (1 + fx.rand.int(2));

  const hTop = RAIL_TOP * L;
  const heatK = 0.55 + 0.45 * glowSize;
  const poolX = 0.62 * L;
  const poolW = 0.42 * L * heatK;
  const poolD = 0.27 * L * heatK;
  const flareBase = 0.38 * (0.5 + 0.5 * glowSize);
  const beadBase = 0.30 * (0.6 + 0.4 * glowSize);

  // Two breaths per 2 s period, seamless at the loop point.
  const wave = (u: number): number => 0.5 + 0.5 * Math.sin((u * 2 + phase) * TAU);
  const breath = (u: number): number => 2 * wave(u) - 1;

  // ---- Contact marks on the floor: only under the rail (shadow, heat scar and pools, frost rime).
  fx.shape(disc, {
    name: 'contact', space: 'ground', dur: DURATION, pos: [0, 0],
    size: [1.22 * L, 0.34 * L],
    color: 'dark', color2: 'dark', alpha: 0.42, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.4 },
    close: shut(0.5),
  });
  fx.shape(scorch, {
    name: 'hotFloor', space: 'ground', dur: DURATION, pos: [-0.66 * L, 0],
    size: [0.4 * L * heatK, 0.3 * L * heatK], rot: scarRot,
    color: 'secondary', color2: 'primary', color3: 'core',
    p: { radius: 0.86, cracks: 11, heat: (u: number) => 0.55 + 0.35 * pulse * wave(u) },
    glow: soft ? 0.5 : 0.15,
    close: shut(0.55),
  });
  fx.shape(glow, {
    name: 'hotFloor', space: 'ground', dur: DURATION, pos: [-poolX, 0],
    size: [(u: number) => poolW * (1 + 0.16 * pulse * breath(u)), poolD],
    color: 'secondary', color2: 'core', alpha: soft ? 0.85 : 0.92, glow: soft ? 0.6 : 0.25,
    p: { radius: 1, power: 2.1 },
    close: shut(0.55),
  });
  fx.shape(glow, {
    name: 'coldRime', space: 'ground', dur: DURATION, pos: [poolX, 0],
    size: [(u: number) => poolW * (1 - 0.12 * pulse * breath(u)), poolD],
    color: 'accent', color2: 'core', alpha: soft ? 0.8 : 0.9, glow: soft ? 0.5 : 0.2,
    p: { radius: 1, power: 2.1 },
    close: shut(0.55),
  });
  fx.shape(rime, {
    name: 'coldRime', space: 'ground', dur: DURATION, pos: [poolX, 0],
    size: [0.44 * L * heatK, 0.31 * L * heatK], rot: rimeRot,
    color: 'accent', color2: 'core', color3: 'secondary', alpha: 1, glow: 0.15,
    p: { radius: 0.9, veins: 9, glint: 0.85 },
    close: shut(0.55),
  });

  // ---- The metal rail (object): a solid chamfered bar standing on the floor.
  fx.mesh({
    name: 'rail', dur: DURATION, geometry: RAIL, size: L, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.45, emissive: 0.04, fallback: 'none',
    close: shut(0.5),
  });

  // ---- The glowing seam along the top of the rail: hot at the left end, cold at the right, bright where they meet.
  const seamPath = (s: number): [number, number, number] => [-L * 0.97 + L * 1.94 * s, hTop + 0.04, 0];
  fx.ribbon({
    name: 'seam', dur: DURATION, segments: 24,
    path: seamPath,
    width: (u: number) => seamWidth * (1 + 0.3 * pulse * breath(u)),
    taper: (s: number) => 0.42 + 0.58 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.5),
    color: ['core', 'primary', 'secondary', 'accent'],
    alpha: 1, glow: soft ? 0.85 : 0.25,
    close: { size: shut(0.5).size, alpha: (e: number) => Math.max(0, 1 - ease.in(Math.min(1, e / 0.5))) },
  });

  // Soft halo behind the junction in soft styles only; flat themes get the crisp burst alone.
  if (soft) {
    fx.shape(glow, {
      name: 'seam', dur: DURATION, pos: [0, hTop + 0.1, 0],
      size: (u: number) => flareBase * 1.75 * (1 + 0.2 * pulse * breath(u)),
      color: 'accent', color2: 'core', alpha: 0.5, glow: 0.5,
      p: { radius: 1, power: 2.2 },
      close: shut(0.5),
    });
  }
  // Bright star where the hot and cold fronts meet.
  fx.shape(burst, {
    name: 'seam', dur: DURATION, pos: [0, hTop + 0.1, 0],
    size: (u: number) => flareBase * (1 + 0.32 * pulse * breath(u)),
    color: 'accent', color2: 'core', alpha: 1, glow: soft ? 0.8 : 0.15,
    p: { radius: 0.92, spikes: 6, sharp: 1.7, inner: 0.2, jitter: 0.3 },
    close: shut(0.5),
  });
  // Thermal pulse running along the seam from the hot end to the cold end.
  const beadR = beadBase * (0.7 + 0.3 * pulse);
  fx.shape(burst, {
    name: 'seam', dur: DURATION, loop: true,
    pos: (u: number): Vec3 => [-L * 0.92 + L * 1.84 * u, hTop + 0.07, 0],
    size: (u: number) => beadR * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.55),
    rot: (u: number) => u * TAU * beadTurn,
    color: 'core', color2: 'accent', alpha: 1, glow: soft ? 0.85 : 0.15,
    p: { radius: 0.9, spikes: 4, sharp: 1.5, inner: 0.1, jitter: 0.25 },
    close: shut(0.45),
  });

  // ---- Light thrown on the seam by the hot front and junction.
  fx.light({
    name: 'seam', dur: DURATION, color: 'core', radius: 2.6 * k * (0.7 + 0.3 * L / 1.8),
    pos: [-0.1 * L, hTop + 0.12, 0],
    intensity: (u: number) => (0.55 + 0.4 * pulse * wave(u)) * (0.85 + 0.15 * k),
    close: { alpha: (e: number) => Math.max(0, 1 - ease.in(Math.min(1, e / 0.5))) },
  });

  // ---- Hot side: embers and vapours lifting off the hot half of the rail.
  fx.field({
    name: 'embers', sprite: 'spark', material: 'embers',
    rate: embers * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'box', at: [-0.52 * L, hTop + 0.1, 0], w: 0.66 * L, h: 0.1, d: 0.26 * L },
    from: { shape: 'box', at: [-0.52 * L, hTop + 0.1], w: 0.66 * L, h: 0.1 },
    dir: Math.PI / 2, spread: 0.68, tilt: 0.32,
    speed: [0.4 * rise, 0.95 * rise],
    gravity: -0.42 * rise, gravityZ: 0.05, drag: 0.6, dragZ: 0.8,
    flow: { strength: 0.16, scale: 0.5, scroll: 0.7, z: 0.12 },
    size: [0.05, 0.1],
    sizeOver: keys([0, 0.5], [0.15, 1], [0.7, 0.7], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.65, 0.8], [1, 0]),
    color: ['core', 'accent', 'secondary'] as readonly Role[],
    glow: soft ? 0.85 : 0.15,
    close: shut(0.35),
  });
  fx.field({
    name: 'vapour', sprite: 'puff',
    rate: vapour * (soft ? 1 : 0.5) * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'box', at: [-0.52 * L, hTop + 0.12, 0], w: 0.74 * L, h: 0.08, d: 0.28 * L },
    from: { shape: 'box', at: [-0.52 * L, hTop + 0.12], w: 0.74 * L, h: 0.08 },
    dir: Math.PI / 2, spread: 0.7, tilt: 0.35,
    speed: [0.3 * rise, 0.75 * rise],
    gravity: -0.38 * rise, gravityZ: 0.04, drag: 0.75, dragZ: 0.85,
    flow: { strength: 0.2, scale: 0.6, scroll: 0.9, z: 0.12 },
    size: soft ? [0.08, 0.18] : [0.055, 0.12],
    sizeOver: keys([0, 0.45], [0.2, 1], [0.7, 1.1], [1, 1.22]),
    alpha: soft ? 0.5 : 1,
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.8], [1, 0]),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.25 : 0.05,
    close: shut(0.35),
  });

  // ---- Cold side: frost motes drifting down onto the cold half of the rail.
  fx.field({
    name: 'frostMotes', sprite: 'mote',
    rate: frost * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'box', at: [0.52 * L, hTop + 0.22 + 0.26 * rise, 0], w: 0.66 * L, h: 0.46, d: 0.26 * L },
    from: { shape: 'box', at: [0.52 * L, hTop + 0.22 + 0.26 * rise], w: 0.66 * L, h: 0.46 },
    speed: [0.04, 0.24 * rise],
    gravity: 0.45, gravityZ: 0.03, drag: 0.9, dragZ: 0.9,
    flow: { strength: 0.12, scale: 0.45, scroll: 0.6, z: 0.08 },
    size: [0.045, 0.085],
    sizeOver: keys([0, 0.4], [0.15, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.8], [1, 0]),
    material: 'ice',
    color: ['core', 'accent', 'secondary'] as readonly Role[],
    glow: soft ? 0.75 : 0.15,
    close: shut(0.35),
  });

  // ---- Sound: a steady thermal hiss while the seam holds, then a cooling shimmer.
  fx.sound('hiss', { loop: true, volume: 0.32 });
  fx.sound('shimmer', { when: 'stop', volume: 0.45, pitch: 0.8 });
}

export default defineEffect({
  id: 'tech.thermal-seam',
  title: 'Thermal seam',
  category: 'tech',
  use: 'Play on a metal rail, plate edge or weld seam to show a hot end meeting a cold end along a glowing metallic line.',
  find: {
    en: ['metallic line where temperatures meet', 'thermal seam', 'hot and cold seam', 'temperature junction line', 'hot cold metal seam', 'bimetallic junction'],
    zh: ['冷热交界线', '金属温度接缝', '热冷金属线', '温差接缝'],
  },
  events: ['fire.burn'],
  timing: 'sustained',
  duration: DURATION,
  release: RELEASE,
  attack: 0.25,
  extent: 2.25,
  extentMax: 3.5,
  kind: 'rim',
  objects: ['rail'],
  params: {
    length: { default: 1.8, min: 1.1, max: 2.6, about: 'Half-length of the metal rail in units.' },
    seamWidth: { default: 0.24, min: 0.12, max: 0.42, about: 'Width of the glowing seam along the rail.' },
    glowSize: { default: 1, min: 0.5, max: 1.7, about: 'Size of the junction flare, hot and cold floor pools, and frost patch.' },
    embers: { default: 140, min: 40, max: 260, about: 'Hot sparks rising from the hot end per second.' },
    vapour: { default: 60, min: 15, max: 130, about: 'Heat vapour puffs lifting off the hot half per second.' },
    frost: { default: 140, min: 40, max: 260, about: 'Cold motes settling onto the cold half per second.' },
    rise: { default: 1, min: 0.4, max: 1.8, about: 'How high the heat rises above the rail.' },
    pulse: { default: 1, min: 0.4, max: 1.8, about: 'How strongly the seam, junction and pools breathe.' },
  },
  variants: {
    forge: {
      about: 'The hot end overpowers the seam, with a storm of embers and thick heat haze over a narrow frost.',
      colors: ['#ff6b1a', '#ffd24a', '#38b6ff'],
      params: { embers: 250, vapour: 120, frost: 50, pulse: 1.3, glowSize: 1.15 },
    },
    cryo: {
      about: 'The cold end dominates: dense frost motes and a wide rime patch with only a few embers.',
      colors: ['#5fd7ff', '#b6f0ff', '#2a6bff'],
      params: { embers: 50, vapour: 20, frost: 250, glowSize: 1.3, seamWidth: 0.16, pulse: 0.7 },
    },
    mini: {
      about: 'A short, small seam sized for a small prop or pipe joint.',
      scale: 0.6,
      params: { length: 1.1, glowSize: 0.7, embers: 70, vapour: 35, frost: 70 },
    },
    wide: {
      about: 'A long wide seam across a big plate or hull with a broad seam and big pools.',
      params: { length: 2.6, seamWidth: 0.36, glowSize: 1.5, embers: 220, vapour: 100, frost: 220 },
    },
  },
  build(fx) {
    make(fx);
  },
});
