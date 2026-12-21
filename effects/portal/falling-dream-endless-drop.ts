import { clamp01, defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { transomBeams, transomFrames, transomPanes } from '../../shapes/portal-falling-dream-endless-drop.ts';

type Params =
  | 'doorSpacing'
  | 'transomGlow'
  | 'fallSpeed'
  | 'columnHeight'
  | 'doorWidth'
  | 'panes'
  | 'beamReach'
  | 'airDensity';

// Two seconds: exact whole number of frames in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Seconds the opening unfold takes before handing seamlessly to the standing loop.
const OPEN = 0.32;
// Seconds the dream takes to shut cleanly after stop().
const RELEASE = 0.65;
const UP = Math.PI / 2;

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { doorSpacing: spacing, transomGlow: glowAmt, fallSpeed, columnHeight: colH, doorWidth: doorW,
    panes: paneCount, beamReach, airDensity } = fx.p as Record<Params, number>;
  // Whole doorway cycles per 2 s period so the rising column wraps without a jump at U = 1.
  const cycles = calm ? 0 : Math.round(fallSpeed);
  const speedNorm = fallSpeed / 2;
  const panes = Math.round(paneCount);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Stable play phase: in reduced motion keep a doorway centred right beside the figure so it breathes warmly in view.
  const phase = calm ? 0 : fx.rand.next();

  // The architectural column hangs just to the right of the falling figure (x = 0), with spill shafts crossing left.
  const colX = 0.62 * doorW;
  const colHalfW = 0.72 * doorW;
  const shared = {
    spacing,
    cycles,
    phase,
    doorW,
    panes,
    glowAmt,
    calm: calm ? 1 : 0,
    open: 1,
  };

  // Opening curve: arrives at exact phase and scroll velocity of the standing loop at t = OPEN, growing cleanly from 0.
  const introPhase = (u: number): number => phase + cycles * (1 - u) * (OPEN / PERIOD);
  const introOpen = (u: number): number => ease.outCubic(u);
  const introP = { ...shared, cycles: 0, phase: introPhase, open: introOpen };

  // Closing curve: shrinks every doorway and beam in lockstep via `open` (keeping quad edges locked together with no
  // gap), then collapses the empty quads after `open` hits 0 so flat themes show zero ghosts or specks.
  const closeOpen = (e: number): number => Math.max(0, 1 - ease.in(Math.min(1, e / 0.68)));
  const closeQuad = keys([0, 1], [0.72, 1], [0.78, 0]);
  const closeCol = { size: closeQuad, p: { open: closeOpen } };

  // ---- 1. Spill light shafts (`beams`): angled warm light pouring from the passing transom across the fall line.
  if (beamReach > 0.01) {
    // Active beam spans 74% of the quad width (tRaw 0.14..0.88), leaving clean inset margins on both sides so
    // nothing clips the quad border. Anchor t = 0 (uv.x = +0.72) right behind the transom's left frame edge.
    const beamHalfW = beamReach / 1.48;
    const beamX = colX - (soft ? 0.36 : 0.44) * doorW - 0.72 * beamHalfW;
    fx.shape(transomBeams, {
      name: 'beams',
      loop: false,
      dur: OPEN,
      pos: [beamX, 0, beamHalfW * 0.72 * Math.sin(0.26)],
      facing: [Math.sin(0.26), 0, Math.cos(0.26)],
      size: [beamHalfW, colH],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: soft ? 0.7 : 0.2,
      p: introP,
    });
    fx.shape(transomBeams, {
      name: 'beams',
      at: OPEN,
      pos: [beamX, 0, beamHalfW * 0.72 * Math.sin(0.26)],
      facing: [Math.sin(0.26), 0, Math.cos(0.26)],
      size: [beamHalfW, colH],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: soft ? 0.7 : 0.2,
      p: shared,
      close: closeCol,
    });
  }

  // ---- 2. Architectural doorframes (`frames`): lintels, cornice headers, jamb legs and window mullions.
  // Jambs and mullions sit behind the projecting cornices and lintels.
  for (const trim of [0, 1]) {
    const z = trim * doorW * 0.045;
    fx.shape(transomFrames, {
      name: 'frames', loop: false, dur: OPEN,
      pos: [colX, 0, z], facing: 'upright', size: [colHalfW, colH],
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.14,
      p: { ...introP, trim },
    });
    fx.shape(transomFrames, {
      name: 'frames', at: OPEN,
      pos: [colX, 0, z], facing: 'upright', size: [colHalfW, colH],
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.14,
      p: { ...shared, trim }, close: closeCol,
    });
  }

  // ---- 3. Glowing transom window panes (`transoms`): warm beside the falling figure, dimmed above and below.
  fx.shape(transomPanes, {
    name: 'transoms',
    loop: false,
    dur: OPEN,
    pos: [colX, 0, -0.035 * doorW], facing: 'upright',
    size: [colHalfW, colH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.84 : 0.35,
    p: introP,
  });
  fx.shape(transomPanes, {
    name: 'transoms',
    at: OPEN,
    pos: [colX, 0, -0.035 * doorW], facing: 'upright',
    size: [colHalfW, colH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.84 : 0.35,
    p: shared,
    close: closeCol,
  });

  // Soft wake pulse where the dream breaks on stop() (soft themes only so flat themes never show a smudge).
  if (soft) {
    fx.shape(glow, {
      name: 'transoms',
      when: 'stop',
      dur: RELEASE * 0.6,
      pos: [colX * 0.5, 0],
      size: [doorW * 0.95, doorW * 0.8],
      color: 'primary',
      color2: 'core',
      glow: 0.85,
      alpha: keys([0, 0], [0.22, 0.54 * Math.min(glowAmt, 1.3)], [1, 0]),
    });
  }

  // ---- 4. Vertical air-rush ribbons (`airStreams`): sleek wind bands sweeping upward along the fall line.
  const streamSpread = Math.max(0.6, beamReach * 0.52);
  const streamX = [-streamSpread * 1.02, -streamSpread * 0.28, colX + 0.74 * doorW];
  const streamDur = PERIOD / Math.max(1, Math.min(2, Math.round(fallSpeed * 0.65)));
  const streamW = (flat ? 0.08 : 0.075) * (0.85 + 0.15 * speedNorm);
  // Shrink ribbon width to 0 first (solid close for flat themes), then zero alpha so no idle vertices remain at release end.
  const streamClose = { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.36, 1], [0.44, 0]) };

  for (let i = 0; i < streamX.length; i += 1) {
    const xBase = streamX[i]!;
    const zBase = (1 - i) * doorW * 0.52;
    const sway = (i === 1 ? -1 : 1) * 0.08;
    const delay = (i / streamX.length) * streamDur;
    const ySpan = colH * 0.86;

    if (calm) {
      // Reduced motion: quiet vertical breath wisps that never rush past.
      fx.ribbon({
        name: 'airStreams',
        at: OPEN * 0.4,
        dur: PERIOD,
        path: (s) => [xBase + Math.sin(s * Math.PI) * sway * 0.55, (s * 2 - 1) * ySpan * 0.66, zBase + sway * Math.cos(s * Math.PI)],
        head: 1,
        tail: 0,
        width: (u) => streamW * (0.48 + 0.52 * pulse(1)(u)),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['secondary', 'accent', 'core'],
        alpha: flat ? 1 : 0.68,
        glow: soft ? 0.68 : 0.18,
        segments: 12,
        close: streamClose,
      });
    } else {
      fx.ribbon({
        name: 'airStreams',
        at: delay,
        dur: streamDur,
        path: (s, u) => [
          xBase + Math.sin((s + u) * Math.PI * 1.5) * sway,
          -ySpan + s * (2 * ySpan),
          zBase + sway * Math.cos((s + u) * Math.PI * 1.5),
        ],
        head: (u) => ease.out(clamp01(u * 1.36)),
        tail: (u) => ease.in(clamp01((u - 0.24) / 0.76)),
        width: keys([0, 0], [0.14, streamW], [0.76, streamW * 0.85], [1, 0]),
        taper: (s) => Math.sin(s * Math.PI) ** 0.75,
        color: ['secondary', 'accent', 'core'],
        alpha: flat ? 1 : 0.84,
        glow: soft ? 0.74 : 0.2,
        segments: 14,
        close: streamClose,
      });
    }
  }

  // ---- 5. Rising dust motes (`motes`): buoyant specks drifting upward through the warm transom light.
  // Driven by real negative gravity so the game's `gravity` and `wind` options move them naturally.
  // Longest life is 1 s (divides the 2 s period exactly so the loop closes seamlessly).
  if (airDensity > 0) {
    const heightScale = Math.min(1.15, colH / 2.2);
    const liftGrav = -(calm ? 0.55 : (1.35 + 0.95 * fallSpeed) * heightScale);
    const launchSpeed = calm ? ([0.15, 0.35] as const) : ([0.25 * heightScale, 0.65 * heightScale] as const);
    const boxW = Math.max(0.9, doorW * 0.85 + beamReach * 0.82);
    const boxCenterX = colX - 0.22 * doorW - beamReach * 0.32;
    const maxY = colH * 0.92;
    const minY = -colH * 0.92;
    const clipBounds = (p: Particle): void => {
      const topFade = clamp01((maxY - p.y) / (colH * 0.24));
      const botFade = clamp01((p.y - minY) / (colH * 0.22));
      p.alpha *= topFade * botFade;
    };

    const moteSize: readonly [number, number] = flat ? [0.042, 0.072] : [0.055, 0.1];
    const moteSizeOver = pix
      ? keys([0, 0.35], [0.15, 1], [0.76, 0.8], [1, 0])
      : keys([0, 0.25], [0.15, 1], [0.8, 0.75], [1, 0.15]);
    const moteAlphaOver = pix ? undefined : fade(0.12, 0.3);

    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: airDensity * fx.intensity * (calm ? 0.55 : 1),
      life: [0.55, 1],
      from: { shape: 'box', w: boxW, h: colH * 1.1, at: [boxCenterX, -colH * 0.28] },
      dir: UP,
      spread: 0.24,
      speed: launchSpeed,
      gravity: liftGrav,
      drag: 1.55,
      size: moteSize,
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      wobble: { amp: calm ? 0.04 : 0.08, freq: 1.2 },
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0.35,
      each: clipBounds,
      depthOffset: (p) => (p.r[3] - 0.5) * doorW * (1 + 0.5 * p.u),
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // Waking puff of rising dust when the endless drop breaks on stop().
    fx.sprites({
      name: 'motes',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, Math.round(airDensity * 0.5 * k)),
      emit: 0.1,
      life: [0.2, 0.3],
      from: { shape: 'box', w: boxW * 0.85, h: colH * 0.5, at: [boxCenterX, 0] },
      dir: UP,
      spread: 0.5,
      speed: [0.6 * heightScale, 1.4 * heightScale],
      gravity: -2.2 * heightScale,
      drag: 2.2,
      size: moteSize,
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.2),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.9 : 0.35,
      each: clipBounds,
      depthOffset: (p) => (p.r[3] - 0.5) * doorW * (1 + 0.5 * p.u),
    });
  }

  // ---- 6. Dynamic light (`light`): warm pulse in rhythm with passing transoms.
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [colX * 0.35, 0],
    color: 'primary',
    intensity: (u) => (0.55 + 0.35 * pulse(Math.max(1, cycles || 1))(u)) * Math.min(1.6, 0.5 + 0.5 * glowAmt),
    radius: (doorW + beamReach) * 1.4 + 1.2,
    close: { alpha: keys([0, 1], [0.68, 0]) },
  });

  // ---- Audio & camera feel
  fx.feel({ at: 0, shake: 0.07, zoom: -0.025 });
  fx.feel({ when: 'stop', shake: 0.11, zoom: 0.03 });
  fx.sound('whoosh', { at: 0, volume: 0.42, pitch: 0.82 });
  fx.sound('portal', { loop: true, volume: 0.34, pitch: 0.74 });
  fx.sound('sparkle', { at: 0.35, volume: 0.26, pitch: 0.92 });
  fx.sound('whoosh', { when: 'stop', volume: 0.48, pitch: 1.15 });
}

