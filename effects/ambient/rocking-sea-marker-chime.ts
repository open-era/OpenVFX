import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { markerBeacon, markerBell, markerBuoy, markerChime, markerSea } from '../../shapes/rocking-sea-marker.ts';

type Params = 'sway' | 'rockCycles' | 'reach' | 'echoes' | 'spray' | 'swell' | 'lamp' | 'bellSwing';

/** One 3 s period, a whole number of drawings at 15 and 12 frames a second. */
const PERIOD = 3;
const RELEASE = 0.7;
/** Seconds over which the closing shape shrinks away entirely, so no ghost is left in a flat theme. */
const CLOSE_SPAN = 0.4;

/** Both versions share one builder; the calm one rocks gently, chimes half as often and looses a lighter spray. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { sway, rockCycles, reach, echoes, spray, swell, lamp, bellSwing } = fx.p;
  const k = Math.sqrt(fx.intensity);
  // Fixed per play, so two plays with different seeds rock and roll out of step and differ frame for frame.
  const phase = fx.rand.range(0, TAU);
  const seaPhase = fx.rand.range(0, TAU);
  const ringPhase = fx.rand.range(0, 1);
  const cycles = Math.max(1, Math.round(rockCycles));
  const pulses = calm ? Math.max(1, Math.round(cycles)) : 2 * cycles;
  const swingK = calm ? 0.35 : 1;
  const rockAt = (u: number): number => sway * swingK * Math.sin(TAU * cycles * u + phase);
  const lagAt = (u: number): number => bellSwing * swingK * Math.sin(TAU * cycles * u + phase - 1.15);
  const glintAt = (u: number): number => (0.5 + 0.5 * Math.cos(TAU * (pulses * u + ringPhase))) ** 3;
  // The lamp globe at the tip of the topmark, carried on the rocking frame.
  const topPos = (u: number): [number, number] => {
    const a = rockAt(u);
    return [-2.18 * Math.sin(a), 2.18 * Math.cos(a)];
  };
  const closeSize = (e: number): number => Math.max(0, 1 - e / CLOSE_SPAN);

  // Sound rings first, behind the marker, then the buoy and its swinging bell, the sea crossing the hull's
  // waterline, and finally the lamp and spray in front.
  fx.shape(markerChime, {
    name: 'chime', pos: [0, 1.48], size: reach,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.55,
    p: { pulses, echoes, lag: 0.16, phase: ringPhase },
    close: { size: closeSize },
  });
  fx.shape(markerBuoy, {
    name: 'buoy', pos: [0, 1.0], size: [1.15, 1.35],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.08,
    p: { rock: rockAt },
    close: { size: closeSize },
  });
  fx.shape(markerBell, {
    name: 'bell', pos: [0, 1.35], size: [1.55, 0.85],
    color: 'gold', color2: 'secondary', color3: 'core', glow: 0.1,
    p: { rock: rockAt, lag: lagAt, glint: glintAt },
    close: { size: closeSize },
  });
  fx.shape(markerSea, {
    name: 'sea', pos: [0, -0.1], size: [1.9, 0.75],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.08,
    p: { swell, phase: seaPhase },
    close: { size: closeSize },
  });
  fx.shape(markerBeacon, {
    name: 'beacon', pos: topPos, size: 0.55 * lamp * (0.85 + 0.15 * k),
    color: 'core', color2: 'accent', color3: 'primary', glow: 1.0,
    p: { pulses, phase: ringPhase },
    close: { size: closeSize },
  });
  fx.sprites({
    name: 'spray', sprite: 'mote', rate: spray * (calm ? 0.6 : 1) * fx.intensity,
    life: [0.5, 1.0], from: { shape: 'box', w: 1.1, h: 0.07, at: [0, 0.02] },
    dir: Math.PI / 2, spread: 0.85, speed: [0.75, 1.55], gravity: 2.6, drag: 0.7,
    size: [0.06 * k, 0.115 * k], aspect: [1.0, 1.3], rot: 'velocity',
    sizeOver: keys([0, 0.6], [0.15, 1], [0.65, 0.9], [1, 0.25]),
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.55,
    close: { size: keys([0, 1], [0.34, 0]) },
  });
  fx.sound('chime', { loop: true, volume: calm ? 0.24 : 0.34, pitch: 1.05 });
  fx.sound('water', { loop: true, volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.rocking-sea-marker-chime',
  title: 'Rocking sea marker chime',
  category: 'ambient',
  use: 'Play at a channel marker buoy on open water: the buoy rocks on the swell while its bell chimes and rings spread across the sea.',
  find: {
    en: ['rocking sea marker chime', 'bell buoy rocking', 'channel marker buoy chime', 'sea mark bell', 'rocking buoy with chime', 'maritime marker buoy'],
    zh: ['摇晃的海上航标钟', '浮标摇摆鸣钟', '海上航标铃'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.1,
  extentMax: 2.4,
  center: [0, 1.0],
  kind: 'rings',
  objects: ['buoy', 'bell', 'sea'],
  params: {
    sway: { default: 0.24, min: 0.08, max: 0.42, about: 'How far the marker heels as it rocks, in radians.' },
    rockCycles: { default: 2, min: 1, max: 4, about: 'Rocking cycles in each loop, rounded to a whole number; 1 is slow and 4 is brisk.' },
    reach: { default: 1.3, min: 1.0, max: 1.85, about: 'How far the chime rings spread from the bell, in units.' },
    echoes: { default: 2, min: 0, max: 4, about: 'Extra fading echo rings behind each chime, rounded; 0 leaves one ring per chime.' },
    spray: { default: 18, min: 8, max: 36, about: 'Spray droplets loosed from the waterline each second.' },
    swell: { default: 1, min: 0.35, max: 1.8, about: 'Height of the running waves around the marker.' },
    lamp: { default: 1, min: 0.5, max: 1.8, about: 'Size and reach of the lamp at the topmark.' },
    bellSwing: { default: 0.22, min: 0.08, max: 0.4, about: 'How far the chime bell swings on its hanger, in radians.' },
  },
  variants: {
    gale: {
      about: 'A hard squall: the marker heels far on tall chop while the bell chimes loudly and spray flies.',
      colors: ['#8fa9bd', '#223447', '#dceaf4', '#f7fcff'],
      params: { sway: 0.42, rockCycles: 3, reach: 1.75, echoes: 3, spray: 34, swell: 1.8, lamp: 1.35, bellSwing: 0.38 },
      speed: 1.1,
    },
    dawnCalm: {
      about: 'A still morning: gentle rocking, low smooth swell, a single soft ring and only a few droplets.',
      colors: ['#ffb27a', '#6b4a5c', '#ffe1b5', '#fff5e6'],
      params: { sway: 0.11, rockCycles: 1, reach: 1.1, echoes: 0, spray: 8, swell: 0.38, lamp: 0.65, bellSwing: 0.1 },
      speed: 0.7,
    },
    nightBeacon: {
      about: 'A lit marker in the dusk: the topmark lamp flares bright over a low dark sea while the bell rings slowly.',
      colors: ['#8c7bff', '#1b174f', '#ffd166', '#fff8dc'],
      params: { sway: 0.16, rockCycles: 2, reach: 1.55, echoes: 3, spray: 9, swell: 0.55, lamp: 1.8, bellSwing: 0.15 },
      parts: { beacon: { size: 1.25, glow: 1.5 } },
      speed: 0.85,
    },
    miniMarker: {
      about: 'A small marker bobbing close by: compact rings, quick light chimes and a tiny splash.',
      scale: 0.65,
      params: { sway: 0.3, rockCycles: 3, reach: 1.05, echoes: 1, spray: 9, swell: 0.6, lamp: 0.55, bellSwing: 0.28 },
      speed: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
