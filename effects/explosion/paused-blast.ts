import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { blastCore, blastFront } from '../../shapes/paused-blast.ts';
import { ring } from '../../shapes/basic.ts';

type Param = 'radius' | 'steps' | 'pause' | 'sparks' | 'throw' | 'smoke' | 'jag' | 'thickness' | 'lobes';

// Share of the final radius the blast already has when it appears; the rest is covered by the steps.
const START = 0.2;

/**
 * The paused blast: the shell pops in at a fraction of its reach, freezes, then jumps outward in a quick burst on
 * each step. `calm` is the reduced-motion version: the same stepped shell, with slower sparks and no camera shake.
 */
function pausedBlast(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.radius * Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const S = Math.max(2, Math.round(fx.p.steps));
  const D = fx.duration;
  const beat = D / S;
  const snap = beat * (1 - fx.p.pause);
  const span = Math.min(beat * 0.9, Math.max(snap * 1.3, 0.14));
  const SZ = R * 1.46;
  const bandW = fx.p.thickness / 1.46;

  const level = (k: number): number => R * (START + (1 - START) * (k / S));
  const phase = (u: number): readonly [number, number] => {
    const x = clamp01(u) * S;
    const i = Math.min(S - 1, Math.floor(x));
    return [i, x - i];
  };
  const front = (u: number): number => {
    const [i, p] = phase(u);
    const a = level(i);
    const b = level(i + 1);
    const m = p < snap ? ease.outExpo(p / snap) : 1;
    return a + (b - a) * m;
  };
  const flareAt = (u: number): number => {
    const [, p] = phase(u);
    return p >= span ? 0 : (1 - p / span) ** 1.4;
  };
  const tail = (u: number): number => (u < 0.82 ? 1 : clamp01((0.94 - u) / 0.12));
  // The calm version swells smoothly instead of jumping, so no brightness sweep crosses the screen at once.
  const shapeFront = calm ? (u: number): number => R * (START + (1 - START) * ease.out(clamp01(u))) : front;
  const leadAt = calm ? (): number => 0 : flareAt;
  const pulseAlpha = calm ? (u: number): number => 0.7 * tail(u) : flareAt;

  // Hot torn interior, drawn behind the shell; it jumps outwards with the front and shrinks away at the end.
  fx.shape(blastCore, {
    name: 'core', dur: D, size: (u) => shapeFront(u) * 0.8, color: 'primary', color2: 'core', color3: 'secondary',
    glow: calm ? 0.25 : 0.35, alpha: tail, p: { radius: 0.7, jag: fx.p.jag, heat: 1 },
  });

  // The ragged front itself: holds its radius through each pause, then snaps outwards with the burst.
  fx.shape(blastFront, {
    name: 'shell', dur: D, size: SZ, color: 'primary', color2: 'accent', color3: 'core', glow: calm ? 0.35 : 0.55, alpha: tail,
    p: {
      radius: (u) => shapeFront(u) / SZ,
      width: bandW,
      jag: fx.p.jag,
      lobes: fx.p.lobes,
      flare: leadAt,
      bloom: calm ? 0.65 : 1,
    },
  });

  // A bright accent pressure line riding just ahead of the front, alive only during each burst.
  fx.shape(ring, {
    name: 'pulse', dur: D, size: SZ, color: 'accent', color2: 'core', glow: calm ? 0.4 : 0.95, alpha: pulseAlpha,
    p: { radius: (u) => (shapeFront(u) * 1.03) / SZ, width: bandW * (calm ? 0.42 : 0.6) },
  });

  // Puffs of smoke left hanging at the rim on every jump.
  if (fx.p.smoke > 0) {
    const puffs = Math.max(1, Math.round(fx.p.smoke * n));
    const pk = R / 3;
    for (let i = 0; i < S; i += 1) {
      fx.sprites({
        name: 'smoke', sprite: 'puff', at: i * beat, count: puffs, emit: 0.05,
        life: [beat * 0.5, beat * 0.86], from: { shape: 'ring', r: level(i + 1) },
        speed: [0.35, 1.2], drag: 2.2, gravity: -0.6,
        size: [0.26 * pk, 0.44 * pk], sizeOver: (u) => 0.55 + 0.75 * ease.out(u),
        rot: [0, 6.28], spin: [-0.5, 0.5], wobble: { amp: 0.05, freq: 1.2 },
        alphaOver: (u) => Math.min(clamp01(u / 0.14), clamp01((1 - u) / 0.55)),
        color: ['secondary', 'primary'], glow: 0.2,
      });
    }
  }

  // Hot sparks flung outwards from the leading rim on every jump.
  const sparks = Math.max(1, Math.round(fx.p.sparks * n));
  for (let i = 0; i < S; i += 1) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: i * beat, count: sparks, emit: 0.025,
      life: [beat * 0.34, beat * 0.72], from: { shape: 'ring', r: level(i + 1) },
      speed: calm ? [fx.p.throw * 0.2, fx.p.throw * 0.6] : [fx.p.throw * 0.35, fx.p.throw],
      drag: 4.2, gravity: 5.5, size: [0.07, 0.125], aspect: [2.6, 5.2],
      sizeOver: (u) => 0.55 + 0.45 * (1 - u),
      alphaOver: (u) => (u < 0.25 ? 1 : clamp01(1 - (u - 0.25) / 0.75)),
      velocityStretch: calm ? 0 : { amount: 0.22, max: 3 },
      color: ['core', 'accent', 'primary', 'secondary'], glow: 1,
    });
  }

  if (!calm) {
    fx.light({ name: 'pulse', color: 'accent', radius: R * 2.4, intensity: (u) => flareAt(u) * 1.9 });
    for (let i = 0; i < S; i += 1) {
      fx.feel({ at: i * beat, shake: i === 0 ? 0.28 : 0.17, hitstop: i === 0 ? 30 : 0 });
    }
  }
  fx.sound('explosion', { volume: 0.9 });
  for (let i = 1; i < S; i += 1) fx.sound('boom', { at: i * beat, volume: 0.55, pitch: 1 + 0.05 * i });
}

