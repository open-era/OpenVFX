import { defineEffect, ease, fade, keys, lerp, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { curtainWallShadow, curtainWindowLight } from '../../shapes/shadow-curtain-wall.ts';

type Param = 'width' | 'height' | 'folds' | 'swell' | 'breathRate' | 'slant' | 'sheer' | 'dust';

/** Three-second loop: an exact whole number of drawings at both 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 3;
/** Opening curtain-settle duration in seconds; seamless looping layers begin here. */
const OPEN = 0.35;
/** Clean release duration in seconds after stop(). */
const RELEASE = 0.6;

/** Flat-theme shrink curve over release (0 at stop, 1 at end), cutting cleanly well before release ends. */
function flatClose(finish = 0.48): (e: number) => number {
  return (e) => {
    const k = Math.max(0, 1 - ease.in(Math.min(1, e / finish)));
    return k < 0.4 ? 0 : k;
  };
}

/** Shared builder for full and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { width, height, folds, slant, sheer, dust } = fx.p;
  const swell = calm ? fx.p.swell * 0.22 : fx.p.swell;
  const breathCycles = calm ? 1 : Math.max(1, Math.round(fx.p.breathRate));

  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const basePhase = fx.rand.next();

  const halfW = width * 0.5 * Math.sqrt(0.76 + 0.24 * n);
  const halfH = height * 0.5 * Math.sqrt(0.76 + 0.24 * n);
  const swellC = Math.min(swell, 1.8);

  const flatEnd = flatClose(0.46);
  const flatRibbonEnd = flatClose(0.16);
  const shapeClose = flat
    ? { size: flatEnd }
    : { size: keys([0, 1], [0.55, 0.92]), alpha: keys([0, 1], [0.28, 0.3], [0.54, 0]) };
  const ribbonClose = flat
    ? { size: flatRibbonEnd, alpha: (e: number): number => (flatRibbonEnd(e) > 0 ? 1 : 0) }
    : { size: keys([0, 1], [0.42, 0.4]), alpha: keys([0, 1], [0.24, 0.25], [0.42, 0]) };

  const openGrow = (u: number): number => 0.42 + 0.58 * ease.outCubic(u);
  const openAlpha = (u: number): number => (u < 1 ? (flat ? 1 : 0.2 + 0.8 * ease.out(u)) : 0);

  const hotFor = (part: string, fallback: Role): Role =>
    fx.recoloured(part, true) || onLight ? fallback : 'core';

  // ---- 1. Slanted window-pane light spill behind the parted curtains (`windowSpill`).
  const winRecol = fx.recoloured('windowSpill') ? 1 : 0;
  const winParams = {
    folds,
    swell,
    rate: breathCycles,
    slant,
    sheer,
    recol: winRecol,
    solid: flat ? 1 : 0,
    phase: basePhase,
  };
  const winW = halfW * 1.04;
  const winH = halfH * 1.02;
  const winHot = hotFor('windowSpill', 'accent');

  fx.shape(curtainWindowLight, {
    name: 'windowSpill',
    loop: false,
    dur: OPEN,
    pos: [0, 0],
    size: [(u) => winW * openGrow(u), (u) => winH * openGrow(u)],
    color: 'primary',
    color2: 'accent',
    color3: winHot,
    alpha: (u) => (u < 1 ? (flat ? 1 : (0.62 + 0.32 * sheer) * ease.out(u)) : 0),
    glow: soft ? 0.42 * (0.5 + 0.5 * sheer) : 0,
    p: { ...winParams, rate: 0 },
  });
  fx.shape(curtainWindowLight, {
    name: 'windowSpill',
    at: OPEN,
    pos: [0, 0],
    size: [winW, winH],
    color: 'primary',
    color2: 'accent',
    color3: winHot,
    alpha: flat ? 1 : 0.62 + 0.32 * sheer,
    glow: soft ? 0.42 * (0.5 + 0.5 * sheer) : 0,
    p: winParams,
    close: shapeClose,
  });

  // Breathing window ambient light tied to `windowSpill`.
  const breatheGlow = pulse(breathCycles);
  fx.light({
    name: 'windowSpill',
    loop: false,
    dur: OPEN,
    pos: [0, 0.1 * halfH],
    color: 'primary',
    intensity: (u) => (u < 1 ? 0.48 * ease.out(u) : 0),
    radius: Math.max(halfW, halfH) * 1.35,
  });
  fx.light({
    name: 'windowSpill',
    at: OPEN,
    pos: [0, 0.1 * halfH],
    color: 'primary',
    intensity: (u) => (0.44 + 0.26 * sheer * (1 - 0.5 * breatheGlow(u))) * k,
    radius: Math.max(halfW, halfH) * 1.35,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // ---- 2. Breathing parted curtain shadows (`curtainShadows`): swells inward and billows on inhale, parts on exhale.
  const curtainRecol = fx.recoloured('curtainShadows') ? 1 : 0;
  const curtainParams = {
    folds,
    swell,
    rate: breathCycles,
    slant,
    sheer,
    recol: curtainRecol,
    solid: flat ? 1 : 0,
    phase: basePhase,
  };

  fx.shape(curtainWallShadow, {
    name: 'curtainShadows',
    loop: false,
    dur: OPEN,
    pos: [0, 0],
    size: [(u) => halfW * openGrow(u), (u) => halfH * openGrow(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: openAlpha,
    glow: 0,
    p: { ...curtainParams, rate: 0 },
  });
  fx.shape(curtainWallShadow, {
    name: 'curtainShadows',
    at: OPEN,
    pos: [0, 0],
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: 0,
    p: curtainParams,
    close: shapeClose,
  });

  // Helper matching the shader's parted curtain edge geometry so ribbons stay locked to the breathing silhouette.
  const kFreq = folds * Math.PI;
  const drapeCoords = (
    yUv: number,
    side: -1 | 1,
    u: number,
    standing: boolean,
  ): { innerX: number; outerX: number; persp: number; slantShift: number; swayShift: number; breath: number; ripple: number } => {
    const ph = standing ? u * TAU * breathCycles + basePhase * TAU : basePhase * TAU;
    const breath = 0.5 - 0.5 * Math.cos(ph);
    const yNorm = Math.max(0, Math.min(1, (0.84 - yUv) / 1.66));
    const belly = Math.sin(yNorm * 2.85) * (0.25 + 0.75 * yNorm);
    const ripple = Math.sin(yNorm * 4.2 - ph);
    const swayWave = Math.sin(yNorm * 3.1 + ph);
    const persp = Math.max(0.55, 1 - 0.09 * yUv);
    const slantShift = slant * (0.32 * yUv + 0.1);
    const swayShift = 0.055 * swellC * belly * ripple;
    const asym = 0.03 * side * Math.sin(ph + 0.9) * swellC;
    const archCurve = Math.sin(Math.min(1, yNorm * 1.12) * 2.55) * (0.55 + 0.45 * yNorm);
    const baseGap = 0.05 + (0.31 + 0.08 * sheer) * archCurve;
    const inhaleClose = (0.17 + 0.09 * belly) * swellC * breath;
    const innerGap = Math.max(0.035, baseGap - inhaleClose + 0.025 * swayWave * swellC * side + asym);
    const outerEdge = 0.8 + 0.055 * yNorm + (0.085 * belly * breath + 0.035 * swayWave) * swellC;
    return {
      innerX: side * innerGap * persp + slantShift + swayShift,
      outerX: side * outerEdge * persp + slantShift + swayShift,
      persp,
      slantShift,
      swayShift,
      breath,
      ripple,
    };
  };

  // ---- 3. Synchronized backlit inner-parting & fold-rim ribbons (`foldRims`): trace the glowing sheer curtain edges.
  const rimBaseW = (flat ? 0.058 : 0.088) * (0.58 + 0.52 * sheer) * Math.min(1.25, 0.8 + 0.2 * swell);
  const rimColor: Role | readonly Role[] = flat
    ? 'accent'
    : ['primary', 'accent', hotFor('foldRims', 'accent')];

  for (const side of [-1, 1] as const) {
    for (const frac of [0, 0.48] as const) {
      const isInner = frac === 0;
      const wScale = isInner ? 1 : 0.72;
      const rimPath = (standing: boolean) => (s: number, u: number): Vec2 => {
        const uScale = standing ? 1 : openGrow(u);
        const yUv = lerp(-0.72, 0.68, s);
        const c = drapeCoords(yUv, side, u, standing);
        const xUv = lerp(c.innerX, c.outerX, frac);
        return [xUv * halfW * uScale, yUv * halfH * uScale];
      };

      const rimWidth = (standing: boolean) => (u: number): number => {
        if (!standing && u >= 1) return 0;
        const ph = standing ? u * TAU * breathCycles + basePhase * TAU : basePhase * TAU;
        const breath = 0.5 - 0.5 * Math.cos(ph);
        // Backlit edge brightens slightly as the curtain parts on exhale and narrows gently on inhale.
        const pulseW = 1 - 0.25 * breath * Math.min(swellC, 1.4) * 0.6;
        const w = rimBaseW * wScale * pulseW * (standing ? 1 : ease.in(u));
        return flat && w < rimBaseW * 0.25 ? 0 : w;
      };

      fx.ribbon({
        name: 'foldRims',
        loop: false,
        dur: OPEN,
        path: rimPath(false),
        width: rimWidth(false),
        taper: (s) => Math.sin(s * Math.PI),
        color: rimColor,
        alpha: flat ? 1 : (u) => (u < 1 ? (0.55 + 0.35 * sheer) * ease.out(u) : 0),
        glow: soft ? (isInner ? 0.68 : 0.42) * (0.55 + 0.45 * sheer) : 0,
        segments: 18,
      });
      fx.ribbon({
        name: 'foldRims',
        at: OPEN,
        path: rimPath(true),
        width: rimWidth(true),
        taper: (s) => Math.sin(s * Math.PI),
        color: rimColor,
        alpha: flat ? 1 : 0.55 + 0.35 * sheer,
        glow: soft ? (isInner ? 0.68 : 0.42) * (0.55 + 0.45 * sheer) : 0,
        segments: 18,
        close: ribbonClose,
      });
    }
  }

  // ---- 4. Top rod header shadow & scalloped breathing bottom hems (`hemShadow`): anchors the hanging curtain silhouette.
  const hemW = (flat ? 0.064 : 0.086) * (0.75 + 0.25 * Math.min(swellC, 1.6));
  const hemColor: Role | readonly Role[] = flat ? 'secondary' : ['secondary', 'primary', 'accent'];

  // Top curtain rod shadow across the full width.
  const topPath = (standing: boolean) => (s: number, u: number): Vec2 => {
    const uScale = standing ? 1 : openGrow(u);
    const yUv = 0.84;
    const leftC = drapeCoords(yUv, -1, u, standing);
    const rightC = drapeCoords(yUv, 1, u, standing);
    const xUv = lerp(leftC.outerX, rightC.outerX, s);
    return [xUv * halfW * uScale, yUv * halfH * uScale];
  };
  fx.ribbon({
    name: 'hemShadow',
    loop: false,
    dur: OPEN,
    path: topPath(false),
    width: (u) => (u < 1 ? hemW * 1.15 * ease.in(u) : 0),
    taper: (s) => Math.pow(Math.sin(s * Math.PI), 0.3),
    color: hemColor,
    alpha: flat ? 1 : (u) => (u < 1 ? 0.8 * ease.out(u) : 0),
    glow: soft ? 0.18 : 0,
    segments: 16,
  });
  fx.ribbon({
    name: 'hemShadow',
    at: OPEN,
    path: topPath(true),
    width: hemW * 1.15,
    taper: (s) => Math.pow(Math.sin(s * Math.PI), 0.3),
    color: hemColor,
    alpha: flat ? 1 : 0.8,
    glow: soft ? 0.18 : 0,
    segments: 16,
    close: ribbonClose,
  });

  // Left and right scalloped breathing bottom hems.
  for (const side of [-1, 1] as const) {
    const botPath = (standing: boolean) => (s: number, u: number): Vec2 => {
      const ph = standing ? u * TAU * breathCycles + basePhase * TAU : basePhase * TAU;
      const uScale = standing ? 1 : openGrow(u);
      const c = drapeCoords(-0.74, side, u, standing);
      const panelT = s;
      const xUv = lerp(c.innerX, c.outerX, panelT);
      const foldArg = panelT * kFreq * 0.95 + 0.35 * Math.sin(0.95 * 3.5 + ph) * swellC * 0.5 + side * 0.4;
      const pleat = 0.5 + 0.5 * Math.cos(foldArg);
      const yUv = -0.8 + 0.068 * pleat + (0.095 * c.breath * (0.4 + 0.6 * pleat) + 0.028 * c.ripple) * swellC;
      return [xUv * halfW * uScale, yUv * halfH * uScale];
    };

    fx.ribbon({
      name: 'hemShadow',
      loop: false,
      dur: OPEN,
      path: botPath(false),
      width: (u) => (u < 1 ? hemW * ease.in(u) : 0),
      taper: (s) => Math.pow(Math.sin(s * Math.PI), 0.35),
      color: hemColor,
      alpha: flat ? 1 : (u) => (u < 1 ? 0.76 * ease.out(u) : 0),
      glow: soft ? 0.22 : 0,
      segments: 14,
    });
    fx.ribbon({
      name: 'hemShadow',
      at: OPEN,
      path: botPath(true),
      width: hemW,
      taper: (s) => Math.pow(Math.sin(s * Math.PI), 0.35),
      color: hemColor,
      alpha: flat ? 1 : 0.76,
      glow: soft ? 0.22 : 0,
      segments: 14,
      close: ribbonClose,
    });
  }

  // ---- 5. Drifting wall dust motes (`wallDust`): catching the central window light, settling gently under gravity.
  // Longest life is 1.5 s (exact divisor of PERIOD = 3 s) so the particle stream loops seamlessly.
  if (dust >= 1) {
    const dustHot = hotFor('wallDust', 'accent');
    const moteColor: Role | readonly Role[] = flat ? 'accent' : [dustHot, 'primary', 'secondary'];
    const moteSize: readonly [number, number] = pixel ? [0.052, 0.074] : flat ? [0.056, 0.088] : [0.064, 0.108];
    const sizeOver = flat
      ? keys([0, 0.55], [0.22, 1], [0.72, 0.84], [0.80, 0.62], [0.805, 0])
      : keys([0, 0.25], [0.24, 1], [0.78, 0.85], [1, 0.16]);
    const alphaOver = flat ? fade(0, 0) : fade(0.2, 0.35);
    const spriteClose = { size: keys([0, 1], [0.26, 0]) };

    fx.sprites({
      name: 'wallDust',
      sprite: 'mote',
      rate: dust * n,
      life: [0.75, 1.5],
      from: { shape: 'box', w: halfW * 0.95, h: halfH * 1.15, at: [slant * 0.12 * halfW, 0.08 * halfH] },
      dir: Math.PI / 2 - slant * 0.45,
      spread: 1.4,
      speed: calm ? [0.18, 0.38] : [0.38, 0.82],
      drag: 1.35,
      gravity: 0.65,
      size: moteSize,
      sizeOver,
      alphaOver,
      wobble: calm ? undefined : { amp: 0.048 * Math.min(swellC, 1.4), freq: 1.2 },
      color: moteColor,
      glow: soft ? 0.72 : 0,
      close: spriteClose,
    });

    // Brief calm breath-out dispersal on stop(), finishing cleanly well before the 0.6 s release ends.
    fx.sprites({
      name: 'wallDust',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(3, Math.round(dust * 0.4)) * n,
      emit: 0.08,
      life: [0.16, 0.24],
      from: { shape: 'box', w: halfW * 0.85, h: halfH * 1.0, at: [slant * 0.12 * halfW, 0] },
      dir: Math.PI / 2,
      spread: 1.8,
      speed: calm ? [0.2, 0.45] : [0.42, 0.88],
      drag: 1.5,
      gravity: 0.75,
      size: moteSize,
      sizeOver: flat ? keys([0, 0.65], [0.24, 1], [0.7, 0.62], [0.705, 0]) : keys([0, 0.4], [0.22, 1], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.4),
      color: moteColor,
      glow: soft ? 0.7 : 0,
    });
  }

  // ---- 6. Soft draft unfold, quiet curtain breeze loop, and settle sigh sounds.
  fx.sound('whoosh', { loop: false, at: 0, volume: 0.34, pitch: 0.66 });
  fx.sound('rain', { loop: true, volume: 0.18, pitch: 0.48 });
  fx.sound('sweep', { when: 'stop', volume: 0.32, pitch: 0.62 });
}

export default defineEffect({
  id: 'shadow.curtain-wall-shadows',
  title: 'Breathing Curtain Wall Shadows',
  category: 'shadow',
  kind: 'shadow',
  objects: [],
  use: 'Slanted window-pane light and parted pleated curtain shadows projected onto a wall slowly inhale inward, billow and recede like breathing lungs with drifting dust; place on a wall and stop it when the draft settles.',
  find: {
    en: [
      'breathing curtain wall shadows',
      'breathing curtain shadows',
      'curtain wall shadows',
      'curtain shadows on wall',
      'billowing curtain shadow',
      'swaying drape shadow',
      'window curtain shadow',
      'haunted curtain shadow',
      'breathing wall shadows',
      'moonlight curtain shadows',
    ],
    zh: ['呼吸窗帘墙影', '窗帘墙面阴影', '晃动的窗帘影子', '呼吸阴影墙', '月光窗帘投影', '飘动帷幕影子'],
  },
  events: ['ambient.dust', 'debuff.curse'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.35,
  extent: 2.1,
  // At width 4.8, height 4.4, swell 1.8, slant 0.65 and dust 24 together, all drawn layers stay inside 3.6 units.
  extentMax: 3.6,
  elemental: true,
  params: {
    width: {
      default: 3.4,
      min: 1.8,
      max: 4.8,
      about: 'Width of the curtained window shadow field cast across the wall, in units.',
    },
    height: {
      default: 3.2,
      min: 1.8,
      max: 4.4,
      about: 'Height of the hanging curtain shadows from top rod to scalloped hem, in units.',
    },
    folds: {
      default: 5,
      min: 3,
      max: 9,
      about: 'Number of pleated vertical curtain folds casting breathing shadow bands across the wall.',
    },
    swell: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'How deeply the curtain shadows billow inward, expand and lift with each breath.',
    },
    breathRate: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Breathing inhale-exhale cycles per 3 s loop; rounded to a whole number for seamless looping.',
    },
    slant: {
      default: 0.28,
      min: -0.65,
      max: 0.65,
      about: 'Sideways cast angle of the wall shadows, from leaning left (-0.65) to leaning right (0.65).',
    },
    sheer: {
      default: 0.65,
      min: 0.2,
      max: 1.0,
      about: 'How much window light bleeds through the window panes and sheer curtain edges.',
    },
    dust: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Dust motes drifting through the breathing window light each second; 0 for none.',
    },
  },
  variants: {
    moonlit: {
      about: 'Cold silver-blue moonlight casting slow, heavy bedroom curtain shadows across a quiet wall.',
      colors: ['#7da4e8', '#22335c', '#dcebff'],
      speed: 0.65,
      params: { folds: 4, swell: 1.25, breathRate: 1, sheer: 0.45, slant: 0.45 },
    },
    streetlight: {
      about: 'Warm amber streetlamp light slanting sharply through wide sheer drapes with heavy drifting dust.',
      colors: ['#f0a442', '#6b3412', '#ffe5a8'],
      params: { folds: 7, slant: -0.55, sheer: 0.88, dust: 22, width: 4.2 },
    },
    nightmare: {
      about: 'Deep crimson-shadowed drapes breathing rapidly and billowing wildly across a tight wall.',
      colors: ['#d93654', '#4a0d1c', '#ff9aa8'],
      speed: 1.25,
      params: { folds: 6, swell: 1.7, breathRate: 3, sheer: 0.3, slant: 0.15 },
    },
    hospital: {
      about: 'Pale sterile-teal ward curtains drifting calmly with high sheer light and no drifting dust.',
      colors: ['#5cd4c4', '#1a5757', '#d2fff7'],
      params: { folds: 8, swell: 0.55, sheer: 0.9, dust: 0, height: 3.9 },
      parts: { wallDust: { off: true } },
    },
    sepia: {
      about: 'Warm attic twilight casting tall narrow curtain shadows with the top and bottom hem borders hidden.',
      colors: ['#c78d56', '#4f3018', '#f5dec2'],
      params: { width: 2.6, height: 4.1, folds: 3, swell: 1.4, slant: -0.35 },
      parts: { hemShadow: { off: true } },
    },
    heavyDrape: {
      about: 'Broad folds of burgundy cloth sway slowly in a steady draft.',
      colors: ['#ba3653', '#601732', '#ee7973'],
      speed: 0.86,
      glow: 0,
      params: { width: 3.8, height: 4.2, folds: 4, swell: 1.55, breathRate: 1, slant: -0.08, sheer: 0.2, dust: 0 },
      parts: { windowSpill: { off: true }, foldRims: { off: true }, wallDust: { off: true } },
    },
    goldFlash: {
      about: 'Gold light flashes between dark curtain shadows as the folds snap shut and part again.',
      colors: ['#ffbd17', '#371904', '#fff08a'],
      speed: 2.2,
      glow: 1.25,
      params: { folds: 5, swell: 1.8, breathRate: 3, slant: 0.08, sheer: 0.65, dust: 0 },
      parts: {
        curtainShadows: { colors: ['#572b06', '#190e09', '#b56a09'] },
        windowSpill: { colors: ['#ffcb19', '#ffb400', '#fff184'] },
      },
    },
    longSway: {
      about: 'A tall, slender pleated curtain ripples and sways in a slow rolling wave.',
      colors: ['#a4b4eb', '#3b4680', '#e4e9ff'],
      speed: 0.52,
      glow: 0.7,
      params: { width: 2.8, height: 4.4, folds: 7, swell: 1.45, breathRate: 1, slant: 0.08, sheer: 0.32, dust: 0 },
      parts: { windowSpill: { off: true }, hemShadow: { off: true }, wallDust: { off: true } },
    },
    silverSheen: {
      about: 'A broad patch of silver moonlight falls across the wall through a slanted window.',
      colors: ['#8aa8d5', '#526484', '#edf5ff'],
      speed: 0.48,
      glow: 1.2,
      params: { width: 4, height: 2.8, folds: 3, swell: 0.42, breathRate: 1, slant: 0.58, sheer: 0.66, dust: 0 },
      parts: {
        curtainShadows: { off: true },
        foldRims: { size: 0.48, colors: ['#627fa8', '#9fbadd', '#ceddf5'] },
        hemShadow: { size: 0.5, colors: ['#526484', '#7794b9', '#b7cbe5'] },
        wallDust: { off: true },
      },
    },
    overhangSlivers: {
      about: 'Narrow slivers of shade fall across the wall beneath a long overhang shadow.',
      colors: ['#506077', '#354259', '#728295'],
      speed: 0.45,
      glow: 0,
      params: { width: 4.2, height: 1.8, folds: 3, swell: 0.3, breathRate: 1, slant: 0.58, sheer: 0.32, dust: 0 },
      parts: {
        windowSpill: { off: true },
        curtainShadows: { off: true },
        foldRims: { size: 2.4, colors: ['#354259', '#42516a', '#506077'] },
        hemShadow: { size: 1.8 },
        wallDust: { off: true },
      },
    },
    driftingFlakes: {
      about: 'Cold pale curtain shadows breathe slowly while snow-like flakes drift through the window light.',
      colors: ['#a9c6e0', '#2c3d52', '#f3faff'],
      speed: 0.8,
      glow: 1.1,
      params: { width: 3.8, height: 3.4, folds: 5, swell: 1.15, breathRate: 1, slant: 0.24, sheer: 0.62, dust: 21 },
      parts: {
        wallDust: { size: 1.35, colors: ['#f5fbff', '#b8d3e8', '#55718c'] },
      },
    },
    coattails: {
      about: 'Swinging split coat-tail shadows flick apart and cross on the wall with each quick stride.',
      colors: ['#5c4d78', '#211a30', '#d9b682'],
      speed: 1.35,
      glow: 0.35,
      params: { width: 2.8, height: 2.7, folds: 3, swell: 1.8, breathRate: 2, slant: 0.16, sheer: 0.26, dust: 0 },
      parts: {
        windowSpill: { off: true },
        wallDust: { off: true },
        hemShadow: { size: 2.1, colors: ['#211a30', '#5c4d78', '#d9b682'] },
        foldRims: { size: 0.6 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
