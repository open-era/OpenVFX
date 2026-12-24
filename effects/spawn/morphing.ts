import { bump, clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { chromeKey } from '../../shapes/spawn-chrome.ts';

type Param =
  | 'poolDepth' | 'rebuildSpeed' | 'size' | 'spread' | 'bow' | 'teeth' | 'slide' | 'droplets' | 'wobble' | 'shine';

// Seconds the puddle takes to slide in and swell to its size.
const SLIDE = 0.55;
// Seconds into the effect the metal starts to climb.
const CLIMB_AT = 0.35;
// Seconds the climb takes at rebuildSpeed 1.
const CLIMB = 1.1;
// Seconds the finished key stands, flashing, before the metal draws back down into its foot and is gone.
const HOLD = 0.4;
const DRAW_BACK = 0.32;

/**
 * Pooled chrome key. A flat puddle of mirror metal slides in, swells, then climbs up out of itself into the outline of a
 * key: a round bow on a shaft with bit teeth. The puddle thins as the metal goes up. When the key is whole a streak of
 * light sweeps across it, it stands a moment and then drains back into its foot. `calm` is the reduced-motion version:
 * the same climb with no ripple, no flung droplets and a column that does not wobble.
 */
function chromeKeyEffect(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const S = 1.5 * fx.p.size * Math.sqrt(n);
  const depth = fx.p.poolDepth;
  const speed = fx.p.rebuildSpeed;
  const spread = fx.p.spread;
  const climbTime = CLIMB / speed;
  const done = CLIMB_AT + climbTime;
  const L = done + HOLD + DRAW_BACK;
  // Soft-light themes ripple the floor with a fading ring; flat ones with a solid ring that thins away. Pixel art
  // also shrinks its particles instead of fading them.
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // The shared clock of the metal and the light over it, as seconds of the layer.
  const sec = (u: number): number => u * L;
  const slide = (u: number): number => ease.outCubic(clamp01(sec(u) / SLIDE));
  const climb = (u: number): number => ease.smooth(clamp01((sec(u) - CLIMB_AT) / climbTime));
  const shrink = (u: number): number => ease.smooth(clamp01((sec(u) - done - HOLD) / DRAW_BACK));
  // How much of the puddle is still there: the metal that went up came out of it, and a deeper pool gives up less.
  const remain = (u: number): number => 1 - (0.62 - 0.14 * (depth - 1)) * climb(u);

  const body = {
    climb,
    shrink,
    wide: (u: number): number => 0.4 * spread * (0.1 + 0.9 * slide(u)) * remain(u),
    flat: (u: number): number => 0.09 * depth * (0.35 + 0.65 * slide(u)) * (0.6 + 0.4 * remain(u)),
    xoff: (u: number): number => -0.3 * fx.p.slide * (1 - slide(u)),
    bow: 0.34 * fx.p.bow,
    stem: 0.078 + 0.012 * depth,
    teeth: Math.round(fx.p.teeth),
    wob: calm ? 0 : fx.p.wobble,
  };
  const place = { size: S, pos: [0, 0.8 * S] as const, dur: L };

  // The metal.
  fx.shape(chromeKey, {
    name: 'chrome', ...place, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...body, mode: 0 },
  });
  // Light laid over it: a rim of colour and, once the key is whole, a streak that runs across it.
  fx.shape(chromeKey, {
    name: 'gleam', ...place, color: 'accent', color2: 'core', glow: 0.15,
    p: { ...body, mode: 1, shine: fx.p.shine, sweep: (u) => ease.inOut(clamp01((sec(u) - done) / 0.5)) },
  });

  // Ripples spread over the floor where the puddle lands and again when the key is whole.
  const reach = S * (0.4 + 0.25 * spread);
  const ripple = (name: string, at: number, dur: number, size: number): void => {
    if (flat) {
      fx.shape(solidRing, {
        name, at, dur, space: 'ground', size, color: 'secondary', color2: 'core', color3: 'accent', glow: 0,
        p: { radius: ramp(0.25, 0.9, ease.outCubic), width: ramp(0.1, 0.0, ease.out) },
      });
    } else {
      fx.shape(ring, {
        name, at, dur, space: 'ground', size, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.5,
        alpha: keys([0, 0], [0.12, 0.55], [1, 0]), p: { radius: ramp(0.25, 0.9, ease.outCubic), width: ramp(0.12, 0.025, ease.out), bloom: 0.7 },
      });
    }
  };
  if (!calm) {
    ripple('ripples', 0.2, 0.6, reach);
    ripple('ripples', done - 0.05, 0.65, reach * 1.25);
  } else {
    ripple('ripples', done - 0.05, 0.65, reach);
  }

  // Beads of chrome shaken loose while the metal climbs, falling back to the floor; and a spatter as it drains away.
  if (fx.p.droplets >= 1 && !calm) {
    const k = S / 1.5;
    const shrinkTo = pix ? keys([0, 1], [0.7, 1], [1, 0]) : fall(0.5);
    fx.sprites({
      name: 'drops', sprite: 'mote', at: CLIMB_AT - 0.05, count: fx.p.droplets * n, emit: climbTime * 0.9, life: [0.35, 0.65],
      from: { shape: 'box', w: 0.35 * spread * S, h: 0.04 * S, at: [0, 0.03 * S] }, dir: Math.PI / 2, spread: 1.2,
      speed: [1.4 * k, 3.4 * k], gravity: 9 * k, drag: 0.3, size: [0.05, 0.1], sizeOver: shrinkTo,
      alphaOver: pix ? undefined : fall(0.55), color: ['core', 'primary', 'accent', 'secondary'], glow: 0.5,
    });
    fx.sprites({
      name: 'drops', sprite: 'mote', at: done + HOLD, count: fx.p.droplets * 0.6 * n, emit: DRAW_BACK * 0.6, life: [0.25, 0.45],
      from: { shape: 'box', w: 0.25 * S, h: 1.3 * S, at: [0, 0.85 * S] }, dir: Math.PI / 2, spread: 3, speed: [0.4 * k, 1.5 * k],
      gravity: 6 * k, drag: 1, size: [0.05, 0.09], sizeOver: shrinkTo, alphaOver: pix ? undefined : fall(0.5),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 0.5,
    });
  }

  // Glints on the finished key as the streak crosses it.
  fx.sprites({
    name: 'glints', sprite: 'flare', at: done - 0.02, count: Math.max(1, Math.round(7 * fx.p.shine)) * n, emit: 0.35, life: [0.22, 0.4],
    from: { shape: 'box', w: 0.4 * S, h: 1.4 * S, at: [0, 0.85 * S] }, speed: [0, 0.3], size: [0.12, 0.22], sizeOver: bump(0.35),
    rot: [0, 6.28], alphaOver: flat ? 1 : fall(0.5), color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.light({
    name: 'light', at: 0.2, dur: L - 0.2, pos: [0, 0.7 * S], color: 'primary', radius: 3.2 * S,
    intensity: keys([0, 0], [0.3, 0.4], [done / L, 1.1], [(done + HOLD) / L, 0.8], [1, 0]),
  });
  fx.feel({ at: done, shake: 0.12 });
  fx.sound('rise', { at: CLIMB_AT });
  fx.sound('sparkle', { at: done, volume: 0.7 });
}

export default defineEffect({
  id: 'spawn.morphing',
  title: 'Chrome key',
  category: 'spawn',
  kind: 'liquid',
  objects: [],
  use: 'A key, a tool or a prize forms out of liquid metal: play it where the item should stand, and show the real item as the chrome finishes.',
  find: {
    en: ['chrome key', 'liquid metal', 'mercury', 'morph', 'metal pool', 'rebuild', 'forming', 'key appears', 'quicksilver', 'shapeshift', 'item spawn'],
    zh: ['液态金属', '水银', '钥匙', '变形', '成型', '镜面', '金属重组'],
  },
  events: ['spawn', 'pickup.key', 'item.drop'],
  timing: 'once',
  duration: 2.6,
  extent: 2.2,
  // At size 1.5 the key stands 3.8 units tall over its puddle.
  center: [0, 1.1],
  extentMax: 4.4,
  source: 'morphing/pooled-chrome-key',
  elemental: true,
  params: {
    poolDepth: { default: 1, min: 0.5, max: 2, about: 'How thick the puddle is: a thin film that gives up most of its metal to a deep pool that is still there when the key stands, with a thicker key.' },
    rebuildSpeed: { default: 1, min: 0.75, max: 1.8, about: 'How fast the metal climbs into the key: low is a slow crawl, high a quick snap.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of the whole thing, puddle and key; 1 stands the key about 2.5 units tall.' },
    spread: { default: 1, min: 0.6, max: 1.6, about: 'How wide the puddle spreads across the floor, as a share of the usual width.' },
    bow: { default: 1, min: 0.6, max: 1.5, about: 'Size of the key\'s round head, as a share of the usual one.' },
    teeth: { default: 3, min: 0, max: 4, about: 'Bit teeth along the key\'s shaft, rounded to a whole number; 0 leaves a plain blade.' },
    slide: { default: 0.8, min: 0, max: 1, about: 'How far the puddle slides in from the side before it climbs; 0 lets it swell in place.' },
    droplets: { default: 14, min: 0, max: 30, about: 'Beads of chrome flung off as the metal climbs; 0 for none.' },
    wobble: { default: 1, min: 0, max: 2, about: 'How much the rising column ripples as it climbs; 0 for a smooth column.' },
    shine: { default: 1, min: 0.2, max: 1.6, about: 'How wide the streak of light across the finished key is, and how many glints it throws.' },
  },
  variants: {
    gold: {
      about: 'A golden key: warm metal that reflects a honey-coloured room, with a fourth tooth and a larger bow.',
      colors: { primary: '#ffd45a', secondary: '#5a3606', accent: '#ffb02e', core: '#fffbe6' }, params: { teeth: 4, bow: 1.25 },
    },
    mercury: {
      about: 'A heavy pool of mercury that spreads wide, shivers as it climbs, throws many beads and leaves a plain blade.',
      params: { poolDepth: 1.9, spread: 1.5, teeth: 0, slide: 0.3, droplets: 26, wobble: 1.7 },
    },
    quick: {
      about: 'A snap: a thin puddle that is a key almost at once, with few beads and a short glint.',
      params: { rebuildSpeed: 1.8, droplets: 5, wobble: 0.3, shine: 0.5, poolDepth: 0.6 },
    },
    molten: {
      about: 'A molten key: orange metal that crawls up slowly, spitting hot beads, with no streak of light.',
      colors: { primary: '#ff7a1a', secondary: '#3a0a00', accent: '#ffcf3a', core: '#fff4d0' },
      params: { rebuildSpeed: 0.8, droplets: 24, wobble: 1.8, poolDepth: 1.5 }, parts: { gleam: { off: true } },
    },
    mini: {
      about: 'A small trinket key with a big round bow and two teeth, for a pocket item.',
      params: { size: 0.65, bow: 1.4, teeth: 2, droplets: 6, spread: 0.8 },
    },
  },
  build(fx) {
    chromeKeyEffect(fx, false);
  },
  reduced(fx) {
    chromeKeyEffect(fx, true);
  },
});
