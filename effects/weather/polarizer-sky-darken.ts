import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { polarizerRing, polarizerWave } from '../../shapes/weather-polarizer-sky-darken.ts';

type Param = 'ringAngle' | 'tickVisibility' | 'glowHold' | 'ringRadius' | 'waveDepth' | 'glareCount' | 'motes' | 'detentClick';

const DUR = 1.45;

/** Both normal and reduced-motion versions share one builder so they stay aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.ringRadius;
  const quad = 1.22 * R;
  const angleRad = (fx.p.ringAngle * TAU) / 360;
  const hold = fx.p.glowHold;
  const ticks = fx.p.tickVisibility;
  const depth = fx.p.waveDepth;
  const click = fx.p.detentClick;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const seed = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Timeline milestones across u in 0..1:
  //   0..0.14   : ring settles open, bright initial glare visible
  //   0.10..tEnd: ring turns smoothly by ringAngle; wave sweeps across as it passes 45 deg
  //   tEnd..tOut: polarized sky darkness & brass rim hold for `glowHold`
  //   tOut..0.94: clean close to zero (no ghosts in toon/pixel)
  const turnStart = 0.08;
  const turnEnd = Math.max(0.32, Math.min(0.68, 0.84 - hold));
  const holdEnd = Math.min(0.86, turnEnd + hold * 0.72);
  const crossAt = turnStart + (turnEnd - turnStart) * 0.48;

  const turnAngle = (u: number): number => {
    const t = clamp01((u - turnStart) / Math.max(0.05, turnEnd - turnStart));
    return calm ? angleRad * t : angleRad * ease.inOut(t);
  };
  // Malus-cosine darkening sweep accelerates as the angle crosses 45 degrees.
  const waveSweep = (u: number): number => {
    const t = clamp01((u - (turnStart + 0.06)) / Math.max(0.05, turnEnd - turnStart));
    return ease.smooth(t);
  };
  // Highlights thin out cleanly as the angle passes 45 degrees.
  const glareThin = (u: number): number => 1 - 0.88 * ease.outCubic(clamp01((u - crossAt * 0.75) / Math.max(0.08, turnEnd - crossAt * 0.5)));

  // Envelope: crisp solid growth and contraction on flat themes (no faint ghost), smooth fade on soft themes.
  const bodySize = (u: number): number => {
    if (u < 0.14) return quad * (0.35 + 0.65 * ease.outBack(u / 0.14));
    if (u <= holdEnd) return quad;
    const s = 1 - ease.in(clamp01((u - holdEnd) / (0.94 - holdEnd)));
    if (flat && s < 0.24) return 0;
    return quad * s;
  };
  const bodyAlpha = flat ? 1 : keys([0, 0], [0.1, 1], [holdEnd, 1], [0.95, 0]);
  const rimGlow = (u: number): number => 0.75 + 0.55 * bump(0.5)(clamp01((u - turnStart) / Math.max(0.1, holdEnd - turnStart)));

  const coolGlare = fx.look.backdrop === 'light' ? 'accent' : (['core', 'primary', 'accent'] as const);
  const motePaint = fx.look.backdrop === 'light' ? 'primary' : (['core', 'primary', 'accent'] as const);

  // ---- Soft ambient glare bloom behind the lens that dims as the polarizer darkens the sky (soft themes only).
  if (soft) {
    fx.shape(glow, {
      name: 'halo', dur: DUR, size: 1.55 * R, color: 'primary', color2: 'core', glow: 0.9,
      alpha: (u) => {
        const env = keys([0, 0], [0.12, 0.5], [crossAt, 0.42], [turnEnd, 0.16], [holdEnd, 0.14], [0.94, 0])(u);
        return env * (0.7 + 0.3 * depth);
      },
      p: { power: 1.7 },
    });
  }

  // ---- Sweeping polarized sky darkness wave & thinning diagonal glare across the lens aperture.
  fx.shape(polarizerWave, {
    name: 'skyWave', dur: DUR, size: bodySize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.32 : 0.08,
    alpha: bodyAlpha,
    p: { sweep: waveSweep, depth, glare: glareThin, angle: turnAngle, seed },
  });

  // ---- Rotating brass-edged polarizing filter ring with knurled grip & sliding degree tick marks.
  fx.shape(polarizerRing, {
    name: 'lensRing', dur: DUR, size: bodySize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.38,
    alpha: bodyAlpha,
    p: { angle: turnAngle, ticks, glow: rimGlow, seed },
  });

  // ---- Brass detent click ring & brief rim flash as the filter angle passes forty-five degrees.
  if (click > 0 && !calm) {
    const clickAt = crossAt * DUR;
    const clickDur = Math.min(0.42, (holdEnd - crossAt) * DUR + 0.12);
    const clickReach = R * (1.12 + 0.16 * click);
    if (flat) {
      fx.shape(solidRing, {
        name: 'detent', at: clickAt, dur: clickDur, size: clickReach,
        color: 'accent', color2: 'primary', glow: 0,
        p: {
          radius: ramp(0.68, 0.94, ease.outCubic),
          width: ramp(0.08 * chunk * clamp01(0.5 + 0.5 * click), 0),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'detent', at: clickAt, dur: clickDur, size: clickReach * 1.2,
        color: 'accent', color2: 'core', glow: 0.9,
        alpha: keys([0, 0], [0.16, 0.85 * clamp01(0.5 + 0.5 * click)], [1, 0]),
        p: {
          radius: ramp(0.66 / 1.2, 0.92 / 1.2, ease.outCubic),
          width: ramp(0.1 / 1.2, 0.02 / 1.2, ease.out),
        },
      });
    }
    fx.sprites({
      name: 'detent', at: clickAt, sprite: 'spark', count: Math.max(4, Math.round(7 * click * k)), emit: 0.06,
      life: [0.18, 0.32], from: { shape: 'ring', r: 0.92 * R }, speed: [0.9 * R, 2.0 * R], drag: 4.5,
      size: [0.045, 0.075], aspect: [2.0, 3.6], sizeOver: fall(0.3), alphaOver: pix ? undefined : fall(0.45),
      color: coolGlare, glow: 1,
    });
  }

  // ---- Early specular highlights & sun-glare stars that thin out and shrink away past forty-five degrees.
  const flareScale = pix ? 0.72 : 1;
  if (fx.p.glareCount > 0) {
    const glareEnd = Math.max(0.35, turnEnd * DUR);
    fx.sprites({
      name: 'glare', at: 0.03, sprite: 'flare', count: fx.p.glareCount * n, emit: glareEnd * 0.42,
      life: [glareEnd * 0.42, glareEnd * 0.68], from: { shape: 'disc', r: 0.62 * R }, speed: [0.08, 0.25], drag: 2.5,
      size: [0.085 * Math.sqrt(R) * flareScale, 0.16 * Math.sqrt(R) * flareScale],
      sizeOver: pix ? keys([0, 0.4], [0.25, 1], [0.75, 0.55], [1, 0]) : bump(0.28),
      alphaOver: pix ? undefined : bump(0.28), spin: calm ? 0 : [-1.4, 1.4],
      color: coolGlare, glow: 1,
    });
  }

  // ---- Subtle atmospheric sky motes settling downward across the lens frame under real gravity.
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', at: 0.04, sprite: 'mote', count: fx.p.motes * n, emit: DUR * 0.48,
      life: [0.42, 0.72], from: { shape: 'disc', r: 0.68 * R, at: [0, 0.14 * R] },
      dir: -Math.PI / 2, spread: 1.4, speed: [0.15, 0.42], gravity: 1.85, drag: 0.7,
      size: [0.046, 0.078],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.8, 0.7], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      wobble: calm ? undefined : { amp: 0.07 * R, freq: 1.4 },
      color: motePaint, glow: 0.85,
    });
  }

  // ---- World light dims noticeably as the filter rotates past 45 degrees.
  fx.light({
    name: 'light', dur: DUR, color: 'primary', radius: 3.2 * R + 0.8,
    intensity: (u) => keys([0, 0.1], [0.14, 1.15], [crossAt, 0.95], [turnEnd, 0.35], [holdEnd, 0.3], [0.95, 0])(u),
  });

  // ---- Mechanical ring-turn sweep & crisp 45-degree detent click.
  fx.sound('sweep', { volume: 0.42, pitch: 1.15 });
  if (click > 0) {
    fx.sound('pop', { at: crossAt * DUR, volume: 0.38 * clamp01(0.5 + 0.5 * click), pitch: 1.35 });
  }
  if (!calm && click > 0) {
    fx.feel({ at: crossAt * DUR, shake: 0.03 * clamp01(click), zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'weather.polarizer-sky-darken',
  title: 'Polarizer Sky Darken',
  category: 'weather',
  kind: 'wash',
  objects: ['lensRing', 'detent'],
  use: 'A brass-edged camera polarizer ring turns a quarter circle with sliding tick marks, sending a wave of deep sky darkness across the frame while bright glare highlights thin out.',
  find: {
    en: ['polarizer', 'sky darken', 'camera filter', 'lens ring', 'glare reduce', 'filter dial', 'optical darken', 'polarized sky', 'sun filter'],
    zh: ['偏振镜', '天空变暗', '滤镜环', '消反光', '偏光滤镜', '镜头滤镜'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: DUR,
  extent: 2.05,
  // At ringRadius 2.0 and detentClick 2.0, the click ring and settling motes fit within 3.25 units.
  extentMax: 3.25,
  elemental: true,
  source: 'polarizer-sky-darken/polarizer-ring-quarter-turn',
  params: {
    ringAngle: { default: 90, min: 30, max: 180, about: 'Degrees the polarizing filter ring turns across the sweep; 90 is a classic quarter-turn.' },
    tickVisibility: { default: 1, min: 0.25, max: 2, about: 'Weight and brightness of the sliding degree tick marks and knurled bezel ridges.' },
    glowHold: { default: 0.38, min: 0.15, max: 0.62, about: 'Share of the duration the darkened polarized sky and rim hold before clearing.' },
    ringRadius: { default: 1.25, min: 0.7, max: 2, about: 'Radius of the circular brass-edged polarizing filter ring in units.' },
    waveDepth: { default: 1, min: 0.35, max: 1.8, about: 'Depth and contrast of the darkening sky wave sweeping across the lens aperture.' },
    glareCount: { default: 12, min: 0, max: 30, about: 'Bright specular glare stars that thin out as the filter crosses forty-five degrees; 0 for none.' },
    motes: { default: 14, min: 0, max: 34, about: 'Drifting atmospheric dust motes settling slowly across the lens frame; 0 for none.' },
    detentClick: { default: 1, min: 0, max: 2, about: 'Strength of the brass detent click ring and rim sparks at the forty-five degree crossover; 0 for none.' },
  },
  variants: {
    brassVintage: {
      about: 'A vintage brass rangefinder filter: warm gold rim, bold engraved ticks, deep ultramarine sky wave and long calm hold.',
      colors: ['#e8b84b', '#1b3d8f', '#72d6ff'], speed: 0.85,
      params: { ringAngle: 90, tickVisibility: 1.6, glowHold: 0.52, waveDepth: 1.4 },
    },
    quickSnap: {
      about: 'A brisk half-turn detent snap: compact modern cyan filter spinning 165 degrees with a sharp click ring and light glare.',
      colors: ['#63e6ff', '#203078', '#ff6be6'], speed: 1.25,
      params: { ringRadius: 0.9, ringAngle: 165, detentClick: 1.8, glowHold: 0.2, glareCount: 6 },
    },
    stormSky: {
      about: 'A wide-angle storm polarizer: large ring, heavy deep-indigo darkening wave, dense settling motes and no detent click.',
      colors: ['#9ab8e8', '#1f2b5c', '#c8e4ff'],
      params: { ringRadius: 1.75, waveDepth: 1.7, motes: 28, detentClick: 0 },
    },
    goldenGlare: {
      about: 'A sunset reflection killer: vivid amber glare starbursts thinning out dramatically under a violet-crimson twilight wave.',
      colors: ['#ffaa33', '#6b1d5c', '#fff08a'],
      params: { glareCount: 26, tickVisibility: 0.6, waveDepth: 1.2, ringAngle: 110 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
