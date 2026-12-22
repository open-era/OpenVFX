import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burnChar, burnEdge } from '../../shapes/burn-away.ts';

type Param = 'raggedness' | 'scatter' | 'angle' | 'emberWidth' | 'embers' | 'ash' | 'hold' | 'burnShare';

const DURATION = 1.5;
const EXTENT = 4;
const UNITS = EXTENT * 1.08;
// Minimum share of the transition given to burning in and to crumbling away, so stepped themes always show several
// clean drawings of both phases even at a long hold or lopsided burnShare.
const MOVE_MIN = 0.2;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays.
 * `calm` replaces the crawling burn front and flying ash with a smooth charred dissolve and steady light, keeping
 * the exact same 'covered' timing and sound cues.
 */
function buildBurn(fx: Fx<Param>, calm: boolean): void {
  const { raggedness, scatter, angle, emberWidth, embers, ash, hold, burnShare } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const flatLook = fx.look.solid > 0;
  const px = fx.look.theme.pixel;

  // Phase windows in normalised time u in [0, 1]:
  // [0.015 .. a] burn-in, [a .. b] full charred hold ('covered' at midpoint), [b .. 0.985] flake crumble-out.
  // Keeping 1.5% clear margin at both ends guarantees 0 drawn pixels at t = 0 and at t = duration - 0.002.
  const pad = 0.015;
  const activeSpan = 1 - 2 * pad;
  const moveTotal = Math.max(2 * MOVE_MIN, activeSpan * (1 - hold));
  const burnDur = Math.max(MOVE_MIN, moveTotal * burnShare);
  const crumbleDur = Math.max(MOVE_MIN, moveTotal - burnDur);
  const scaleMove = Math.min(1, activeSpan / (burnDur + crumbleDur));
  const a = pad + burnDur * scaleMove;
  const b = Math.max(a, 1 - pad - crumbleDur * scaleMove);
  const coveredU = (a + b) * 0.5;

  // Responsive sweep curve that enters the screen promptly and finishes cleanly without stalling at the borders.
  const pace = (x: number): number => 0.42 * x + 0.58 * ease.smooth(x);
  const burnProg = (u: number): number => {
    if (u <= pad) return 0;
    if (u >= a) return 1;
    const x = (u - pad) / Math.max(1e-4, a - pad);
    return 0.04 + 0.94 * pace(x);
  };
  const crumbleProg = (u: number): number => {
    if (u <= b) return 0;
    if (u >= 1 - pad) return 1;
    const x = (u - b) / Math.max(1e-4, 1 - pad - b);
    return 0.04 + 0.94 * pace(x);
  };

  const wholeChar = fx.recoloured('char') ? 1 : 0;
  const charColors = { name: 'char', color: 'primary', color2: 'secondary', color3: 'accent' } as const;

  if (calm) {
    // Reduced motion: smooth charred parchment dissolve with glowing ember veining and no crawling front.
    const coverAlpha = (u: number): number => {
      if (u <= pad || u >= 1 - pad) return 0;
      if (u < a) return ease.smooth((u - pad) / Math.max(1e-4, a - pad));
      if (u <= b) return 1;
      return 1 - ease.smooth((u - b) / Math.max(1e-4, 1 - pad - b));
    };
    fx.post(burnChar, {
      ...charColors,
      alpha: coverAlpha,
      p: { burn: 1, crumble: 0, ragged: raggedness, scatter, angle, px, whole: wholeChar, calm: 1 },
    });
    fx.light({
      name: 'light',
      color: 'primary',
      intensity: (u) => 1.0 * coverAlpha(u),
      radius: 7,
    });
  } else {
    // 1. Charred paper cover: burns in from one side (or scattered holes), holds full cover, then crumbles in flakes.
    fx.post(burnChar, {
      ...charColors,
      p: {
        burn: burnProg,
        crumble: crumbleProg,
        ragged: raggedness,
        scatter,
        angle,
        px,
        whole: wholeChar,
        calm: 0,
      },
    });

    // 2. Blazing glowing combustion front + cooling crumble-flake ember rim.
    // Marked flash: true so stacked plays respect the WCAG flash limiter while single plays draw at full brightness.
    // Flat and pixel themes thicken the band slightly via fx.look.chunk so the fire reads boldly at low resolution.
    const widthBoost = 1 + (fx.look.chunk - 1) * 0.45;
    fx.post(burnEdge, {
      name: 'emberEdge',
      flash: true,
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      p: {
        burn: burnProg,
        crumble: crumbleProg,
        ragged: raggedness,
        scatter,
        angle,
        width: emberWidth * widthBoost * Math.sqrt(fx.intensity),
        units: UNITS,
        px,
      },
    });

    // Direction vector for tracking the advancing burn front and retreating crumble front with physical particles.
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const spanAlong = 0.72 + 3.6 * scatter;
    const spanAcross = 4.6;
    const boxW = Math.min(5.2, Math.abs(dx) * spanAlong + Math.abs(dy) * spanAcross);
    const boxH = Math.min(4.2, Math.abs(dy) * spanAlong + Math.abs(dx) * spanAcross);
    const frontPos = (frac: number, yShift: number): Vec2 => {
      const s = (frac * 2 - 1) * 2.55 * (1 - scatter * 0.88);
      return [dx * s, dy * s + yShift];
    };

    // Flat/pixel themes shrink particles to 0 instead of fading by alpha, preventing ghosting or checker dithering.
    const emberSizeOver = flatLook
      ? keys([0, 0.4], [0.14, 1], [0.72, 0.85], [1, 0])
      : keys([0, 0.35], [0.15, 1], [0.75, 0.8], [1, 0.15]);
    const emberAlphaOver = flatLook ? undefined : fade(0.08, 0.35);
    const ashSizeOver = flatLook
      ? keys([0, 0.45], [0.14, 1], [0.74, 0.82], [1, 0])
      : keys([0, 0.4], [0.15, 1], [0.76, 0.85], [1, 0.2]);
    const ashAlphaOver = flatLook ? undefined : fade(0.08, 0.32);
    const emberGlow = flatLook ? 0 : 1;

    // Ash paints dark charred soot unrecoloured, and switches to secondary/accent when recoloured so no theme colour lingers.
    const ashPaint: readonly Role[] = fx.recoloured('ash') ? ['secondary', 'accent'] : ['secondary', 'dark'];

    const burnWin = Math.max(0.18, (a - pad) * D);
    const crumWin = Math.max(0.18, (1 - pad - b) * D);
    // Strict particle finish cap well before duration so every take, param and variant is empty at D - 0.002.
    const endCap = D * (1 - pad - 0.045);

    // 3. Rising glowing embers curling upward off the advancing burn front (4 staggered waves locked to the front).
    // Real buoyant negative gravity responds to the game's `gravity` and `wind` options.
    if (embers > 0) {
      const waveCount = Math.max(1, (embers * k) / 4);
      for (let w = 0; w < 4; w += 1) {
        const frac = (w + 0.5) / 4;
        const startAt = pad * D + burnWin * (0.06 + w * 0.17);
        const emitWin = burnWin * 0.18;
        const cap = Math.min(endCap, D * (a + 0.05));
        const maxLife = Math.min(0.28, Math.max(0.05, cap - startAt - emitWin));
        fx.sprites({
          name: 'embers',
          sprite: 'spark',
          at: startAt,
          emit: emitWin,
          count: waveCount,
          life: [maxLife * 0.6, maxLife],
          from: { shape: 'box', w: boxW, h: boxH, at: frontPos(frac, -0.25) },
          dir: UP,
          spread: 0.72,
          speed: [0.65, 1.55],
          gravity: -3.2,
          drag: 1.7,
          size: [0.065, 0.12],
          aspect: [1.3, 2.2],
          rot: 'velocity',
          sizeOver: emberSizeOver,
          alphaOver: emberAlphaOver,
          wobble: { amp: 0.18, freq: 3.2 },
          color: ['core', 'primary', 'accent'],
          glow: emberGlow,
        });
      }
    }

    // 4. Charred ash flakes: curling up off the active burn front, then detaching & tumbling down off the crumbling front.
    if (ash > 0) {
      const risePerWave = Math.max(1, (ash * 0.36 * k) / 3);
      for (let w = 0; w < 3; w += 1) {
        const frac = (w + 0.5) / 3;
        const startAt = pad * D + burnWin * (0.10 + w * 0.21);
        const emitWin = burnWin * 0.20;
        const cap = Math.min(endCap, D * (a + 0.06));
        const maxLife = Math.min(0.30, Math.max(0.05, cap - startAt - emitWin));
        fx.sprites({
          name: 'ash',
          sprite: 'shard',
          at: startAt,
          emit: emitWin,
          count: risePerWave,
          life: [maxLife * 0.62, maxLife],
          from: { shape: 'box', w: boxW, h: boxH, at: frontPos(frac, -0.2) },
          dir: UP,
          spread: 0.85,
          speed: [0.45, 1.15],
          gravity: -2.1,
          drag: 1.6,
          size: [0.09, 0.16],
          aspect: [1.1, 1.85],
          rot: [0, 6.28],
          spin: [-4.5, 4.5],
          sizeOver: ashSizeOver,
          alphaOver: ashAlphaOver,
          wobble: { amp: 0.22, freq: 2.6 },
          color: ashPaint,
          glow: 0,
        });
      }

      // Crumbling flakes peeling off along the retreating crumble wave and falling with real positive gravity.
      const fallPerWave = Math.max(1, (ash * 0.64 * k) / 3);
      for (let w = 0; w < 3; w += 1) {
        const frac = (w + 0.5) / 3;
        const startAt = b * D + crumWin * (0.04 + w * 0.16);
        const emitWin = crumWin * 0.18;
        const maxLife = Math.min(0.34, Math.max(0.05, endCap - startAt - emitWin));
        fx.sprites({
          name: 'ash',
          sprite: 'shard',
          at: startAt,
          emit: emitWin,
          count: fallPerWave,
          life: [maxLife * 0.6, maxLife],
          from: { shape: 'box', w: boxW, h: boxH, at: frontPos(frac, 0.25) },
          dir: DOWN,
          spread: 1.05,
          speed: [0.55, 1.45],
          gravity: 3.6,
          drag: 1.8,
          size: [0.11, 0.20],
          aspect: [1.15, 1.9],
          rot: [0, 6.28],
          spin: [-5.5, 5.5],
          sizeOver: ashSizeOver,
          alphaOver: ashAlphaOver,
          wobble: { amp: 0.26, freq: 2.8 },
          color: ashPaint,
          glow: 0,
        });
      }
    }

    // 5. Warm firelight illuminating the scene while the burn front is active.
    fx.light({
      name: 'light',
      color: 'primary',
      intensity: (u) => {
        if (u <= pad || u >= 1 - pad) return 0;
        const burnGlow = u < a ? Math.sin(((u - pad) / Math.max(1e-4, a - pad)) * Math.PI) * 1.4 : 0;
        const holdGlow = u >= a && u <= b ? 0.55 : 0;
        const crumGlow = u > b ? Math.sin(((u - b) / Math.max(1e-4, 1 - pad - b)) * Math.PI) * 0.75 : 0;
        return (burnGlow + holdGlow + crumGlow) * (0.88 + 0.12 * Math.sin(u * 42));
      },
      radius: 8,
    });

    // Subtle tactile camera rumble on ignition and crumble break-up.
    fx.feel({ at: D * (pad + 0.04), shake: 0.06 });
    fx.feel({ at: D * b, shake: 0.05 });
  }

  fx.signal('covered', D * coveredU);
  fx.sound('whoosh', { at: D * pad, pitch: 0.82, volume: 0.65 });
  fx.sound('sweep', { at: D * (pad + 0.08), pitch: 0.92, volume: 0.6 });
  fx.sound('whoosh', { at: D * b, pitch: 1.25, volume: 0.55 });
}

