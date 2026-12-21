import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ghostCartTracks } from '../../shapes/ghost-cart-tracks.ts';

type Controls = 'reach' | 'gauge' | 'width' | 'bend' | 'pulses' | 'passes' | 'pulseLength' | 'halo' | 'tread' | 'wisps' | 'mist';

/** Both the ordinary and the calm reduced-motion version share one builder so they stay aligned. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { reach, gauge, width, bend, pulses, passes, pulseLength, halo, tread, wisps, mist } = fx.p as Record<
    Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, TAU);
  const turn = fx.rand.sign();
  const length = reach * k;
  const size = length;
  const count = Math.max(1, Math.round(pulses));
  const climb = calm ? 0 : Math.round(passes);
  const shut = { size: keys([0, 1], [0.28, 0], [1, 0]) };
  const shared = {
    space: 'ground' as const, dur: fx.duration, size: size * 1.02, close: shut,
  };
  const field = {
    span: gauge * k / size, width: width * k / size, bend: bend * k * turn / size,
    phase, pulses: count, passes: climb, pitch: Math.round(tread), tail: pulseLength, halo,
  };

  // ---- The two worn wheel ruts: spectral rims that breathe along the track.
  fx.shape(ghostCartTracks, {
    ...shared, name: 'tracks', color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.5, p: { ...field, pass: 0 },
  });

  // ---- Pulses of ghost light sweeping from one end of each rut to the other.
  fx.shape(ghostCartTracks, {
    ...shared, name: 'pulse', color: 'core', color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.85, p: { ...field, pass: 1 },
  });

  // ---- Cold mist pooling low over the tracks and lifting slowly away.
  const hazeSize = k * (flat ? 0.62 : 1);
  fx.sprites({
    name: 'haze', sprite: 'puff', rate: mist * fx.intensity * (calm ? 0.55 : 1) * (flat ? 0.65 : 1), life: [0.5, 1],
    from: { shape: 'box', w: 2 * length * 0.9, h: 2 * gauge * k * 0.9 + 0.1 },
    speed: calm ? [0.02, 0.06] : [0.04, 0.17], drag: 0.9, gravity: -0.44,
    size: [0.13 * hazeSize, 0.27 * hazeSize], aspect: [1.1, 1.7], rot: [0, 1.57], spin: [-0.25, 0.25],
    sizeOver: keys([0, 0.35], [0.2, 1], [1, 1.4]),
    alpha: flat ? 0.3 : 0.4, alphaOver: fade(0.3, 0.45),
    color: ['secondary', 'primary', 'secondary'], glow: flat ? 0 : 0.42, close: shut,
  });

  // ---- Ghost motes peeling up off the ruts.
  fx.sprites({
    name: 'wisps', sprite: 'mote', rate: wisps * fx.intensity * (calm ? 0.55 : 1), life: [0.5, 1],
    from: { shape: 'box', w: 2 * length * 0.94, h: 2 * gauge * k + width * k + 0.08 },
    speed: calm ? [0.02, 0.08] : [0.06, 0.22], drag: 0.7, gravity: -0.34,
    size: [0.05 * k, 0.098 * k], aspect: [1, 1.5],
    sizeOver: keys([0, 0.3], [0.4, 1], [1, 0.7]),
    alphaOver: fade(0.18, 0.45),
    color: ['core', 'accent', 'primary', 'secondary'], glow: flat ? 0.3 : 1, close: shut,
  });

  fx.sound('hum', { loop: true, volume: 0.2, pitch: 0.62 });
}

export default defineEffect({
  id: 'ambient.ghost-cart-tracks',
  title: 'Pulsing ghostly cart tracks',
  category: 'ambient',
  kind: 'pathpulse',
  objects: [],
  use: 'Place on a stretch of road to show old cart ruts glowing with spectral light that pulses along both wheel tracks.',
  find: {
    en: ['pulsing ghostly cart tracks', 'glowing cart ruts', 'phantom wagon tracks', 'spectral wheel ruts pulsing', 'haunted road tracks', 'ghostly cart trail'],
    zh: ['幽灵般脉动的车辙', '发光的幽灵车辙', '幽灵马车轨迹', '脉动车印', '幽光车轮印'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: 2,
  attack: 0.12,
  release: 0.6,
  extent: 2.6,
  extentMax: 3.6,
  params: {
    reach: { default: 2.2, min: 1.4, max: 3.0, about: 'Half-length of the cart tracks along the ground.' },
    gauge: { default: 0.5, min: 0.3, max: 0.8, about: 'Half the distance between the two wheel ruts.' },
    width: { default: 0.12, min: 0.07, max: 0.19, about: 'Width of each rut.' },
    bend: { default: 0.16, min: 0, max: 0.34, about: 'Sideways bow of the tracks away from a straight line.' },
    pulses: { default: 3, min: 1, max: 5, about: 'How many pulses sit along each rut at once.' },
    passes: { default: 1, min: 1, max: 3, about: 'How many times the pulses sweep the tracks each cycle.' },
    pulseLength: { default: 1.7, min: 1, max: 3.5, about: 'How long each pulse trails behind its bright head.' },
    halo: { default: 1, min: 0.5, max: 1.8, about: 'Reach of the spectral glow around the ruts and pulses.' },
    tread: { default: 12, min: 6, max: 20, about: 'Number of hoop marks pressed along each rut.' },
    wisps: { default: 18, min: 4, max: 30, about: 'Ghost motes lifting off the tracks each second.' },
    mist: { default: 8, min: 2, max: 18, about: 'Soft mist puffs gathering over the tracks each second.' },
  },
  variants: {
    moonlit: {
      about: 'Pale silver-blue ruts with two slow, wide pulses and plenty of drifting wisps.',
      colors: ['#9adcff', '#2f4f9a', '#f0fdff'],
      params: { pulses: 2, gauge: 0.58, width: 0.13, mist: 12, wisps: 20, halo: 1.3 },
    },
    warpath: {
      about: 'Hot amber ruts swept by four fast pulses with almost no mist around them.',
      colors: ['#ff9838', '#a52b16', '#fff0b0'],
      params: { pulses: 4, passes: 3, gauge: 0.42, bend: 0.24, wisps: 8, mist: 3, halo: 0.8 },
    },
    graveMist: {
      about: 'Cold green mist thickens over faint ruts while many wisps rise slowly away.',
      colors: ['#8cffd2', '#1f6b5e', '#e4fff7'],
      parts: { tracks: { brightness: 0.85 } },
      params: { pulses: 2, pulseLength: 3.2, mist: 18, wisps: 30, halo: 1.6 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
