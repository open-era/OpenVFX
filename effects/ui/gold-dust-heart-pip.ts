import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { heartAura, heartFill, heartPipFrame } from '../../shapes/gold-dust-heart-pip.ts';

type Param = 'pipSize' | 'fillTime' | 'dust' | 'reach' | 'swirl' | 'dustSize' | 'rim' | 'sparkle';

const DURATION = 1.5;
const OUT_START = 0.845;
const OUT_END = 0.955;

function draw(fx: Fx<Param>, calm: boolean) {
  const { pipSize, fillTime, dust, reach, swirl, dustSize, rim, sparkle } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const S = 1.02 * pipSize * k;
  const phase = fx.rand.range(0, TAU);
  const starTurn = fx.rand.range(-0.4, 0.4);
  const fillU = Math.max(0.3, Math.min(0.66, fillTime / DURATION));
  const fillT = fillU * DURATION;

  const open = (u: number) => keys([0, 0.32], [0.04, 1.07], [0.1, 1])(u);
  const shut = (u: number) => 1 - ease.inCubic(clamp01((u - OUT_START) / (OUT_END - OUT_START)));
  const frame = (u: number) => S * open(u) * shut(u);
  const level = (u: number) => ease.smooth(clamp01((u - 0.055) / (fillU - 0.055)));
  const pulse = (u: number) => Math.sin(Math.PI * clamp01((u - fillU) / 0.14));

  // 1. Aura behind the pip: grows as the gold rises, then swells when the pip tops out.
  fx.shape(heartAura, {
    name: 'halo', dur: DURATION, size: frame,
    color: 'accent', color2: 'gold', glow: soft ? 0.85 : 0.12,
    p: { pad: (u) => 0.065 + 0.04 * level(u) + 0.035 * pulse(u), power: 1.25 },
  });

  // 2. The heart pip frame and its recessed well, the HUD object the effect happens to.
  fx.shape(heartPipFrame, {
    name: 'pip', dur: DURATION, size: frame,
    color: 'secondary', color2: 'accent', color3: 'core', glow: soft ? 0.04 : 0,
    p: { rim },
  });

  // 3. Molten gold rising inside the well, with a bright wavy surface and twinkling dust flecks.
  fx.shape(heartFill, {
    name: 'fill', dur: DURATION, size: frame,
    color: 'gold', color2: 'secondary', color3: 'core', glow: soft ? 0.14 : 0.03,
    p: {
      level, rim, wave: 0.07, pulse: (u) => 0.85 * pulse(u), phase,
      tempo: calm ? 0.3 : 1,
    },
  });

  // 4. Gold dust: round motes and short streaks spiral from the reach ring into the heart, then vanish inside it.
  const emit = Math.max(0.12, fillTime * 0.8);
  const moteCount = Math.round(dust * 0.72 * fx.intensity);
  const sparkCount = Math.round(dust * 0.36 * fx.intensity);
  if (moteCount > 0) {
    fx.sprites({
      name: 'dust', sprite: 'mote', at: 0.05, emit, count: moteCount,
      life: [0.4, 0.52],
      from: { shape: 'ring', r: reach * k },
      speed: 0,
      wobble: { amp: 0.045 * k, freq: 1.3 },
      orbit: calm ? 0 : [swirl * 0.62, swirl * 1.12],
      pull: { to: [0, 0], over: (u) => u ** 1.7 },
      size: [dustSize * 0.68 * k, dustSize * 1.25 * k],
      sizeOver: keys([0, 0.12], [0.1, 1], [0.82, 0.8], [1, 0]),
      alphaOver: fade(0.06, 0.16),
      color: ['accent', 'gold', 'core'],
      glow: soft ? 0.95 : 0.16,
    });
  }
  if (sparkCount > 0) {
    fx.sprites({
      name: 'dust', sprite: 'spark', at: 0.05, emit: emit * 0.92, count: sparkCount,
      life: [0.34, 0.48],
      from: { shape: 'ring', r: reach * 0.94 * k },
      speed: 0,
      orbit: calm ? 0 : [swirl * 0.9, swirl * 1.35],
      pull: { to: [0, 0], over: (u) => u ** 1.5 },
      size: [dustSize * 0.58 * k, dustSize * 1.0 * k],
      aspect: [2.1, 3.4],
      rot: 'velocity',
      sizeOver: keys([0, 0.14], [0.12, 1], [0.78, 0.75], [1, 0]),
      alphaOver: fade(0.1, 0.2),
      color: ['gold', 'accent', 'core'],
      glow: soft ? 0.9 : 0.12,
    });
  }

  // 5. When the pip is full: a four-point glint, an opening ring and a spray of star flares.
  const sparkAt = fillT;
  const sparkDur = Math.max(0.2, Math.min(0.36, DURATION * 0.96 - sparkAt));
  fx.shape(burst, {
    name: 'sparkle', at: sparkAt, dur: sparkDur,
    pos: [0, 0.04 * S], rot: starTurn,
    size: (u) => S * 1.5 * keys([0, 0.45], [0.12, 1], [0.55, 0.86], [0.9, 0], [1, 0])(u),
    color: 'gold', color2: 'core', glow: soft ? 0.95 : 0.2,
    alpha: soft ? keys([0, 0.6], [0.12, 1], [0.6, 0.8], [1, 0]) : 1,
    p: { radius: keys([0, 0.12], [0.14, 1], [0.5, 0.9], [0.85, 0.02], [1, 0]), spikes: 4, sharp: 2.3, inner: 0.1, jitter: 0.2 },
  });
  fx.shape(ring, {
    name: 'sparkle', at: sparkAt + 0.01, dur: Math.min(0.26, DURATION * 0.94 - sparkAt - 0.01),
    size: S * 1.5,
    color: 'gold', color2: 'secondary', glow: soft ? 0.5 : 0.12,
    alpha: keys([0, 1], [0.7, 0.9], [1, 0]),
    p: { radius: ramp(0.24, 0.93, ease.outCubic), width: keys([0, 0.13], [0.45, 0.075], [1, 0.02]), bloom: 0.9 },
  });
  const flareCount = Math.round(sparkle * fx.intensity);
  if (flareCount > 0) {
    fx.sprites({
      name: 'sparkle', sprite: 'flare', at: sparkAt, emit: 0.04, count: flareCount,
      life: [0.26, 0.34],
      from: { shape: 'disc', r: 0.3 * S },
      speed: [2.8 * k, 5.8 * k], drag: 5,
      rot: [0, TAU], spin: [-4, 4],
      size: [0.085 * k, 0.16 * k],
      sizeOver: keys([0, 0.28], [0.12, 1], [1, 0]),
      alphaOver: fade(0.04, 0.28),
      color: ['gold', 'core', 'accent'],
      glow: soft ? 0.95 : 0.18,
    });
  }

  fx.sound('pop', { at: 0, pitch: 1.35, volume: 0.26 });
  fx.sound('shimmer', { at: 0.04, pitch: 1.15, volume: 0.4 });
  fx.sound('sparkle', { at: fillT, pitch: 1.2, volume: 0.62 });
  fx.signal('full', fillT);
}

