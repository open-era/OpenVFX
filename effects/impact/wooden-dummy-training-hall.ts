import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { camphorGrainFlush, palmSealRipple } from '../../shapes/impact-wooden-dummy-training-hall.ts';

type Params =
  | 'grainGlow'
  | 'blowStrength'
  | 'flushFade'
  | 'postHeight'
  | 'postWidth'
  | 'grainLines'
  | 'chips'
  | 'dust';

const UP = Math.PI / 2;
const DURATION = 1.35;

/** Shared builder for normal and calm (reduced-motion) modes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const blow = fx.p.blowStrength;
  const glowLvl = fx.p.grainGlow;
  const postH = fx.p.postHeight;
  const postW = fx.p.postWidth;
  const lines = fx.p.grainLines;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Flush duration responds directly to flushFade while leaving a clean margin before DURATION so nothing pops.
  const flushDur = 0.6 + 0.64 * fx.p.flushFade;
  const waveDur = Math.min(0.92, flushDur * 0.78);
  const sealDur = calm ? 0.32 : 0.23 + 0.08 * Math.min(blow, 1.5);

  // Quad padded well past the 0.68 UV reach and 0.56 UV width so the warm outer halo never clips on any side.
  const flushQuadW = postW * 1.62 * k;
  const flushQuadH = postH * 1.34 * k;

  // ---- 1. Warm camphor-wood grain flush spreading up and down the timber from the palm strike.
  // Grows visibly outward along the grain over the first ~0.38 s, holds a warm breath, then recedes back into
  // the wood. Flat themes contract cleanly along the grain so toon and pixel stay bold with zero ghosting.
  fx.shape(camphorGrainFlush, {
    name: 'grainFlush',
    dur: flushDur,
    size: [flushQuadW, flushQuadH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.85,
    alpha: flat ? 1 : keys([0, 0.35], [0.08, 1], [0.64, 0.92], [1, 0]),
    p: {
      postW: flat
        ? keys([0, 0.2], [0.16, 0.54], [0.7, 0.5], [0.92, 0.18], [1, 0])
        : keys([0, 0.24], [0.18, 0.54], [0.78, 0.51], [1, 0.34]),
      reach: flat
        ? (calm
          ? keys([0, 0.22], [0.36, 0.65], [0.72, 0.6], [0.93, 0.18], [1, 0])
          : keys([0, 0.12], [0.14, 0.42], [0.36, 0.69], [0.7, 0.64], [0.93, 0.18], [1, 0]))
        : (calm
          ? (u) => 0.22 + 0.44 * ease.outCubic(Math.min(1, u / 0.48))
          : (u) => 0.12 + 0.57 * ease.outCubic(Math.min(1, u / 0.38))),
      lines,
      glow: (u) => glowLvl * (calm ? 0.92 - 0.32 * ease.in(u) : 1.18 - 0.52 * ease.in(u)),
      fade: flat
        ? keys([0, 1], [0.95, 1], [1, 0])
        : keys([0, 0.35], [0.12, 1], [0.62, 0.88], [1, 0]),
      shiver: calm ? 0 : (u) => blow * Math.max(0, 1 - u / 0.24) ** 2,
    },
  });

  // ---- 2. Palm-heel impact seal and twin acoustic shock crescents flanking the struck post.
  const sealSize = (0.72 + 0.44 * blow) * k;
  fx.shape(palmSealRipple, {
    name: 'palmSeal',
    dur: sealDur,
    size: sealSize,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.9,
    alpha: flat ? 1 : keys([0, 0.95], [0.45, 0.85], [1, 0]),
    p: {
      radius: calm ? ramp(0.2, 0.5, ease.outCubic) : ramp(0.12, 0.68, ease.outExpo),
      width: flat
        ? keys([0, 0.18 * chunk], [0.24, 0.14 * chunk], [0.82, 0.04], [1, 0])
        : ramp(0.16, 0.025, ease.out),
      core: calm
        ? keys([0, 0.28], [0.35, 0.34], [0.85, 0.1], [1, 0])
        : keys([0, 0.34], [0.16, 0.38], [0.55, 0.1], [0.72, 0], [1, 0]),
      bloom: 0.72 + 0.32 * glowLvl,
    },
  });

  // ---- 3. Flowing grain-current ribbons surging upward and downward from the palm strike along curving timber streamlines.
  const waveReach = postH * (0.76 + 0.12 * Math.min(blow, 1.5)) * k;
  const waveSpread = postW * (0.78 + 0.24 * blow) * k;
  const waveBaseW = (0.095 + 0.045 * blow) * (flat ? Math.sqrt(chunk) : 1) * k;
  const waveCurveW = (u: number): number => {
    const env = u < 0.18 ? ease.out(u / 0.18) : 1 - ease.in((u - 0.18) / 0.82);
    return waveBaseW * Math.max(0, env);
  };
  for (const side of [-1, 1] as const) {
    for (const dirY of [-1, 1] as const) {
      fx.ribbon({
        name: 'grainWaves',
        at: 0.02,
        dur: waveDur,
        segments: 16,
        head: calm ? ramp(0.2, 0.9, ease.outCubic) : ramp(0.1, 1, ease.outCubic),
        tail: calm ? keys([0, 0.04], [0.55, 0.18], [1, 0.9]) : keys([0, 0], [0.38, 0.08], [1, 0.98]),
        width: waveCurveW,
        taper: (s) => Math.sin(s * Math.PI),
        color: ['core', 'accent', 'secondary'],
        alpha: flat ? 1 : keys([0, 0.92], [0.6, 0.8], [1, 0]),
        glow: 0.88,
        path: (s, u) => {
          const y = dirY * s * waveReach;
          const arch = Math.sin(s * Math.PI);
          const sway = calm ? 0 : Math.sin(s * 6.5 - u * 11) * 0.055 * blow * (1 - u);
          const x = side * (postW * 0.3 * k + arch * waveSpread * (0.45 + 0.55 * ease.out(u)) + sway);
          return [x, y];
        },
      });
    }
  }

  // ---- 4. Wood chips knocked loose from both sides of the post, arcing outward and tumbling down under real gravity.
  const chipSpeed = (2.6 + 1.65 * blow) * (calm ? 0.5 : 1);
  const halfChips = fx.p.chips * 0.5 * fx.intensity;
  for (const dir of [0, Math.PI] as const) {
    fx.sprites({
      name: 'woodChips',
      at: 0.01,
      sprite: 'shard',
      count: halfChips,
      emit: 0.04,
      life: [0.3, 0.56],
      from: { shape: 'box', w: postW * 0.65, h: 0.34, at: [dir === 0 ? postW * 0.25 : -postW * 0.25, 0] },
      dir,
      spread: 1.45,
      speed: [chipSpeed * 0.48, chipSpeed],
      drag: 2.3,
      gravity: 10.5,
      size: [0.075, 0.12],
      aspect: [1.5, 2.4],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.8], [0.2, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.72], [0.18, 1], [0.76, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.3),
      color: ['core', 'primary', 'secondary'],
      glow: 0.75,
    });
  }

  // ---- 5. Fine camphor dust motes shaken from the timber, drifting outward and lifting gently on warm air (negative gravity).
  const dustMaxLife = Math.min(0.94, flushDur * 0.78);
  const dustMinLife = Math.min(0.42, dustMaxLife * 0.55);
  fx.sprites({
    name: 'dustMotes',
    at: 0.04,
    sprite: 'mote',
    count: fx.p.dust * fx.intensity,
    emit: 0.14,
    life: [dustMinLife, dustMaxLife],
    from: { shape: 'box', w: postW * 1.7, h: postH * 0.85 },
    dir: UP,
    spread: 2.7,
    speed: calm ? [0.22, 0.5] : [0.48, 1.2],
    drag: 1.4,
    gravity: -1.6,
    size: [0.07, 0.12],
    sizeOver: pix ? keys([0, 0.55], [0.18, 1], [0.74, 0.75], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.74, 0.72], [1, 0]),
    alphaOver: pix ? undefined : fade(0.1, 0.4),
    wobble: calm ? undefined : { amp: 0.14, freq: 1.4 },
    color: ['accent', 'secondary', 'primary'],
    glow: 0.9,
  });

  // ---- 6. Dynamic light, tactile palm-strike feel and wooden-impact audio.
  fx.light({
    name: 'light',
    dur: flushDur,
    color: 'primary',
    intensity: (u) => (0.65 + 0.75 * glowLvl) * (u < 0.14 ? ease.out(u / 0.14) : 1 - ease.out((u - 0.14) / 0.86)),
    radius: (postH + 1.4) * k,
  });

  fx.feel({
    shake: Math.min(0.42, 0.16 * blow),
    hitstop: Math.round(32 * Math.min(blow, 1.6)),
    zoom: 0.022 * Math.min(blow, 1.6),
  });

  fx.sound('heavy', { volume: Math.min(1, 0.55 + 0.25 * blow), pitch: Math.max(0.7, 1.08 - 0.12 * blow) });
  fx.sound('whoosh', { at: 0.05, volume: Math.min(0.85, 0.3 + 0.18 * glowLvl), pitch: 0.78 });
}

export default defineEffect({
  id: 'impact.wooden-dummy-training-hall',
  title: 'Wooden Dummy Training Hall',
  category: 'impact',
  kind: 'glow',
  objects: [],
  source: 'wooden-dummy-training-hall/camphor-post-grain-flush',
  use: 'A palm strike lands on a camphor-wood training post, flushing the timber grain warm from within before fading back to rest. Place it at the point of contact on the post.',
  find: {
    en: ['wooden dummy', 'training post', 'palm strike', 'wood grain', 'camphor post', 'martial impact', 'timber flush', 'wood hit'],
    zh: ['木人桩', '掌击', '木纹泛光', '樟木桩', '武馆击打', '木质受击'],
  },
  events: ['hit.light', 'hit.heavy', 'hit.blocked', 'break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 3.1,
  elemental: true,
  params: {
    grainGlow: { default: 1.0, min: 0.45, max: 1.8, about: 'Brightness and fullness of the warm luminous grain veins glowing inside the timber.' },
    blowStrength: { default: 1.0, min: 0.4, max: 1.8, about: 'Force of the palm strike: scales the impact seal, grain tremor, resonance waves, chip speed and camera feel.' },
    flushFade: { default: 0.75, min: 0.35, max: 1.0, about: 'How long the warm flush lingers along the grain before fading back to natural timber.' },
    postHeight: { default: 1.5, min: 1.1, max: 2.1, about: 'Half-height in units that the warm grain flush reaches up and down the timber post.' },
    postWidth: { default: 0.56, min: 0.38, max: 0.82, about: 'Half-width in units of the camphor-wood post face lit by the flush.' },
    grainLines: { default: 5, min: 2.5, max: 9, about: 'Density of the curving cathedral wood-grain bands lit across the post face.' },
    chips: { default: 16, min: 0, max: 32, about: 'Wood chips knocked loose by the strike; 0 for none.' },
    dust: { default: 18, min: 0, max: 36, about: 'Fine camphor dust motes shaken into the air around the post; 0 for none.' },
  },
  variants: {
    heavyPalm: {
      about: 'A heavy open-palm strike: a broad amber-crimson flush racing up a tall post with a wide shock seal and a shower of wood chips.',
      colors: ['#ff8833', '#c43b12', '#ffd26b', '#fff5d6'],
      params: { blowStrength: 1.7, grainGlow: 1.5, postHeight: 2.0, postWidth: 0.78, chips: 28, dust: 26 },
      shake: 1.8,
    },
    lightTap: {
      about: 'A quick practice tap: a narrow, brief golden flush on a slender post with fine grain and no flying chips.',
      colors: ['#f0c070', '#a66d2e', '#ffe9b8'],
      params: { blowStrength: 0.5, grainGlow: 0.85, flushFade: 0.45, postHeight: 1.15, postWidth: 0.4, grainLines: 8, chips: 0, dust: 10 },
      parts: { woodChips: { off: true } },
      speed: 1.2,
    },
    ironHeartwood: {
      about: 'A resonant strike on aged dark-veined timber: a cool jade-gold flush lingering slowly with drifting dust and no resonance ribbons.',
      colors: ['#45d9a8', '#176e66', '#e8f57a', '#effff8'],
      params: { grainGlow: 1.45, flushFade: 1.0, postHeight: 1.75, grainLines: 4, chips: 10, dust: 30 },
      parts: { grainWaves: { off: true } },
      speed: 0.8,
    },
    emberTimber: {
      about: 'A scorched training post: a searing orange-gold heartwood flush with bold coarse arches, a crisp impact seal and rising ember dust.',
      colors: ['#ff541a', '#8c1c00', '#ffdd55', '#fff8e0'],
      params: { grainGlow: 1.7, blowStrength: 1.35, postWidth: 0.8, grainLines: 3, chips: 22, dust: 28 },
      glow: 1.3,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
