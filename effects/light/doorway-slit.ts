import { bump, clamp01, defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { doorwayFrame, floorSpill, pitchWaves, slitGlow } from '../../shapes/doorway-slit.ts';

type Params = 'pitch' | 'gap' | 'height' | 'glow' | 'shimmer' | 'waveReach' | 'spill' | 'motes' | 'moteSize';

/** Two seconds: a whole number of drawings at both 12 and 15 a second, so the stepped themes loop cleanly. */
const PERIOD = 2;
const RELEASE = 0.7;
/** Half the width of the doorway opening, in units. */
const HALF_W = 0.85;
/** Frame thickness around the opening, in units. */
const FRAME = 0.11;

/**
 * Both versions share one builder; `calm` is the reduced-motion one, with the ripples turned down. The doorway stands
 * on the origin with its base at y = 0. The game sets the live note with handle.set('pitch', n), 0 the lowest note
 * and 1 the highest: higher notes slide the leaves apart, brighten the slit and pack its ripples tighter.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const { gap, height, glow, waveReach, spill, motes, moteSize } = p;
  const shimmer = calm ? p.shimmer * 0.35 : p.shimmer;
  const note = (): number => clamp01(fx.input('pitch', p.pitch));
  // Half the gap between the leaves: a narrow crack even at the lowest note, hand-wide at the highest.
  const open = (): number => gap * (0.22 + 0.78 * note());
  const bright = (): number => glow * (0.72 + 0.45 * note());
  const halo = (): number => 0.45 * glow * (0.85 + 0.3 * note());
  const HH = height / 2;
  // On stop the leaves slide shut and every shape shrinks through its own geometry, then winks out before the
  // release ends. The quads stay their full size, so nothing is ever cut off by its own quad.
  const shut = keys([0, 1], [0.35, 1], [0.85, 0]);
  const shutOpen = keys([0, 1], [0.25, 1], [0.8, 0]);

  // 1. The pool of light on the floor in front of the threshold, widening with the note.
  const depth = spill;
  const poolW = spill * 1.15 + 0.25;
  const quadY = depth * 0.85;
  fx.shape(floorSpill, {
    name: 'spill',
    pos: [0, -depth * 0.6],
    size: [poolW + depth * 0.55, quadY],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.7,
    close: { alpha: shut, p: { open: shutOpen, wMax: shut, depth: shut } },
    p: { open: () => open(), wMax: poolW, depth, pitch: () => note(), shimmer: () => shimmer },
  });

  // 2. Sound-wave bands spreading out from the slit behind the doorway, tight and fast at high notes.
  const reach = waveReach;
  fx.shape(pitchWaves, {
    name: 'waves',
    pos: [0, HH],
    size: [gap + reach + 0.4, HH + 0.39],
    color: 'accent',
    color2: 'primary',
    glow: 0.55,
    close: { alpha: shut, p: { reach: shut, hh: shut } },
    p: { open: () => open(), reach, hh: HH, pitch: () => note(), shimmer: () => shimmer },
  });

  // 3. The framed double doorway (an object): its leaves slide apart with the note.
  fx.shape(doorwayFrame, {
    name: 'doorway',
    pos: [0, HH],
    size: [HALF_W + FRAME + 0.1, HH + FRAME + 0.1],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0.3,
    close: { alpha: shut, p: { open: shutOpen, hw: shut, hh: shut, frame: shut } },
    p: { open: () => open(), hw: HALF_W, hh: HH, frame: FRAME },
  });

  // 4. The luminous slit itself: hot core, rippling light and a breathing halo.
  fx.shape(slitGlow, {
    name: 'slit',
    pos: [0, HH],
    size: [gap + 0.596 * glow + 0.1, HH + 0.596 * glow + 0.1],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: 0.9,
    close: { alpha: shut, p: { open: shutOpen, hh: shut, halo: shut, bright: shut } },
    p: {
      open: () => open(),
      hh: HH,
      halo: () => halo(),
      pitch: () => note(),
      shimmer: () => shimmer,
      bright: () => bright(),
    },
  });

  // 5. A light source at the doorway for hosts that light the scene.
  fx.light({
    name: 'slit',
    color: 'primary',
    pos: [0, HH],
    radius: 2.2 * (0.8 + 0.4 * glow),
    intensity: () => 0.45 + 0.9 * note(),
    close: { alpha: keys([0, 1], [0.35, 1], [0.85, 0]) },
  });

  // 6. Dust specks turning in the light, rising gently on a slight buoyancy.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: motes * fx.intensity * 0.9,
    life: [0.5, 1],
    from: { shape: 'box', w: gap * 1.8 + 0.12, h: Math.max(0.3, height * 0.8), at: [0, HH] },
    speed: [0.05, 0.4],
    gravity: -0.06,
    drag: 0.8,
    size: [0.035 * moteSize, 0.075 * moteSize],
    sizeOver: fall(0.25),
    alphaOver: bump(0.35),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
    close: { size: keys([0, 1], [0.3, 1], [0.85, 0]) },
  });

  fx.sound('hum', { loop: true, pitch: 0.55 + 0.9 * p.pitch, volume: 0.35 });
  fx.sound('chime', { when: 'stop', pitch: 0.7 + 0.6 * p.pitch, volume: 0.35 });
}

export default defineEffect({
  id: 'light.doorway-slit',
  title: 'Pitch doorway slit',
  category: 'light',
  kind: 'glow',
  objects: ['doorway'],
  use: 'A double doorway stands ajar with a luminous slit whose opening, brightness and ripples follow a musical pitch; play it at a doorway and set the note live with handle.set("pitch", n).',
  find: {
    en: ['pitch doorway', 'glowing doorway slit', 'doorway slit', 'musical pitch door', 'door crack light', 'reactive doorway', 'tone controlled door', 'singing door', 'sound wave door'],
    zh: ['门缝光', '音高门缝', '发光门缝', '声控门', '音乐门缝', '门缝发光'],
  },
  events: ['portal.open', 'teleport.gate'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  elemental: true,
  extent: 2.5,
  center: [0, 0.85],
  extentMax: 3.4,
  params: {
    pitch: { default: 0.5, min: 0, max: 1, about: 'Note height from 0 (lowest) to 1 (highest) when the game sets none with handle.set("pitch", n): higher notes open the slit wider, brighten it and tighten its ripples.' },
    gap: { default: 0.28, min: 0.12, max: 0.48, about: 'Half-width of the slit at the highest note, in units: 0.12 a hair crack, 0.48 a hand-wide gap.' },
    height: { default: 2.7, min: 2, max: 3.6, about: 'Height of the doorway from threshold to lintel, in units.' },
    glow: { default: 1, min: 0.4, max: 2, about: 'Size and strength of the glow halo around the slit.' },
    shimmer: { default: 1, min: 0, max: 2, about: 'How strongly the slit ripples, the wave bands show and the floor light throbs; 0 for a steady glow.' },
    waveReach: { default: 1.5, min: 0.7, max: 2.4, about: 'How far the pitch wave bands spread out either side of the doorway, in units.' },
    spill: { default: 1.2, min: 0.6, max: 2, about: 'How far the pool of light reaches across the floor toward the viewer, in units.' },
    motes: { default: 16, min: 0, max: 40, about: 'Dust specks drifting in the light each second; 0 for none.' },
    moteSize: { default: 1, min: 0.5, max: 2, about: 'Size of the dust specks.' },
  },
  variants: {
    whisper: {
      about: 'A low, hushed note: a narrow cold blue crack with few slow ripples and a little dust.',
      colors: ['#6fb7ff', '#1b3a8c', '#d8ecff'],
      params: { pitch: 0.15, gap: 0.18, glow: 0.7, shimmer: 0.5, waveReach: 1, motes: 8, moteSize: 0.8 },
    },
    fanfare: {
      about: 'A high, ringing note: a wide golden doorway, bright and fast ripples, big waves and plenty of dust.',
      colors: ['#ffcf5a', '#c96a17', '#fff3b0'],
      params: { pitch: 0.95, gap: 0.42, height: 3.2, glow: 1.7, shimmer: 1.5, waveReach: 2.2, spill: 1.6, motes: 34 },
    },
    hymn: {
      about: 'A calm, steady chord: a broad green slit with a soft halo, almost no ripples and no dust, for a serene shrine.',
      colors: ['#9dffc4', '#1f7a4c', '#f0ffe8'],
      params: { pitch: 0.5, gap: 0.34, glow: 1.5, shimmer: 0.15, waveReach: 1.9, spill: 1.8, motes: 0, moteSize: 1.2 },
    },
    nightSlit: {
      about: 'A barely open violet hairline at the lowest note, dim and slow, for a door that is only a crack.',
      colors: ['#b3a0ff', '#2a1b6b', '#e9e2ff'],
      params: { pitch: 0.05, gap: 0.12, glow: 0.6, shimmer: 0.4, waveReach: 0.8, spill: 0.6, motes: 5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