export default defineEffect({
  id: 'explosion.paused-blast',
  title: 'Paused blast',
  category: 'explosion',
  use: 'A blast that freezes mid-expansion and jumps outwards in discrete bursts on each step: turn-based hits, time-stop moments or staggered explosions.',
  find: {
    en: ['paused explosion', 'stepped blast', 'held explosion', 'resume each step', 'stutter blast', 'frozen blast', 'step blast'],
    zh: ['暂停爆炸', '分步爆炸', '蓄力爆炸', '每一步爆炸', '冻结爆炸'],
  },
  events: ['explode.small', 'explode.large', 'barrel.explode'],
  timing: 'once',
  duration: 2,
  extent: 4.6,
  extentMax: 8.6,
  elemental: true,
  kind: 'rings',
  objects: [],
  params: {
    radius: { default: 3, min: 1.5, max: 5, about: 'Final radius of the blast front in units; larger makes the whole stepped blast bigger.' },
    steps: { default: 4, min: 2, max: 5, about: 'How many discrete bursts the blast makes; each one resumes the expansion from a pause.' },
    pause: { default: 0.62, min: 0.4, max: 0.82, about: 'Share of each beat the blast holds frozen before it bursts outwards again: 0.4 snaps quickly, 0.82 freezes for a long hold.' },
    sparks: { default: 16, min: 4, max: 32, about: 'Hot sparks flung outwards on each burst.' },
    throw: { default: 7, min: 3, max: 13, about: 'Top speed of the flung sparks in units per second.' },
    smoke: { default: 6, min: 0, max: 12, about: 'Smoke puffs left at the rim on each jump; 0 for none.' },
    jag: { default: 0.5, min: 0, max: 1, about: 'How ragged the blast front is: 0 is a smooth shell, 1 is deeply broken teeth.' },
    thickness: { default: 0.18, min: 0.09, max: 0.28, about: 'Thickness of the glowing front band, as a share of the blast radius.' },
    lobes: { default: 11, min: 5, max: 20, about: 'How many teeth ring the blast front.' },
  },
  variants: {
    quickStutter: {
      about: 'A rapid stutter of five small bursts with short freezes, for fast repeated hits.',
      params: { steps: 5, pause: 0.44, radius: 2.5, sparks: 20 },
    },
    heavyFreeze: {
      about: 'A cold, heavy blast held for long freezes and only two huge jumps.',
      colors: ['#8fe9ff', '#2f6bff', '#eaffff'],
      params: { steps: 2, pause: 0.8, radius: 3.6, thickness: 0.16, jag: 0.3 },
    },
    ashCloud: {
      about: 'A ragged smoky burst that leaves thick ash hanging at every hop.',
      colors: ['#ffb36b', '#ff4d2e', '#fff1c9'],
      params: { smoke: 12, sparks: 24, throw: 10, jag: 0.9, thickness: 0.1 },
    },
  },
  build(fx) {
    pausedBlast(fx, false);
  },
  reduced(fx) {
    pausedBlast(fx, true);
  },
});
