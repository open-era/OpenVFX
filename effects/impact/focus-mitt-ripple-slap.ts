import { clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { focusMittDustRing, focusMittPad, focusMittStrike } from '../../shapes/impact-focus-mitt-ripple-slap.ts';

type Params =
  | 'ringRadius'
  | 'ringThickness'
  | 'fadeSpeed'
  | 'mittSize'
  | 'dimpleDepth'
  | 'rippleReach'
  | 'dustCount'
  | 'sparkCount';

/** Shared builder for full and reduced-motion versions so both deliver a crisp focus-mitt impact. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { ringRadius, ringThickness, fadeSpeed, mittSize, dimpleDepth, rippleReach, dustCount, sparkCount } = fx.p;
  const dur = fx.duration;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const soft = !flat;
  const k = Math.sqrt(fx.intensity);
  const sizeRatio = mittSize / 1.35;

  // Timeline (0.95 s):
  // 0.00..0.06s: crisp strike lands square on the leather palm, face dimples deeply inward and recoils slightly.
  // 0.05..0.68s: pale ring of gym dust rolls outward from the sweet spot and thins to nothing before reaching the rim;
  //              the foam face relaxes outward in a smooth elastic wave.
  // 0.72..0.88s: clean shrink-and-fade exit reaching exact 0 well before 0.95s so last frames are spotless.
  const mittQuad = mittSize * 1.24;
  const padRadiusUv = 0.74;

  // Elastic recoil scale on strike (compresses inward slightly at impact, rebounds cleanly, then shrinks to 0 at exit).
  const recoilScale = (u: number): number => {
    const exit = keys([0, 1], [0.70, 1], [0.85, 0])(u);
    if (calm) return keys([0, 0.94], [0.06, 1], [0.70, 1], [0.85, 0])(u);
    const punch = keys([0, 1.0], [0.08, 0.89], [0.22, 1.05], [0.38, 0.99], [0.52, 1.0])(u);
    return punch * exit;
  };
  const padAlpha = soft ? keys([0, 0.95], [0.68, 1], [0.84, 0]) : 1;

  // Inward leather dimple depth: snaps deep immediately on strike, holds a beat, then rebounds smoothly!
  const dimpleCurve = (u: number): number => {
    const base = keys([0, 0.25], [0.08, 1.0], [0.24, 0.88], [0.52, 0.16], [0.68, 0])(u);
    return base * dimpleDepth * (calm ? 0.65 : 1);
  };
  const waveRCurve = (u: number): number => lerp(0.08, padRadiusUv * 0.82, ease.outCubic(clamp01((u - 0.10) / 0.50)));
  const waveAmpCurve = (u: number): number =>
    (calm ? 0.35 : 1) * dimpleDepth * keys([0, 0], [0.14, 0.88], [0.58, 0])(u);

  // Dynamic backward punch kick along z so the thick padded mitt visibly recoils in 3D on impact.
  const recoilZ = (u: number): number =>
    (calm ? -0.04 : -0.14) * mittQuad * keys([0, 0], [0.08, 1], [0.24, 0.25], [0.44, 0])(u);

  // 1. Extruded padded leather focus mitt slices forming a thick rounded cushion in 3D.
  for (const [mz, mScale] of [[-0.14, 0.93], [-0.07, 0.98], [0, 1], [0.07, 0.98], [0.14, 0.93]] as const) {
    fx.shape(focusMittPad, {
      name: 'mitt',
      facing: 'upright',
      pos: (u) => [0, 0, mz * mittQuad * recoilScale(u) + recoilZ(u)],
      size: (u) => mittQuad * mScale * recoilScale(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: padAlpha,
      glow: mz === 0 && soft ? 0.1 : 0,
      p: {
        radius: padRadiusUv,
        dimple: dimpleCurve,
        waveR: waveRCurve,
        waveAmp: waveAmpCurve,
        solid: flat ? 1 : 0,
      },
    });
  }

  // 2. Sweet-spot target bullseye ring & radial clap strike flash lifted proud on the front face.
  fx.shape(focusMittStrike, {
    name: 'strikeFlash',
    facing: 'upright',
    pos: (u) => [0, 0, 0.165 * mittQuad * recoilScale(u) + recoilZ(u)],
    size: (u) => mittQuad * recoilScale(u),
    color: 'accent',
    color2: 'core',
    alpha: padAlpha,
    glow: soft ? 0.65 : 0,
    p: {
      targetR: 0.24,
      burst: (u) => keys([0, 0.4], [0.05, 1], [0.16, 0.65], [0.34, 0])(u) * (calm ? 0.5 : 1),
      rayReach: 0.56 + 0.10 * dimpleDepth,
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'strikeFlash',
    at: 0.01,
    dur: 0.28,
    color: 'accent',
    radius: mittSize * 2.2,
    intensity: (u) => (calm ? 0.6 : 1.2) * (1 - ease.outCubic(u)),
  });

  // 3. Rolling pale ring of gym dust expanding across the front leather face and thinning away before the rim!
  // Directly driven by `ringRadius`, `ringThickness` and `fadeSpeed`.
  const dustDur = Math.max(0.24, Math.min(dur * 0.78, (0.74 / Math.max(0.5, fadeSpeed)) * dur));
  const maxDustR = padRadiusUv * 0.80 * ringRadius;
  fx.shape(focusMittDustRing, {
    name: 'dustRing',
    facing: 'upright',
    at: 0.03,
    dur: dustDur,
    pos: (u) => {
      const gu = clamp01((0.03 + u * dustDur) / dur);
      return [0, 0, 0.185 * mittQuad * recoilScale(gu) + recoilZ(gu)];
    },
    size: (u) => mittQuad * recoilScale(clamp01((0.03 + u * dustDur) / dur)),
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: (u) => (soft ? keys([0, 0.25], [0.10, 0.96], [0.65, 0.68], [0.96, 0])(u) : 1),
    glow: soft ? 0.72 : 0,
    p: {
      radius: (u) => lerp(0.08, maxDustR, ease.outCubic(u)),
      // Rolls out crisp and thins steadily into nothing right before the rim!
      width: (u) => ringThickness * (flat ? 1.15 : 1) * keys([0, 0.55], [0.14, 1], [0.95, 0])(u),
      roll: (u) => (calm ? 0.4 * u : u * 2.8),
      solid: flat ? 1 : 0,
    },
  });

  // 4. Outer acoustic slap shock-ring blasting forward off the mitt face in 3D space.
  const rippleQuad = mittSize * rippleReach * 1.12;
  const rippleStart = (mittSize * 0.58) / rippleQuad;
  const rippleEnd = (mittSize * rippleReach * 0.92) / rippleQuad;
  const rippleBand = (0.115 + 0.055 * dimpleDepth) / (rippleReach * 1.12);
  if (soft) {
    fx.shape(ring, {
      name: 'slapRipple',
      facing: 'upright',
      at: 0.04,
      dur: Math.min(0.46, Math.max(0.22, 0.38 / Math.sqrt(fadeSpeed))),
      pos: (u) => [0, 0.07 * mittQuad, (0.20 + 0.36 * ease.outCubic(u)) * sizeRatio],
      size: rippleQuad,
      color: 'accent',
      color2: 'core',
      glow: 0.88,
      alpha: keys([0, 0.15], [0.12, 0.88], [0.92, 0]),
      p: {
        radius: ramp(rippleStart, rippleEnd, ease.outCubic),
        width: ramp(rippleBand, 0.008, ease.out),
        bloom: 0.75,
      },
    });
  } else {
    fx.shape(solidRing, {
      name: 'slapRipple',
      facing: 'upright',
      at: 0.04,
      dur: Math.min(0.42, Math.max(0.20, 0.34 / Math.sqrt(fadeSpeed))),
      pos: (u) => [0, 0.07 * mittQuad, (0.20 + 0.32 * ease.outCubic(u)) * sizeRatio],
      size: rippleQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(rippleStart, rippleEnd, ease.outCubic),
        width: ramp(rippleBand * fx.look.chunk, 0, ease.out),
      },
    });
  }

  // 5. Fine gym chalk & dust specks lifting forward off the mitt face in 3D and settling under gravity.
  const dCount = Math.round(dustCount * k);
  const dustA = Math.round(dCount * 0.55);
  const dustB = dCount - dustA;
  const dustCenterY = 0.07 * mittQuad;
  const faceFlight = (r: number) => ({
    from3d: { shape: 'sphere' as const, at: [0, dustCenterY, 0.2 * sizeRatio] as [number, number, number], r },
    tilt: 0.22, dragZ: 2.2, flowZ: 0.18,
  });
  fx.sprites({
    name: 'chalkDust',
    at: 0.04,
    dur: 0.68,
    sprite: 'puff',
    count: dustA,
    emit: 0.14,
    life: [0.26, 0.44],
    from: { shape: 'ring', r: mittSize * 0.28 * ringRadius, at: [0, dustCenterY] },
    flight: faceFlight(mittSize * 0.28 * ringRadius),
    speed: [0.75 * sizeRatio, 1.75 * sizeRatio],
    drag: 3.4,
    gravity: 3.4,
    size: [0.068 * (pixel ? 0.8 : 1) * sizeRatio, 0.125 * (pixel ? 0.8 : 1) * sizeRatio],
    sizeOver: keys([0, 0.5], [0.25, 1.15], [1, 0]),
    ...(flat ? {} : { alphaOver: keys([0, 0.75], [0.55, 0.45], [1, 0]) }),
    color: ['core', 'accent'],
    glow: soft ? 0.55 : 0,
  });
  if (dustB > 0) {
    fx.sprites({
      name: 'chalkDust',
      at: 0.06,
      dur: 0.66,
      sprite: 'mote',
      count: dustB,
      emit: 0.14,
      life: [0.24, 0.42],
      from: { shape: 'ring', r: mittSize * 0.36 * ringRadius, at: [0, dustCenterY] },
      flight: faceFlight(mittSize * 0.32 * ringRadius),
      speed: [0.65 * sizeRatio, 1.55 * sizeRatio],
      drag: 3.0,
      gravity: 3.8,
      size: [0.055 * (pixel ? 0.8 : 1) * sizeRatio, 0.092 * (pixel ? 0.8 : 1) * sizeRatio],
      sizeOver: fall(0.32),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['accent', 'secondary'],
      glow: soft ? 0.68 : 0,
    });
  }

  // 6. Short kinetic slap-impact streaks radiating forward from the sweet spot, arcing softly under gravity.
  fx.sprites({
    name: 'slapSparks',
    at: 0.02,
    dur: 0.54,
    sprite: 'spark',
    count: Math.round(sparkCount * k),
    emit: 0.05,
    life: [0.16, 0.30],
    from: { shape: 'ring', r: mittSize * 0.18, at: [0, dustCenterY] },
    flight: faceFlight(mittSize * 0.2),
    speed: [1.6 * sizeRatio, 3.2 * sizeRatio],
    drag: 4.8,
    gravity: 3.8,
    size: [0.052 * (pixel ? 0.85 : 1) * sizeRatio, 0.088 * (pixel ? 0.85 : 1) * sizeRatio],
    aspect: pixel ? [1, 1.35] : [2.0, 3.2],
    sizeOver: fall(0.32),
    ...(flat ? {} : { alphaOver: fall(0.42) }),
    color: ['core', 'accent'],
    glow: soft ? 0.88 : 0,
  });

  // Crisp leather slap + padded foam thump + soft rolling dust whoosh, with punchy tactile feel.
  fx.sound('hit', { at: 0.01, pitch: 1.08, volume: 0.65 });
  fx.sound('pop', { at: 0.02, pitch: 0.82, volume: 0.5 });
  fx.sound('whoosh', { at: 0.05, pitch: 1.32, volume: 0.28 });
  fx.feel(calm ? { at: 0.01, hitstop: 30 } : { at: 0.01, shake: 0.14, hitstop: 35, zoom: 0.022 });
}

export default defineEffect({
  id: 'impact.focus-mitt-ripple-slap',
  title: 'Focus Mitt Ripple Slap',
  category: 'impact',
  kind: 'rings',
  objects: ['mitt'],
  use: 'A padded leather focus mitt takes a square straight strike, dimpling inward as a thin pale ring of gym dust rolls outward and thins away before the rim.',
  find: {
    en: ['focus mitt', 'pad slap', 'boxing mitt', 'impact ring', 'leather dimple', 'dust ring', 'martial arts strike', 'training pad'],
    zh: ['手靶击打', '拳击手靶', '冲击波纹', '皮面凹陷', '粉尘环'],
  },
  events: ['hit.light', 'hit.blocked'],
  timing: 'once',
  duration: 0.85,
  extent: 2.0,
  extentMax: 3.45,
  elemental: true,
  params: {
    ringRadius: { default: 0.78, min: 0.42, max: 0.96, about: 'How far the rolling pale dust ring expands across the focus mitt face before thinning away, as a share of the pad.' },
    ringThickness: { default: 0.14, min: 0.06, max: 0.28, about: 'Band thickness of the rolling chalk-dust ring skimming across the leather face.' },
    fadeSpeed: { default: 1.0, min: 0.5, max: 2.0, about: 'How quickly the rolling dust ring thins and disappears before reaching the rim.' },
    mittSize: { default: 1.35, min: 0.85, max: 1.95, about: 'Half-height of the padded focus mitt in units; the dimple, rings and dust scale with it.' },
    dimpleDepth: { default: 1.0, min: 0.25, max: 1.85, about: 'How deeply the leather face dimples inward on impact and flexes back out.' },
    rippleReach: { default: 1.25, min: 0.85, max: 1.65, about: 'Outer reach of the acoustic slap shock-ring around the mitt, relative to mitt size.' },
    dustCount: { default: 16, min: 0, max: 30, about: 'Fine gym chalk and dust specks lifted off the mitt face; 0 for none.' },
    sparkCount: { default: 12, min: 0, max: 22, about: 'Short kinetic slap-impact streaks radiating from the sweet spot; 0 for none.' },
  },
  variants: {
    heavyCross: {
      about: 'A heavy straight cross landing square in crimson leather and gold chalk with a deep foam dimple and wide shock ring.',
      colors: ['#d93b3b', '#3a242c', '#ffd452'],
      params: { dimpleDepth: 1.75, ringThickness: 0.24, rippleReach: 1.58, dustCount: 28, sparkCount: 20 },
      shake: 1.6,
      pitch: 0.85,
    },
    lightJab: {
      about: 'A quick snapping jab in navy leather and pale cyan chalk with a thin fast-fading dust ring.',
      colors: ['#3c78d8', '#22304a', '#9bf2ff'],
      params: { ringRadius: 0.56, ringThickness: 0.08, fadeSpeed: 1.75, dimpleDepth: 0.5, dustCount: 8 },
      speed: 1.25,
      volume: 0.75,
      pitch: 1.2,
    },
    chalkCloud: {
      about: 'A heavily chalked warm tan leather pad throwing a thick slow-fading dust ring and dense powder cloud.',
      colors: ['#c88446', '#4a3222', '#fff0c8'],
      params: { ringThickness: 0.26, fadeSpeed: 0.6, dustCount: 30, ringRadius: 0.92 },
      speed: 0.85,
    },
    pocketPad: {
      about: 'A compact micro-mitt with a tight sharp ring and gentle tap feedback, for rapid combination drills.',
      params: { mittSize: 0.92, ringRadius: 0.64, rippleReach: 1.0, dustCount: 6, sparkCount: 6 },
      volume: 0.65,
      shake: 0.4,
    },
    padOnly: {
      about: 'Only the dimpling padded focus mitt and its rolling pale dust ring, with outer ripple, streaks and loose dust off.',
      parts: { slapRipple: { off: true }, slapSparks: { off: true }, chalkDust: { off: true } },
      params: { dimpleDepth: 1.5, ringThickness: 0.20, ringRadius: 0.88 },
    },
    embossedLeather: {
      about: 'A plain burnished leather face pressing slowly into one deep rounded embossed dimple and easing back, with chalk, sparks, bullseye and shock rings off.',
      colors: ['#c07a45', '#432414', '#ffe0b0'],
      params: { dimpleDepth: 1.85, mittSize: 1.45 },
      parts: {
        strikeFlash: { off: true },
        dustRing: { off: true },
        slapRipple: { off: true },
        chalkDust: { off: true },
        slapSparks: { off: true },
      },
      speed: 0.45,
      volume: 0.5,
      pitch: 0.78,
      shake: 0.3,
    },
  },
  source: 'focus-mitt-ripple-slap/padded-mitt-impact-ring',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
