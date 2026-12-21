import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { cardShadow, postcard } from '../../shapes/light-optics.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'height' | 'tilt' | 'source' | 'cardSize' | 'slant' | 'shadow' | 'touch' | 'bob' | 'dust';

/** One hover and landing: 3 s, a whole number of drawings in the stepped themes (12 and 15 a second). */
const PERIOD = 3;
/** Share of the period at which the low corner lands. */
const LAND = 0.44;
/** How the card is seen: one unit of depth on the desk is this tall on screen. */
const DEPTH = 0.5;
/** The card's depth against its width. */
const ASPECT = 0.64;
/** How the card's slope splits: toward the front-right corner it dips along x and along depth. */
const SLOPE_X = 0.8;
const SLOPE_Y = 0.45;
/** How the lamp's lean splits between x and depth. */
const LEAN_Y = 0.4;

/** How far down the card is over the loop, 0 hovering and 1 landed: it drops, rests, then lifts again. */
const down = (u: number): number =>
  u < 0.7 ? ease.smooth(clamp01((u - 0.1) / (LAND - 0.1))) : ease.smooth(clamp01((0.92 - u) / 0.22));

interface Pose {
  /** Height of the card at its middle, and its slope along x and along depth. */
  hc: number; kx: number; ky: number;
  hw: number; hd: number; slx: number; sly: number; src: number;
  /** The square that holds card and shadow: its middle height on screen and its half sizes. */
  cy: number; qx: number; qy: number;
}

