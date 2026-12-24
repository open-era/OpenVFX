import { bump, clamp01, defineEffect, ease, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { pickerCrosshairRing, pickerFrameBezel, pickerGradientSquare } from '../../shapes/ui-colour-picker-gradient-drag.ts';

type Params = 'size' | 'crosshairSpeed' | 'squareGlow' | 'snapRadius' | 'gridLines' | 'trailWidth' | 'hueBar' | 'sparkles';

const UP = Math.PI / 2;
/** Two seconds: a whole number of frames at both 15 fps (toon) and 12 fps (pixel) for smooth stepped loops. */
const PERIOD = 2;
/** Opening panel unfold duration in seconds. */
const OPEN = 0.24;
/** Release duration after stop() in seconds. */
const RELEASE = 0.45;
/** Square half-size inside its quad half-size, leaving generous margin for the side hue bar and outer glow. */
const SQUARE_UV = 0.58;
/** Ratio mapping effect `size` to the picker panel quad half-size. */
const QUAD_RATIO = 1 / 0.72;

/**
 * Closing size curve for the picker panel over release (0..1): gives a crisp tactile snap pulse,
 * then collapses cleanly to zero well before the release finishes.
 */
function closePanel(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e < 0.14
      ? 1 + 0.05 * ease.out(e / 0.14)
      : 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.56)));
    return s < (flat ? 0.24 : 0.06) ? 0 : s;
  };
}

/**
 * Normalised (-1..1) drag position inside the saturation square at layer phase u (0..1).
 * Uses live reactive inputs `x` and `y` when supplied by the game (`handle.set('x', ...)`),
 * falling back to a smooth seamless Lissajous drag sweep across bright, vivid and deep corners.
 */
function sampleDrag(fx: Fx<Params>, u: number, cycles: number, reach: number, phase: number, calm: boolean): [number, number] {
  const ix = fx.input('x', 999);
  const iy = fx.input('y', 999);
  const hasLive = ix >= -2 && ix <= 2 && iy >= -2 && iy <= 2;
  if (hasLive) {
    return [Math.max(-0.82, Math.min(0.82, ix * 0.82)), Math.max(-0.82, Math.min(0.82, iy * 0.82))];
  }
  if (calm) {
    return [0.22 * reach * Math.cos(phase * TAU), 0.18 * reach * Math.sin(phase * TAU)];
  }
  const a = TAU * (u * cycles + phase);
  const mx = reach * Math.sin(a);
  const my = reach * 0.88 * Math.sin(2 * a + 0.65);
  return [mx, my];
}

