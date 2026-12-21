import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { chordGatePanel, chordGlyphRing, chordPortalAperture } from '../../shapes/portal-chord-keyed-gate.ts';

type Param =
  | 'slideDistance'
  | 'panelCount'
  | 'seamGlow'
  | 'gateHeight'
  | 'slideSpeed'
  | 'glyphRadius'
  | 'gritCount'
  | 'noteMotes';

const DURATION = 1.55;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Shared builder for normal and reduced-motion plays. `calm` keeps the full chord-keyed slide & sounds without jitter. */
function make(fx: Fx<Param>, calm: boolean): void {
  const {
    slideDistance: slideDist, panelCount, seamGlow: seamG, gateHeight: H,
    slideSpeed: speed, glyphRadius: glyphR, gritCount, noteMotes,
  } = fx.p as Record<Param, number>;
  const count = Math.round(panelCount);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const seamColors: readonly Role[] = fx.look.backdrop === 'light' ? ['primary', 'accent', 'secondary'] : ['core', 'primary', 'accent'];
  const gritColors: readonly Role[] = ['secondary', 'primary', 'accent'];
  const moteColors: readonly Role[] = fx.look.backdrop === 'light' ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'];

  // Panel slide timing: panels appear immediately (0..0.08), grind sideways in stepped harmonic cadence,
  // hold open with luminous seams, then cleanly retract/close before the final stepped frame (0.86).
  const slideDurU = Math.max(0.24, Math.min(0.46, 0.36 / Math.sqrt(speed)));
  const tSlideStart = 0.08;
  const tLockEnd = tSlideStart + slideDurU;
  const lockSec = tLockEnd * DURATION;

  const gateScale = (u: number): number => {
    if (u < 0.07) return 0.62 + 0.38 * ease.outBack(u / 0.07);
    if (u < 0.72) return 1;
    const sc = 1 - ease.in(Math.min(1, (u - 0.72) / 0.12));
    return flat && sc < 0.24 ? 0 : sc;
  };
  const gateAlpha = flat ? keys([0, 1], [0.83, 1], [0.84, 0]) : keys([0, 0.35], [0.06, 1], [0.72, 1], [0.87, 0]);

  const panelW = H * 0.42;
  const innerPanelBase = panelW * 0.58;
  // Exact x-coordinate of the parting inner vertical seam edge of tier-0 bronze panels
  const seamEdgeAt = (u: number): number => {
    const p = ease.inOut(Math.max(0, Math.min(1, (u - tSlideStart) / Math.max(slideDurU * 0.86, 0.05))));
    return Math.max(0.03, innerPanelBase + slideDist * p - panelW * 1.1 * 0.56);
  };

  // ---- 1. Tall vaulted mountain-gate portal threshold recessed behind the bronze doors ----
  fx.shape(chordPortalAperture, {
    name: 'portalThreshold',
    dur: DURATION,
    pos: [0, 0, -0.16 * H],
    facing: 'upright',
    size: [
      (u) => (panelW * 0.55 + slideDist * 1.25) * gateScale(u),
      (u) => H * 1.12 * gateScale(u),
    ],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0.15 : 0.78,
    alpha: gateAlpha,
    p: {
      open: (u) => {
        const p = ease.inOut(Math.max(0, Math.min(1, (u - tSlideStart) / Math.max(slideDurU * 0.86, 0.05))));
        return 0.08 + 0.92 * p;
      },
      seamGlow: seamG,
      phase: (u) => phase + (calm ? 0 : u * 0.85),
      px,
    },
  });

  // ---- 2. Tall sliding bronze gate panels (2..4 staggered leaves grinding sideways along their tracks) ----
  for (let i = 0; i < count; i++) {
    // Alternate left (-1) and right (+1); inner panels (tier 0) slide first, outer panels (tier 1) follow one note later
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    const tier = Math.floor(i / 2);
    const tierLag = tier * 0.09;
    const tierW = panelW * (tier === 0 ? 1 : 0.86);
    const tierH = H * (tier === 0 ? 1 : 0.9);
    const baseOffset = tier === 0 ? tierW * 0.58 : tierW * 1.44;
    const travel = slideDist * (tier === 0 ? 1 : 0.84);

    const panelProg = (u: number): number => {
      const local = Math.max(0, Math.min(1, (u - (tSlideStart + tierLag)) / Math.max(slideDurU * 0.86, 0.05)));
      return ease.inOut(local);
    };

    const panelPos = (z: number) => (u: number): Vec3 => {
      const sc = gateScale(u);
      const p = panelProg(u);
      // Subtle tactile stone-grind vibration only while moving in non-reduced mode
      const grind = !calm && p > 0.04 && p < 0.96 ? Math.sin(u * 95 + i * 2.1) * 0.014 : 0;
      const x = side * (baseOffset + travel * p) * sc;
      return [x, grind, z * sc];
    };
    const panelSize = [
      (u: number) => tierW * 1.1 * gateScale(u),
      (u: number) => tierH * 1.05 * gateScale(u),
    ] as const;
    const zFront = tier === 0 ? 0.04 * H : 0.12 * H;

    if (tier === 0) {
      // Rear face of each inner sliding bronze slab gives the parting doors real thickness at side angles.
      fx.shape(chordGatePanel, {
        name: 'gatePanels',
        dur: DURATION,
        pos: panelPos(-0.06 * H),
        facing: 'upright',
        size: panelSize,
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: flat ? 0.08 : 0.25,
        alpha: gateAlpha,
        p: {
          seamGlow: seamG * 0.45,
          lockLit: (u) => ease.out(panelProg(u)),
          side,
          phase: phase + i * 0.23,
          px,
        },
      });
    }

    fx.shape(chordGatePanel, {
      name: 'gatePanels',
      dur: DURATION,
      pos: panelPos(zFront),
      facing: 'upright',
      size: panelSize,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: flat ? 0.12 : 0.56,
      alpha: gateAlpha,
      p: {
        seamGlow: seamG,
        lockLit: (u) => ease.out(panelProg(u)),
        side,
        phase: phase + i * 0.23,
        px,
      },
    });
  }

  // ---- 3. Thin luminous seam lines bracketing the front and back inner edges of the thick sliding doors ----
  const seamStart = tSlideStart * DURATION * 0.7;
  const seamDur = DURATION * 0.8;
  for (const side of [-1, 1] as const) {
    for (const [zOff, wMul, aMul] of [[0.045 * H, 1, 1], [-0.065 * H, 0.85, 0.72]] as const) {
      fx.ribbon({
        name: 'seamLines',
        at: seamStart,
        dur: seamDur,
        segments: 20,
        path: (s, u): Vec3 => {
          const gU = (seamStart + u * seamDur) / DURATION;
          const sc = gateScale(gU);
          const gap = seamEdgeAt(gU);
          const y = (s * 2 - 1) * H * 0.8 * sc;
          return [side * gap * sc, y, zOff * sc];
        },
        head: (u) => ease.out(Math.min(1, u / 0.16)),
        tail: (u) => (u < 0.82 ? 0 : ease.in(Math.min(1, (u - 0.82) / 0.14))),
        width: (u) => {
          const endCut = u < 0.82 ? 1 : Math.max(0, 1 - (u - 0.82) / 0.14);
          return (0.065 + 0.045 * seamG) * (flat ? 1.25 : 1) * endCut * wMul;
        },
        taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
        color: seamColors,
        alpha: flat
          ? keys([0, 1], [0.88, 1], [0.9, 0])
          : (u) => aMul * keys([0, 0.3], [0.14, 0.96], [0.82, 0.88], [0.96, 0])(u),
        glow: flat ? 0.18 : 0.95 * aMul,
      });
    }
  }

  // ---- 4. Resonant circular chord-lock glyph ring floating out in front of the doorway heart ----
  const ringAt = (tSlideStart + slideDurU * 0.32) * DURATION;
  const ringDur = Math.max(0.42, DURATION * 0.84 - ringAt);
  const effGlyphR = Math.min(glyphR, H * 0.96);
  fx.shape(chordGlyphRing, {
    name: 'chordRing',
    at: ringAt,
    dur: ringDur,
    pos: (u): Vec3 => {
      const gU = (ringAt + u * ringDur) / DURATION;
      const sc = gateScale(gU);
      const pop = u < 0.22 ? 0.55 + 0.45 * ease.outBack(u / 0.22) : 1;
      return [0, 0, (0.14 + 0.06 * pop) * H * sc];
    },
    facing: 'upright',
    size: (u) => {
      const gU = (ringAt + u * ringDur) / DURATION;
      const sc = gateScale(gU);
      const pop = u < 0.22 ? 0.55 + 0.45 * ease.outBack(u / 0.22) : 1;
      return (effGlyphR / 0.7) * pop * sc;
    },
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0.16 : 0.88,
    alpha: flat ? keys([0, 1], [0.88, 1], [0.9, 0]) : keys([0, 0.25], [0.16, 0.94], [0.76, 0.88], [0.94, 0]),
    p: {
      prog: keys([0, 0.3], [0.28, 1], [0.8, 1], [0.95, 0]),
      seamGlow: seamG,
      rotPhase: calm ? 0 : (u) => u * 0.18,
      px,
    },
  });

  // ---- 5. Stone grit & bronze filings shaken down from the grinding tracks under real gravity ----
  const gritSize = pix ? keys([0, 0.6], [0.18, 1], [0.72, 0.7], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.72, 0.5], [1, 0]);
  fx.sprites({
    name: 'stoneGrit',
    sprite: 'mote',
    at: tSlideStart * DURATION,
    count: gritCount * k,
    emit: slideDurU * DURATION * 0.85,
    life: [0.32, 0.56],
    from: { shape: 'box', w: (slideDist + panelW) * 1.4, h: H * 1.35, at: [0, 0.08 * H] },
    depthOffset: (p) => (p.r[3] - 0.5) * H * 0.4,
    dir: DOWN,
    spread: 1.15,
    speed: [0.35, 1.15],
    gravity: 3.1,
    drag: 1.4,
    size: [0.05, 0.095],
    sizeOver: gritSize,
    alphaOver: pix ? undefined : fade(0.08, 0.36),
    color: gritColors,
    glow: flat ? 0.16 : 0.65,
  });

  // ---- 6. Buoyant resonant harmonic motes rising out of the illuminated vertical seam ----
  const moteSize = pix ? keys([0, 0.55], [0.22, 1], [0.7, 0.65], [1, 0]) : keys([0, 0.25], [0.22, 1], [0.72, 0.55], [1, 0]);
  fx.sprites({
    name: 'chordNotes',
    sprite: 'flare',
    at: tSlideStart * DURATION + 0.04,
    count: noteMotes * k,
    emit: slideDurU * DURATION * 0.9,
    life: [0.34, 0.58],
    from: { shape: 'box', w: Math.max(0.28, slideDist * 1.25), h: H * 1.1, at: [0, -0.1 * H] },
    depthOffset: (p) => (p.r[3] - 0.35) * H * 0.55 * p.u - 0.08 * H,
    dir: UP,
    spread: 0.72,
    speed: [0.45, 1.25],
    gravity: -1.15,
    drag: 1.35,
    size: [0.075, 0.14],
    sizeOver: moteSize,
    alphaOver: pix ? undefined : fade(0.12, 0.38),
    rot: [-0.35, 0.35],
    spin: calm ? 0 : [-1.2, 1.2],
    color: moteColors,
    glow: flat ? 0.22 : 0.95,
  });

  // ---- 7. Warm doorway seam light blooming as the gate parts ----
  fx.light({
    name: 'light',
    dur: DURATION * 0.88,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0.25], [tLockEnd, 1.15 * Math.min(1.4, 0.6 + 0.5 * seamG)], [0.76, 0.85], [1, 0]),
    radius: H * 1.8 + slideDist * 1.6,
  });

  // ---- Three-note harmonic chord chimes, bronze stone grind, and heavy lock settle ----
  if (!calm) {
    fx.feel({ at: tSlideStart * DURATION, shake: 0.16 });
    fx.feel({ at: lockSec, shake: 0.22, zoom: 0.025 });
  }
  fx.sound('sparkle', { at: 0.02, pitch: 0.88, volume: 0.45 });
  fx.sound('portal', { at: tSlideStart * DURATION, pitch: 0.82 * Math.sqrt(speed), volume: 0.5 });
  fx.sound('sparkle', { at: tSlideStart * DURATION + slideDurU * DURATION * 0.45, pitch: 1.12, volume: 0.48 });
  fx.sound('heavy', { at: lockSec, pitch: 0.9, volume: 0.52 });
  fx.sound('sparkle', { at: lockSec + 0.02, pitch: 1.35, volume: 0.52 });
}

