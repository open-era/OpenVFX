import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  coldWarBeams, coldWarFence, coldWarHills, coldWarLamps, coldWarSeam,
} from '../../shapes/ambient-cold-war.ts';

type Params =
  | 'length' | 'spacing' | 'postHeight' | 'lightAngle' | 'beamSpread' | 'hills' | 'switchOn' | 'brightness'
  | 'flicker' | 'mesh' | 'pool' | 'dust';

/** One hum cycle: a whole number of drawings in toon (15 a second) and pixel (12), so the stepped themes repeat. */
const PERIOD = 3;
/** Seconds the lights take to go out one by one when stopped. */
const RELEASE = 1;
/** Margin of the fence's quad past its end posts, in units, for the lamp glow. */
const MARGIN = 1.2;

/** Both versions share one builder; `calm` is the reduced-motion one: no flicker, no strike stutter, no dust. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const half = p.length / 2;
  const amp = 0.45 * p.hills;
  const top = p.postHeight + 1.2;
  const bottom = -(amp + 0.75);
  const halfw = half + MARGIN;
  const halfh = (top - bottom) / 2;
  const cy = (top + bottom) / 2;
  // Every shape reads the same geometry, so posts, beams, pools and the seam line up.
  const geo = {
    halfw, halfh, cy, half, spacing: p.spacing, postH: p.postHeight, amp, ph: 1.1 + fx.rand.next() * 4,
    sweep: p.switchOn, tilt: p.lightAngle, spread: p.beamSpread, bright: p.brightness,
    flicker: calm ? 0 : p.flicker, calm: calm ? 1 : 0,
  };
  // Over the release the lamps go out one by one from the far end and the whole fence shrinks away after them.
  const out = keys([0, 1], [0.8, 0], [1, 0]);
  const gone = { size: keys([0, 1], [0.78, 1], [1, 0]), alpha: keys([0, 1], [0.7, 1], [1, 0]), p: { shut: out } };
  const spec = { size: [halfw, halfh] as [number, number], pos: [0, cy] as [number, number], close: gone };

  fx.shape(coldWarHills, {
    ...spec, name: 'hills', color: 'secondary', color2: 'accent', color3: 'primary', glow: 0, p: geo,
  });
  fx.shape(coldWarBeams, {
    ...spec, name: 'beams', color: 'primary', color2: 'core', color3: 'accent', glow: 0.9, alpha: 0.9,
    p: { ...geo, reach: 1.6 },
  });
  fx.shape(coldWarFence, {
    ...spec, name: 'fence', color: 'secondary', color2: 'primary', color3: 'core', glow: 0.2, p: { ...geo, mesh: p.mesh },
  });
  fx.shape(coldWarLamps, {
    ...spec, name: 'lamps', color: 'core', color2: 'accent', color3: 'primary', glow: 1, p: { ...geo, pool: p.pool },
  });
  fx.shape(coldWarSeam, {
    ...spec, name: 'seam', color: 'core', color2: 'accent', color3: 'primary', glow: 1, p: { ...geo, line: 1 },
  });

  // Dust and midges drifting up through the lit air once the first lamps are on.
  if (!calm && p.dust > 0) {
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: p.dust * fx.intensity, life: [0.75, 1.5], at: 0.4,
      from: { shape: 'box', w: p.length, h: p.postHeight * 0.9, at: [0, p.postHeight * 0.5] },
      dir: Math.PI / 2, spread: 6.28, speed: [0.05, 0.3], gravity: -0.12, wobble: { amp: 0.15, freq: 2 },
      size: [0.03, 0.06], alphaOver: fade(0.2, 0.4), color: ['core', 'primary', 'accent'], glow: 1,
      close: { size: keys([0, 1], [0.5, 0]) },
    });
  }

  fx.light({
    name: 'floodlights', color: 'primary', radius: half + 1.5, pos: [0, p.postHeight * 0.4],
    intensity: (u) => 1.1 * p.brightness * (u < 0.1 ? 0.4 : 1) * Math.min(1, 0.4 + u),
    close: { alpha: keys([0, 1], [0.8, 0], [1, 0]) },
  });

  fx.sound('charge', { volume: 0.4 });
  fx.sound('pop', { when: 'stop', volume: 0.45 });
}

export default defineEffect<Params>({
  id: 'ambient.cold-war',
  title: 'Fence-line floodlights',
  category: 'ambient',
  kind: 'lamprow',
  objects: ['hills', 'fence', 'lamps', 'floodlights'],
  use: 'A border fence along rolling ground at dusk: floodlights on the posts switch on one by one, drawing a bright seam along the line. Play it centred on the fence and stop it to put the lights out.',
  find: {
    en: ['floodlights', 'fence line', 'border fence', 'chain link fence', 'checkpoint', 'cold war', 'watchtower lights', 'perimeter lights', 'security lights', 'dusk'],
    zh: ['探照灯', '围栏', '边境线', '铁丝网', '冷战', '泛光灯', '边防'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 6.2,
  center: [0, 0.9],
  extentMax: 9.3,
  params: {
    length: { default: 10, min: 4, max: 16, about: 'Length of the fence in units, end post to end post.' },
    spacing: { default: 1.6, min: 1.2, max: 3, about: 'Distance between posts, and so between floodlights; 3 gives few, widely spaced lamps, 1.2 a close picket.' },
    postHeight: { default: 1.5, min: 1, max: 2.4, about: 'Height of the posts and the fence in units; taller posts throw their light further.' },
    lightAngle: { default: 0.3, min: -0.5, max: 0.7, about: 'Lean of every beam in radians: 0 shines straight down, positive leans to the right, negative to the left.' },
    beamSpread: { default: 0.42, min: 0.25, max: 0.6, about: 'Half-width of each floodlight cone in radians: small is a tight beam, large a wide wash.' },
    hills: { default: 1, min: 0, max: 2, about: 'How much the ground rolls under the fence; 0 for flat ground.' },
    switchOn: { default: 1.6, min: 0.5, max: 2.4, about: 'Seconds the lights take to come on one after another along the whole fence.' },
    brightness: { default: 1, min: 0.4, max: 1.6, about: 'How bright the lights and their seam are; 0.4 is dim and dusty, 1.6 a harsh glare.' },
    flicker: { default: 0.5, min: 0, max: 1, about: 'How much the lamps hum and waver; 0 for steady light.' },
    mesh: { default: 0.2, min: 0.12, max: 0.4, about: 'Size of the diamonds of the chain-link: small is fine wire, large an open grille.' },
    pool: { default: 0.9, min: 0.5, max: 1.6, about: 'Width of the pool of light each lamp casts on the ground.' },
    dust: { default: 14, min: 0, max: 40, about: 'Specks and midges drifting up through the light each second; 0 for none.' },
  },
  variants: {
    sodium: {
      about: 'Warm orange sodium lamps with a heavy hum, for a gritty industrial border.',
      colors: ['#ffa21f', '#8a3d0c', '#ffe0a0'], params: { flicker: 0.9, brightness: 1.2 },
    },
    arctic: {
      about: 'Cold blue-white lights over a long frozen fence, slow to switch on.',
      colors: ['#9fd8ff', '#1f4f8a', '#f2fbff'], params: { switchOn: 2.4, length: 14, flicker: 0.1 },
    },
    checkpoint: {
      about: 'A short, close-set fence with tight, hard beams that all come on at once.',
      params: { length: 6, spacing: 1.2, beamSpread: 0.28, switchOn: 0.5, hills: 0 },
    },
    tall: {
      about: 'Tall watch-tower posts on wide spacing throwing broad, bright washes of light.',
      params: { postHeight: 2.3, spacing: 2.6, beamSpread: 0.55, brightness: 1.3, pool: 1.4 },
    },
    searchlight: {
      about: 'Sweeping beams that lean hard to one side, with fine dust but no pools on the ground.',
      params: { lightAngle: 0.65, beamSpread: 0.3, dust: 32 },
    },
    tarmac: {
      about: 'A single tall overhead lamp casting a steady cool-white beam and wide pool of light onto flat tarmac, with the fence removed.',
      colors: ['#d4e8ff', '#3b4d66', '#f4faff'],
      scale: 1.55,
      stretch: [1.08, 1.22],
      glow: 1.15,
      params: {
        length: 4, spacing: 3, postHeight: 2.4, lightAngle: 0.08, beamSpread: 0.48,
        hills: 0, switchOn: 0.5, brightness: 1.5, flicker: 0.08, pool: 1.6, dust: 14,
      },
      parts: { hills: { off: true }, fence: { off: true }, seam: { off: true } },
    },
    workshop: {
      about: 'Overhead workshop lights switch on one by one and stay lit above a row of work bays.',
      colors: ['#d2ecff', '#556878', '#fff5d9'],
      stretch: [1, 1.14],
      glow: 0.85,
      params: {
        length: 10, spacing: 2, postHeight: 2.4, lightAngle: 0, beamSpread: 0.55,
        hills: 0, switchOn: 2.4, brightness: 1.4, flicker: 0, pool: 1.4, dust: 4,
      },
      parts: { hills: { off: true }, fence: { off: true }, seam: { off: true } },
    },
    lampLine: {
      about: 'A glowing line unspooling across the frame with small warm lamps lighting up one by one along it.',
      colors: ['#e88a1a', '#7a3508', '#ffbd4a'],
      scale: 1.2,
      glow: 1,
      params: {
        length: 13, spacing: 1.25, postHeight: 1.1, hills: 0.3, switchOn: 2.2,
        brightness: 1.45, flicker: 0.15, pool: 0.95, dust: 0,
      },
      parts: { hills: { off: true }, fence: { off: true }, beams: { off: true } },
    },
    lonePost: {
      about: 'A single isolated tall fence post with one floodlight switching on over flat, empty ground.',
      colors: ['#ffd9a0', '#4a5b73', '#c99a5a', '#fff6e0'],
      scale: 2.4,
      stretch: [0.45, 1.15],
      glow: 1.15,
      params: {
        length: 4, spacing: 3, postHeight: 2.4, lightAngle: 0.12, beamSpread: 0.3,
        hills: 0, switchOn: 0.5, brightness: 1.4, flicker: 0.35, mesh: 0.4, pool: 0.9, dust: 12,
      },
      parts: { seam: { off: true } },
    },
  },
  source: 'cold-war/fence-line-horizon',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
