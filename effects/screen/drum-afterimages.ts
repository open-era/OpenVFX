import { defineEffect, clamp01, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { drumAfterimage, drumBeatRing, drumEchoShift } from '../../shapes/drum-afterimages.ts';

type Params = 'copies' | 'spacing' | 'drift' | 'beat' | 'life' | 'angle' | 'weight' | 'echo' | 'depth' | 'pulse';

/** Seconds for the whole hit; a whole number of drawings in the stepped themes (15 fps and 12 fps). */
const D = 1;
/** Seconds by which every copy and ring has faded to nothing, before the stepped themes' last held drawing. */
const T_END = D - 0.1;
/** Half-size of the square that frames the effect, in effect units. */
const EXTENT = 4;
/** Half-size of each ghost copy quad: its artwork sits inside inset 0.8, leaving room for outward steps. */
const COPY = 3.95;
/** Half-size of the beat ring quad. */
const RING = 4.12;

/** Shared builder for the full play and the calm reduced-motion one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { copies: copiesP, spacing, drift, beat: beatP, life: lifeP, angle, weight, echo, depth, pulse } = fx.p;
  const n = Math.max(2, Math.min(5, Math.round(copiesP)));
  const k = Math.min(1.6, Math.sqrt(fx.intensity));
  const axisAngle = (angle * Math.PI) / 180;

  // Seeded per-play variation so two plays never draw the same picture.
  const seedAngle = fx.rand.range(-0.32, 0.32);
  const seedPhase = fx.rand.range(0, 1);
  const seedSide = fx.rand.sign();
  const seedScale = fx.rand.range(0.86, 1.14);
  const step = spacing * seedScale;
  const slideK = drift * seedScale;
  const ax = Math.cos(axisAngle + seedAngle);
  const ay = Math.sin(axisAngle + seedAngle);

  // Beat schedule: every copy shows at the hit, and on each beat one copy peels outward and fades away.
  const effBeat = Math.min(Math.max(0.08, beatP), (T_END - 0.16) / Math.max(1, n - 1));
  const lastBeat = (n - 1) * effBeat;
  const fadeLife = Math.max(0.16, Math.min(lifeP, T_END - lastBeat));
  const pulseK = Math.max(0.25, Math.min(1.6, pulse * (calm ? 0.62 : 0.78 + 0.22 * k)));
  const calmDur = D - 0.04;

  // ---- 1. Scene echo (drawn first so its warp runs on the picture before everything else).
  // With a game picture it copies the image into offset ghosts; without one it draws its fallback ghost copy.
  // Reduced motion keeps the lines thin and gently dim so no spot changes back and forth past a flash.
  const lineW = calm ? weight * 0.55 : weight;
  const echoEnv = calm
    ? keys([0, 0.4], [0.56, 0.32], [0.9, 0], [1, 0])
    : keys([0, 1], [0.45, 0.78], [0.86, 0], [1, 0]);
  const echoDist = Math.min(0.42, Math.max(0.1, 1.05 * spacing * pulseK));
  fx.post(drumEchoShift, {
    name: 'echoShift',
    anchored: true,
    alpha: calm ? keys([0, 0.7], [0.56, 0.55], [0.9, 0], [1, 0]) : echoEnv,
    fallback: {
      shape: drumAfterimage,
      spec: {
        name: 'echoShift',
        dur: calm ? calmDur : D - 0.06,
        pos: [0, 0, 0.04],
        facing: 'camera',
        size: COPY * 0.985,
        color: 'accent',
        color2: 'primary',
        color3: 'secondary',
        alpha: calm
          ? keys([0, 0.42], [0.56, 0.34], [0.9, 0], [1, 0])
          : keys([0, 1], [0.45, 0.76], [0.86, 0], [1, 0]),
        p: {
          weight: lineW * 0.85,
          inset: 0.8,
          corner: calm ? 0.14 : 0.22,
          bands: 6,
          echo: calm ? echo * 0.55 : Math.min(1, echo + 0.1),
          phase: (seedPhase + 0.4) % 1,
          shift: (u: number): number => (seedPhase * 0.5 + 0.3 * ease.outCubic(u)) % 1,
          bloom: 0.55,
        },
      },
    },
    p: {
      angle: axisAngle + seedAngle,
      distance: (u: number): number => echoDist * (0.55 + 0.45 * Math.abs(Math.cos((Math.PI * u * D) / Math.max(0.08, effBeat)))),
    },
  });

  // ---- 2. The fading afterimage copies of the screen: ghost frame planes layered in depth.
  // Every copy stands on the hit; each one peels outward and fades on its own beat.
  for (let i = 0; i < n; i += 1) {
    const sign = (i % 2 === 0 ? 1 : -1) * seedSide;
    const t0 = calm ? 0 : i * effBeat;
    const rest = step * (i + 1);
    const slide = slideK * (0.45 + 0.55 * (i / Math.max(1, n - 1)));
    const depthK = (i - (n - 1) * 0.5) * 0.75;
    // Copies layer on both sides of the screen plane, and the nearer ones read slightly larger.
    const zi = 0.05 + depth * depthK;
    const scale = (1 - 0.022 * i) * (1 + depth * depthK * 0.12);
    const posAt = (u: number): [number, number, number] => {
      let o: number;
      if (calm) {
        o = rest * 0.78;
      } else {
        const r = clamp01((u * D - t0) / fadeLife);
        const p = ease.outCubic(r);
        const start = rest * 0.5;
        o = start + (rest + slide - start) * p;
      }
      return [ax * sign * o, ay * sign * o, zi];
    };
    const alphaAt = (u: number): number => {
      if (calm) return keys([0, 0.44], [0.58, 0.4], [0.9, 0], [1, 0])(u);
      const r = clamp01((u * D - t0) / fadeLife);
      return 1 - r * r * (3 - 2 * r);
    };
    const dur = calm ? calmDur : Math.min(D, t0 + fadeLife + 0.02);
    fx.shape(drumAfterimage, {
      name: 'copies',
      dur,
      pos: posAt,
      size: COPY * scale,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: alphaAt,
      glow: calm ? 0.15 : 0.45,
      p: {
        weight: lineW,
        inset: 0.8,
        corner: calm ? 0.14 : 0.2,
        bands: 6,
        echo: calm ? echo * 0.55 : echo,
        phase: (seedPhase + i * 0.37) % 1,
        shift: (u: number): number => ((i * 0.21 + seedPhase * 0.5 + 0.22 * ease.outCubic(u)) % 1),
        bloom: calm ? 0.35 : 0.7,
      },
    });
  }

  // ---- 3. Beat shock ring and frame rim pulse that drive the copies.
  const ringLife = calm ? D * 0.86 : Math.max(0.3, Math.min(0.62, fadeLife + 0.12));
  fx.shape(drumBeatRing, {
    name: 'pulse',
    dur: calm ? D : Math.min(D, ringLife + 0.02),
    pos: [0, 0, 0.05],
    size: RING,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.5,
    p: {
      beat: D,
      life: ringLife,
      weight: lineW * 0.8 * pulseK,
      start: calm ? 0.72 : 0.2,
      reach: calm ? 0.72 : 0.8,
      rim: calm ? 0 : 0.05 * (weight / 0.082) * pulseK,
      ring2: calm ? 0 : 0.55,
      bloom: calm ? 0.3 : 0.7,
    },
  });

  // ---- Sounds and camera feel: a low drum thump on the hit and a lighter tick on each following beat.
  fx.sound('boom', { volume: calm ? 0.45 : 0.6, pitch: 0.86 });
  fx.sound('heavy', { volume: calm ? 0.25 : 0.35, pitch: 1.05 });
  for (let i = 1; i < n; i += 1) {
    fx.sound('tick', { at: calm ? 0.24 * i : i * effBeat, volume: calm ? 0.16 : 0.24, pitch: 1.05 + 0.1 * i });
  }
  if (!calm) fx.feel({ at: 0, shake: 0.1 * Math.min(1.4, fx.intensity), zoom: 0.012 * pulseK });
}

export default defineEffect({
  id: 'screen.drum-afterimages',
  title: 'Drum-hit screen afterimages',
  category: 'screen',
  use: 'Play across the screen on a drum hit so several fading copies of the screen peel away on the beat.',
  find: {
    en: [
      'screen afterimages on drum hit', 'drum hit afterimages', 'beat ghost copies of the screen', 'screen echo copies',
      'fading screen copies on beat', 'drum beat afterimage', 'ghost screen frames',
    ],
    zh: ['鼓点屏幕残影', '屏幕重影复制', '节拍残影', '鼓击重影', '屏幕残像'],
  },
  events: ['hit.heavy', 'hit.crit'],
  timing: 'once',
  duration: D,
  extent: EXTENT,
  extentMax: 6.2,
  kind: 'echo',
  objects: [],
  needs: ['scene-image'],
  params: {
    copies: {
      default: 3, min: 2, max: 5,
      about: 'How many fading copies of the screen show at the hit; rounded to a whole number.',
    },
    spacing: {
      default: 0.2, min: 0.06, max: 0.26,
      about: 'How far in units each copy steps away from the frame centre.',
    },
    drift: {
      default: 0.2, min: 0.04, max: 0.34,
      about: 'Extra distance in units a copy slides outward as it peels off.',
    },
    beat: {
      default: 0.22, min: 0.12, max: 0.4,
      about: 'Seconds between the beat copies stepping outward and fading.',
    },
    life: {
      default: 0.42, min: 0.2, max: 0.85,
      about: 'Seconds each copy takes to fade once its beat arrives.',
    },
    angle: {
      default: 32, min: -180, max: 180,
      about: 'Direction of the copies in degrees counterclockwise from screen right.',
    },
    weight: {
      default: 0.082, min: 0.04, max: 0.14,
      about: 'Thickness of each copy frame, its echo bands and the beat rings.',
    },
    echo: {
      default: 0.72, min: 0.15, max: 1,
      about: 'Strength of the scan bands and inner ghost fill inside each copy.',
    },
    depth: {
      default: 0.5, min: 0.12, max: 0.8,
      about: 'How far in units the copies layer apart in depth, nearer ones reading larger.',
    },
    pulse: {
      default: 1, min: 0.35, max: 1.7,
      about: 'Strength of the beat shock rings and the frame rim pulse.',
    },
  },
  variants: {
    slowBeat: {
      about: 'A slow rolling drum: four wide cyan copies peel away on a lazy beat with a long soft fade.',
      colors: ['#39c6ff', '#1b2f8c', '#c9f4ff'],
      speed: 0.75,
      params: { copies: 4, beat: 0.2, life: 0.34, spacing: 0.22, drift: 0.24, pulse: 0.8 },
    },
    snapEcho: {
      about: 'A sharp snare crack: two bold crimson copies snap apart on a fast beat with bright shock rings.',
      colors: ['#ff3b6b', '#4a0d2e', '#ffe08a'],
      speed: 1.32,
      params: { copies: 2, beat: 0.12, life: 0.3, spacing: 0.24, drift: 0.14, weight: 0.11, pulse: 1.5 },
    },
    deepStack: {
      about: 'A deep violet stack of thin copies climbing upward in front of the screen with a long echo.',
      colors: ['#b46bff', '#2a0f5c', '#74f2ff'],
      params: { copies: 5, beat: 0.16, life: 0.42, depth: 0.78, spacing: 0.14, angle: 80, weight: 0.06, echo: 0.5, drift: 0.16 },
    },
    quietCopies: {
      about: 'The copies alone: no shock ring or rim pulse, just a calm triple afterimage in muted teal.',
      colors: ['#5fd8c4', '#134a52', '#e8fff9'],
      params: { copies: 3, weight: 0.068, echo: 0.5, drift: 0.12, pulse: 0.5 },
      parts: { pulse: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