export default defineEffect({
  id: 'portal.chord-keyed-gate',
  title: 'Chord Keyed Gate',
  category: 'portal',
  use: 'Unlock a music-locked mountain doorway or puzzle vault as carved bronze panels grind sideways along glowing seams when a resonant chord rings out.',
  find: {
    en: ['chord gate', 'music lock', 'sliding panels', 'bronze door', 'puzzle unlock', 'glowing seam', 'stone portal', 'glyph lock'],
    zh: ['和弦之门', '音律石门', '青铜滑门', '机关解锁', '发光门缝', '符文传送门'],
  },
  events: ['teleport.in', 'chest.open', 'ui.confirm'],
  timing: 'once',
  kind: 'rings',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.55,
  elemental: true,
  source: 'chord-keyed-gate/tarn-keyed-gate-panel-slide',
  params: {
    slideDistance: {
      default: 0.68,
      min: 0.3,
      max: 1.15,
      about: 'How far each carved bronze gate panel grinds sideways along its track when its chord note rings out, in units.',
    },
    panelCount: {
      default: 2,
      min: 2,
      max: 4,
      about: 'Number of sliding bronze gate panels parting in harmonic sequence; rounded to a whole number.',
    },
    seamGlow: {
      default: 1,
      min: 0.35,
      max: 1.9,
      about: 'Brightness and thickness of the illuminated seam line following each panel along its track.',
    },
    gateHeight: {
      default: 1.45,
      min: 0.9,
      max: 1.95,
      about: 'Half-height of the tall carved bronze gate panels and vaulted portal threshold, in units.',
    },
    slideSpeed: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'How rapidly the panels grind sideways to the end of their tracks once the chord sounds.',
    },
    glyphRadius: {
      default: 0.74,
      min: 0.42,
      max: 1.25,
      about: 'Radius of the resonant circular chord-lock glyph ring igniting at the doorway heart, in units.',
    },
    gritCount: {
      default: 18,
      min: 0,
      max: 38,
      about: 'Fine stone dust and bronze filings shaken down from the grinding panel tracks under gravity; 0 for none.',
    },
    noteMotes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Buoyant harmonic sparkle motes rising out of the glowing gate seam as the chord rings; 0 for none.',
    },
  },
  variants: {
    tarnBronze: {
      about: 'Ancient mountain-pass bronze gate: warm amber seam line, burnished slate-bronze panels, golden chord sigil and cascading track grit.',
      colors: ['#ffae38', '#423936', '#ffe47a'],
      params: { slideDistance: 0.78, seamGlow: 1.45, gritCount: 28, noteMotes: 18 },
    },
    cathedralChoir: {
      about: 'Four-panel tiered organ sanctuary lock: luminous glacier-cyan seams parting four tall shutters with an expansive golden glyph ring.',
      colors: ['#56f0ff', '#283254', '#ffd85c'],
      params: { panelCount: 4, slideDistance: 0.95, gateHeight: 1.72, glyphRadius: 1.25, noteMotes: 28 },
    },
    obsidianVault: {
      about: 'Heavy subterranean monolith slabs grinding slowly open with vivid magenta-crimson seams and dense falling stone grit.',
      colors: ['#ff3878', '#221c33', '#b26bff'],
      params: { slideSpeed: 0.62, seamGlow: 1.65, gritCount: 36, noteMotes: 8 },
    },
    quickChime: {
      about: 'Snappy twin-panel puzzle latch at 1.5x speed: compact doors, bright emerald seam and crisp harmonic chime.',
      colors: ['#3ef5a8', '#243a3e', '#d8ff64'],
      speed: 1.5,
      params: { gateHeight: 1.05, slideDistance: 0.5, slideSpeed: 1.65, glyphRadius: 0.7 },
    },
    cleanSeam: {
      about: 'Pure sliding bronze gate panels and glowing seam tracks with stone grit, rising motes and glyph ring switched off.',
      colors: ['#ffb84d', '#3a3448', '#68d4ff'],
      params: { panelCount: 4, slideDistance: 0.85, seamGlow: 1.4, gritCount: 0, noteMotes: 0 },
      parts: { stoneGrit: { off: true }, chordNotes: { off: true }, chordRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