/** Both standard and reduced-motion versions share one builder; `calm` holds the crosshair steady without flicker. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const quad = S * QUAD_RATIO;
  const scale = S / 1.45;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  const speed = fx.p.crosshairSpeed;
  const glowAmt = fx.p.squareGlow;
  const snap = fx.p.snapRadius;
  const grid = Math.round(fx.p.gridLines);
  const hueBar = fx.p.hueBar;
  const barW = hueBar > 0 ? Math.min(0.16, 0.105 * hueBar) : 0;
  // Center the square cleanly when the side hue strip is hidden; nudge left when it is shown so the full panel stays centered.
  const cxOff = barW > 0 ? -(barW * 0.68 + 0.035) : 0;
  const sqHalf = SQUARE_UV;
  const frameW = Math.min(0.075, 0.044 * chunk);

  // Integer cycle count keeps the drag loop seamless; reach and trailing wake lag also scale with crosshairSpeed.
  const dragCycles = Math.max(1, Math.round(speed));
  const dragReach = Math.min(0.75, 0.44 + 0.14 * speed);
  const trailLag = Math.min(0.28, 0.1 + 0.075 * speed);

  // Convert normalised square coordinates (-1..1) into effect world units (x, y).
  const toWorld = (nx: number, ny: number): Vec2 => [
    (cxOff + nx * sqHalf) * quad,
    ny * sqHalf * quad,
  ];

  // Crosshair position at u, and its trailing wake position a beat earlier.
  const headNorm = (u: number): [number, number] => sampleDrag(fx, u, dragCycles, dragReach, phase, calm);
  const tailNorm = (u: number): [number, number] => {
    const ix = fx.input('x', 999);
    const iy = fx.input('y', 999);
    if (ix >= -2 && ix <= 2 && iy >= -2 && iy <= 2) {
      return [Math.max(-0.82, Math.min(0.82, ix * 0.68)), Math.max(-0.82, Math.min(0.82, iy * 0.68))];
    }
    return sampleDrag(fx, ((u - trailLag) % 1 + 1) % 1, dragCycles, dragReach, phase, calm);
  };

  // Starting position (u = 0) so the opening handoff matches the standing loop with zero jump.
  const [startMx, startMy] = headNorm(0);
  const [startTx, startTy] = tailNorm(0);
  const startWorld = toWorld(startMx, startMy);

  // Crosshair marker quad size scales smoothly with snapRadius and panel size; larger & bolder so it pops on every theme.
  const markerQuad = (0.44 + 0.2 * snap) * scale;
  const markerSnapUv = Math.min(0.84, 0.44 + 0.2 * snap);
  const markerRingUv = Math.max(0.22, 0.36 / (0.8 + 0.2 * snap));
  const markerRingW = Math.min(0.16, 0.095 * Math.sqrt(chunk));

  const shut = closePanel(flat);
  const closeShape = { size: shut };
  const closeFrame = { size: shut, p: { frameW: keys([0, 1.2], [0.2, 1], [0.58, 0]) } };
  // Crosshair clicks off cleanly inside the square before the panel begins collapsing.
  const closeCrosshair = {
    size: keys([0, 1.15], [0.14, 1.0], [0.3, 0]),
    p: { ringW: keys([0, 1.2], [0.14, 1.0], [0.28, 0]) },
  };
  const closeRibbon = { size: keys([0, 1], [0.28, 0]), alpha: keys([0, 1], [0.28, 0]) };
  const closeParticles = { size: keys([0, 1], [0.3, 0]) };

  // ---- Opening (0..OPEN): picker square unfolds crisply into place and crosshair snaps onto its start point inside the field.
  const openSize = (u: number): number => quad * (0.46 + 0.54 * ease.outBack(u));
  const openPos = (u: number): Vec2 => {
    const f = 0.46 + 0.54 * ease.outBack(u);
    return [startWorld[0] * f, startWorld[1] * f];
  };

  fx.shape(pickerGradientSquare, {
    name: 'gradientField', loop: false, dur: OPEN, size: openSize,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.35,
    p: {
      cxOff, halfSize: sqHalf, corner: 0.08,
      mx: startMx, my: startMy, tx: startTx, ty: startTy,
      glow: ramp(glowAmt * 1.35, glowAmt, ease.outCubic), grid, solid: flat ? 1 : 0,
    },
    close: closeShape,
  });

  fx.shape(pickerFrameBezel, {
    name: 'bezel', loop: false, dur: OPEN, size: openSize,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.5,
    p: { cxOff, halfSize: sqHalf, corner: 0.08, frameW, barW, thumbY: startMy, glow: glowAmt, solid: flat ? 1 : 0 },
    close: closeFrame,
  });

  fx.shape(pickerCrosshairRing, {
    name: 'crosshair', loop: false, dur: OPEN, pos: openPos,
    size: (u) => markerQuad * (0.48 + 0.52 * ease.outBack(u)),
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.9,
    p: { ringR: markerRingUv, ringW: markerRingW, snapR: markerSnapUv, pulse: 0.9, solid: flat ? 1 : 0 },
    close: closeCrosshair,
  });

  // Crisp opening snap-in ring pulsing right after the square opens around the crosshair start point.
  if (flat) {
    fx.shape(solidRing, {
      name: 'crosshair', loop: false, at: 0.14, dur: 0.22, pos: startWorld, size: markerQuad * 1.4,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.28, 0.84, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'crosshair', loop: false, at: 0.14, dur: 0.24, pos: startWorld, size: markerQuad * 1.4,
      color: 'accent', color2: 'core', glow: 0.95, alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.28, 0.84, ease.outCubic), width: ramp(0.12, 0.025, ease.outCubic), bloom: 0.8 },
    });
  }

  // ---- Standing reactive loop (at: OPEN, period: 2 s).
  fx.shape(pickerGradientSquare, {
    name: 'gradientField', at: OPEN, size: quad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.35,
    p: {
      cxOff, halfSize: sqHalf, corner: 0.08,
      mx: (u) => headNorm(u)[0],
      my: (u) => headNorm(u)[1],
      tx: (u) => tailNorm(u)[0],
      ty: (u) => tailNorm(u)[1],
      glow: glowAmt, grid, solid: flat ? 1 : 0,
    },
    close: closeShape,
  });

  fx.shape(pickerFrameBezel, {
    name: 'bezel', at: OPEN, size: quad,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.5,
    p: {
      cxOff, halfSize: sqHalf, corner: 0.08, frameW, barW,
      thumbY: (u) => headNorm(u)[1],
      glow: glowAmt, solid: flat ? 1 : 0,
    },
    close: closeFrame,
  });

  // Luminous drag ribbon trailing smoothly behind the sliding crosshair (stays locked to the drag path under wind/lift).
  const ribbonW = (flat ? 0.145 : 0.175) * fx.p.trailWidth * scale;
  fx.ribbon({
    name: 'dragTrail', at: OPEN,
    path: (s, u) => {
      // s = 0 is the trailing wake end; s = 1 is right at the crosshair ring.
      const ix = fx.input('x', 999);
      const iy = fx.input('y', 999);
      if (ix >= -2 && ix <= 2 && iy >= -2 && iy <= 2) {
        const [hx, hy] = headNorm(u);
        const [tx, ty] = tailNorm(u);
        return toWorld(lerp(tx, hx, s), lerp(ty, hy, s));
      }
      if (calm) {
        const [hx, hy] = headNorm(u);
        return toWorld(hx - (1 - s) * 0.28, hy - (1 - s) * 0.14);
      }
      const uu = ((u - (1 - s) * trailLag) % 1 + 1) % 1;
      const [px, py] = sampleDrag(fx, uu, dragCycles, dragReach, phase, false);
      return toWorld(px, py);
    },
    head: 1, tail: 0,
    width: ribbonW,
    taper: (s) => Math.pow(clamp01(s), 1.25),
    color: soft ? ['accent', 'primary', 'core'] : 'accent',
    alpha: soft ? 0.88 : 1,
    glow: 0.9,
    segments: 22,
    close: closeRibbon,
  });

  // Sliding crosshair ring & snap-radius reticle on top of the trail.
  fx.shape(pickerCrosshairRing, {
    name: 'crosshair', at: OPEN,
    pos: (u) => {
      const [mx, my] = headNorm(u);
      return toWorld(mx, my);
    },
    size: markerQuad,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.95,
    p: {
      ringR: markerRingUv, ringW: markerRingW, snapR: markerSnapUv,
      pulse: (u) => (calm ? 0.72 : 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(u * TAU * dragCycles * 2))),
      solid: flat ? 1 : 0,
    },
    close: closeCrosshair,
  });

  // Drifting pigment glints rising gently off the glowing saturation field (buoyant negative gravity responds to game gravity & wind).
  const sqWorld = sqHalf * quad;
  fx.sprites({
    name: 'sparkles', sprite: 'flare', rate: fx.p.sparkles * fx.intensity, life: [0.45, 1.0],
    from: { shape: 'box', w: sqWorld * 1.5, h: sqWorld * 1.5, at: [cxOff * quad, 0] },
    dir: UP, spread: 0.7, speed: [0.22 * scale, 0.5 * scale], gravity: -0.95 * scale, drag: 1.4,
    size: pix ? [0.068 * scale, 0.105 * scale] : [0.08 * scale, 0.145 * scale],
    sizeOver: bump(0.4), ...(pix ? {} : { alphaOver: bump(0.4) }),
    spin: calm || pix ? 0 : [-2.6, 2.6],
    color: ['core', 'accent', 'primary'], glow: 1, close: closeParticles,
  });

  // Soft UI glow light matching the picker panel.
  fx.light({
    name: 'light', color: 'primary',
    intensity: (u) => (0.45 + 0.35 * glowAmt) * (calm ? 0.9 : 0.85 + 0.15 * Math.cos(u * TAU * dragCycles)),
    radius: 2.5 * S + 0.6,
    close: { alpha: keys([0, 1], [0.15, 1.2], [0.68, 0]) },
  });

  // ---- Ending (when: 'stop'): crisp colour-confirm lock ring and falling pigment sparks as the picker closes.
  if (flat) {
    fx.shape(solidRing, {
      name: 'crosshair', when: 'stop', dur: 0.19, pos: [cxOff * quad, 0], size: quad * 0.98,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.56, 0.84, ease.outCubic), width: ramp(0.11, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'crosshair', when: 'stop', dur: 0.2, pos: [cxOff * quad, 0], size: quad * 0.98,
      color: 'accent', color2: 'core', glow: 0.95, alpha: keys([0, 0.85], [0.25, 0.9], [1, 0]),
      p: { radius: ramp(0.56, 0.84, ease.outCubic), width: ramp(0.065, 0.02, ease.outCubic), bloom: 0.72 },
    });
  }

  // Crisp selection-confirm pigment sparks falling under real gravity; finish cleanly before release ends.
  fx.sprites({
    name: 'sparkles', when: 'stop', at: flat ? 0.03 : 0.01, sprite: 'spark', count: Math.max(0, fx.p.sparkles) * 0.9 * k,
    life: flat ? [0.14, 0.22] : [0.18, 0.28],
    from: { shape: 'box', w: sqWorld * 1.35, h: sqWorld * 1.35, at: [cxOff * quad, 0] },
    speed: [0.9 * scale, 2.0 * scale], drag: 4.0, gravity: 3.2,
    size: pix ? [0.055 * scale, 0.085 * scale] : [0.065 * scale, 0.105 * scale],
    aspect: pix ? [1, 1.4] : [1.8, 3.0],
    sizeOver: flat ? keys([0, 1], [0.7, 0.8], [1, 0]) : fall(0.35),
    ...(flat ? {} : { alphaOver: fall(0.5) }),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  fx.sound('sparkle', { volume: 0.55 });
  fx.sound('pop', { when: 'stop', volume: 0.6 });
  if (!calm) {
    fx.feel({ shake: 0.02, zoom: 0.008 });
    fx.feel({ when: 'stop', shake: 0.03 });
  }
}

export default defineEffect({
  id: 'ui.colour-picker-gradient-drag',
  title: 'Colour picker gradient drag',
  category: 'ui',
  kind: 'hud',
  objects: ['bezel'],
  use: 'A reactive paint-interface saturation square with a sliding ring crosshair, trailing illumination halo, snap-radius reticle and side accent strip. Drive it live with inputs x and y (-1..1) during a colour drag and stop it on release.',
  find: {
    en: ['colour picker', 'color picker', 'gradient drag', 'saturation square', 'crosshair slide', 'hue picker', 'swatch drag', 'paint ui', 'palette selector'],
    zh: ['拾色器', '取色器', '渐变拖拽', '饱和度方块', '色板准星', '调色板'],
  },
  events: ['ui.target'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  // At max size 2.2 with max snapRadius, trailWidth and drifting sparkles, everything stays inside 3.9 units.
  extentMax: 3.9,
  elemental: true,
  params: {
    size: { default: 1.45, min: 0.75, max: 2.2, about: 'Half-size of the colour picker square in units.' },
    crosshairSpeed: { default: 1, min: 0.5, max: 2.5, about: 'Glide speed, sweep reach and trailing wake length of the crosshair ring across the gradient square.' },
    squareGlow: { default: 1, min: 0.2, max: 2, about: 'Brightness and spread of the soft illumination halo trailing under the moving crosshair.' },
    snapRadius: { default: 1, min: 0.35, max: 2, about: 'Radius of the precision snap-guide ring and reticle ticks around the crosshair marker.' },
    gridLines: { default: 4, min: 0, max: 8, about: 'Calibration grid divisions faintly lit across the gradient square; 0 for an unbroken smooth gradient.' },
    trailWidth: { default: 1, min: 0.35, max: 2, about: 'Thickness of the luminous drag trail gliding behind the crosshair marker.' },
    hueBar: { default: 1, min: 0, max: 1.8, about: 'Width of the side accent slider strip beside the square; 0 hides the strip while keeping the frame.' },
    sparkles: { default: 10, min: 0, max: 26, about: 'Drifting pigment glints rising from the gradient drag per second; 0 for none.' },
  },
  variants: {
    ultramarine: {
      about: 'Studio ultramarine square running from crisp pale core to deep royal indigo with a glowing cyan bezel and reticle.',
      colors: ['#3c8dff', '#0d1b6e', '#7ce8ff'],
      params: { squareGlow: 1.4, snapRadius: 1.25, gridLines: 4 },
    },
    vermilion: {
      about: 'A warm vermilion-to-crimson colour square framed in bright gold with a fast sweep and wide drag ribbon.',
      colors: ['#ff4d2e', '#6e0d1c', '#ffd447'],
      params: { crosshairSpeed: 1.8, trailWidth: 1.6, squareGlow: 1.5, sparkles: 18 },
    },
    emerald: {
      about: 'A cool jade-and-forest palette picker with a fine eight-cell calibration grid, wide side strip and bold snap ring.',
      colors: ['#2ee89a', '#0c4a38', '#b8ff6b'],
      params: { gridLines: 8, snapRadius: 1.75, hueBar: 1.5 },
    },
    minimal: {
      about: 'A compact frameless saturation square with no side strip, no calibration grid, no drag trail and no drifting sparkles.',
      params: { size: 0.9, gridLines: 0, hueBar: 0, sparkles: 0, squareGlow: 0.6 },
      parts: { dragTrail: { off: true } },
      volume: 0.5,
    },
    precision: {
      about: 'An oversized studio colour picker with a bold snap-radius reticle, dense calibration grid and bright illumination halo.',
      params: { size: 2.0, gridLines: 6, snapRadius: 1.85, squareGlow: 1.8, trailWidth: 1.4, sparkles: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