export default defineEffect({
  id: 'transition.burn-away',
  title: 'Burn away',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scene or show defeat as the old screen burns away like paper: a glowing ragged edge chars the view, fires "covered" at full cover, then crumbles into ash flakes to reveal the new scene.',
  find: {
    en: ['burn away', 'paper burn', 'fire transition', 'ember wipe', 'scorch transition', 'ash crumble', 'scene change'],
    zh: ['燃烧转场', '烧纸转场', '灰烬转场', '火焰切屏', '场景切换', '焦黑转场'],
  },
  events: ['scene.change', 'game.over'],
  timing: 'transition',
  duration: DURATION,
  extent: EXTENT,
  elemental: true,
  params: {
    raggedness: {
      default: 0.65, min: 0.1, max: 1,
      about: 'How jagged and wandering the burning front and crumbling flakes are: 0.1 a gentle uneven edge, 1 wild tattered flames and coarse torn chunks.',
    },
    scatter: {
      default: 0, min: 0, max: 1,
      about: 'How much the burn spreads from scattered ignition holes across the screen instead of creeping from one side: 0 sweeps from one side, 1 burns outward from scattered points.',
    },
    angle: {
      default: 0, min: -1.57, max: 3.14,
      about: 'Direction the burn and crumble travel across the screen, in radians: 0 sweeps left to right, 1.57 upward, 3.14 right to left, -1.57 downward.',
    },
    emberWidth: {
      default: 0.075, min: 0.025, max: 0.18,
      about: 'Width of the glowing flame front and smouldering coal band along the burning edge.',
    },
    embers: {
      default: 26, min: 0, max: 60,
      about: 'Number of glowing embers curling upward off the advancing burn front; 0 for none.',
    },
    ash: {
      default: 24, min: 0, max: 56,
      about: 'Number of charred ash flakes lifting off the burn and falling away as the cover crumbles; 0 for none.',
    },
    hold: {
      default: 0.14, min: 0.04, max: 0.44,
      about: 'Share of the transition the screen stays fully charred before crumbling away; "covered" fires at its midpoint.',
    },
    burnShare: {
      default: 0.50, min: 0.28, max: 0.72,
      about: 'Share of the moving time spent burning in rather than crumbling away: low burns fast and crumbles slowly, high creeps across slowly and crumbles fast.',
    },
  },
  variants: {
    parchment: {
      about: 'A warm treasure-map paper burn: amber flames over deep scorched brown char with gentle curling embers.',
      colors: ['#ff7a1a', '#4a1c08', '#ffd15c'],
      params: { raggedness: 0.7, emberWidth: 0.085, embers: 22, ash: 26 },
    },
    wildfire: {
      about: 'A fierce wildfire burning through from scattered ignition holes with thick crimson-gold flames and dense embers.',
      colors: ['#ff3b1f', '#5c0d05', '#ffbe2e'],
      params: { scatter: 0.9, raggedness: 0.95, emberWidth: 0.14, embers: 52, ash: 44 },
    },
    acid: {
      about: 'A corrosive toxic melt eating upward from the bottom in searing acid green with ragged holes.',
      colors: ['#7dff2b', '#1b4710', '#d9ff66'],
      params: { angle: 1.57, scatter: 0.45, raggedness: 0.85, burnShare: 0.65, embers: 30 },
    },
    frostbite: {
      about: 'An arcane cold burn sweeping right to left in icy blue flames and shattering frost-ash flakes.',
      colors: ['#26a8ff', '#0b254a', '#9bf0ff'],
      params: { angle: 3.14, emberWidth: 0.11, embers: 34, ash: 38, raggedness: 0.5 },
    },
    quick: {
      about: 'A snappy tactical burn at higher speed with a tighter glowing edge and brief charred hold.',
      speed: 1.65,
      params: { hold: 0.06, raggedness: 0.35, emberWidth: 0.055, embers: 14, ash: 14 },
    },
    ashenVignette: {
      about: 'An ashy black dissolve that chars the screen in scattered soot patches with a pale crumbling ash edge and no glowing embers.',
      colors: ['#141414', '#000000', '#75777b'],
      saturation: 0.15,
      glow: 0.5,
      speed: 0.85,
      params: { scatter: 0.85, raggedness: 0.9, emberWidth: 0.06, embers: 0, ash: 56, hold: 0.16, burnShare: 0.55 },
    },
  },
  source: 'transitions/ember-burn-through',
  build(fx) {
    buildBurn(fx, false);
  },
  reduced(fx) {
    buildBurn(fx, true);
  },
});