export default defineEffect({
  id: 'portal.falling-dream-endless-drop',
  title: 'Falling Dream Endless Drop',
  category: 'portal',
  kind: 'lamprow',
  source: 'falling-dream-endless-drop/transom-glow-along-the-fall-line',
  use: 'A surreal endless fall beside a rising column of glowing transom windows; play centred on the falling character and stop when they wake or land.',
  find: {
    en: [
      'falling dream',
      'endless drop',
      'transom window',
      'floating doors',
      'surreal fall',
      'dream shaft',
      'sleep portal',
      'sky of doors',
    ],
    zh: ['坠落梦境', '无尽下坠', '门楣窗光', '漂浮门框', '梦境竖井', '超现实坠落'],
  },
  events: ['portal.open', 'debuff.sleep'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.6,
  // At max columnHeight 3.2, doorWidth 1.35 and beamReach 2.4, the column reaches +/-3.2 vertically and -2.4..+1.9 horizontally.
  extentMax: 3.6,
  elemental: true,
  params: {
    doorSpacing: {
      default: 1.15,
      min: 0.75,
      max: 1.75,
      about: 'Vertical spacing between stacked transom doorways in units; smaller packs more doors into the shaft.',
    },
    transomGlow: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Warmth and halo reach of each transom pane as the falling figure passes it.',
    },
    fallSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Doorways rising past per 2 s loop (rounded to a whole number so the loop has no jump), also scaling the upward air rush.',
    },
    columnHeight: {
      default: 2.3,
      min: 1.4,
      max: 3.2,
      about: 'Half-height of the visible falling doorway column in units.',
    },
    doorWidth: {
      default: 0.85,
      min: 0.5,
      max: 1.35,
      about: 'Width of each transom window and doorframe header in units.',
    },
    panes: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of vertical glass panes across each transom window; rounded to a whole number.',
    },
    beamReach: {
      default: 1.5,
      min: 0,
      max: 2.4,
      about: 'How far the warm transom light shafts spill across the fall line in units; 0 for none.',
    },
    airDensity: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Buoyant dust motes rising through the transom light per second; 0 for none.',
    },
  },
  variants: {
    amberCorridor: {
      about: 'A warm, hypnotic hotel-hallway dream with tightly stacked four-pane transoms and long golden spill shafts.',
      colors: ['#ffae42', '#7a3b2e', '#fff0b3'],
      speed: 0.75,
      params: { doorSpacing: 0.85, panes: 4, beamReach: 2.1, transomGlow: 1.55 },
    },
    abyssalPlunge: {
      about: 'A vertiginous high-speed plunge through tall, narrow cold-moonlight doorways and dense rushing air.',
      colors: ['#4da6ff', '#1e2f66', '#d9f4ff'],
      params: { fallSpeed: 4, columnHeight: 3.0, doorWidth: 0.65, airDensity: 28, beamReach: 1.15 },
    },
    noirShaft: {
      about: 'Stark wide-framed crimson doorways with broad two-pane transoms, no spill shafts and no drifting dust.',
      colors: ['#ff3b6b', '#33253d', '#ffe3ec'],
      params: { doorWidth: 1.2, doorSpacing: 1.5, panes: 2, beamReach: 0 },
      parts: { motes: { off: true } },
    },
    lucidDrift: {
      about: 'A weightless slow-motion lucid dream with widely spaced mint-and-violet windows and luminous floating motes.',
      colors: ['#5effd0', '#6d3bff', '#eafff8'],
      speed: 0.65,
      params: { fallSpeed: 1, doorSpacing: 1.6, transomGlow: 1.6, beamReach: 2.0, airDensity: 24 },
    },
    narrowWell: {
      about: 'A compact, tight-framed indigo doorway shaft with twin transom panes for narrow corridors or small figures.',
      colors: ['#2e7dff', '#1e1940', '#a8ecff'],
      scale: 0.84,
      params: { columnHeight: 1.75, doorWidth: 0.72, doorSpacing: 0.82, panes: 2, beamReach: 1.35, airDensity: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
