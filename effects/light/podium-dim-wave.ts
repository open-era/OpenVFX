import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { glow } from '../../shapes/basic.ts';
import { dimWave, podium, stagePool } from '../../shapes/podium-dim-wave.ts';

const DURATION = 2.4;

type Params =
  | 'maxRadius' | 'thickness' | 'travel' | 'tail' | 'fade' | 'echoes' | 'wobble' | 'puffs' | 'motes' | 'podiumHeight';

const unit = (x: number) => clamp01(x);
const smooth = (x: number) => {
  const v = unit(x);
  return v * v * (3 - 2 * v);
};

/** Shared builder for the full play and the calm reduced-motion version. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { maxRadius, thickness, travel, tail, fade: fadeShare, echoes, wobble, puffs, motes, podiumHeight } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const R = maxRadius * k * (calm ? 0.72 : 1);
  const th = thickness * k * (calm ? 0.9 : 1);
  const wob = wobble * k * (calm ? 0.45 : 1);
  const tailLen = tail * k;
  const S = R + wob + 2.2 * th + 0.3;
  const salt = fx.rand.next();
  const travelT = D * (calm ? 0.82 : travel);
  const fadeStart = D * (1 - (calm ? 0.45 : fadeShare));
  const t = (u: number) => u * D;
  const frontAt = (time: number) => R * ease.outCubic(unit(time / travelT));
  const lifeAt = (time: number) => 1 - smooth(unit((time - fadeStart) / Math.max(0.08, D - fadeStart)));
  // Shape-layer alpha: stays whole until the last moment, then clears so the frame ends empty in every theme.
  const endFade = (u: number) => 1 - smooth(unit((u - 0.92) / 0.08));

  // 1. The lit stage floor ahead of the front, being swallowed as the wave moves out.
  fx.shape(stagePool, {
    name: 'stagePool', space: 'ground', dur: D, size: S, alpha: endFade,
    color: 'primary', color2: 'accent', glow: 0.45,
    p: {
      scale: S, front: (u) => frontAt(t(u)), width: (u) => th * lifeAt(t(u)),
      reach: R * 0.9, wobble: wob, salt,
    },
  });

  // 2. The dimming fronts on the ground: the main wave and up to three quieter echoes behind it.
  const fronts = 1 + Math.min(echoes, calm ? 1 : 3);
  for (let i = 0; i < fronts; i++) {
    const lag = i * D * 0.09;
    const main = i === 0;
    fx.shape(dimWave, {
      name: 'wave', space: 'ground', dur: D, size: S, alpha: endFade,
      color: 'core', color2: 'accent', color3: 'secondary', glow: main ? 0.55 : 0.3,
      p: {
        scale: S,
        front: (u) => frontAt(t(u) - lag),
        width: (u) => (main ? th : th * 0.55) * lifeAt(t(u)),
        tail: (u) => (main ? tailLen : tailLen * 0.55) * lifeAt(t(u)),
        life: (u) => lifeAt(t(u)),
        wobble: wob,
        hot: main ? 1 : 0.4,
        halo: main ? 1 : 0.35,
        salt: (salt + i * 0.271) % 1,
      },
    });
  }

  // 3. The podium: a stage lectern whose lamp dies first, then sinks out of sight as the shadow lifts.
  const ph = podiumHeight * k;
  const stand = (u: number) => 1 - smooth(unit((t(u) - D * 0.82) / (D * 0.16)));
  fx.shape(podium, {
    name: 'podium', pos: (u) => [0, 0.779 * ph * stand(u)],
    size: [(u) => 0.874 * ph * stand(u), (u) => 0.918 * ph * stand(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
    p: { slant: 0.11 },
  });
  const lampOut = (u: number) => 1 - ease.outCubic(unit(t(u) / (D * 0.24)));
  fx.shape(glow, {
    name: 'podium', pos: [0.148 * ph, 1.517 * ph], size: 0.5 * ph,
    color: 'core', color2: 'accent', alpha: (u) => lampOut(u) ** 1.4,
    p: { radius: 0.95, power: 1.7 },
  });

  // 4. Low dark puffs rolled outward along the floor by the front.
  const puffCount = Math.round(puffs * fx.intensity);
  if (puffCount > 0) {
    const lead = (calm ? 0.4 : 1) * R / Math.max(0.3, D * 0.42);
    fx.field({
      name: 'puffs', sprite: 'puff', space: 'ground',
      count: puffCount, life: [0.5 * D, 0.86 * D],
      from3d: { shape: 'cone', r: 0.3 * k + 0.06, h: 0.02, at: [0, 0, 0.12] },
      speed: [lead * 1.6, lead * 3.2], drag: 4.5,
      gravity: 0, gravityZ: -0.5 * k, dragZ: 4.5,
      size: [0.16 * k, 0.3 * k], sizeOver: keys([0, 0.5], [0.3, 0.95], [1, 1.05]),
      alphaOver: fade(0.06, 0.3), glow: 0.2,
      color: ['accent', 'primary', 'secondary'],
    });
  }

  // 5. Dust motes lifted off the floor into the air and drifting outward with the wave.
  const moteCount = Math.round(motes * fx.intensity);
  if (moteCount > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', space: 'ground',
      count: moteCount, life: [0.45 * D, 0.9 * D],
      from3d: { shape: 'box', w: 1.0 * R, h: 1.0 * R, d: 0.3, at: [0, 0, 0.5] },
      speed: [0.15, 0.6 * (calm ? 0.4 : 1)], drag: 2.0,
      gravity: 0, gravityZ: 0.14, dragZ: 1.6,
      size: [0.045 * k, 0.085 * k], sizeOver: keys([0, 0.55], [0.25, 1], [1, 0.3]),
      alphaOver: fade(0.1, 0.35), glow: 0.75,
      color: ['core', 'accent', 'primary'],
      flow: { strength: 0.16, scale: 0.8, scroll: 0.5 },
    });
  }

  fx.sound('sweep', { at: 0.02 * D, pitch: 0.66, volume: 0.42 });
  fx.sound('whoosh', { at: 0.08 * D, pitch: 0.55, volume: 0.26 });
}

export default defineEffect({
  id: 'light.podium-dim-wave',
  title: 'Dimming wave from podium',
  category: 'light',
  use: 'Centre on a stage podium when the lights should go out outward across the surrounding floor in one darkening wave.',
  find: {
    en: [
      'dimming wave spreading from podium',
      'stage lights dim outward from the podium',
      'dark wave rolls across a stage',
      'podium dims the room in rings',
      'shadows spread from a lectern',
    ],
    zh: ['从讲台向外扩散的变暗波', '舞台灯光从讲台向外变暗', '讲台扩散暗影波纹', '讲台变暗的波'],
  },
  events: ['victory', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 3.6,
  extentMax: 5.2,
  kind: 'rings',
  objects: ['podium'],
  elemental: true,
  params: {
    maxRadius: { default: 2.4, min: 1.8, max: 3.2, about: 'How far from the podium the dimming front reaches.' },
    thickness: { default: 0.44, min: 0.26, max: 0.7, about: 'Thickness of the bright crest ridge that leads the wave.' },
    travel: { default: 0.55, min: 0.36, max: 0.72, about: 'Share of the play the front takes to reach its far edge.' },
    tail: { default: 2.6, min: 0.7, max: 3.6, about: 'How far behind the front the shadow reaches; 0.7 leaves a narrow trailing band.' },
    fade: { default: 0.36, min: 0.2, max: 0.55, about: 'Share of the play over which the shadow veil lifts away.' },
    echoes: { default: 2, min: 0, max: 3, about: 'Quieter dimming fronts trailing the main wave, 0 for none.' },
    wobble: { default: 0.3, min: 0.1, max: 0.6, about: 'How ragged and uneven the wave front edge is.' },
    puffs: { default: 14, min: 0, max: 30, about: 'Low dark puffs rolled out along the floor, 0 for none.' },
    motes: { default: 16, min: 0, max: 34, about: 'Dust motes lifted into the air, 0 for none.' },
    podiumHeight: { default: 1, min: 0.72, max: 1.32, about: 'Height of the podium lectern.' },
  },
  variants: {
    swiftBlackout: {
      about: 'A fast wide blackout with a thin bright front and dense rolling shadow.',
      speed: 1.2,
      colors: ['#6b4bff', '#241a52', '#b79cff', '#f2ecff'],
      params: { maxRadius: 3.1, thickness: 0.32, travel: 0.4, tail: 3.4, fade: 0.45, echoes: 3, wobble: 0.2, puffs: 26, motes: 10, podiumHeight: 0.94 },
    },
    velvetCurtain: {
      about: 'A slow heavy curtain of shade with a thick soft crest and big drifting puffs.',
      speed: 0.78,
      params: { maxRadius: 2.3, thickness: 0.62, travel: 0.62, tail: 3.4, fade: 0.28, echoes: 1, wobble: 0.5, puffs: 24, motes: 14, podiumHeight: 1.24 },
    },
    footlights: {
      about: 'A small quick stage ripple in warm amber with many motes and few puffs.',
      speed: 1.28,
      colors: ['#ffb347', '#7a3410', '#ffe08a', '#fff7e0'],
      params: { maxRadius: 1.85, thickness: 0.3, travel: 0.42, tail: 1.5, fade: 0.4, echoes: 1, wobble: 0.16, puffs: 8, motes: 30, podiumHeight: 0.78 },
    },
    midnight: {
      about: 'A slow wide dimming under a cool blue veil with ragged edges and sparse dust.',
      speed: 0.86,
      colors: ['#5fd0ff', '#1b2a5e', '#9f7bff', '#eaf6ff'],
      params: { maxRadius: 3.0, thickness: 0.5, travel: 0.68, tail: 3.0, fade: 0.3, echoes: 2, wobble: 0.58, puffs: 6, motes: 34, podiumHeight: 1.0 },
    },
    meadowHush: {
      about: 'A podium-free silence ripple that rolls a soft muted front across grass, dimming the meadow to deep green shade.',
      speed: 0.92,
      glow: 0.28,
      colors: ['#58783f', '#1f2d1b', '#6e8856', '#93ad7c'],
      params: { maxRadius: 3.05, thickness: 0.26, travel: 0.64, tail: 3.5, fade: 0.28, echoes: 2, wobble: 0.34, puffs: 8, motes: 14 },
      parts: { podium: { off: true } },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
