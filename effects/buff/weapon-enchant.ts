import { defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { enchantAura, enchantCore, enchantShine } from '../../shapes/enchant.ts';

type Params = 'length' | 'width' | 'intensity' | 'shedRate' | 'flickers' | 'crawl' | 'shines' | 'tipGlow';

// Two seconds: an exact whole number of frames in both toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
// One third of a second: exact whole frames in both toon (5) and pixel (4), after attack (0.15 s) finishes.
const OPEN = 1 / 3;
// Seconds the drain-back into the weapon base takes after stop().
const RELEASE = 0.5;

/** Both normal and reduced-motion versions share one builder; `calm` holds ripples and shine sweeps steady. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.length;
  const w = fx.p.width;
  const pw = fx.p.intensity;
  const tip = fx.p.tipGlow;
  const crawl = calm ? 0 : Math.round(fx.p.crawl);
  const shines = calm || fx.p.shines === 0 ? 0 : Math.max(1, Math.round(fx.p.shines));
  const k = Math.sqrt(fx.intensity);
  const pwScale = 0.78 + 0.22 * pw;
  // Soften chunk blow-up on small crawling motes so flat themes draw crisp embers rather than oversized polka dots.
  const moteScale = pwScale / Math.pow(fx.look.chunk, 0.45);
  const phase = fx.rand.next();

  // Flat themes (toon, pixel) draw opaque cel layers with no translucent ghosts; soft themes add outer glow halos.
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const solid = flat ? 1 : 0;

  // Quad framing around the weapon segment [0, L] along +x, leaving margin for ripples, tip spearpoint and halo.
  const hh = Math.max(0.28, w * (2.15 + 0.35 * pw) + 0.12);
  const padBase = Math.max(0.18, w * 1.1);
  const padTip = Math.max(0.28, w * (1.45 + 0.65 * Math.sqrt(tip)) + 0.12);
  const hw = (L + padBase + padTip) * 0.5;
  const cx = (L - padBase + padTip) * 0.5;
  const pos: readonly [number, number] = [cx, 0];
  const quadSize: readonly [number, number] = [hw, hh];

  // Weapon endpoints and sheath thickness in isotropic p-space (uv.y units, where 1 = hh world units).
  const baseX = -cx / hh;
  const tipX = (L - cx) / hh;
  const widthUv = w / hh;

  const shared = { openTime: OPEN, baseX, tipX, width: widthUv, tip, power: pw, phase, solid };

  // Closing: the sheath and inner core drain smoothly from tip back into the base (0, 0), staying solid all the way
  // and finishing well before the end of the release so nothing lingers.
  const drainReach = keys([0, 1], [0.76, 0]);
  const drainSize = keys([0, 1], [0.78, 1], [0.86, 0]);
  const drainClose = { size: drainSize, p: { reach: drainReach } };
  const shineClose = { size: drainSize, p: { reach: drainReach, power: keys([0, 1], [0.3, 0]) } };
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };

  // ---- Opening: power ignites from the base (0, 0) and surges out to the tip (L, 0).
  fx.shape(enchantAura, {
    name: 'aura', pos: [cx, 0, 0], size: quadSize, facing: 'upright',
    color: 'primary', color2: fx.recoloured('aura') ? 'accent' : 'core', color3: 'secondary', glow: 0.72,
    p: { ...shared, reach: 1, crawl },
    close: drainClose,
  });
  fx.shape(enchantCore, {
    name: 'core', pos: [cx, 0, 0.04], size: quadSize, facing: 'upright',
    color: fx.recoloured('core') ? 'accent' : 'core', color2: fx.recoloured('core') ? 'secondary' : 'primary',
    color3: 'accent', glow: 0.95,
    p: { ...shared, reach: 1, crawl },
    close: drainClose,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'aura', loop: false, dur: OPEN, pos: [L * 0.48, 0], size: [L * 0.65 + 0.22, hh * 0.92],
      color: 'primary', color2: 'accent', glow: 0.9, alpha: keys([0, 0], [0.35, 0.3 * Math.min(pw, 1.5)], [1, 0]),
      p: { power: 1.9 },
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'core', loop: false, dur: 0.18, pos: [0, 0], size: Math.max(0.24, w * 1.5),
      color: 'primary', color2: 'core', glow: 1, alpha: ramp(0.75, 0, ease.out),
    });
  }
  // Ignition spray along the blade as the enchant coats it.
  if (fx.p.shedRate > 0) {
    fx.sprites({
      name: 'shed', loop: false, sprite: 'spark',
      count: Math.max(5, Math.round(fx.p.shedRate * 0.6)) * k, emit: 0.14, life: [0.16, 0.32],
      from: { shape: 'line', from: [0.05 * L, 0], to: [L, 0] }, dir: 0, spread: 1.9, speed: [1.2, 2.8],
      depthOffset: (p) => (p.r[3] - 0.5) * 3.2 * w * (0.3 + 0.7 * p.u),
      gravity: -1.4, drag: 3.4, size: [0.044 * pwScale, 0.072 * pwScale], aspect: [2.4, 4.2],
      sizeOver: fall(0.3), alphaOver: fade(0.05, 0.35), color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  // ---- Standing: clinging elemental sheath, crisp inner spine + tip focus, once-a-second shine,
  // crawling flickers along the blade, and sparks shedding cleanly off the tip and edges.
  if (soft) {
    fx.shape(glow, {
      name: 'aura', at: OPEN, pos: [L * 0.56, 0], size: [L * 0.62 + 0.24, hh * 0.88],
      color: 'primary', color2: 'accent', glow: 0.9,
      alpha: (u) => (0.16 + 0.08 * pulse(1)(u)) * Math.min(1.6, pw),
      p: { power: 2.0 },
      close: { alpha: keys([0, 1], [0.7, 0]), size: keys([0, 1], [0.76, 0.2], [0.84, 0]) },
    });
  }
  if (shines > 0) {
    fx.shape(enchantShine, {
      name: 'shine', at: OPEN, pos: [cx, 0, 0.08], size: quadSize, facing: 'upright',
      color: 'core', color2: 'primary', glow: 1,
      p: { baseX, tipX, reach: 1, width: widthUv, passes: shines, tip, power: pw, phase: (phase + 0.15) % 1, solid },
      close: shineClose,
    });
  }

  // Crawling elemental flickers: motes clinging to and peeling slightly off the blade in 3D as they crawl toward the tip.
  // Max life 0.5 s divides the 2 s period so loops close cleanly. Buoyant negative gravity responds to
  // Styling.gravity (0 for top-down games) and combines with element.lift (fire rises, ice sinks) & jitter.
  const crawlSpeed = calm ? 0.28 : 0.65 + 0.22 * crawl;
  fx.sprites({
    name: 'flickers', sprite: 'mote', rate: fx.p.flickers * fx.intensity, life: [0.3, 0.5],
    from: { shape: 'box', w: 0.9 * L, h: w * 1.35, at: [0.5 * L, 0] },
    depthOffset: (p) => (p.r[3] - 0.5) * 2.8 * w,
    dir: 0, spread: 0.85, speed: [crawlSpeed * 0.7, crawlSpeed * 1.4],
    gravity: -1.75, drag: 1.4, wobble: calm ? undefined : { amp: 0.06 + 0.05 * w, freq: 7 },
    size: [0.036 * moteScale, 0.064 * moteScale], sizeOver: keys([0, 0.25], [0.16, 1], [0.74, 0.72], [1, 0.1]),
    alphaOver: fade(0.08, 0.32), color: ['core', 'primary', 'accent'], glow: 0.95, close: shrinkOut,
  });

  // Tip shed: bright sparks streaming cleanly off the hot tip along +x in 3D.
  const tipBoost = 0.72 + 0.28 * tip;
  fx.sprites({
    name: 'shed', sprite: 'spark', rate: fx.p.shedRate * 0.55 * fx.intensity, life: [0.24, 0.5],
    from: { shape: 'disc', r: Math.max(0.04, w * 0.45), at: [L, 0] },
    depthOffset: (p) => (p.r[3] - 0.5) * 3.2 * w * (0.25 + 0.75 * p.u),
    dir: 0, spread: 1.5, speed: calm ? [0.35, 0.7] : [1.0 * tipBoost, 2.2 * tipBoost],
    gravity: -1.4, drag: 2.8, size: [0.042 * pwScale, 0.07 * pwScale], aspect: [2.4, 4.2],
    sizeOver: fall(0.28), alphaOver: fade(0.06, 0.35), color: ['core', 'accent', 'primary'], glow: 1, close: shrinkOut,
  });

  // Edge shed: elemental shards/flecks peeling outward off the blade's edges in 3D so the aura visibly sheds energy.
  fx.sprites({
    name: 'shed', sprite: 'shard', rate: fx.p.shedRate * 0.45 * fx.intensity, life: [0.28, 0.5],
    from: { shape: 'box', w: 0.85 * L, h: w * 1.25, at: [0.52 * L, 0] },
    depthOffset: (p) => (p.r[3] - 0.5) * 3.4 * w * (0.3 + 0.7 * p.u),
    dir: 0, spread: 4.5, speed: calm ? [0.2, 0.45] : [0.55, 1.35],
    gravity: -1.65, drag: 2.3, size: [0.042 * pwScale, 0.068 * pwScale], aspect: [1.3, 2.2],
    spin: calm ? 0 : [-7, 7], sizeOver: fall(0.32), alphaOver: fade(0.08, 0.35),
    color: ['accent', 'primary', 'secondary'], glow: 0.85, close: shrinkOut,
  });

  // Point light near the forward half of the weapon, pulsing gently with the shine sweeps.
  fx.light({
    name: 'light', pos: [L * 0.65, 0], color: 'primary',
    intensity: (u) => (0.65 + 0.35 * (shines > 0 ? pulse(shines)(u) : pulse(1)(u))) * Math.min(1.6, pw),
    radius: L * 1.8 + 1.2,
    close: { alpha: keys([0, 1], [0.76, 0]) },
  });

  // ---- Ending: besides the blade sheath and core draining back into (0, 0) via `drainClose`,
  // fine energy streaks zip back along the blade into the hilt and finish with a crisp base pinch well before RELEASE.
  const drainCount = Math.max(5, Math.round((fx.p.flickers * 0.45 + 4) * k));
  fx.sprites({
    name: 'flickers', when: 'stop', sprite: 'spark', count: drainCount, emit: 0.08, life: [0.14, 0.22],
    from: { shape: 'box', w: 0.72 * L, h: w * 0.8, at: [0.42 * L, 0] }, speed: 0,
    depthOffset: (p) => (p.r[3] - 0.5) * 2.2 * w * (1 - p.u),
    pull: { to: [0, 0], over: ease.in }, rot: Math.PI, aspect: [2.2, 3.6],
    size: [0.028 * moteScale, 0.048 * moteScale], sizeOver: keys([0, 0.9], [0.72, 0.65], [1, 0]),
    alphaOver: fade(0.04, 0), color: ['core', 'primary'], glow: 1,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'core', when: 'stop', at: RELEASE * 0.56, dur: RELEASE * 0.24, pos: [0, 0],
      size: Math.max(0.22, w * 1.4), color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.35, 0.85], [1, 0]),
    });
  } else {
    fx.shape(disc, {
      name: 'core', when: 'stop', at: RELEASE * 0.56, dur: RELEASE * 0.22, pos: [0, 0],
      size: ramp(Math.max(0.12, w * 0.72), 0, ease.in), color: 'primary', color2: 'core', glow: 0,
      p: { radius: 0.85, bloom: 0 },
    });
  }

  fx.sound('charge', { volume: 0.65 });
  fx.sound('sparkle', { at: 0.16, volume: 0.45 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5, pitch: 0.85 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'buff.weapon-enchant',
  title: 'Weapon enchant',
  category: 'buff',
  kind: 'glow',
  objects: [],
  use: 'A blade, staff or fist glows with elemental power along +x from the hilt to the tip; attach and rotate it with the weapon, and stop it to drain the glow back into the base.',
  find: {
    en: ['weapon enchant', 'enchanted blade', 'glowing sword', 'weapon buff', 'elemental weapon', 'flame blade', 'frost blade', 'imbue weapon'],
    zh: ['武器附魔', '附魔刀刃', '武器强化', '元素附魔', '火焰剑', '附魔光效'],
  },
  events: ['buff.attack'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 1.25,
  // Weapon lies along +x from 0 to 1.2 at default, so centring at [0.6, 0] frames it cleanly.
  center: [0.6, 0],
  // At length 2.6, width 0.36, intensity 2, tipGlow 2.2, the tip quad & shed reach ~3.6 along +x (3.0 past center).
  extentMax: 3.1,
  elemental: true,
  params: {
    length: { default: 1.2, min: 0.4, max: 2.6, about: 'Length of the enchanted weapon along +x in units; 0.4 suits a fist or dagger, 1.2 a sword, 2.6 a greatsword.' },
    width: { default: 0.15, min: 0.07, max: 0.36, about: 'Half-thickness of the clinging energy sheath around the weapon in units.' },
    intensity: { default: 1, min: 0.35, max: 2, about: 'Strength of the glow, sheath fullness and inner core brightness.' },
    shedRate: { default: 16, min: 0, max: 40, about: 'Sparks and shards shed off the weapon tip and edges per second; 0 keeps the glow tight.' },
    flickers: { default: 16, min: 0, max: 44, about: 'Small elemental flickers crawling along the weapon from base to tip per second, 0 for none.' },
    crawl: { default: 2, min: 0, max: 5, about: 'Energy waves crawling base-to-tip per 2 s period; 0 holds the aura still. Rounded to a whole number.' },
    shines: { default: 2, min: 0, max: 4, about: 'Gleaming shine sweeps from base to tip per 2 s period; 2 is once a second, 0 turns them off. Positive values round to at least one sweep.' },
    tipGlow: { default: 1, min: 0.3, max: 2.2, about: 'Extra size and brilliance of the energy focus at the weapon tip; 0.3 is an even coat, 2.2 a blazing spearpoint.' },
  },
  variants: {
    fire: {
      about: 'A blazing fiery weapon enchant: vivid flame-orange sheath with rapid upward crawling embers, dense sparks and a searing golden tip.',
      colors: ['#ff6a1a', '#c41800', '#fff275'],
      params: { length: 1.25, width: 0.17, intensity: 1.35, crawl: 4, flickers: 36, shedRate: 28, shines: 1, tipGlow: 1.4 },
      pitch: 0.95,
    },
    greatsword: {
      about: 'A massive enchanted greatsword: a long, broad golden-crimson blaze with heavy tip focus and a thick shower of shed sparks.',
      colors: ['#ff8826', '#b81d13', '#fff0a6'],
      params: { length: 2.2, width: 0.28, intensity: 1.5, shedRate: 30, tipGlow: 1.6 },
      pitch: 0.8,
    },
    fist: {
      about: 'A short, tight knuckle or gauntlet enchant: compact reach, furious crawling flickers and rapid gleams.',
      colors: ['#ffbe2e', '#ff5400', '#fff7cc'],
      params: { length: 0.52, width: 0.14, intensity: 1.15, flickers: 34, shedRate: 24, shines: 3, tipGlow: 1.1 },
      pitch: 1.25,
    },
    venom: {
      about: 'A poisoned blade: toxic green clinging energy with slow oozing flickers, no shine sweeps and falling droplets.',
      colors: ['#7dff2a', '#1f6e18', '#e8ff8c'],
      shapes: { mote: 'drop', spark: 'drop', shard: 'drop' },
      gravity: -1.6,
      params: { width: 0.16, crawl: 1, shines: 0, flickers: 22, shedRate: 26, tipGlow: 0.7 },
      parts: { shine: { off: true } },
    },
    arcane: {
      about: 'A rune-lit staff or mystic blade: cool violet starlight with a slender sheath, crisp rhythmic shines and star motes.',
      colors: ['#b56bff', '#4a1fd6', '#9cf2ff'],
      shapes: { mote: 'star', spark: 'diamond' },
      params: { length: 1.5, width: 0.11, crawl: 3, shines: 3, flickers: 26, shedRate: 10, tipGlow: 1.8 },
      pitch: 1.15,
    },
    subtle: {
      about: 'A keen, understated edge sheen: slender bright core and periodic gleam with no heavy aura or shed spray.',
      params: { width: 0.09, intensity: 0.75, shedRate: 0, flickers: 6, shines: 2, tipGlow: 0.8 },
      parts: { aura: { opacity: 0.45 }, shed: { off: true } },
      volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
