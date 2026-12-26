import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

export default defineEffect({
  id: 'pickup.coin',
  title: 'Coin pickup',
  category: 'pickup',
  kind: 'glints',
  objects: [],
  use: 'The player collects a coin, gem or point item. Pass the amount as text to float a number up from it.',
  find: {
    en: ['coin pickup', 'collect', 'coin sparkle', 'score popup', 'gem collect', 'floating number', 'reward'],
    zh: ['金币拾取', '收集', '得分飘字', '拾取闪光', '宝石'],
  },
  events: ['pickup.coin', 'pickup.gem', 'score.gain'],
  timing: 'once',
  duration: 0.9,
  peakAgeSec: 0.28,
  extent: 1.9,
  // At rise 3 the number floats up to about 3.6 units.
  extentMax: 3.6,
  needs: ['text'],
  params: {
    rise: { default: 1.25, min: 0.4, max: 3, about: 'How far the number floats up, in units.' },
    sparkles: { default: 7, min: 0, max: 20, about: 'How many sparkles pop out; 0 for none.' },
    sparkleSize: { default: 1, min: 0.5, max: 2, about: 'Size of the sparkles; 2 is twice as big.' },
    burst: { default: 1, min: 0.4, max: 2, about: 'How fast the sparkles hop out, so how far they get; 2 is twice as fast.' },
    motes: { default: 6, min: 0, max: 16, about: 'How many small motes (the highlight colour) drift up; 0 for none.' },
    ring: { default: 1, min: 0.5, max: 1.8, about: 'Size of the gold ring that spreads out, about 0.9 units across at 1.' },
    numberSize: { default: 1, min: 0.5, max: 2, about: 'Size of the floating number; 2 is twice as big.' },
  },
  variants: {
    gem: {
      about: 'A cool blue sparkle with more, finer glints, for collecting a gem or crystal.',
      colors: ['#3fd8ff', '#7a5cff', '#a8f0ff'], params: { sparkles: 11, sparkleSize: 0.8, motes: 9 },
    },
    jackpot: {
      about: 'A big burst for a rare or large reward: many large sparkles flung wide, a wide ring and a large number.',
      params: { sparkles: 20, sparkleSize: 1.5, burst: 1.6, motes: 14, ring: 1.6, numberSize: 1.6, rise: 1.8 }, volume: 1.3,
    },
    tiny: {
      about: 'A small, quick pop for frequent pickups such as coins in a stream, so many can play at once.',
      params: { sparkles: 3, sparkleSize: 0.6, motes: 2, ring: 0.6, numberSize: 0.7, rise: 0.7 }, speed: 1.4, volume: 0.6,
    },
    plain: {
      about: 'A wider ring and more sparkles with no floating number, for a pickup whose value the game shows elsewhere.',
      parts: { number: { off: true } }, params: { ring: 1.3, sparkles: 10 },
    },
    floaty: {
      about: 'A slow, drifting pickup whose number floats high, for calm, dreamy or underwater games.',
      speed: 0.6, params: { rise: 2.4, motes: 10 }, gravity: 0.5,
    },
  },
  build(fx) {
    // Themes with no see-through paint: the ring and the number leave by thinning and shrinking, not by fading,
    // and the soft glow (which would be a beige patch there) is left out.
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;
    const ringSize = 1.1 * fx.p.ring;
    const ns = fx.p.numberSize;

    // Colours. In the theme's own colours a coin is gold: the ring, the flash, the number, the sparkles and the
    // motes. Over a dark background the sparkles are born hot (core, near white) and the ring glows hot at its edge;
    // over a light one every theme draws core deep (navy in neon, ink on paper), which turned the gold grey, so gold
    // does that job there. The sparkles cool to secondary as they die, and a third of the motes are accent glints.
    // A recolour of the whole effect (one colour, a list or colour stops) makes every main role the same colour, and
    // then each colour of a list gets a part of its own: the main colour the ring, the flash and the number; the
    // second the ring's edge and the sparkles' tails; the third (accent, the highlight) the sparkles' bodies and the
    // motes; a fourth the sparkles' hot birth, over dark. It is told by gold and the main colour coming out the
    // same, not by fx.recoloured() alone, so exact roles such as { gold: '#ff0000' } still reach every gold part.
    const hot: Role = fx.look.backdrop === 'light' ? 'gold' : 'core';
    const { primary: m, gold: g } = fx.look.rgb;
    const whole = fx.recoloured() && Math.abs(m[0] - g[0]) + Math.abs(m[1] - g[1]) + Math.abs(m[2] - g[2]) < 0.004;
    const edge: Role = whole ? 'secondary' : hot;
    const sparkleColor: Role[] = whole ? [hot, 'accent', 'accent', 'secondary'] : [hot, 'gold', 'gold', 'secondary'];

    // A quick gold pop where the coin was.
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring', dur: 0.3, size: ringSize, facing: 'upright', pos: [0, 0, -0.08 * fx.p.ring], color: 'gold', color2: edge, glow: 0,
        p: { radius: ramp(0.15, 0.85, ease.outCubic), width: ramp(0.22, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'ring', dur: 0.3, size: ringSize, facing: 'upright', pos: [0, 0, -0.08 * fx.p.ring], color: 'gold', color2: edge, alpha: fall(0.3), glow: 0.8,
        p: { radius: ramp(0.15, 0.85, ease.outCubic), width: ramp(0.22, 0.03) },
      });
    }
    if (soft) {
      fx.sprites({
        name: 'flash', sprite: 'glow', count: 1, life: 0.25, size: 0.9 * fx.p.ring, sizeOver: ramp(0.4, 1, ease.out), color: 'gold',
        alpha: 0.7, alphaOver: fall(0),
      });
    }

    // Sparkles hop outward and twinkle. Themes that draw small marks bigger (chunk) send them further too, so they
    // stay apart instead of merging into one blob. Pixel art draws fewer and smaller ones, square to the pixel grid
    // (a turned cross breaks into stair steps), and throws even the slowest out by a few of their own widths
    // whatever the burst, so each reads as its own mark from the first frames.
    // Many sparkles start apart and each gives less light, so a big burst stays gold instead of adding up to a
    // white clump where they overlap in the first frames.
    // In pixel art the room they need grows with how many there are and how big they are drawn: the ring they fly
    // out on must hold them side by side, so the slowest are thrown out by about 1.65 x sqrt(count) of their widths
    // whatever the burst, and they bloom to full size only once they are apart (at 45% of their life, not 25%).
    const b = fx.p.burst * fx.look.chunk;
    const z = fx.p.sparkleSize * (pixel ? 0.6 : 1);
    const many = fx.p.sparkles * fx.intensity * (pixel ? 0.75 : 1);
    const crowd = Math.sqrt(Math.max(1, many)) * z * fx.look.chunk;
    const slow = pixel ? Math.max(2.6 * b, 3.2 * z * fx.look.chunk, 1.65 * crowd) : 1.4 * b;
    fx.sprites({
      name: 'sparkles', sprite: 'flare', count: many, life: [0.35, 0.6], from: { shape: 'disc', r: 0.08 + 0.12 * z },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.2 * fx.p.burst * (0.25 + 0.75 * p.u),
      speed: [slow, Math.max(3.6 * b, (pixel ? 1.25 : 1.3) * slow)], drag: 4, gravity: -1.5,
      // Flat themes: shrink to half, then gone; a smaller outlined mark is only a dot of ink.
      size: [0.16 * z, 0.32 * z],
      sizeOver: pixel ? keys([0, 0.15], [0.45, 1], [0.72, 0.5], [0.721, 0]) : flat ? keys([0, 0.2], [0.25, 1], [0.72, 0.5], [0.721, 0]) : bump(0.25),
      rot: pixel ? 0 : [0, 1.5], spin: pixel ? 0 : [-3, 3],
      color: sparkleColor, glow: 0.9 * Math.min(1, Math.sqrt(8 / Math.max(1, many * z * z))), alphaOver: flat ? fade(0, 0) : fade(0.05, 0.4),
    });
    // Motes drift up and shrink away (flat themes: no fade at all, as there is no see-through paint, and gone at
    // half their size). A third of them are glints in the highlight colour (accent): a cool shine on the gold,
    // and the list's third colour.
    const moteSize = flat ? keys([0, 0.6], [0.15, 1], [0.6, 0.85], [0.82, 0.5], [0.821, 0]) : keys([0, 0.6], [0.15, 1], [0.6, 0.85], [1, 0]);
    const motes = (count: number, color: Role): void => fx.sprites({
      name: 'motes', sprite: 'mote', count, life: [0.45, 0.75], from: { shape: 'disc', r: 0.3 }, dir: Math.PI / 2, spread: 1.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * (0.3 + 0.7 * p.u),
      speed: [1, 2.4], drag: 2, gravity: -0.8, size: [0.06, 0.1], sizeOver: moteSize,
      color, glow: 1, alphaOver: flat ? fade(0, 0) : fall(0.4),
    });
    const nm = fx.p.motes * fx.intensity;
    const glints = nm >= 1.5 ? nm / 3 : 0;
    motes(nm - glints, whole ? 'accent' : 'gold');
    motes(glints, 'accent');

    // The number: pops, floats up, then fades (soft themes), or shrinks over two or three drawings and is gone
    // (flat themes, which have no fades). It is cut at under half its size, or once its letters would be under
    // about 0.18 units tall (0.25 in pixel art, where smaller letters are a few art pixels): smaller, they are a
    // speck of outline. A small number (numberSize 0.5) is cut earlier in its shrink for the same reason.
    const pop = keys([0, 0.1], [0.14, 0.7], [0.26, 0.56], [1, 0.52]);
    const shrink = (u: number): number => Math.max(0, 1 - Math.max(0, u - 0.62) / 0.35);
    const least = pixel ? 0.25 : 0.18;
    const numberSize = (u: number): number => {
      const s = ns * pop(u);
      if (!flat) return s;
      const k = s * shrink(u);
      return k < s && k < Math.max(least, 0.45 * s) ? 0 : k;
    };
    fx.text({
      name: 'number', at: 0.04, dur: 0.82, size: numberSize, color: 'gold',
      pos: (u) => [0, 0.3 + fx.p.rise * ease.outCubic(u)], alpha: flat ? fade(0.05, 0) : fade(0.05, 0.3),
    });

    fx.sound('coin');
  },
});
