import { clamp01, defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cipherLockRing, decryptionSpool, vellumSigilHelix } from '../../shapes/tech-decryption-ribbon-unwind.ts';

type Params =
  | 'twistTurns'
  | 'ribbonWidth'
  | 'glyphDensity'
  | 'spoolHeight'
  | 'coilRadius'
  | 'tightenRate'
  | 'tailReach'
  | 'cipherMotes';

const DURATION = 2.0;

/** Both standard and reduced-motion versions share one builder so timing and parts never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const turns = fx.p.twistTurns;
  const ribWidth = fx.p.ribbonWidth;
  const glyphs = fx.p.glyphDensity;
  const spoolH = fx.p.spoolHeight;
  const coilR = fx.p.coilRadius;
  const rate = fx.p.tightenRate;
  const tailReach = fx.p.tailReach;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Quad dimensions holding the spool and loose-to-tight helix with room for bloom
  const quadW = Math.max(coilR * 1.18, 0.9);
  const quadH = spoolH * 1.18;
  const halfH = 0.76;
  const shaftR = clamp01(0.32 * (coilR / quadW));
  const capR = clamp01(0.62 * (coilR / quadW));
  const looseR = clamp01(0.84 * (coilR / quadW));
  const tightR = Math.min(looseR - 0.08, shaftR + 0.14);

  // Tightening & merging curves over the 1.82 s active window
  const bodyAt = 0.05;
  const activeDur = 1.82;
  const tighten = (u: number): number => ease.inOut(clamp01((u - 0.12) / (0.64 / Math.max(0.5, Math.min(1.5, rate)))));
  const mergeCurve = (u: number): number => ease.smooth(clamp01((u - 0.42) / 0.34));
  const spinCurve = (u: number): number => (calm ? 0.15 * u : (1.1 + 0.95 * rate) * ease.inOut(clamp01((u - 0.06) / 0.76)));

  const shrinkCurve = flat
    ? calm
      ? keys([0, 0.52], [0.1, 1], [0.8, 1], [0.92, 0])
      : keys([0, 0.42], [0.1, 1.05], [0.18, 1], [0.8, 1], [0.92, 0])
    : calm
      ? keys([0, 0.9], [0.12, 1], [0.82, 1], [0.96, 0.74])
      : keys([0, 0.62], [0.1, 1.06], [0.18, 1], [0.82, 1], [0.96, 0.7]);

  const bodyAlpha = flat ? 1 : keys([0, 0], [0.08, 1], [0.82, 0.96], [0.95, 0]);
  const helixRadius = (u: number): number => lerp(looseR, tightR, tighten(u));
  const helixTurns = (u: number): number => turns + (calm ? 0.25 : 0.75 * rate) * tighten(u);

  const helixCommon = {
    turns: helixTurns,
    radius: helixRadius,
    halfH: halfH * 0.88,
    width: ribWidth,
    glyphs,
    spin: spinCurve,
    merge: mergeCurve,
    shrink: shrinkCurve,
  };

  // ---- Rear pass of the sigil helix (wrapping behind the spool cylinder)
  fx.shape(vellumSigilHelix, {
    name: 'sigilHelix',
    at: bodyAt,
    dur: activeDur,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.36,
    alpha: bodyAlpha,
    p: { ...helixCommon, pass: -1 },
  });

  // ---- Central turned spool standing between the back and front helix wraps
  fx.shape(decryptionSpool, {
    name: 'spoolCore',
    at: bodyAt,
    dur: activeDur,
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.42,
    alpha: bodyAlpha,
    p: {
      shaftR,
      capR,
      halfH,
      spin: spinCurve,
      shrink: shrinkCurve,
    },
  });

  // ---- Front pass of the sigil helix (wrapping across the front of the spool)
  fx.shape(vellumSigilHelix, {
    name: 'sigilHelix',
    at: bodyAt,
    dur: activeDur,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.72,
    alpha: bodyAlpha,
    p: { ...helixCommon, pass: 1 },
  });

  // ---- Loose unwinding vellum ribbon tail reeling smoothly onto the spinning spool
  if (tailReach > 0.01) {
    const tailDur = 1.44;
    const stripW = clamp01(ribWidth) * (spoolH / Math.max(turns, 2)) * 0.92;
    fx.ribbon({
      name: 'unwindTail',
      at: 0.06,
      dur: tailDur,
      path: (s, u) => {
        const t = tighten(u * (tailDur / activeDur));
        const rNow = lerp(looseR, tightR, t) * quadW;
        const reachNow = tailReach * (1 - 0.52 * t);
        const x = rNow * 0.72 + reachNow * (0.76 * s);
        const wave = calm ? 0.14 : 0.32 * Math.sin(s * Math.PI * 1.8 - u * TAU * (1.2 + 0.5 * rate));
        const y = -spoolH * 0.44 + s * spoolH * 0.76 + wave * (1 - 0.5 * t);
        return [x, y];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.22)),
      tail: (u) => (u < 0.52 ? 0 : ease.inOut(clamp01((u - 0.52) / 0.42))),
      width: (u) => Math.max(0.1, stripW) * (u > 0.86 ? clamp01((0.95 - u) / 0.09) : 1),
      taper: (s) => 0.38 + 0.62 * Math.sin(s * Math.PI),
      color: ['core', 'primary', 'accent', 'secondary'],
      alpha: flat ? 1 : keys([0, 0], [0.08, 0.94], [0.84, 0.88], [0.96, 0]),
      glow: 0.68,
      segments: 24,
    });
  }

  // ---- Horizontal perspective cipher-dial collar rings snapping around the spool caps as sigils merge
  const lockAt = 0.84;
  const lockDur = 0.92;
  for (let side = -1; side <= 1; side += 2) {
    fx.shape(cipherLockRing, {
      name: 'lockRings',
      at: lockAt,
      dur: lockDur,
      pos: [0, side * spoolH * 0.74],
      size: [coilR * 1.18, coilR * 0.34],
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: 0.68,
      alpha: flat ? 1 : keys([0, 0], [0.14, 0.94], [0.72, 0.82], [0.95, 0]),
      p: {
        radius: calm ? 0.72 : ramp(0.94, 0.64, ease.outCubic),
        width: flat ? keys([0, 0.14], [0.22, 0.12], [0.74, 0.08], [0.93, 0]) : ramp(0.12, 0.05, ease.out),
        ticks: Math.max(6, Math.round(glyphs * 1.4)),
        spin: calm ? 0 : (u) => side * u * 1.8 * rate,
      },
    });
  }

  // ---- Ink and parchment cipher motes shaken loose as the turns cinch tight, falling under real gravity
  if (fx.p.cipherMotes > 0) {
    const moteCount = Math.max(4, Math.round(fx.p.cipherMotes * fx.intensity * (calm ? 0.45 : 1)));
    const moteSize = pix ? keys([0, 0.4], [0.15, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.3], [0.15, 1], [0.78, 0.72], [1, 0]);
    const moteAlpha = pix ? undefined : fade(0.08, 0.34);

    fx.sprites({
      name: 'cipherMotes',
      sprite: calm ? 'mote' : 'shard',
      at: 0.24,
      count: moteCount,
      emit: 0.9,
      life: [0.42, 0.68],
      from: { shape: 'box', w: coilR * 1.35, h: spoolH * 1.3 },
      speed: calm ? [0.35, 0.75] : [0.85, 1.85],
      gravity: calm ? 1.2 : 3.2,
      drag: 0.7,
      size: [0.065, 0.115],
      aspect: calm ? 1 : [1.1, 1.9],
      rot: [-0.6, 0.6],
      spin: calm ? 0 : [-4, 4],
      sizeOver: moteSize,
      alphaOver: moteAlpha,
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  // ---- Soft light swelling as the sigils merge into one spiral band
  fx.light({
    name: 'spoolLight',
    at: 0.05,
    dur: 1.82,
    color: 'primary',
    intensity: keys([0, 0], [0.2, 0.7], [0.68, 1.2], [0.95, 0]),
    radius: coilR * 2.2 + 1.2,
  });

  // ---- Audio & subtle tactile lock pulse
  fx.sound('whoosh', { at: 0.08, pitch: 0.95, volume: 0.35 });
  fx.sound('charge', { at: 0.42, pitch: 0.92 + 0.16 * rate, volume: 0.32 });
  fx.sound('sparkle', { at: 1.05, pitch: 1.12, volume: 0.4 });
  fx.sound('pop', { at: 1.18, pitch: 0.88, volume: 0.34 });

  if (!calm) {
    fx.feel({ at: 1.12, shake: 0.06, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'tech.decryption-ribbon-unwind',
  title: 'Decryption Ribbon Unwind',
  category: 'tech',
  kind: 'orbit',
  objects: ['spoolCore'],
  source: 'decryption-ribbon-unwind/vellum-sigil-helix-coil',
  use: 'A sigil-printed strip of pale vellum winds and tightens in a helix around a spinning spool until its symbols merge into one unified spiral cipher band.',
  find: {
    en: ['decryption', 'ribbon unwind', 'vellum helix', 'sigil coil', 'spool', 'cipher ribbon', 'glyph spiral', 'puzzle unlock'],
    zh: ['解密丝带', '符文螺旋', '卷轴缠绕', '密码带', '符印螺旋带', '解谜解锁'],
  },
  events: ['ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 3.1,
  elemental: true,
  params: {
    twistTurns: { default: 4, min: 2, max: 7, about: 'Number of helical turns the sigil-printed vellum ribbon wraps around the spool.' },
    ribbonWidth: { default: 0.56, min: 0.3, max: 0.82, about: 'Width of the vellum strip as a share of each turn pitch; wider strips fuse earlier.' },
    glyphDensity: { default: 6, min: 3, max: 11, about: 'Number of printed sigils packed along each turn of the helical ribbon.' },
    spoolHeight: { default: 1.45, min: 0.9, max: 2.1, about: 'Half-height of the turned spool and wound helix column, in units.' },
    coilRadius: { default: 1.05, min: 0.65, max: 1.55, about: 'Starting outer radius of the loose helix before it tightens onto the spool, in units.' },
    tightenRate: { default: 1.0, min: 0.45, max: 1.65, about: 'How briskly the helical turns spin and cinch inward as the sigils merge.' },
    tailReach: { default: 1.2, min: 0, max: 2.1, about: 'Outward reach of the loose vellum tail feeding onto the spool, in units; 0 for none.' },
    cipherMotes: { default: 22, min: 0, max: 48, about: 'Ink and parchment cipher motes shaken loose as the coil tightens; 0 for none.' },
  },
  variants: {
    amberCodex: {
      about: 'A warm parchment-gold codex coil on a walnut spool with dense crimson sigils and six tight turns.',
      colors: ['#f4c95d', '#8c5327', '#d63b2f'],
      params: { twistTurns: 6, glyphDensity: 9, ribbonWidth: 0.68 },
    },
    azureCipher: {
      about: 'A brisk cerulean decryption helix with wide loose turns, a long sweeping feed tail and extra motes.',
      colors: ['#38bdf8', '#1d4ed8', '#f43f5e'],
      speed: 1.25,
      params: { coilRadius: 1.38, tailReach: 1.85, tightenRate: 1.45, cipherMotes: 38 },
    },
    emeraldSeal: {
      about: 'A compact, deliberate archive seal with a broad band, bold coarse sigils and no loose ribbon tail.',
      colors: ['#10b981', '#065f46', '#d97706'],
      speed: 0.78,
      params: { spoolHeight: 1.15, twistTurns: 3, ribbonWidth: 0.74, glyphDensity: 4, tailReach: 0 },
    },
    violetSpool: {
      about: 'A tall arcane spindle with a slender sigil strip, calm motes and no cipher lock rings.',
      colors: ['#a855f7', '#5b21b6', '#0ea5e9'],
      params: { spoolHeight: 1.85, twistTurns: 5, ribbonWidth: 0.38, cipherMotes: 14 },
      parts: { lockRings: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
