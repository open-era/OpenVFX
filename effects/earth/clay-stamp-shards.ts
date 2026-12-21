import { defineEffect, ease, fall } from '../../core/index.ts';
import { clayStampShard } from '../../shapes/clay-stamp-shard.ts';

function fracture(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, delay, scatter, spin, petals, chips, grit } = fx.p as Record<'radius' | 'delay' | 'scatter' | 'spin' | 'petals' | 'chips' | 'grit', number>;
  const power = Math.sqrt(fx.intensity);
  const size = radius * power;
  const throwRatio = scatter * (calm ? 0.24 : 1);
  const box = size * (1.22 + throwRatio);
  const flight = 0.72;
  const clamp = (x: number) => Math.max(0, Math.min(1, x));

  // Swap at the instant the last cut reaches the rim. The broken pieces
  // retain their portion of the die even when the intact stamp is hidden.
  for (let piece = 0; piece < 7; piece++) {
    const weight = 0.76 + 0.21 * Math.sin(piece * 4.3 + 1);
    const twist = (piece % 2 ? -1 : 1) * spin * weight * (calm ? 0.12 : 1);
    const face = {
      color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const, glow: 0,
    };
    fx.shape(clayStampShard, {
      ...face, name: 'stamp', dur: delay, size,
      p: { piece, petals, radius: size, cut: u => clamp((u - 0.28 - 0.025 * piece) * 1.9) },
    });
    fx.shape(clayStampShard, {
      ...face, name: 'shards', at: delay, dur: flight, size: box,
      p: {
        piece, petals, radius: size, cut: 1,
        travel: u => throwRatio * weight * ease.outCubic(u),
        turn: u => twist * u * (2 - u),
        scale: u => fall(0.32 + 0.045 * (piece % 4))(u),
      },
    });
  }
  fx.sprites({
    name: 'powder', at: delay - 0.04, sprite: 'puff', count: grit * fx.intensity,
    emit: 0.16, life: [0.38, 0.71], speed: [1.8 * throwRatio, 3.9 * throwRatio], drag: 2.8,
    gravity: 1.6, size: [0.045 * size, 0.105 * size], sizeOver: fall(0.2),
    color: ['accent', 'primary', 'secondary'], alphaOver: fall(0.1), glow: 0,
  });
  fx.sprites({
    name: 'chips', at: delay, sprite: 'shard', count: chips * fx.intensity,
    emit: 0.08, life: [0.33, 0.74], speed: [2.6 * throwRatio, 5.1 * throwRatio], drag: 2.6,
    gravity: 3.3, size: [0.038 * size, 0.084 * size], aspect: [1.3, 2.3],
    sizeOver: fall(0.42), color: ['accent', 'primary', 'secondary'], glow: 0,
  });
  fx.feel({ at: delay, shake: 0.14 });
  fx.sound('hit', { at: delay * 0.36, pitch: 1.4, volume: 0.36 });
  fx.sound('hit', { at: delay, pitch: 0.78, volume: 0.72 });
}

export default defineEffect({
  id: 'earth.clay-stamp-shards',
  title: 'Cracking clay stamp shards',
  category: 'earth',
  use: 'Place at the centre of a clay seal when its stamped flower cracks apart and scatters in chips and powder.',
  find: {
    en: ['cracking clay stamp shards', 'clay seal breaking', 'shattered pottery medallion', 'fractured terracotta stamp', 'crumbling seal impression'],
    zh: ['陶土印章碎裂', '封泥开裂', '陶片飞溅', '泥印破碎'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.4, extent: 2.15, extentMax: 3.25,
  kind: 'debris', objects: ['stamp'],
  params: {
    radius: { default: 1.02, min: 0.74, max: 1.22, about: 'Radius of the pressed clay seal.' },
    delay: { default: 0.37, min: 0.24, max: 0.49, about: 'Seconds for the cracks to reach the rim before the seal bursts.' },
    scatter: { default: 0.86, min: 0.42, max: 1.32, about: 'Distance the pieces fly in seal radii.' },
    spin: { default: 1.18, min: 0.25, max: 2.4, about: 'Turn of the loose fragments in radians.' },
    petals: { default: 6, min: 4, max: 8, about: 'Petals in the rosette pressed into the face.' },
    chips: { default: 20, min: 7, max: 38, about: 'Number of small splinters thrown between the large pieces.' },
    grit: { default: 15, min: 5, max: 32, about: 'Number of powder flecks left in the opening.' },
  },
  variants: {
    terracotta: { about: 'A broad burnt-orange pottery seal breaks into heavy, slow pieces.', colors: ['#c76035', '#68291f', '#ffce88'], params: { radius: 1.21, spin: 0.6, delay: 0.48, scatter: 0.64 } },
    porcelain: { about: 'A fine blue and white impression snaps into a wide spray of sharp chips.', colors: ['#d5edf8', '#214480', '#5894cf'], params: { chips: 36, grit: 6, petals: 8, scatter: 1.25, delay: 0.26 } },
    dryEarth: { about: 'A small ochre seal disintegrates in a dense puff of sandy grit.', colors: ['#d49948', '#814427', '#ffe39c'], params: { radius: 0.81, petals: 4, chips: 9, grit: 32, spin: 2.1 } },
    hot: { about: 'A kiln-hot pottery seal flashes and bursts at once into glowing red-orange shards and white-hot chips.', colors: ['#ff5e0a', '#b52a0a', '#fffbd0'], glow: 1.6, intensity: 1.15, particleSize: 1.35, saturation: 1.15, brightness: 1.08, params: { radius: 1.12, delay: 0.24, scatter: 1.28, spin: 2.4, chips: 38, grit: 7 } },
    hardCandy: { about: 'A glossy pink hard candy disc snaps at once into sharp, sparkling sugar shards with almost no dust.', colors: ['#ff2d7a', '#6f0b47', '#b6ffe6'], glow: 1, intensity: 1.1, particleSize: 1.25, saturation: 1.3, brightness: 1.06, params: { radius: 0.94, delay: 0.24, scatter: 1.28, spin: 2.3, petals: 8, chips: 38, grit: 5 }, parts: { powder: { opacity: 0.18, size: 0.65 }, chips: { size: 1.25 } } },
  },
  build(fx) { fracture(fx, false); },
  reduced(fx) { fracture(fx, true); },
});
