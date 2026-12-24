import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { creamDollop, glazeRim, glazeSheen } from '../../shapes/shield-sunscreen-shield-glow.ts';

type Param =
  | 'swirlRadius'
  | 'glossLevel'
  | 'rubSpeed'
  | 'dollopSize'
  | 'trailWidth'
  | 'rimThickness'
  | 'droplets'
  | 'glints';

const DURATION = 1.8;
const s = (sec: number): number => sec / DURATION;

/**
 * Shared builder for normal and reduced-motion plays.
 * In `calm`, the dollop eases into a steady protective glaze without rapid circular spin or zoom punch,
 * while keeping every visual part and sound.
 */
function buildSunscreenShield(fx: Fx<Param>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const own = (part: string): boolean => fx.recoloured(part, true);

  const swirlR = fx.p.swirlRadius * k;
  const gloss = fx.p.glossLevel;
  const rubSpd = fx.p.rubSpeed;
  const dollopScale = fx.p.dollopSize * k;
  const trailW = fx.p.trailWidth;
  const rimThick = fx.p.rimThickness;

  // Per-play variation: swirl direction (clockwise vs counter-clockwise) and starting angle.
  const spinDir = fx.rand.next() < 0.5 ? -1 : 1;
  const baseAng = fx.rand.angle();

  // 1. Expanding circular wet-to-satin protective glaze field.
  const fieldDur = 1.56;
  const fieldQuad = swirlR * 1.36;
  const fieldRadius = (u: number): number => {
    const t = u * fieldDur;
    const grow = ease.outCubic(clamp01((t - 0.12) / (0.82 / Math.pow(rubSpd, 0.55))));
    const open = lerp(0.18, 0.72, grow);
    if (flat) {
      if (t > 1.44) return 0;
      const close = 1 - 0.72 * ease.in(clamp01((t - 1.24) / 0.20));
      return open * close;
    }
    const close = 1 - 0.35 * ease.in(clamp01((t - 1.28) / 0.26));
    return open * close;
  };

  fx.shape(glazeSheen, {
    name: 'sheenField',
    at: 0.08,
    dur: fieldDur,
    size: fieldQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.15], [0.14, 0.82], [0.68, 0.76], [0.86, 0.62], [0.98, 0], [1, 0]),
    glow: soft ? 0.34 * Math.min(1.4, 0.7 + 0.3 * gloss) : 0,
    p: {
      radius: fieldRadius,
      swirl: (u) => (calm ? 0.2 * u : u * 1.45 * rubSpd),
      gloss,
      sheen: (u) => ease.inOut(clamp01((u * fieldDur - 0.42) / 0.92)),
      settle: (u) => ease.smooth(clamp01((u * fieldDur - 0.68) / 0.58)),
      spin: spinDir,
    },
  });

  // 2. Plump cream dollop landing in the centre and swirling outward as fingers work it in.
  const dollopDur = 1.06;
  const dollopQuad = 0.72 * dollopScale * Math.min(1.18, 0.78 + 0.22 * (swirlR / 1.55));
  const dollopReveal = flat
    ? keys([0, 0.35], [0.10, 1], [0.76, 1], [0.89, 0.35], [0.90, 0], [1, 0])
    : keys([0, 0.25], [0.10, 1], [0.76, 1], [0.98, 0], [1, 0]);
  const dollopC0: Role = own('dollop') ? 'primary' : 'core';

  fx.shape(creamDollop, {
    name: 'dollop',
    at: 0,
    dur: dollopDur,
    pos: (u) => {
      const drop = ease.outBack(clamp01((u * dollopDur) / 0.16));
      return [0, calm ? 0 : 0.24 * (1 - drop)];
    },
    size: dollopQuad,
    color: dollopC0,
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.55], [0.10, 1], [0.66, 0.92], [0.98, 0], [1, 0]),
    glow: soft ? 0.42 : 0,
    p: {
      spread: (u) => ease.inOut(clamp01((u * dollopDur - 0.18) / (0.76 / Math.pow(rubSpd, 0.5)))),
      reveal: dollopReveal,
      spin: spinDir,
      gloss,
    },
  });

  // 3. Three circular finger-rub swirl ribbons working the cream outward across the skin.
  const trailColor: Role[] = own('swirlTrails')
    ? ['primary', 'accent', 'secondary']
    : soft
      ? ['core', 'accent', 'primary']
      : ['accent', 'primary'];

  const addSwirlTrail = (idx: number, atTime: number, dur: number, radRatio: number): void => {
    const aStart = baseAng + (idx * TAU) / 3;
    const turns = (calm ? 0.65 : 1.05) * (0.72 + 0.36 * rubSpd);
    const wPeak = (0.145 + 0.035 * (swirlR / 1.55)) * trailW * (pixel ? 1.12 : 1);

    fx.ribbon({
      name: 'swirlTrails',
      at: atTime,
      dur,
      path: (sPos, u) => {
        const expand = ease.outCubic(clamp01(u * 0.78 + sPos * 0.28));
        const r = swirlR * lerp(0.14, 0.88 * radRatio, expand);
        const ang = aStart + spinDir * (sPos * turns * TAU * 0.66 + (calm ? 0.4 : 1.75) * u * rubSpd);
        return [Math.cos(ang) * r, Math.sin(ang) * r];
      },
      head: ramp(0.06, 1, ease.outCubic),
      tail: keys([0, 0], [0.28, 0], [0.90, 1], [1, 1]),
      width: keys([0, wPeak * 0.42], [0.22, wPeak], [0.68, wPeak * 0.72], [0.90, 0], [1, 0]),
      taper: (sPos) => Math.sin(sPos * Math.PI),
      color: trailColor,
      alpha: flat ? 1 : keys([0, 0.55], [0.2, 0.95], [0.7, 0.78], [0.96, 0], [1, 0]),
      glow: soft ? 0.68 * Math.min(1.3, 0.7 + 0.3 * gloss) : 0,
      segments: 22,
    });
  };

  addSwirlTrail(0, 0.14, 0.96, 0.54);
  addSwirlTrail(1, 0.22, 0.98, 0.78);
  addSwirlTrail(2, 0.30, 1.00, 0.98);

  // 4. Sunlit protective shield rim expanding and sealing into a crisp low sheen.
  const rimDur = 1.24;
  const rimQuad = swirlR * 1.40;
  const rimW = 0.065 * rimThick;
  fx.shape(glazeRim, {
    name: 'shieldRim',
    at: 0.38,
    dur: rimDur,
    size: rimQuad,
    color: own('shieldRim') ? 'primary' : 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.35], [0.18, 0.95], [0.72, 0.85], [0.96, 0], [1, 0]),
    glow: soft ? 0.65 * Math.min(1.35, 0.65 + 0.35 * gloss) : 0,
    p: {
      radius: ramp(0.36, 0.70, ease.outCubic),
      width: flat
        ? keys([0, rimW * 0.5], [0.22, rimW], [0.70, rimW * 0.72], [0.78, rimW * 0.45], [0.79, 0], [1, 0])
        : keys([0, rimW * 0.5], [0.22, rimW], [0.74, rimW * 0.65], [0.96, 0], [1, 0]),
      rot: (u) => baseAng + spinDir * (calm ? 0.25 * u : 1.15 * u * rubSpd),
      sheen: gloss,
    },
  });

  // 5. Tiny cream droplets popping softly when the dollop lands and falling under real gravity.
  const dropCount = fx.p.droplets * fx.intensity;
  if (dropCount >= 1) {
    const dropColor: Role[] = own('droplets')
      ? ['primary', 'accent', 'secondary']
      : soft
        ? ['core', 'primary', 'accent']
        : ['accent', 'primary', 'secondary'];
    const dropSizeOver = flat
      ? keys([0, 0.5], [0.16, 1], [0.70, 0.58], [0.701, 0])
      : keys([0, 0.45], [0.16, 1], [0.70, 0.75], [1, 0]);
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      at: 0.08,
      emit: 0.14,
      count: Math.max(2, Math.round(dropCount)),
      life: [0.30, 0.54],
      from: { shape: 'ring', r: Math.max(0.14, 0.24 * dollopScale) },
      dir: Math.PI * 0.5,
      spread: calm ? 1.8 : 3.2,
      speed: calm ? [0.7, 1.5] : [1.2, 2.8],
      drag: 1.8,
      gravity: 5.8,
      size: pixel ? [0.06, 0.095] : [0.06, 0.105],
      sizeOver: dropSizeOver,
      color: dropColor,
      alphaOver: flat ? fade(0, 0) : fall(0.45),
      glow: soft ? 0.75 : 0,
    });
  }

  // 6. Sunlit wet-gloss sparkles lifting gently from the glazed surface with buoyant negative gravity.
  const glintCount = fx.p.glints * fx.intensity;
  if (glintCount >= 1) {
    const glintColor: Role[] = own('sunGlints')
      ? ['primary', 'accent', 'secondary']
      : soft
        ? ['core', 'accent', 'primary']
        : ['accent', 'primary', 'secondary'];
    const glintSizeOver = flat
      ? keys([0, 0.45], [0.22, 1], [0.70, 0.55], [0.701, 0])
      : keys([0, 0.35], [0.24, 1], [0.70, 0.75], [1, 0]);
    fx.sprites({
      name: 'sunGlints',
      sprite: 'flare',
      at: 0.34,
      emit: 0.74,
      count: Math.max(2, Math.round(glintCount)),
      life: [0.34, 0.58],
      from: { shape: 'ring', r: swirlR * 0.68 },
      dir: Math.PI * 0.5,
      spread: calm ? 1.0 : 1.8,
      speed: calm ? [0.3, 0.75] : [0.45, 1.15],
      drag: 2.2,
      gravity: -1.5,
      size: pixel ? [0.105, 0.16] : [0.13, 0.24],
      rot: pixel ? 0 : [0, 1.5],
      spin: pixel || calm ? 0 : [-1.8, 1.8],
      sizeOver: glintSizeOver,
      color: glintColor,
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.42),
      glow: soft ? 0.85 * Math.min(1.3, 0.7 + 0.3 * gloss) : 0,
    });
  }

  // Warm protective shield light tied to sheenField.
  fx.light({
    name: 'sheenField',
    at: 0.08,
    dur: 1.58,
    color: 'primary',
    intensity: keys([0, 0.2], [s(0.28), 0.75], [s(0.88), 1.2 * Math.min(1.4, 0.7 + 0.3 * gloss)], [s(1.35), 0.75], [1, 0]),
    radius: 3.4,
  });

  if (!calm) {
    fx.feel({ at: 0.08, zoom: 0.02 });
  }

  // Tactile audio: soft cream plop, circular rub-in sweep, protective shield seal, and sunlit sparkle.
  fx.sound('pop', { at: 0.06, pitch: 0.95, volume: 0.45 });
  fx.sound('sweep', { at: 0.24, pitch: 1.05, volume: 0.42 });
  fx.sound('shield', { at: 0.88, pitch: 1.15, volume: 0.55 });
  fx.sound('sparkle', { at: 1.04, pitch: 1.25, volume: 0.40 });
}

