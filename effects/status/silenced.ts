import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { silenceBar, silenceRune } from '../../shapes/silenced.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'height' | 'bob' | 'barWeight' | 'jolt' | 'sparks' | 'fizzle';

// 4/3 s (~1.33 s): exact whole frames at 15 fps toon (20 frames) and 12 fps pixel (16 frames).
const PERIOD = 4 / 3;
// Quick crisp snap-on: speech-bubble rune appears and diagonal silence bar clamps across it.
const OPEN = 0.2;
// Release after stop(): bar snaps cleanly in two while the rune glows free for a moment before vanishing.
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Both versions share one builder; `calm` is reduced-motion: gentle steady float, calm flicker, no shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const H = fx.p.height;
  const bob = calm ? 0 : fx.p.bob;
  const thick = fx.p.barWeight;
  const jolt = fx.p.jolt;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const runeGlow = flat ? 0 : 0.65;
  const barGlow = flat ? 0 : 0.72;
  // Padded quad around the emblem so outer glow, ink outlines and breaking bar halves stay well inside [-1, 1].
  const quad = S * 1.32;
  const ringQuad = S * 1.62;

  const floatPos = (u: number): readonly [number, number] => [0, H + bob * Math.sin(u * TAU)];
  const runeClose = {
    size: keys([0, 1], [0.88, 1], [0.95, 0]),
    p: { intact: keys([0, 1], [0.88, 0]) },
  };
  const barClose = {
    size: keys([0, 1], [0.74, 1], [0.8, 0]),
    p: { intact: keys([0, 1], [0.75, 0]) },
  };
  const streamClose = {
    size: keys([0, 1], [0.28, 0]),
  };

  // ---- Opening (0 .. 0.2 s): rune pops in above the head and the diagonal bad-role bar clamps down across it.
  if (soft) {
    fx.shape(glow, {
      name: 'aura', loop: false, dur: OPEN, pos: [0, H], size: S * 1.28,
      color: 'secondary', color2: 'accent', glow: 0.7, alpha: ramp(0, 0.26, ease.out),
    });
  }
  fx.shape(silenceRune, {
    name: 'rune', loop: false, dur: OPEN, pos: [0, H],
    size: (u) => quad * (0.55 + 0.45 * ease.outBack(u)),
    color: 'accent', color2: 'core', color3: 'secondary', glow: runeGlow,
    p: { jolt: 0, intact: 1, calm: calm ? 1 : 0, solid: flat ? 1 : 0 }, close: runeClose,
  });
  fx.shape(silenceBar, {
    name: 'bar', loop: false, dur: OPEN, pos: [0, H],
    size: (u) => quad * (1.22 - 0.22 * ease.outCubic(u)),
    color: 'bad', color2: 'core', color3: 'secondary', glow: barGlow,
    p: { thick, jolt: 0, intact: 1, calm: calm ? 1 : 0, solid: flat ? 1 : 0 }, close: barClose,
  });

  // ---- Standing loop (every 4/3 s = 1.33 s): speech-bubble rune floats overhead with the diagonal bar across it;
  // every 1.33 s the bar jolts and the rune flickers as if straining, throwing a couple of fizzling sparks.
  if (soft) {
    fx.shape(glow, {
      name: 'aura', at: OPEN, pos: floatPos, size: S * 1.28,
      color: 'secondary', color2: 'accent', glow: 0.65,
      alpha: (u) => {
        const w = Math.max(0, Math.min(1, (u - 0.48) / 0.3));
        const pulse = Math.sin(w * Math.PI) ** 2;
        return 0.24 + 0.18 * jolt * pulse;
      },
      close: { size: keys([0, 1], [0.4, 1.32], [0.76, 0]), alpha: keys([0, 1], [0.3, 1.3], [0.74, 0]) },
    });
  }
  fx.shape(silenceRune, {
    name: 'rune', at: OPEN, pos: floatPos, size: quad,
    color: 'accent', color2: 'core', color3: 'secondary', glow: runeGlow,
    p: { jolt, intact: 1, calm: calm ? 1 : 0, solid: flat ? 1 : 0 }, close: runeClose,
  });
  fx.shape(silenceBar, {
    name: 'bar', at: OPEN, pos: floatPos, size: quad,
    color: 'bad', color2: 'core', color3: 'secondary', glow: barGlow,
    p: { thick, jolt, intact: 1, calm: calm ? 1 : 0, solid: flat ? 1 : 0 }, close: barClose,
  });

  // Fizzling sparks burst out every 1.33 s right when the bar jolts & rune strains, dying immediately under gravity.
  if (fx.p.sparks > 0) {
    fx.sprites({
      name: 'sparks', at: OPEN + PERIOD * 0.48, dur: PERIOD, sprite: 'spark',
      count: fx.p.sparks * k, emit: 0.22, life: [0.14, 0.26],
      from: { shape: 'ring', r: S * 0.62, at: [0, H] },
      speed: calm ? [0.9, 1.7] : [1.8, 3.4], drag: 5.5, gravity: 6.5,
      size: flat ? [0.055, 0.09] : [0.05, 0.085], aspect: [2.0, 3.4],
      sizeOver: keys([0, 0.85], [0.2, 1], [0.75, 0.65], [0.95, 0]),
      alphaOver: flat ? undefined : fall(0.25),
      color: ['core', 'bad', 'accent'], glow: flat ? 0 : 1, close: streamClose,
    });
  }

  // Sputtering arcane motes fizzling off the silenced rune (max life PERIOD / 2 divides PERIOD cleanly).
  if (fx.p.fizzle > 0) {
    fx.sprites({
      name: 'fizzle', sprite: 'mote', rate: fx.p.fizzle * fx.intensity, life: [0.32, PERIOD / 2],
      from: { shape: 'disc', r: S * 0.56, at: [0, H + S * 0.05] },
      dir: UP, spread: 1.3, speed: calm ? [0.18, 0.4] : [0.35, 0.78], gravity: -1.1, drag: 2.8,
      wobble: calm ? undefined : { amp: 0.07, freq: 2.2 },
      size: [0.045, 0.08],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.72, 0.78], [0.95, 0]) : bump(0.35),
      alphaOver: flat ? undefined : fade(0.15, 0.45),
      color: ['accent', 'core', 'secondary'], glow: flat ? 0 : 0.9, close: streamClose,
    });
  }

  fx.light({
    name: 'light', at: OPEN, pos: [0, H], color: 'bad',
    intensity: (u) => {
      const w = Math.max(0, Math.min(1, (u - 0.48) / 0.3));
      return 0.55 + 0.55 * jolt * Math.sin(w * Math.PI) ** 2;
    },
    radius: S * 3.2,
    close: { alpha: keys([0, 1], [0.3, 1.4], [0.85, 0]) },
  });

  // ---- Stop / liberation (when: 'stop'): the diagonal bar snaps in two (via barClose above), the rune glows free
  // (via runeClose above), an arcane liberation ring pulses outward, and freed sparks/sparkles burst off.
  if (flat) {
    fx.shape(solidRing, {
      name: 'aura', when: 'stop', at: 0.04, dur: RELEASE * 0.54, pos: [0, H], size: ringQuad,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.52, 0.9, ease.outCubic), width: keys([0, 0.14], [0.82, 0.035], [0.95, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'aura', when: 'stop', at: 0.04, dur: RELEASE * 0.6, pos: [0, H], size: ringQuad,
      color: 'accent', color2: 'core', glow: 1, alpha: fall(0.22, ease.out),
      p: { radius: ramp(0.5, 0.88, ease.outCubic), width: ramp(0.13, 0.03, ease.out) },
    });
  }

  if (fx.p.sparks > 0) {
    fx.sprites({
      name: 'sparks', when: 'stop', at: 0.02, sprite: 'spark', count: Math.max(4, fx.p.sparks * 1.1) * k, emit: 0.06,
      life: [0.16, 0.28], from: { shape: 'ring', r: S * 0.65, at: [0, H] },
      speed: calm ? [0.8, 1.6] : [1.8, 3.6], drag: 4.5, gravity: 5.5,
      size: flat ? [0.038, 0.062] : [0.052, 0.088], aspect: flat ? [1.6, 2.4] : [2.0, 3.5],
      sizeOver: keys([0, 1], [0.65, 0.85], [0.95, 0]),
      alphaOver: flat ? undefined : fall(0.25),
      color: ['core', 'bad', 'accent'], glow: flat ? 0 : 1,
    });
  }

  if (fx.p.fizzle > 0) {
    fx.sprites({
      name: 'fizzle', when: 'stop', at: 0.05, sprite: 'flare', count: Math.max(4, fx.p.fizzle * 1.2) * k, emit: 0.08,
      life: [0.2, 0.34], from: { shape: 'ring', r: S * 0.48, at: [0, H] },
      speed: calm ? [0.5, 1.1] : [1.1, 2.2], drag: 3.4, gravity: -0.9,
      size: [0.065, 0.12], spin: calm ? 0 : [-4, 4],
      sizeOver: keys([0, 0.5], [0.22, 1], [0.7, 0.72], [0.94, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.4),
      color: ['core', 'accent'], glow: flat ? 0 : 1,
    });
  }

  fx.light({
    name: 'light', when: 'stop', dur: RELEASE * 0.65, pos: [0, H], color: 'accent',
    intensity: keys([0, 0.6], [0.28, 1.7], [1, 0]), radius: S * 3.6,
  });

  // ---- Sound & camera feel
  fx.sound('shield', { volume: 0.6, pitch: 0.86 });
  fx.sound('zap', { at: 0.06, volume: 0.44, pitch: 1.38 });
  fx.sound('pop', { when: 'stop', volume: 0.66, pitch: 1.15 });
  fx.sound('sparkle', { when: 'stop', at: 0.07, volume: 0.52, pitch: 1.32 });
  if (!calm) {
    fx.feel({ shake: 0.05 });
    fx.feel({ when: 'stop', shake: 0.07, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'status.silenced',
  title: 'Silenced',
  category: 'status',
  kind: 'glyph',
  objects: ['rune', 'bar'],
  use: 'A character is silenced and cannot cast spells: a floating speech-bubble rune with a diagonal silence bar hovers over their head, jolting and fizzling every 1.33 s until the bar snaps in two on stop. Place at the character origin.',
  find: {
    en: ['silenced', 'silence', 'mute', 'muted', 'spell lock', 'no magic', 'gagged', 'cannot cast', 'speech bubble slash'],
    zh: ['沉默', '禁魔', '无法施法', '静音', '封魔', '禁止施法'],
  },
  events: ['debuff.silence'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.4,
  center: [0, 1.2],
  // At size 1.3, height 2.4, bob 0.26, the liberation ring and sparks stay inside 3.8 units from center [0, 1.2].
  extentMax: 3.8,
  elemental: true,
  params: {
    size: { default: 0.72, min: 0.4, max: 1.3, about: 'Radius of the floating silence sign in units; 0.72 reads cleanly over a character.' },
    height: { default: 1.2, min: 0.4, max: 2.4, about: 'Height the silence sign hovers above the origin in units; raise for tall characters.' },
    bob: { default: 0.08, min: 0, max: 0.26, about: 'Vertical floating bob amplitude in units; 0 holds the sign still.' },
    barWeight: { default: 1, min: 0.55, max: 1.7, about: 'Thickness of the diagonal silence bar and prohibition ring; 1.7 makes a heavy seal.' },
    jolt: { default: 1, min: 0, max: 2, about: 'Strength of the straining jolt and rune flicker every 1.33 s; 0 holds the seal calm.' },
    sparks: { default: 8, min: 0, max: 24, about: 'Fizzling sparks thrown out when the rune strains against the bar; 0 for none.' },
    fizzle: { default: 6, min: 0, max: 18, about: 'Sputtering arcane motes fizzling off the silenced rune per second; 0 for none.' },
  },
  variants: {
    arcane: {
      about: 'A violet-cyan magical mute seal with dense sputtering arcane motes and a bolder bar.',
      colors: ['#c04dff', '#2f1a7a', '#52f0ff'],
      params: { barWeight: 1.3, fizzle: 15, sparks: 12 },
    },
    heavy: {
      about: 'A large, thick-barred crimson lockdown seal that jolts hard with dense fizzling sparks and heavier shake.',
      colors: ['#ff2947', '#59122b', '#ffba42'],
      params: { size: 1.12, barWeight: 1.65, jolt: 1.9, sparks: 22 },
      shake: 1.8, pitch: 0.8,
    },
    mini: {
      about: 'A compact silence icon hovering lower for small creatures or crowded fights, with light sparks.',
      params: { size: 0.48, height: 0.85, sparks: 4, fizzle: 3 },
      volume: 0.7, shake: 0.4,
    },
    hex: {
      about: 'A toxic-emerald witch gag seal with a slow wide float, heavy sputtering motes and no sparks.',
      colors: ['#4dff6a', '#16593a', '#e8ff66'],
      speed: 0.75,
      params: { bob: 0.22, fizzle: 16, sparks: 0 },
      parts: { sparks: { off: true } },
    },
    holy: {
      about: 'A golden-amber divine censure seal with a bright white-gold rune and calm posture.',
      colors: ['#ffbe33', '#7a4508', '#fff5b8'],
      params: { bob: 0.04, barWeight: 1.25, jolt: 0.6, sparks: 14 },
      pitch: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
