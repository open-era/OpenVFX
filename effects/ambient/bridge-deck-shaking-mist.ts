import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bridgeMistBank, bridgeMistDeck, bridgeTremorArcs } from '../../shapes/ambient-bridge-mist.ts';

type Params = 'width' | 'shake' | 'shakeRate' | 'mistHeight' | 'billow' | 'wisps' | 'debris' | 'railing';

// Three seconds: 45 frames at 15 fps (toon) and 36 at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 3;
const RELEASE = 0.75;
// Half-span inside the quad; the quad half-size is width / (2 * SPAN).
const SPAN = 0.74;
const DECK_Y = -0.04;

/** Shared builder for normal and reduced-motion plays so both keep the same structure and parts. */
function makeScene(fx: Fx<Params>, calm: boolean): void {
  const { width, shake, mistHeight, billow, wisps, debris, railing } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const quad = width / (2 * SPAN);
  const halfW = width * 0.5;
  const flat = fx.look.solid > 0;
  const w = Math.sqrt(fx.look.chunk);

  // Integer cycles per period guarantee a seamless loop across periods.
  const freq = calm ? 1 : Math.max(2, Math.round(fx.p.shakeRate));
  const amp = (calm ? 0.014 : 0.072) * shake;
  const mistH = 0.44 * mistHeight;
  const posts = Math.max(3, Math.round(railing * (fx.look.theme.pixel > 0 ? 0.7 : 1)));

  // Closing curves shrink standing shapes cleanly to zero well before release ends, leaving no ghost in any theme.
  const closeShape = flat
    ? { size: keys([0, 1], [0.48, 0.42], [0.76, 0]) }
    : { size: keys([0, 1], [0.65, 0.55], [0.84, 0]), alpha: keys([0, 1], [0.58, 0.25], [0.82, 0]) };
  const closeTremor = flat
    ? { size: keys([0, 1], [0.35, 0.45], [0.64, 0]) }
    : { size: keys([0, 1], [0.5, 0.78], [0.76, 0]), alpha: keys([0, 1], [0.55, 0.2], [0.74, 0]) };
  const closeParticles = { size: keys([0, 1], [0.3, 0]) };

  // 1. Rear volumetric mist bank rising behind and around the bridge deck.
  fx.shape(bridgeMistBank, {
    name: 'mist',
    size: quad * 1.06,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.35,
    close: closeShape,
    p: { sp: SPAN, dy: DECK_Y, height: mistH, billow, amp, freq, layer: 0, w },
  });

  // 2. Shaking bridge deck object (can be disabled via objects: false over a game's own bridge art).
  fx.shape(bridgeMistDeck, {
    name: 'deck',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.48,
    close: closeShape,
    p: { sp: SPAN, dy: DECK_Y, amp, freq, posts, w },
  });

  // 3. Foreground mist veil lapping across the lower girders and roadway edge.
  fx.shape(bridgeMistBank, {
    name: 'mist',
    size: quad * 1.06,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.38,
    close: closeShape,
    p: { sp: SPAN, dy: DECK_Y, height: mistH * 0.92, billow, amp, freq, layer: 1, w },
  });

  // 4. Kinetic vibration arcs radiating above and below the shaking deck.
  fx.shape(bridgeTremorArcs, {
    name: 'tremor',
    size: quad * 1.02,
    color: 'accent',
    color2: 'core',
    glow: 0.8,
    close: closeTremor,
    p: { sp: SPAN, dy: DECK_Y, amp, freq, w },
  });

  // 5. Buoyant mist wisps curling and drifting horizontally off the lower deck and ends.
  // Longest life 1.0 divides PERIOD (3.0) evenly for a seamless loop.
  const deckWorldY = DECK_Y * quad;
  const wispScale = flat ? 0.62 : 1.0;
  fx.sprites({
    name: 'mistWisps',
    sprite: 'puff',
    rate: wisps * fx.intensity,
    life: [0.6, 1.0],
    from: { shape: 'line', from: [-halfW * 0.96, deckWorldY - 0.34], to: [halfW * 0.96, deckWorldY - 0.14] },
    dir: 0.18,
    spread: 0.65,
    speed: calm ? [0.22, 0.48] : [0.42, 0.95],
    drag: 0.75,
    gravity: -0.42,
    wobble: { amp: (calm ? 0.08 : 0.22) * billow, freq: calm ? 1.5 : 3.2 },
    size: [0.16 * k * wispScale, 0.31 * k * wispScale],
    sizeOver: keys([0, 0.15], [0.3, 1], [0.75, 0.85], [1, 0]),
    color: ['primary', 'core', 'secondary'],
    alpha: flat ? 1 : 0.72,
    alphaOver: flat ? keys([0, 1], [0.8, 1], [1, 0]) : keys([0, 0], [0.2, 1], [0.72, 0.85], [1, 0]),
    glow: 0.35,
    close: closeParticles,
  });

  // 6. Pebbles, dust and splinters shaken loose from the bridge underside, falling under real gravity.
  // Longest life 0.75 divides PERIOD (3.0) evenly (3 / 0.75 = 4).
  if (debris > 0) {
    fx.sprites({
      name: 'debris',
      sprite: 'shard',
      rate: debris * fx.intensity,
      life: [0.45, 0.75],
      from: { shape: 'line', from: [-halfW * 0.84, deckWorldY - 0.30], to: [halfW * 0.84, deckWorldY - 0.30] },
      dir: -Math.PI * 0.5,
      spread: 0.8,
      speed: calm ? [0.3, 0.65] : [0.55, 1.1 + 0.35 * shake],
      gravity: 3.3,
      drag: 0.35,
      size: [0.095 * k, 0.175 * k],
      sizeOver: keys([0, 0.45], [0.15, 1], [0.8, 0.72], [1, 0]),
      spin: calm ? [-2, 2] : [-6, 6],
      color: ['accent', 'core', 'primary'],
      alpha: 1,
      alphaOver: flat ? keys([0, 1], [0.8, 1], [1, 0]) : keys([0, 0.2], [0.15, 1], [0.8, 0.8], [1, 0]),
      glow: 0.65,
      close: closeParticles,
    });
  }

  // Camera tremor feel (automatically stripped in reduced motion, omitted in calm).
  if (!calm) {
    fx.feel({ at: 0.15, shake: Math.min(0.45, 0.16 * shake * fx.intensity) });
  }

  // Low rolling mist wind and bridge tremor rumble.
  fx.sound('whoosh', { loop: true, volume: 0.24, pitch: 0.65 });
  fx.sound('heavy', { at: 0.15, volume: 0.32, pitch: 0.55 });
}