export default defineEffect({
  id: 'shield.sunscreen-shield-glow',
  title: 'Sunscreen Shield Glow',
  category: 'shield',
  kind: 'creep',
  objects: [],
  use: 'A dollop of protective cream lands and is worked in slow circles until a wet gloss settles into an even protective sheen; place it on a character activating a solar or barrier buff.',
  find: {
    en: [
      'sunscreen shield glow', 'lotion shield', 'cream swirl', 'protective sheen', 'wet gloss',
      'solar barrier', 'sun shield', 'glaze buff', 'satin shield', 'mineral cream',
    ],
    zh: ['防晒护盾光晕', '护盾光泽', '润肤乳涂抹', '防护光泽', '光面护盾', '日晒防护'],
  },
  events: ['pickup.powerup', 'debuff.clear', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.55,
  center: [0, 0],
  source: 'sunscreen-shield-glow/cream-dollop-swirl-glaze',
  params: {
    swirlRadius: { default: 1.55, min: 0.95, max: 2.35, about: 'Outer radius in units that the circular lotion glaze and protective sheen spread to.' },
    glossLevel: { default: 1.0, min: 0.35, max: 1.75, about: 'Strength and brilliance of the wet specular sheen sweeping across the glaze.' },
    rubSpeed: { default: 1.0, min: 0.55, max: 1.75, about: 'How briskly the circular finger swirls orbit and work the cream into the sheen.' },
    dollopSize: { default: 1.0, min: 0.55, max: 1.65, about: 'Size of the initial spiral-peaked cream dollop landing in the centre.' },
    trailWidth: { default: 1.0, min: 0.45, max: 1.75, about: 'Thickness of the circular lotion swirl trails swept outward by the fingers.' },
    rimThickness: { default: 1.0, min: 0.45, max: 1.75, about: 'Width of the sunlit protective shield rim sealing around the settled sheen.' },
    droplets: { default: 12, min: 0, max: 28, about: 'Number of tiny cream droplets popping outward when the dollop lands; 0 for none.' },
    glints: { default: 12, min: 0, max: 28, about: 'Number of sunlit gloss sparkles lifting from the wet sheen; 0 for none.' },
  },
  variants: {
    goldenSpf: {
      about: 'Warm sun-kissed golden shield glaze with high wet gloss and rich sparkling sun glints.',
      colors: ['#ffd25a', '#c97c24', '#fff0a8', '#fffdf0'],
      params: { glossLevel: 1.65, glints: 24, swirlRadius: 1.85, rimThickness: 1.35 },
    },
    mineralZinc: {
      about: 'Thick opaque mineral barrier cream with a big pale dollop, bold swirl trails, and no stray droplets.',
      colors: ['#e8f3ff', '#6a8fb8', '#7ce8ff', '#ffffff'],
      speed: 0.8,
      params: { dollopSize: 1.55, trailWidth: 1.55, rimThickness: 1.5, droplets: 0 },
      parts: { droplets: { off: true } },
    },
    aloeCool: {
      about: 'Soothing cool sea-glass aloe gel that swirls rapidly into a wide, breezy mint sheen.',
      colors: ['#5ee8c0', '#1d7d74', '#a8ffea', '#f0fffc'],
      speed: 1.25,
      params: { rubSpeed: 1.65, swirlRadius: 2.05, glossLevel: 1.3, glints: 20 },
    },
    quickDab: {
      about: 'A compact, brisk spot application with a small dollop and low satin gloss for subtle buffs.',
      scale: 0.76,
      speed: 1.3,
      params: { swirlRadius: 1.05, dollopSize: 0.7, glossLevel: 0.55, droplets: 6, glints: 4 },
    },
  },
  build(fx) {
    buildSunscreenShield(fx, false);
  },
  reduced(fx) {
    buildSunscreenShield(fx, true);
  },
});
