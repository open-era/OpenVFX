import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { sunkWood } from '../../shapes/sunk-wood.ts';

type Params = 'boardWidth' | 'textSize' | 'hover' | 'press' | 'afterglow' | 'depth' | 'embers' | 'chips' | 'grain';

/** Rough glyph advance in em units, so a label is fitted to the board whatever font the theme uses. */
function advance(c: string): number {
  if (c === ' ') return 0.32;
  if (/[^\x20-\x7e]/.test(c)) return 1.05;
  if (/[MW@#%&]/.test(c)) return 0.98;
  if (/[ilI.,'!|:;]/.test(c)) return 0.34;
  if (/[0-9]/.test(c)) return 0.62;
  if (/[A-Z]/.test(c)) return 0.74;
  return 0.58;
}

function draw(fx: Fx<Params>, calm: boolean) {
  const p = fx.p as Record<Params, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2 && !flat;
  const motion = calm ? 0.3 : 1;
  const T = (u: number) => u * D;

  // Board and the glowing word fitted inside it.
  const halfW = p.boardWidth * 0.5 * k;
  const halfH = halfW * 0.58;
  const boardU = halfW / 0.90;
  const boardV = halfH / 0.84;
  const label = fx.label.trim() || 'INK';
  const span = Math.max(0.4, Array.from(label).reduce((a, c) => a + advance(c), 0));
  const wanted = p.textSize * k;
  const room = 2 * halfW - 0.9;
  const em = Math.min(wanted, room / span);
  const wordHalf = span * em * 0.5;
  const finalY = 0;

  // Timeline, in effect seconds.
  const dropStart = 0.4;
  const hit = 0.92;
  const press = p.press;
  const closeT0 = D - 0.52;
  const closeT1 = D - 0.1;
  const close = (u: number) => 1 - ease.smooth(clamp01((T(u) - closeT0) / (closeT1 - closeT0)));
  const grow = (u: number) => ease.outCubic(clamp01(T(u) / 0.45));
  // The board quad folds to nothing only once its shutter is shut, so the last frame draws no quad area.
  const tail = (u: number) => 1 - ease.inCubic(clamp01((T(u) - (closeT1 - 0.03)) / 0.07));

  const woodPhase = fx.rand.range(0, Math.PI * 2);
  const bobPhase = fx.rand.range(0, Math.PI * 2);
  const sway = fx.rand.range(0.5, 1) * fx.rand.sign() * motion;

  const pop = (u: number) => ease.outCubic(clamp01((T(u) - 0.02) / 0.17));
  const fall = (u: number) => ease.inCubic(clamp01((T(u) - dropStart) / (hit - dropStart)));
  const sink = (u: number) => ease.outCubic(clamp01((T(u) - hit) / press));
  const lift = p.hover * k * (calm ? 0.35 : 1);
  const wordY = (u: number) => finalY + lift * (1 - fall(u))
    + 0.032 * em * motion * Math.sin(T(u) * 5 + bobPhase) * (1 - fall(u))
    - 0.06 * em * p.depth * sink(u);
  const wordRot = (u: number) => 0.045 * sway * Math.sin(T(u) * 3.1 + bobPhase) * (1 - fall(u));
  const wordSize = (u: number) => em * pop(u) * (1.07 - 0.07 * fall(u)) * (1 - 0.1 * p.depth * sink(u));

  // Flat themes have no see-through text: a text fade shrinks it out at full strength instead of dithering.
  const vis = (out: number) => (flat ? (out >= 0.995 ? 0 : 1) : 1 - out);
  const shrink = (out: number) => (flat ? 1 - 0.92 * ease.outCubic(out) : 1);

  // Glow on the hovering word, cut off as it presses into the wood.
  const glowOut = (u: number) => ease.smooth(clamp01((T(u) - hit) / 0.16));
  const glowA = (u: number) => pop(u) * vis(glowOut(u)) * close(u);
  const pulse = (u: number) => 0.78 + 0.22 * Math.sin(T(u) * 7 + bobPhase * 1.6);
  const haloA = (u: number) => pop(u) * pulse(u) * (1 - ease.smooth(clamp01((T(u) - hit) / 0.15))) * 0.36 * close(u);

  // Carved glow left in the wood: white-hot core cooling to a vivid accent ember that fades out.
  const socketIn = (u: number) => ease.smooth(clamp01((T(u) - hit) / 0.14));
  const socketA = (u: number) => socketIn(u) * 0.74 * (flat ? 1 : close(u));
  const coreIn = (u: number) => ease.smooth(clamp01((T(u) - hit) / 0.07));
  const coolC = hit + press * 0.45;
  const coreOut = (u: number) => clamp01((T(u) - coolC) / Math.max(0.12, p.afterglow * 0.45));
  const coreA = (u: number) => coreIn(u) * vis(coreOut(u)) * close(u);
  const accentIn = (u: number) => ease.smooth(clamp01((T(u) - (hit + 0.02)) / 0.09));
  const cool0 = hit + press * 0.85;
  const accentOut = (u: number) => clamp01((T(u) - cool0) / Math.max(0.2, p.afterglow * 1.05));
  const accentA = (u: number) => accentIn(u) * vis(accentOut(u)) * close(u);
  const inscHaloA = (u: number) => ease.smooth(clamp01((T(u) - hit) / 0.14)) * 0.4 * (1 - accentOut(u)) * close(u);

  // The wooden board the word sinks into (the object part).
  const dent = (u: number) => ease.outCubic(clamp01((T(u) - hit) / Math.max(0.14, press))) * 0.85 * close(u);
  fx.shape(sunkWood, {
    name: 'plank', size: [u => boardU * tail(u), u => boardV * tail(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { phase: woodPhase, grain: p.grain, dent, open: u => grow(u) * close(u) },
  });

  // Pressure ripples spreading across the grain when the word lands.
  const rippleX = Math.min(halfW * 0.96, wordHalf + 0.72 * em);
  const rippleY = Math.min(halfH * 0.78, 0.62 * em);
  fx.shape(ring, {
    name: 'ripple', at: hit, dur: 0.56, pos: [0, finalY - 0.03 * em], size: [rippleX, rippleY],
    color: 'accent', color2: 'primary', glow: 0.7, alpha: keys([0, 1], [0.7, 0.55], [1, 0]),
    p: { radius: ramp(0.18, 0.9, ease.outCubic), width: ramp(0.19, 0.04, ease.outCubic), bloom: 1 },
  });
  fx.shape(ring, {
    name: 'ripple', at: hit + 0.08, dur: 0.44, pos: [0, finalY - 0.02 * em], size: [rippleX * 0.72, rippleY * 0.72],
    color: 'primary', color2: 'accent', glow: 0.6, alpha: keys([0, 0.8], [0.7, 0.45], [1, 0]),
    p: { radius: ramp(0.22, 0.9, ease.outCubic), width: ramp(0.16, 0.035, ease.outCubic), bloom: 1 },
  });

  if (soft) {
    fx.text({
      name: 'glow', text: label, pos: u => [0, wordY(u)], size: u => wordSize(u) * 1.34 * close(u), rot: wordRot,
      color: 'accent', alpha: haloA,
    });
  }
  fx.text({
    name: 'glow', text: label, pos: u => [0, wordY(u)], size: u => wordSize(u) * close(u) * shrink(glowOut(u)), rot: wordRot,
    color: 'core', alpha: glowA,
  });

  // Charred socket, then the carved glow that cools in the grain.
  fx.text({
    name: 'inscription', text: label, pos: [0, finalY], size: u => em * 1.03 * close(u), color: 'secondary', alpha: socketA,
  });
  if (soft) {
    fx.text({
      name: 'inscription', text: label, pos: [0, finalY], size: u => em * 1.34 * close(u), color: 'accent', alpha: inscHaloA,
    });
  }
  fx.text({
    name: 'inscription', text: label, pos: [0, finalY], size: u => em * 0.99 * close(u) * shrink(accentOut(u)), color: 'accent', alpha: accentA,
  });
  fx.text({
    name: 'inscription', text: label, pos: [0, finalY], size: u => em * 0.99 * close(u) * shrink(coreOut(u)), color: 'core', alpha: coreA,
  });

  // Embers, wood dust and smoke along the whole word band.
  const bandW = Math.max(0.35, Math.min(2 * halfW - 0.5, span * em * 0.88));
  const bandH = Math.max(0.1, em * 0.18);
  const bandY = finalY - 0.06 * em;
  fx.sprites({
    name: 'embers', sprite: 'spark', at: hit + 0.01, emit: 0.48,
    count: Math.max(1, Math.round(p.embers * fx.intensity * (flat ? 0.85 : 1))),
    from: { shape: 'box', w: bandW, h: bandH, at: [0, bandY] },
    dir: Math.PI / 2, spread: 2.6, speed: [0.55 * k, 2.05 * k], gravity: -1.1, drag: 1.4,
    life: [0.42, 0.85], size: [0.07 * k, 0.13 * k], sizeOver: keys([0, 0.55], [0.18, 1], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 1, velocityStretch: { amount: 0.35, max: 3 },
  });
  fx.sprites({
    name: 'dust', sprite: 'puff', at: hit, emit: 0.12,
    count: Math.max(1, Math.round(p.chips * 0.55 * fx.intensity)),
    from: { shape: 'box', w: bandW, h: bandH, at: [0, bandY] },
    speed: [0.85 * k, 1.9 * k], gravity: 2.6, drag: 2.8, life: [0.38, 0.7],
    size: [0.1 * k, 0.21 * k], sizeOver: keys([0, 0.3], [0.25, 1], [0.72, 0.75], [1, 0]),
    color: ['core', 'accent', 'secondary'], alpha: flat ? 0.85 : 0.7, glow: 0.12,
    rot: [0, Math.PI * 2], spin: [-1.6, 1.6],
  });
  fx.sprites({
    name: 'smoke', sprite: 'puff', at: hit + press * 0.35, emit: 0.3,
    count: Math.max(2, Math.round(p.chips * 0.36 * fx.intensity)),
    from: { shape: 'box', w: bandW * 0.9, h: bandH * 1.2, at: [0, finalY + 0.08 * em] },
    dir: Math.PI / 2, spread: 0.85, speed: [0.22 * k, 0.72 * k], gravity: -1.2, drag: 1.5,
    life: [0.55, 0.95], size: [0.12 * k, 0.22 * k],
    sizeOver: keys([0, 0.3], [0.32, 1], [1, 0.5]),
    color: ['secondary', 'primary'], alpha: flat ? 0.62 : 0.42, glow: 0.08,
    rot: [0, Math.PI * 2], spin: [-0.8, 0.8],
  });

  fx.sound('sparkle', { volume: 0.36, pitch: 1.15 });
  fx.sound('whoosh', { at: dropStart + 0.04, volume: 0.34, pitch: 0.8 });
  fx.sound('hit', { at: hit, volume: 0.5, pitch: 0.82 });
  fx.sound('hiss', { at: hit + 0.06, volume: 0.3, pitch: 0.95 });
  fx.feel({ at: hit, shake: 0.06 });
  fx.signal('sunk', hit + press);
}

export default defineEffect({
  id: 'text.glow-into-wood',
  category: 'text',
  title: 'Glowing text sinking into wood',
  use: 'Center over a wooden sign or plank as a glowing title presses down and brands itself into the grain.',
  find: {
    en: ['glowing text sinks into wood', 'glowing letters pressing into a plank', 'brand text into timber', 'glowing inscription carved in wood', 'burning word into a board'],
    zh: ['发光文字沉入木头', '文字按入木板', '灼烧铭文木板', '发光刻字木牌'],
  },
  events: ['ui.confirm'],
  kind: 'glyph',
  objects: ['plank'],
  needs: ['text'],
  timing: 'once',
  duration: 2.6,
  extent: 3.15,
  extentMax: 3.95,
  params: {
    boardWidth: { default: 5.5, min: 4.4, max: 6.8, about: 'Width of the wooden board in units; the glowing word fits inside it.' },
    textSize: { default: 1.75, min: 1.05, max: 2.45, about: 'Height of the glowing word as a font size in units.' },
    hover: { default: 1.02, min: 0.35, max: 1.5, about: 'How far above its carved place the glowing word floats, in units.' },
    press: { default: 0.48, min: 0.24, max: 0.62, about: 'Seconds the word takes to press down and sink into the wood.' },
    afterglow: { default: 0.55, min: 0.22, max: 0.72, about: 'Seconds the carved glow lingers and cools after the word has sunk.' },
    depth: { default: 1, min: 0, max: 2, about: 'How far the glowing letters dip and shrink as they sink; 0 leaves them flat.' },
    embers: { default: 42, min: 10, max: 88, about: 'Glowing embers thrown up from the whole word.' },
    chips: { default: 26, min: 8, max: 54, about: 'Wood dust puffs and smoke wisps kicked up across the word.' },
    grain: { default: 1, min: 0.3, max: 1.5, about: 'Strength of the wood grain across the board.' },
  },
  variants: {
    branded: {
      about: 'A large white-hot brand that sinks fast and throws heavy smoke and embers.',
      colors: ['#ff8a3c', '#7a2e1a', '#ffd873', '#fff6dc'],
      speed: 1.12,
      params: { textSize: 2.1, hover: 0.92, press: 0.4, afterglow: 0.66, embers: 76, chips: 42 },
    },
    whisper: {
      about: 'A small cool blue stamp that barely lifts and fades away quickly.',
      colors: ['#8fe8ff', '#2a4f86', '#e6fffb', '#ffffff'],
      scale: 0.9,
      speed: 1.3,
      params: { textSize: 1.15, hover: 0.44, press: 0.3, afterglow: 0.26, embers: 16, chips: 10 },
    },
    slowCarve: {
      about: 'A slow, deep sink with a long lingering glow and thick drifting smoke.',
      colors: ['#ffb347', '#8c4a1d', '#ff6a4d', '#fff3d2'],
      speed: 0.68,
      params: { hover: 1.02, press: 0.62, afterglow: 0.72, depth: 1.6, chips: 50, embers: 54 },
    },
    clean: {
      about: 'A tidy pale etching with the smoke and dust switched off and few embers.',
      colors: ['#d8f7e6', '#4f7a68', '#9ff2c9', '#ffffff'],
      speed: 1.1,
      params: { hover: 0.5, press: 0.4, afterglow: 0.42, embers: 16 },
      parts: { smoke: { off: true }, dust: { off: true } },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