export default defineEffect({
  id: 'ambient.bridge-deck-shaking-mist',
  title: 'Bridge deck shaking mist',
  category: 'ambient',
  kind: 'fog',
  objects: ['deck'],
  use: 'A mist-shrouded bridge deck shuddering under a tremor with rolling fog banks, kinetic vibration arcs and falling debris. Place on a bridge during a quake, storm or approaching threat, or pass objects: false over your own bridge art.',
  find: {
    en: [
      'bridge deck shaking mist',
      'shaking bridge',
      'bridge mist',
      'trembling bridge',
      'foggy bridge quake',
      'bridge tremor',
      'misty bridge deck',
      'bridge vibration fog',
      'shuddering bridge',
      'shrouded bridge',
    ],
    zh: ['震动雾桥', '桥面震动迷雾', '雾中颤桥', '桥梁地震', '桥面迷雾', '雾锁断桥'],
  },
  events: ['world.quake', 'weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.5,
  extentMax: 3.5,
  center: [0, 0],
  elemental: true,
  params: {
    width: { default: 3.4, min: 2.2, max: 4.6, about: 'Width of the bridge deck and shrouding mist span, in units.' },
    shake: { default: 1.0, min: 0.25, max: 2.0, about: 'Intensity of the bridge deck jolt, shudder and vibration arcs.' },
    shakeRate: { default: 6, min: 2, max: 12, about: 'Tremor cycles per 3 s loop. Rounded to a whole number for seamless looping.' },
    mistHeight: { default: 0.72, min: 0.35, max: 1.15, about: 'Height and thickness of the rolling mist shroud around the deck.' },
    billow: { default: 0.6, min: 0.1, max: 1.0, about: 'How ragged and billowing the mist clouds and drifting wisps are.' },
    wisps: { default: 14, min: 4, max: 30, about: 'Rate of buoyant mist puffs curling off the bridge deck per second.' },
    debris: { default: 15, min: 0, max: 32, about: 'Rate of shaken pebbles and dust falling from the deck; 0 for none.' },
    railing: { default: 8, min: 4, max: 14, about: 'Number of bridge railing bays and underside trusses along the span.' },
  },
  variants: {
    quake: {
      about: 'A violent seismic tremor with heavy falling debris, rapid deck shudder and dusty amber haze.',
      colors: ['#e0a458', '#6b4932', '#ffe082', '#fff7d6'],
      params: { shake: 1.9, shakeRate: 11, debris: 26, mistHeight: 0.55 },
    },
    phantom: {
      about: 'A haunted bridge wrapped in tall teal-and-violet spectral mist with slow eerie sway and no debris.',
      colors: ['#64e8d6', '#2a4d69', '#c084fc', '#e8fffb'],
      speed: 0.7,
      params: { mistHeight: 1.1, billow: 0.95, wisps: 26, shake: 0.5, shakeRate: 3, debris: 0 },
    },
    storm: {
      about: 'A wide gale-swept bridge shrouded in surging slate-blue fog and intense tremor waves.',
      colors: ['#7aa6d6', '#334e6e', '#bae6fd', '#f0f9ff'],
      speed: 1.3,
      params: { width: 4.4, shake: 1.5, mistHeight: 0.95, wisps: 24, railing: 12 },
    },
    ember: {
      about: 'A bridge trembling over a volcanic chasm in glowing orange ash-mist and hot sparks.',
      colors: ['#ff7833', '#7a2314', '#ffd166', '#fff2cc'],
      params: { shake: 1.6, shakeRate: 9, debris: 22, billow: 0.85, mistHeight: 0.85 },
    },
    shutter: {
      about: 'A bare corrugated steel span rattling fast in an earthquake with cold metal glint, a few dust puffs and falling rivets, and no mist.',
      colors: ['#8d9db3', '#3a4757', '#f0f7ff', '#ffffff'],
      speed: 1.15,
      params: { shake: 1.75, shakeRate: 12, railing: 14, wisps: 9, debris: 18, mistHeight: 0.35, billow: 0.25 },
      parts: { mist: { off: true } },
    },
    calm: {
      about: 'A narrow footbridge in light morning mist with gentle vibration and sparse drifting wisps.',
      scale: 0.72,
      speed: 0.75,
      params: { width: 2.4, shake: 0.35, shakeRate: 3, mistHeight: 0.45, wisps: 6, debris: 3, railing: 5 },
    },
  },
  build(fx) {
    makeScene(fx, false);
  },
  reduced(fx) {
    makeScene(fx, true);
  },
});
