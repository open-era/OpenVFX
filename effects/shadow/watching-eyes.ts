import { clamp01, defineEffect, ease, fade, fall, hash01, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { shadowShroud, watchingEyePair } from '../../shapes/watching-eyes.ts';

type Params = 'area' | 'pairs' | 'eyeSize' | 'slit' | 'drift' | 'shroud' | 'wisps' | 'glints';

// Four seconds, as specified in the brief: a whole number of drawings in toon (60 at 15 fps) and pixel (48 at 12 fps).
const PERIOD = 4;
// Seconds for all open eyes to snap shut and wisps to clear after stop().
const RELEASE = 0.45;
// Flat themes grow open solid over OPEN so attack never draws a semi-transparent ghost.
const OPEN = 0.16;

/**
 * Eyelid opening curve 0..1 across one pair's active window w in [0, 1]:
 * opens slowly (0..0.22), watches (0.22..0.52), blinks sharply (0.52..0.62), watches (0.62..0.80), closes slowly (0.80..1).
 */
function lidCurve(w: number, blinkAt: number, calm: boolean): number {
  if (w <= 0 || w >= 1) return 0;
  if (calm) {
    if (w < 0.2) return ease.outCubic(w / 0.2);
    if (w > 0.8) return ease.outCubic((1 - w) / 0.2);
    return 1;
  }
  if (w < 0.22) return ease.outCubic(w / 0.22);
  if (w > 0.8) return ease.outCubic((1 - w) / 0.2);
  // Crisp blink dip centred on blinkAt (~0.25 s).
  const bHalf = 0.055;
  const dist = Math.abs(w - blinkAt);
  if (dist < bHalf) return ease.in(dist / bHalf);
  return 1;
}

/** Shared builder for normal and reduced motion (`calm` holds eyes steady with no blink or restless drifting). */
function make(fx: Fx<Params>, calm: boolean): void {
  const A = fx.p.area;
  const pairCount = Math.round(fx.p.pairs);
  const eyeScale = fx.p.eyeSize;
  const slit = fx.p.slit;
  const driftAmt = calm ? 0 : fx.p.drift;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  const shroudPhase = fx.rand.next();

  // ---- Creeping shadow shroud behind the eyes (secondary + accent tendrils + bad rim), 0 leaves it out.
  if (fx.p.shroud > 0) {
    const shroudQuad = A * 1.04 * (0.55 + 0.45 * fx.p.shroud);
    const shroudClose = { size: keys([0, 1], [0.42, 0]) };
    if (flat) {
      fx.shape(shadowShroud, {
        name: 'shroud', loop: false, dur: OPEN,
        size: (u) => shroudQuad * (0.35 + 0.65 * ease.outCubic(u)),
        color: 'secondary', color2: 'accent', color3: 'bad', glow: 0,
        p: { radius: 0.62, drift: 0, phase: shroudPhase, density: 1, solid: 1 },
        close: shroudClose,
      });
    }
    fx.shape(shadowShroud, {
      name: 'shroud', at: flat ? OPEN : 0, size: shroudQuad,
      color: 'secondary', color2: 'accent', color3: 'bad', glow: 0,
      p: { radius: 0.62, drift: calm ? 0 : 1, phase: shroudPhase, density: flat ? 1 : 0.44, solid: flat ? 1 : 0 },
      close: shroudClose,
    });
  }

  // ---- Shadow wisps: creeping smoke puffs drifting slowly downward (real gravity -> forces-kept & floor-kept).
  // Drawn behind the eyes so eyes always stay razor-sharp in the foreground.
  if (fx.p.wisps > 0) {
    fx.sprites({
      name: 'wisps', sprite: 'puff', rate: fx.p.wisps * fx.intensity, life: [1.1, 2],
      from: { shape: 'box', w: A * 1.45, h: A * 0.95 }, dir: -Math.PI / 2, spread: 1.4,
      speed: [0.22, 0.6], gravity: 0.85, drag: 1.9,
      size: [0.11, 0.19], sizeOver: flat ? keys([0, 0.35], [0.18, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.35], [0.25, 1], [1, 0.25]),
      alpha: flat ? 1 : 0.48,
      alphaOver: flat ? undefined : fade(0.22, 0.45),
      wobble: { amp: 0.14, freq: 0.7 },
      color: ['secondary', 'secondary', 'bad'], glow: 0,
      close: { size: keys([0, 1], [0.38, 0]) },
    });
  }

  // ---- Watching eye pairs: staggered across the 4 s loop so 2 or 3 pairs stay open at any moment.
  // Sized boldly so pairs of glowing slits/ovals read clearly at game scale, in pixel art, and at 96 px.
  const duty = clamp01(2.65 / Math.max(2, pairCount));
  const eyeQuadBase = 0.88 * eyeScale * Math.sqrt(chunk);
  const posSeed = Math.floor(fx.rand.next() * 100000);
  const eyeClose = {
    p: { open: keys([0, 1], [0.5, 0]), halo: keys([0, 1], [0.46, 0]) },
    size: keys([0, 1], [0.5, 1], [0.66, 0]),
  };

  for (let i = 0; i < pairCount; i += 1) {
    // Alternate left/right sides and cycle three height bands per consecutive phase slot so pairs
    // open at the same moment never overlap, even at 8 pairs.
    const sideSign = i % 2 === 0 ? -1 : 1;
    const bx = sideSign * A * (0.24 + 0.42 * hash01(posSeed, i, 11));
    const rowBand = ((i * 2 + 1) % 3) - 1;
    const by = rowBand * A * 0.4 + (hash01(posSeed, i, 23) - 0.5) * 0.16 * A;
    const sizeMul = fx.rand.range(0.86, 1.14);
    const quad = eyeQuadBase * sizeMul;
    const tilt = fx.rand.range(-0.14, 0.14);
    const slant = fx.rand.range(0.1, 0.25);
    const blinkAt = fx.rand.range(0.46, 0.6);
    const gazeA = fx.rand.range(-0.75, 0.75);
    const gazeB = -gazeA * fx.rand.range(0.55, 1.0);
    const gazeY = fx.rand.range(-0.4, 0.4);
    const driftDir = fx.rand.sign();
    // Evenly staggered around the 4 s loop with tiny seeded jitter so consecutive indices never overlap.
    const phaseOff = ((i / pairCount + fx.rand.range(-0.025, 0.025)) % 1 + 1) % 1;

    const windowAt = (u: number): number => {
      const local = ((u - phaseOff) % 1 + 1) % 1;
      return local < duty ? local / duty : -1;
    };

    const posAt = (u: number): Vec2 => {
      const w = windowAt(u);
      if (w < 0 || driftAmt <= 0) return [bx, by];
      const env = Math.sin(Math.PI * w);
      const dx = driftDir * 0.18 * driftAmt * Math.sin(TAU * w) * env;
      const dy = 0.08 * driftAmt * Math.sin(TAU * w * 0.5) * env;
      return [bx + dx, by + dy];
    };

    const gazeXAt = (u: number): number => {
      const w = windowAt(u);
      if (w < 0 || calm) return 0;
      const shift = ease.inOut(clamp01((w - (blinkAt - 0.04)) / 0.12));
      return (gazeA + (gazeB - gazeA) * shift) * Math.min(1, 0.4 + 0.6 * driftAmt);
    };

    const openAt = (u: number): number => {
      const w = windowAt(u);
      return w < 0 ? 0 : lidCurve(w, blinkAt, calm);
    };

    const sizeAt = (u: number): number => (openAt(u) > 0.005 ? quad : 0);

    if (flat) {
      fx.shape(watchingEyePair, {
        name: 'eyes', loop: false, dur: OPEN, pos: [bx, by], rot: tilt,
        size: (u) => (openAt(0) > 0.005 ? quad * (0.4 + 0.6 * ease.outCubic(u)) : 0),
        color: 'bad', color2: 'accent', color3: 'core', glow: 0,
        p: { open: (u) => openAt(0) * ease.outCubic(u), slit, gazeX: gazeXAt(0), gazeY, sep: 0.45, eyeW: 0.27, slant, halo: 0, solid: 1 },
        close: eyeClose,
      });
    }

    fx.shape(watchingEyePair, {
      name: 'eyes', at: flat ? OPEN : 0, pos: posAt, rot: tilt, size: sizeAt,
      color: 'bad', color2: 'accent', color3: 'core', glow: flat ? 0 : 0.92,
      p: {
        open: openAt, slit, gazeX: gazeXAt, gazeY: calm ? 0 : gazeY,
        sep: 0.45, eyeW: 0.27, slant, halo: flat ? 0 : 1, solid: flat ? 1 : 0,
      },
      close: eyeClose,
    });
  }

  // ---- Eerie glints: small bright specks rising gently around the shadows (negative buoyant gravity).
  if (fx.p.glints > 0) {
    fx.sprites({
      name: 'glints', sprite: 'mote', rate: fx.p.glints * fx.intensity, life: [0.9, 2],
      from: { shape: 'box', w: A * 1.5, h: A * 1.0 }, dir: Math.PI / 2, spread: 1.6,
      speed: [0.2, 0.52], gravity: -0.65, drag: 1.7,
      size: [0.065, 0.105], sizeOver: flat ? keys([0, 0.45], [0.18, 1], [0.76, 0.75], [1, 0]) : fall(0.3),
      alphaOver: flat ? undefined : fade(0.18, 0.35),
      wobble: { amp: 0.1, freq: 1.1 },
      color: ['accent', 'accent', 'core'], glow: flat ? 0 : 0.95,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- Subtle flickering sinister light and ambient sound.
  fx.light({
    name: 'light', color: 'bad',
    intensity: (u) => 0.5 + 0.18 * Math.sin(TAU * 2 * u),
    radius: A * 1.9 + 1,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  fx.sound('portal', { loop: true, volume: 0.35, pitch: 0.58 });
  fx.sound('whoosh', { when: 'stop', volume: 0.52, pitch: 0.72 });
}

export default defineEffect({
  id: 'shadow.watching-eyes',
  title: 'Watching eyes',
  category: 'shadow',
  kind: 'glints',
  objects: [],
  use: 'Unsettling ambience for dark places: pairs of glowing eyes open slowly in the shadows, glance around, blink and vanish together on stop.',
  find: {
    en: ['watching eyes', 'glowing eyes', 'eyes in the dark', 'spooky eyes', 'shadow eyes', 'creepy ambience', 'lurking', 'dark forest'],
    zh: ['窥视之眼', '黑暗中的眼睛', '暗影之眼', '发光眼睛', '诡异氛围', '潜伏'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.1,
  extent: 2.9,
  // At area 3.8 with eyeSize 1.75 or shroud 1.8, outer eyes, shroud and wisps stay within 6.0 units.
  extentMax: 6.0,
  params: {
    area: { default: 2.2, min: 1.1, max: 3.8, about: 'Half-width of the dark area where watching eye pairs appear, in units.' },
    pairs: { default: 5, min: 2, max: 8, about: 'Number of eye pairs cycling through the 4 s loop; two or three stay open at once. Rounded to a whole number.' },
    eyeSize: { default: 1, min: 0.55, max: 1.75, about: 'Size of each glowing eye pair: 0.55 distant small eyes, 1.75 looming close eyes.' },
    slit: { default: 0.65, min: 0, max: 1, about: 'Shape of the eyes and pupils: 0 for round staring ovals, 1 for narrow predatory cat slits.' },
    drift: { default: 1, min: 0, max: 2, about: 'How far open eye pairs drift and look around while watching; 0 holds them still.' },
    shroud: { default: 1, min: 0, max: 1.8, about: 'Size of the creeping shadow shroud behind the eyes; 0 for none.' },
    wisps: { default: 7, min: 0, max: 24, about: 'Shadow wisps drifting downward across the area per second; 0 for none.' },
    glints: { default: 9, min: 0, max: 24, about: 'Faint eerie glints rising around the shadows per second; 0 for none.' },
  },
  variants: {
    abyss: {
      about: 'A deep violet void swarm: eight narrow predatory slits peering from a heavy shadow shroud.',
      colors: ['#c43dff', '#2c0d59', '#ff7af6'],
      params: { pairs: 8, slit: 1, shroud: 1.5, wisps: 16 },
    },
    feline: {
      about: 'Golden predator eyes in the brush: bright amber cat slits peering steadily with minimal mist.',
      colors: ['#ffb81c', '#4a2e08', '#fff07a'],
      params: { slit: 1, eyeSize: 1.25, drift: 0.5, shroud: 0.4, wisps: 4 },
    },
    cursed: {
      about: 'Wide haunting ghost eyes: large round spectral green ovals drifting slowly through eerie glints.',
      colors: ['#3bff8c', '#0d4a36', '#b8ffe0'],
      speed: 0.75,
      params: { slit: 0, eyeSize: 1.4, pairs: 4, glints: 18, drift: 1.6 },
    },
    lurker: {
      about: 'A lone stalker nearby: two large close-set eyes in a tight area with no ambient glints.',
      params: { pairs: 2, area: 1.2, eyeSize: 1.5 },
      parts: { glints: { off: true } },
    },
    crowd: {
      about: 'A whole cavern watching: eight small uneasy eyes scattered over a wide span with restless glancing.',
      params: { pairs: 8, area: 3.4, eyeSize: 0.75, drift: 1.8, wisps: 14 },
    },
    goldenCloud: {
      about: 'Blinking golden eyes peering out of a thick drifting cloud of shadow: warm amber ovals wrapped in rolling smoke.',
      colors: ['#ffd700', '#3a2600', '#fff3a0'],
      params: { pairs: 4, slit: 0.4, eyeSize: 1.15, drift: 1.6, shroud: 1.8, wisps: 20, glints: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