export default defineEffect({
  id: 'ui.gold-dust-heart-pip',
  title: 'Gold dust refilling heart pip',
  category: 'ui',
  use: 'Center this on a health HUD heart slot when a heal, regen tick or pickup refills one heart pip, and listen for "full".',
  find: {
    en: ['gold dust refilling heart pip', 'heart pip refill', 'golden dust healing heart', 'health pip filling', 'gold heart fill HUD', 'heart meter restoring'],
    zh: ['金尘回满心形血格', '金色尘埃注入红心', '心形血格回复', '生命格回满', '金粉修复心格'],
  },
  events: ['pickup.health', 'levelup'],
  timing: 'once', duration: DURATION, extent: 2.45, extentMax: 3.25,
  kind: 'hud', objects: ['pip'],
  params: {
    pipSize: { default: 1, min: 0.72, max: 1.36, about: 'Size of the heart pip, its fill and the aura behind it.' },
    fillTime: { default: 0.9, min: 0.5, max: 0.98, about: 'Seconds the gold dust takes to fill the pip.' },
    dust: { default: 58, min: 0, max: 92, about: 'Number of gold dust motes and streaks drawn into the pip (0 for none).' },
    reach: { default: 2.15, min: 1.55, max: 2.85, about: 'Radius where the gold dust appears before it spirals in, in units.' },
    swirl: { default: 2.5, min: 0.5, max: 4.4, about: 'How fast the dust turns around the pip, in radians per second.' },
    dustSize: { default: 0.13, min: 0.07, max: 0.19, about: 'Size of the gold dust motes and streaks.' },
    rim: { default: 0.12, min: 0.07, max: 0.19, about: 'Thickness of the heart pip frame.' },
    sparkle: { default: 14, min: 6, max: 26, about: 'Number of star flares thrown out when the pip fills.' },
  },
  variants: {
    quickOverflow: {
      about: 'A quick, larger refill with no dust at all that celebrates with a big burst of star flares.',
      params: { fillTime: 0.5, pipSize: 1.22, sparkle: 26, rim: 0.16 },
      parts: { dust: { off: true } },
    },
    crimsonRush: {
      about: 'A hot crimson refill for a big heal, with dense fast red-gold dust spiralling in from far away.',
      colors: ['#ff4d4d', '#8a1424', '#ffb347', '#fff0d0'],
      params: { dust: 84, dustSize: 0.145, swirl: 4, reach: 2.6, fillTime: 0.74, sparkle: 20 },
      speed: 1.15,
    },
    quietMend: {
      about: 'A small, slender mint pip that fills slowly and calmly with sparse, gentle dust and only a few glints.',
      colors: ['#b8ffd0', '#1f7a55', '#e6fff2', '#f6fff9'],
      params: { pipSize: 0.76, fillTime: 0.98, dust: 26, swirl: 0.9, dustSize: 0.08, sparkle: 6, rim: 0.08 },
      speed: 0.85,
    },
    amethyst: {
      about: 'A violet heart pip for a magical potion, with more dust, a wider reach and a cool lilac aura.',
      colors: ['#c792ff', '#4a2a86', '#7fe9ff', '#fff5ff'],
      params: { pipSize: 1.15, fillTime: 0.82, dust: 60, dustSize: 0.12, swirl: 3.4, reach: 2.55, sparkle: 16 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
