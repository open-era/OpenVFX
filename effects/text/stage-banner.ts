import { bump, clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { stageBand, stageEmblems, stageRails, stageSheen } from '../../shapes/banner.ts';

type Param = 'bandHeight' | 'hold' | 'width' | 'railWidth' | 'skew' | 'chevrons' | 'overshoot' | 'sparks';

const DURATION = 1.75;
// Reserve trailing stillness past one 12 fps step (0.083 s) so the final held drawing is cleanly empty in every theme.
const MAX_SPAN = DURATION - 0.12;
const SLIDE_IN = 0.2;
const SLIDE_OUT = 0.22;
// Vertical and horizontal padding inside each shape quad so neon halos fade cleanly to zero before reaching the border.
const BAND_PAD = 0.24;
const BAND_XPAD = 0.22;
const RAIL_PAD = 0.44;
const RAIL_XPAD = 0.55;
// The banner is an upright plate in space: its painted layers stand on parallel planes at different depths, so the
// halo, chevrons, gloss sweep and bright rails slide past each other as the camera turns in the floor view.
// Flat 2D hosts ignore z and facing, keeping the original planar drawing.
const FACE_Z = -0.03;
const EMBLEM_Z = 0.02;
const SHEEN_Z = 0.085;
const RAIL_Z = 0.05;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Pick whichever of core or primary has stronger luminance contrast against the banner backing. */
function titleRole(fx: Fx<Param>, recolouredBand: boolean): Role {
  // A colour supplied for the title must keep the same role as the theme backing changes.
  if (fx.recoloured('title')) return 'primary';
  const bandLum = recolouredBand ? lum(fx.look.rgb.secondary) * 0.55 : lum(fx.look.rgb.dark);
  const dc = Math.abs(lum(fx.look.rgb.core) - bandLum);
  const dp = Math.abs(lum(fx.look.rgb.primary) - bandLum);
  return dc >= dp ? 'core' : 'primary';
}

/**
 * Shared builder for normal and reduced-motion plays.
 * Normal: band wipes in from the left (0.2 s), title whips in from the right on top of it with a slight overshoot,
 * bright edge rails and world-anchored flanking chevrons lock in with a diagonal sheen and rail sparks, holds, then
 * title slides out left and band wipes out right.
 * Reduced: opens and closes calmly in place by height with centered text and no horizontal overshoot or flying sparks.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const W = fx.p.width;
  const H = fx.p.bandHeight;
  const halfH = H * 0.5;
  const bandQuadH = halfH / (1 - BAND_PAD);
  const railQuadH = halfH / (1 - RAIL_PAD);
  const skew = fx.p.skew;
  const chevrons = fx.p.chevrons > 0 ? Math.max(1, Math.round(fx.p.chevrons)) : 0;
  // Hard-edged themes draw slightly bolder rails; cap against band height so thick rails never crowd a slim band.
  const railWidth = Math.min(H * 0.15, fx.p.railWidth * (1 + (fx.look.chunk - 1) * 0.55));
  const overshoot = calm ? 0 : fx.p.overshoot;
  const sparkCount = calm ? 0 : fx.p.sparks * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const recolouredBand = fx.recoloured('band');
  const label = fx.label || 'STAGE 1';

  // Reserve the requested hold exactly. Only the slides shorten when a
  // long hold leaves less room for them before the last stepped frame.
  const holdDur = fx.p.hold;
  const timeScale = Math.min(1, (MAX_SPAN - holdDur) / (SLIDE_IN + SLIDE_OUT));
  const inDur = SLIDE_IN * timeScale;
  const outDur = SLIDE_OUT * timeScale;
  const bandDur = inDur + holdDur + outDur;
  const holdEnd = inDur + holdDur;

  const uIn = inDur / bandDur;
  const uOut = holdEnd / bandDur;

  // Logical visible band horizontal span [-W, +W] as it wipes in from the left and out to the right.
  const visibleEdges = (u: number): readonly [number, number] => {
    if (calm) return [-W, W];
    const rx = u < uIn ? lerp(-W, W, ease.outCubic(u / uIn)) : W;
    const lx = u > uOut ? lerp(-W, W, ease.inCubic((u - uOut) / (1 - uOut))) : -W;
    return [lx, rx];
  };

  const calmScaleY = (u: number): number => {
    if (u < uIn) return ease.outCubic(u / uIn);
    if (u > uOut) return 1 - ease.inCubic((u - uOut) / (1 - uOut));
    return 1;
  };

  const bandCenterX = (u: number): number => {
    const [lx, rx] = visibleEdges(u);
    return (lx + rx) * 0.5;
  };
  const bandFacePos = (z: number) => (u: number): readonly [number, number, number] => [bandCenterX(u), 0, z];

  const bandExtraX = halfH * (Math.abs(skew) + BAND_XPAD);
  const railExtraX = halfH * (Math.abs(skew) + RAIL_XPAD);
  const quadHalfW = (extra: number) => (u: number): number => {
    const [lx, rx] = visibleEdges(u);
    const vis = (rx - lx) * 0.5;
    return vis <= 0.002 ? 0 : vis + extra;
  };

  const bandSizeX = quadHalfW(bandExtraX);
  const railSizeX = quadHalfW(railExtraX);
  const bandSizeY = (u: number): number => (calm ? bandQuadH * calmScaleY(u) : bandQuadH);
  const railSizeY = (u: number): number => (calm ? railQuadH * calmScaleY(u) : railQuadH);

  // Subtle seed-varied stripe offset so repeated plays feel distinct while remaining crisp.
  const stripeSeed = fx.rand.range(-0.6, 0.6);
  const bandShift = (u: number): number => {
    if (calm) return stripeSeed;
    const inShift = u < uIn ? -W * (1 - ease.outCubic(u / uIn)) : 0;
    const outShift = u > uOut ? W * ease.inCubic((u - uOut) / (1 - uOut)) : 0;
    return stripeSeed + inShift + outShift;
  };

  // ---- 1. Wide banner band (dark role by default, deep secondary when recoloured)
  fx.shape(stageBand, {
    name: 'band', dur: bandDur, pos: bandFacePos(FACE_Z), facing: 'upright', size: [bandSizeX, bandSizeY],
    color: 'secondary', color2: recolouredBand ? 'primary' : 'dark', color3: 'accent', glow: soft ? 0.15 : 0,
    p: { skew, pad: BAND_PAD, xPad: BAND_XPAD, shift: bandShift, recolour: recolouredBand ? 1 : 0, cx: bandCenterX, fullW: W },
  });

  // ---- 2. Flanking accent chevron emblems anchored in world space (clipped to the wiping band)
  if (chevrons > 0) {
    const embReveal = (u: number): number => {
      if (u < uIn * 0.35) return 0;
      if (u < uIn * 1.1) return ease.outCubic(clamp01((u - uIn * 0.35) / (uIn * 0.75)));
      if (u > uOut) return 1 - ease.inCubic(clamp01((u - uOut) / ((1 - uOut) * 0.85)));
      return 1;
    };
    const embPulse = (u: number): number => {
      const p0 = uIn * 0.85;
      const p1 = Math.min(uOut, uIn + 0.18 / bandDur);
      if (u <= p0 || u >= p1) return 0;
      return bump(0.35)((u - p0) / Math.max(1e-4, p1 - p0));
    };
    fx.shape(stageEmblems, {
      name: 'emblems', dur: bandDur, pos: bandFacePos(EMBLEM_Z), facing: 'upright', size: [bandSizeX, bandSizeY],
      color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.55 : 0,
      p: { skew, pad: BAND_PAD, xPad: BAND_XPAD, count: chevrons, reveal: embReveal, pulse: calm ? 0 : embPulse, cx: bandCenterX, fullW: W },
    });
  }

  // ---- 3. Diagonal metallic sheen sweeping across the band right as the title locks in
  if (!calm) {
    const sheenAt = inDur * 1.05;
    const sheenDur = Math.min(0.34, Math.max(0.18, holdDur * 0.55));
    const sheenShift = fx.rand.range(-0.08, 0.08);
    fx.shape(stageSheen, {
      name: 'sheen', at: sheenAt, dur: sheenDur, pos: [0, 0, SHEEN_Z], facing: 'upright', size: [W + bandExtraX, bandQuadH],
      color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.9 : 0,
      p: {
        skew, pad: BAND_PAD, xPad: BAND_XPAD,
        pos: (u) => lerp(-1.25, 1.25, ease.inOut(u)) + sheenShift,
        width: (u) => H * 0.34 * bump(0.5)(u),
      },
    });
  }

  // ---- 4. Thin bright lines along the band's top and bottom edges
  const glintPos = (u: number): number => {
    const g0 = uIn * 0.6;
    const g1 = Math.min(uOut, uIn + 0.55 / bandDur);
    if (u <= g0 || u >= g1) return -2.2;
    return lerp(-1.35, 1.35, ease.outCubic((u - g0) / Math.max(1e-4, g1 - g0)));
  };
  fx.shape(stageRails, {
    name: 'rails', dur: bandDur, pos: bandFacePos(RAIL_Z), facing: 'upright', size: [railSizeX, railSizeY],
    color: fx.recoloured('rails') ? 'accent' : 'primary',
    color2: fx.recoloured('rails') ? 'primary' : 'core', color3: 'accent', glow: soft ? 0.9 : 0.05,
    p: { skew, pad: RAIL_PAD, xPad: RAIL_XPAD, thick: railWidth, glint: glintPos, glintOn: calm ? 0 : 1, cx: bandCenterX, fullW: W },
  });

  // ---- 5. Stage title text: slides in from the right on top of the band with overshoot, holds, then slides out left
  const textInAt = calm ? inDur * 0.25 : inDur * 0.42;
  const textOutEnd = Math.min(bandDur - 0.06, holdEnd + outDur * 0.56);
  const textDur = Math.max(0.24, textOutEnd - textInAt);
  const textInLen = Math.min(textDur * 0.4, inDur * 1.15);
  const textOutLen = Math.min(textDur * 0.32, outDur * 0.65);
  const tuIn = textInLen / textDur;
  const tuOut = 1 - textOutLen / textDur;

  // Keep a long or full-width title between the innermost chevrons, even on a narrow banner.
  let advance = 0;
  for (const glyph of label) {
    advance += /[MW@%]|[^ -~]/.test(glyph) ? 1.2 : /[0-9Iil .!]/.test(glyph) ? 0.66 : 0.8;
  }
  const stroke = 2 * fx.look.theme.font.outline;
  const tilt = skew > 0.02 ? 0.24 + skew * 0.5 : 0;
  const margin = halfH * (0.66 + tilt * 0.52 + Math.max(0, chevrons - 1) * 0.52);
  const clear = W - (chevrons ? Math.min(W * 0.43, margin) : halfH * (skew + 0.22));
  const fit = (2 * clear * (1.7 + stroke)) / Math.max(1, advance + stroke);
  const baseTextSize = Math.min(H * 0.8, W * 0.48, fit);
  const startX = W * 0.62;
  const exitX = -W * 0.66;

  const textPos = (u: number): readonly [number, number] => {
    if (calm) return [0, 0];
    if (u < tuIn) {
      const t = u / tuIn;
      const base = startX * (1 - ease.outCubic(t));
      const over = -overshoot * Math.sin(Math.PI * t) * Math.sin(Math.PI * Math.min(1, t * 1.15));
      return [base + over, 0];
    }
    if (u > tuOut) {
      const t = (u - tuOut) / Math.max(1e-4, 1 - tuOut);
      return [exitX * ease.inCubic(t), 0];
    }
    return [0, 0];
  };

  // Snap text in and out swiftly by size so toon and pixel themes show no ghosts, checkers, or stray shrinking specks.
  const textSize = (u: number): number => {
    if (u < 0.04) return baseTextSize * ease.outCubic(u / 0.04);
    if (u > 0.96) return baseTextSize * (1 - ease.inCubic((u - 0.96) / 0.04));
    if (!calm && u < tuIn) {
      const t = u / tuIn;
      return baseTextSize * (1 + 0.06 * Math.sin(Math.PI * t));
    }
    return baseTextSize;
  };

  fx.text({
    name: 'title', text: label, at: textInAt, dur: textDur,
    pos: textPos, size: textSize, color: titleRole(fx, recolouredBand),
  });

  // ---- 6. Kinetic speed sparks racing strictly along the top and bottom rails (keeping center text unobstructed)
  if (sparkCount > 0) {
    const topCount = Math.max(1, Math.round(sparkCount * 0.35));
    const botCount = Math.max(1, Math.round(sparkCount * 0.35));
    const exitHalf = Math.max(1, Math.round((sparkCount - topCount - botCount) * 0.5));
    const sparkSizeOver = keys([0, 0.45], [0.18, 1], [0.7, 0.75], [1, 0]);
    const sparkAlpha = fade(0.04, 0.16);
    fx.sprites({
      name: 'sparks', at: inDur * 0.6, sprite: 'spark', count: topCount, emit: 0.14,
      life: [0.16, 0.3], from: { shape: 'line', from: [-W * 0.85, halfH], to: [W * 0.68, halfH] },
      dir: 0, spread: 0.16, speed: [2.0, 4.2], drag: 6.5,
      size: [0.055, 0.088], aspect: [2.4, 4.2], sizeOver: sparkSizeOver,
      alphaOver: sparkAlpha, depthOffset: (p) => 0.05 + p.r[3] * 0.22 * p.u, color: ['core', 'accent', 'primary'], glow: 0.95,
    });
    fx.sprites({
      name: 'sparks', at: inDur * 0.65, sprite: 'spark', count: botCount, emit: 0.14,
      life: [0.16, 0.3], from: { shape: 'line', from: [-W * 0.68, -halfH], to: [W * 0.85, -halfH] },
      dir: Math.PI, spread: 0.16, speed: [2.0, 4.2], drag: 6.5,
      size: [0.055, 0.088], aspect: [2.4, 4.2], sizeOver: sparkSizeOver,
      alphaOver: sparkAlpha, depthOffset: (p) => 0.05 + p.r[3] * 0.22 * p.u, color: ['core', 'primary', 'accent'], glow: 0.95,
    });
    const exitLife = Math.min(0.18, Math.max(0.09, MAX_SPAN - holdEnd - 0.02));
    fx.sprites({
      name: 'sparks', at: Math.max(inDur, holdEnd - 0.02), sprite: 'spark', count: exitHalf, emit: 0.06,
      life: [exitLife * 0.6, exitLife], from: { shape: 'line', from: [-W * 0.6, halfH], to: [W * 0.65, halfH] },
      dir: Math.PI, spread: 0.16, speed: [2.0, 4.2], drag: 7,
      size: [0.05, 0.082], aspect: [2.2, 3.8], sizeOver: sparkSizeOver,
      alphaOver: sparkAlpha, depthOffset: (p) => 0.05 + p.r[3] * 0.22 * p.u, color: ['core', 'accent', 'primary'], glow: 0.95,
    });
    fx.sprites({
      name: 'sparks', at: Math.max(inDur, holdEnd - 0.02), sprite: 'spark', count: exitHalf, emit: 0.06,
      life: [exitLife * 0.6, exitLife], from: { shape: 'line', from: [-W * 0.6, -halfH], to: [W * 0.65, -halfH] },
      dir: Math.PI, spread: 0.16, speed: [2.0, 4.2], drag: 7,
      size: [0.05, 0.082], aspect: [2.2, 3.8], sizeOver: sparkSizeOver,
      alphaOver: sparkAlpha, depthOffset: (p) => 0.05 + p.r[3] * 0.22 * p.u, color: ['core', 'primary', 'accent'], glow: 0.95,
    });
  }

  // ---- 7. Ambient accent light for hosts with lighting
  fx.light({
    name: 'light', dur: bandDur, color: 'primary',
    intensity: (u) => {
      const env = u < uIn ? ease.outCubic(u / uIn) : u > uOut ? 1 - ease.inCubic((u - uOut) / (1 - uOut)) : 1;
      const peak = !calm && u > uIn * 0.7 && u < uIn * 2.1 ? 0.55 * bump(0.35)((u - uIn * 0.7) / (uIn * 1.4)) : 0;
      return (0.7 + peak) * env * Math.sqrt(fx.intensity);
    },
    radius: W * 1.35 + 1.5,
  });

  // ---- 8. Feel & sounds (identical sounds in reduced motion; camera feel stripped automatically in reduced motion)
  fx.feel({ at: inDur * 0.85, zoom: 0.025, shake: 0.05 });
  fx.sound('whoosh', { at: 0, pitch: 1.15, volume: 0.65 });
  fx.sound('sparkle', { at: inDur * 0.85, pitch: 1.05, volume: 0.55 });
  fx.sound('sweep', { at: holdEnd, pitch: 1.25, volume: 0.45 });
}

export default defineEffect({
  id: 'text.stage-banner',
  title: 'Stage title',
  category: 'text',
  use: 'Announces a new level, stage or round across the centre of the screen: a dark banner band with bright edge rails slides in from the left while the title slides in from the right, holds, and sweeps back out.',
  find: {
    en: ['stage banner', 'stage title', 'level banner', 'round banner', 'stage start', 'level intro', 'world title', 'wave banner', 'title band'],
    zh: ['关卡横幅', '关卡标题', '回合提示', '阶段横幅', '开场标题', '新关卡'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 4.2,
  extentMax: 5.8,
  needs: ['text'],
  params: {
    bandHeight: { default: 1.45, min: 0.9, max: 2.3, about: 'Height of the banner band in units; 1.45 frames a bold stage title cleanly.' },
    hold: { default: 1.2, min: 0.35, max: 1.32, about: 'Seconds the banner holds at full width before sliding out.' },
    width: { default: 3.6, min: 2.2, max: 4.5, about: 'Half-width of the banner band in units.' },
    railWidth: { default: 0.09, min: 0.035, max: 0.18, about: 'Thickness of the bright lines along the top and bottom edges of the band, in units.' },
    skew: { default: 0.28, min: 0, max: 0.65, about: 'Diagonal slant of the banner ends and flank chevrons: 0 is straight vertical, 0.65 a sharp arcade slant.' },
    chevrons: { default: 2, min: 0, max: 4, about: 'Accent chevron bars framing each end of the banner; 0 leaves out the flanking emblems. Rounded to a whole number.' },
    overshoot: { default: 0.22, min: 0, max: 0.55, about: 'How far the title overshoots past centre in units when sliding in from the right; 0 settles smoothly without overshoot.' },
    sparks: { default: 16, min: 0, max: 36, about: 'Speed sparks streaming along the banner rails on entry and exit; 0 for none.' },
  },
  variants: {
    arcade: {
      about: 'A punchy electric-gold arcade stage banner with steep slant, triple flank chevrons and lively edge sparks.',
      colors: ['#ffd53d', '#1c2b6b', '#ff3b7f'],
      params: { skew: 0.52, chevrons: 3, overshoot: 0.42, sparks: 28, railWidth: 0.13 },
    },
    boss: {
      about: 'A heavy crimson warning banner: taller, slower, with thick glowing rails and deep dark backing.',
      colors: ['#ff2e4c', '#4a0b18', '#ff9e2c'],
      speed: 0.78,
      params: { bandHeight: 2.0, width: 4.2, railWidth: 0.16, skew: 0.12, chevrons: 3 },
    },
    minimal: {
      about: 'A sleek understated stage bar with slim height, squared ends, no flanking chevrons and no sparks.',
      params: { bandHeight: 0.95, skew: 0, chevrons: 0, sparks: 0, overshoot: 0.08, railWidth: 0.05 },
      parts: { sheen: { off: true } },
    },
    victory: {
      about: 'A bright emerald stage-clear banner with crisp rails, wide sweep and celebratory sparks.',
      colors: ['#36f58c', '#0e4a38', '#ffe45e'],
      params: { bandHeight: 1.6, chevrons: 2, sparks: 32, railWidth: 0.12 },
    },
    quick: {
      about: 'A rapid round-transition banner at nearly twice the speed with a brief hold and compact width.',
      speed: 1.65,
      params: { hold: 0.55, width: 2.8, bandHeight: 1.05, overshoot: 0.35 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