/**
 * Both versions share one builder. `calm` is the reduced-motion one: the card does not bob and does not rise and fall,
 * it rests tilted with its corner almost down, which is the picture the effect is about.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const hw = 1.3 * p.cardSize;
  const hd = hw * ASPECT;
  const slx = p.slant;
  const sly = Math.abs(p.slant) * LEAN_Y + 0.1;
  // The game may set these numbers live (handle.set): the height of the lowest corner, the tilt in degrees and the
  // lamp's size. Without them the card drops by itself and they follow the loop.
  const state = (u: number): number => (calm ? 0.85 : down(u)) * p.touch;
  const pose = (u: number): Pose => {
    const c = state(u);
    const bob = calm ? 0 : p.bob * 0.1 * Math.sin(u * TAU) * (1 - c);
    const low = Math.max(0, fx.input('height', p.height * (1 - c) + bob));
    const deg = Math.min(60, Math.max(0, fx.input('tilt', p.tilt * (0.3 + 0.7 * c))));
    const tan = Math.tan((deg * Math.PI) / 180);
    const kx = -tan * SLOPE_X;
    const ky = tan * SLOPE_Y;
    const rise = -kx * hw + ky * hd;
    const hc = low + rise;
    const src = Math.max(0, fx.input('source', p.source));
    const zMax = low + 2 * rise;
    const top = DEPTH * hd + zMax + 0.35;
    const bottom = -(DEPTH * (hd + Math.abs(sly) * zMax) + src * zMax * DEPTH + 0.4);
    return {
      hc, kx, ky, hw, hd, slx, sly, src,
      cy: (top + bottom) / 2, qx: hw + zMax * (Math.abs(slx) + 0.7 * src) + 0.3, qy: (top - bottom) / 2,
    };
  };
  const at = <K extends keyof Pose>(k: K): Curve => (u) => pose(u)[k];
  const geometry: Record<string, Curve> = {
    hc: at('hc'), kx: at('kx'), ky: at('ky'), hw, hd, dsc: DEPTH, oy: (u) => -pose(u).cy, slx, sly,
  };
  const box = { pos: (u: number): [number, number] => [0, pose(u).cy] as [number, number], size: [(u: number) => pose(u).qx, (u: number) => pose(u).qy] as [Curve, Curve] };

  // ---- The desk: a pool of lamp light the shadow lies in, so the shadow reads over any background.
  if (soft) {
    fx.shape(glow, {
      name: 'desk', size: [hw + 0.9, DEPTH * hd + 0.65], color: 'accent', color2: 'primary',
      alpha: 0.85, glow: 0.8, p: { power: 1.1 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'desk', size: [hw + 0.8, DEPTH * hd + 0.5], color: 'accent', color2: 'primary', glow: 0,
      p: { radius: 0.9, width: 0.05 },
    });
  }

  // ---- The shadow: crisp where the card is near, soft where it floats. Its soft edge is the lamp's size times the gap.
  fx.shape(cardShadow, {
    name: 'shadow', ...box, color: 'secondary', color2: 'accent', glow: 0,
    p: { ...geometry, src: at('src'), dark: p.shadow },
  });

  // ---- The moment of contact: a ripple of light round the corner that lands, and a glint on it.
  const cornerX = hw;
  const cornerY = -DEPTH * hd;
  const touchU = (u: number): number => (calm ? 0.6 : clamp01((u - (LAND - 0.03)) / 0.2));
  const landed = (u: number): number => (calm ? 0.35 : keys([0, 0], [LAND - 0.03, 0], [LAND, 1], [LAND + 0.2, 0], [1, 0])(u)) * p.touch;
  if (soft) {
    fx.shape(ring, {
      name: 'contact', pos: [cornerX, cornerY], size: [0.7, 0.35], color: 'core', color2: 'primary', alpha: landed, glow: 1,
      p: { radius: (u) => 0.25 + 0.55 * ease.outCubic(touchU(u)), width: (u) => 0.1 * (1 - touchU(u)) + 0.02 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'contact', pos: [cornerX, cornerY], size: [0.7, 0.35], color: 'core', color2: 'primary', glow: 0,
      alpha: (u) => (landed(u) > 0.02 ? 1 : 0),
      p: { radius: (u) => 0.25 + 0.55 * ease.outCubic(touchU(u)), width: (u) => 0.16 * (1 - touchU(u)) },
    });
  }
  fx.shape(burst, {
    name: 'contact', pos: [cornerX, cornerY], size: (u) => 0.35 * landed(u) + 0.01, color: 'core', color2: 'accent', alpha: landed, glow: 1,
    p: { spikes: 4, radius: 0.9, inner: 0.12, sharp: 2.2, jitter: 0 },
  });

  // ---- The card.
  fx.shape(postcard, {
    name: 'card', ...box, color: 'primary', color2: 'core', color3: 'accent', glow: 0,
    p: { ...geometry, edge: 0.07 },
  });

  // ---- Dust in the air between the card and the desk, and a puff where the corner lands.
  const reach = hw + 0.5;
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: (p.dust * (calm ? 0.6 : 1)) / 1.5 * fx.intensity, life: [0.9, 1.5],
    from: { shape: 'box', w: reach * 2, h: 1.1, at: [0.1, 0.5 + p.height * 0.5] }, speed: [0.05, 0.2], dir: Math.PI / 2, spread: 2.5,
    gravity: -0.08, size: [0.03, 0.06], sizeOver: (u) => Math.sin(u * Math.PI), alphaOver: (u) => Math.sin(u * Math.PI),
    color: ['core', 'accent', 'primary'], glow: 1,
  });
  if (!calm) {
    fx.sprites({
      name: 'dust', at: PERIOD * LAND, dur: PERIOD, sprite: 'puff', count: 7 * p.touch * fx.intensity, life: [0.35, 0.6],
      from: { shape: 'point', at: [cornerX, cornerY] }, dir: Math.PI / 2, spread: 2.6, speed: [0.5, 1.4], drag: 3,
      size: [0.06, 0.1], sizeOver: (u) => 1 - u * 0.7, color: ['core', 'accent'], glow: 0.6,
    });
  }

  fx.sound('pop', { at: PERIOD * LAND, volume: 0.35, pitch: 1.5 });
}

export default defineEffect({
  id: 'light.optics',
  title: 'Contact shadow',
  category: 'light',
  kind: 'shadow',
  objects: ['desk', 'card'],
  use: 'A card or lid hovers over a desk and lands one corner first, its shadow sharpening to a hairline there. Play it on the surface; set height, tilt and source live to show the gap.',
  find: {
    en: ['contact shadow', 'hover shadow', 'drop shadow', 'soft shadow', 'card hover', 'postcard', 'penumbra', 'shadow sharpen', 'floating card', 'light and shadow'],
    zh: ['接触阴影', '悬浮阴影', '软阴影', '投影', '明信片', '半影', '卡片悬浮'],
  },
  events: ['ui.target', 'ambient.dust'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.45,
  attack: 0.3,
  extent: 2.5,
  center: [0, 0.8],
  extentMax: 7,
  params: {
    height: { default: 1.3, min: 0.3, max: 1.8, about: 'How high the lowest corner of the card hovers before it drops, in units. A game can set it live with handle.set("height").' },
    tilt: { default: 24, min: 6, max: 34, about: 'How steeply the card tips when it lands, in degrees. A game can set it live with handle.set("tilt").' },
    source: { default: 0.7, min: 0.1, max: 1.2, about: 'How big the lamp is: 0.1 is a point of light with sharp shadows, 1.2 a soft box with wide blurred ones. Live: handle.set("source").' },
    cardSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the card, with its shadow: 0.6 a small stamp card, 1.6 a large print.' },
    slant: { default: 0.45, min: -0.7, max: 0.7, about: 'How far the lamp leans: 0 shines from straight above, positive throws the shadow to the right, negative to the left.' },
    shadow: { default: 0.7, min: 0.3, max: 1, about: 'How dark the shadow is: 0.3 a faint smudge, 1 nearly solid.' },
    touch: { default: 1, min: 0, max: 1, about: 'How far the card comes down: 1 lands its corner on the desk, 0.5 stops half way, 0 just hovers with no landing.' },
    bob: { default: 1, min: 0, max: 2, about: 'How much the card bobs in the air while it hovers; 0 holds it still.' },
    dust: { default: 10, min: 0, max: 24, about: 'Specks of dust floating in the lamp light between card and desk; 0 for none.' },
  },
  variants: {
    sunset: {
      about: 'A low orange sun: a long shadow that leans far to the right under a high, gently tipped card.',
      colors: ['#ff9440', '#7d2d5e', '#ffd76a'], params: { slant: 0.7, height: 1.6, tilt: 10, source: 0.5, dust: 16 },
    },
    overcast: {
      about: 'A cloudy day: a huge soft light, so the shadow is a faint wide smudge even where the card lands.',
      colors: ['#9db4c8', '#4e5f70', '#e8eef4'], params: { source: 1.2, slant: 0, shadow: 0.5, dust: 3, bob: 0.4 },
    },
    spotlight: {
      about: 'A stage spot: a point of light, a hard black shadow and a card tipped steeply close to the desk.',
      colors: ['#ffe9a8', '#241c3a', '#ff6a4d'], params: { source: 0.1, slant: 0.2, shadow: 1, tilt: 32, height: 0.8 }, parts: { desk: { off: true } },
    },
    mini: {
      about: 'A small card hovering low, for a stamp, a ticket or a coin: tight shadow, few specks.',
      params: { cardSize: 0.6, height: 0.5, dust: 4, tilt: 10 },
    },
    slow: {
      about: 'A slow, heavy settle with a deep wobble in the air, for a dramatic reveal.',
      speed: 0.5, params: { bob: 2, touch: 1, tilt: 22 },
    },
    longShadow: {
      about: 'A long shadow stretches left across a pale surface and draws back with a soft trailing edge.',
      colors: ['#968aa6', '#302944', '#b9b1ca'], speed: 0.7, scale: 0.54, stretch: [1, 0.72],
      params: { slant: -0.7, source: 0.9, height: 1.65, tilt: 34, cardSize: 1.2, shadow: 0.86, touch: 0.84, bob: 0.1 },
      parts: { card: { off: true }, desk: { stretch: [1.65, 1.4] }, contact: { off: true }, dust: { off: true } },
    },
    treeBase: {
      about: 'A still, soft oval of shade spreads around the foot of a tree trunk.',
      colors: ['#a9b477', '#080b06', '#151c0f'], glow: 0,
      params: { slant: 0, source: 1.2, height: 1.55, tilt: 6, cardSize: 0.6, shadow: 1, touch: 0, bob: 0, dust: 0 },
      parts: { card: { off: true }, desk: { stretch: [1.35, 1.35] }, shadow: { stretch: [0.72, 1] }, contact: { off: true }, dust: { off: true } },
    },
    sensorShadow: {
      about: 'A deep rectangular shadow sharpens directly beneath a sensor as it lowers into place.',
      colors: ['#77828d', '#030711', '#a2b3bd'], glow: 0, stretch: [0.8, 1],
      params: { slant: 0, source: 0.62, height: 1.15, tilt: 6, cardSize: 0.78, shadow: 1, touch: 1, bob: 0, dust: 0 },
      parts: { card: { off: true }, desk: { stretch: [1.2, 1.25] }, contact: { off: true }, dust: { off: true } },
    },
    shelfFade: {
      about: 'A soft shadow gathers beneath a shelf item and fades as the item lifts away.',
      colors: ['#b68764', '#422c27', '#edcfac'], speed: 0.78, stretch: [1, 0.56],
      params: { slant: 0, source: 1.2, height: 1.8, tilt: 6, cardSize: 0.8, shadow: 0.52, touch: 0.68, bob: 0 },
      parts: { card: { off: true }, desk: { stretch: [1.3, 1] }, contact: { off: true }, dust: { off: true } },
    },
    trayShadow: {
      about: 'A wide tray shadow tightens to a crisp outline on the desk and spreads soft again as the tray lifts.',
      colors: ['#d2ddd4', '#294040', '#f2ead4'], stretch: [1, 0.8],
      params: { slant: 0.2, source: 0.62, height: 1.8, tilt: 7, cardSize: 1.35, shadow: 0.84, touch: 1, bob: 0, dust: 0 },
      parts: { card: { off: true }, desk: { stretch: [1.4, 1.2] }, shadow: { stretch: [1.12, 0.7] }, contact: { off: true }, dust: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
