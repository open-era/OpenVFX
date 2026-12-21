import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, ShapeSpec, Vec2 } from '../../core/index.ts';
import {
  gliderWings,
  groundHazeLines,
  groundHazeWarp,
  sunbakedPlain,
} from '../../shapes/ambient-heat-haze-glider-wings.ts';

type Params =
  | 'hazeStrength'
  | 'hazeHeight'
  | 'groundSpan'
  | 'wingspan'
  | 'ribbonLength'
  | 'ribbonWidth'
  | 'wobble'
  | 'vapourCount'
  | 'glints';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const RELEASE = 0.6;
const TAU = Math.PI * 2;

// Layout in effect units (origin on the stationary ground surface the haze rises from).
const GX = 0.75; // glider centre x
const GY = 1.78; // glider centre y
const BANK = 0.3; // steady bank of the glider so its two wingtip trails leave above and below the wing
const WING_DIHEDRAL = 0.24; // matches the glider-wings shape default
const WING_YC0 = -0.14; // root chord centre in the glider-wings shape
const WING_TIP_UV = 0.93; // tip reach in the glider-wings shape
const WING_QUAD_W = 0.55; // wing quad half-width = wingspan * WING_QUAD_W
const WING_QUAD_H = 0.36; // wing quad half-height = wingspan * WING_QUAD_H
const GROUND_UV_TOP = 0.3; // horizon line in the sunbaked-plain shape
const GROUND_UV_BOT = -0.86; // foot of the plain in the sunbaked-plain shape
const GROUND_UV_HALF_X = 0.94; // widest reach of the plain in the sunbaked-plain shape
const GROUND_TOP_Y = 0.16; // world height of the plain's horizon
const GROUND_BOT_Y = -1.18; // world height of the plain's foot

// Closing curves over the release (0 at stop .. 1 at the end). Flat themes close by size only, so nothing ghosts.
const closeFlatSize = keys([0, 1], [0.45, 1], [0.82, 0], [1, 0]);
const closeSoftSize = keys([0, 1], [0.55, 0.88], [0.92, 0], [1, 0]);
const closeSoftAlpha = keys([0, 1], [0.35, 1], [0.9, 0], [1, 0]);
const closeRibbonSize = keys([0, 1], [0.3, 1], [0.86, 0], [1, 0]);
const closeRibbonAlpha = keys([0, 1], [0.3, 1], [0.86, 0], [1, 0]);
const closeParticleSize = keys([0, 1], [0.15, 1], [0.72, 0], [1, 0]);

/** Smoothstep on plain numbers for the ribbon taper. */
function sm(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Shared builder for full motion and the calm reduced-motion version. A glider crosses a hot sky trailing vapour
 * ribbons from its wingtips, while heat shimmers over the stationary sunbaked plain below.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { hazeStrength, hazeHeight, groundSpan, wingspan, ribbonLength, ribbonWidth, wobble, vapourCount, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const hz = hazeStrength * (0.65 + 0.35 * k);
  const calmWobble = calm ? wobble * 0.55 : wobble;

  // Seeded phases, once per play: each play looks a little different on the ridgeline, the glide and the vapour.
  const phBob = fx.rand.next() * TAU;
  const phBank = fx.rand.next() * TAU;
  const phDrift = fx.rand.next() * TAU;
  const phWaveA = fx.rand.next() * TAU;
  const phWaveB = fx.rand.next() * TAU;

  // ---- layout
  const groundHalfW = groundSpan / (2 * GROUND_UV_HALF_X);
  const groundHalfH = (GROUND_TOP_Y - GROUND_BOT_Y) / (GROUND_UV_TOP - GROUND_UV_BOT);
  const groundCy = GROUND_TOP_Y - GROUND_UV_TOP * groundHalfH;

  const hazeBottom = 0.1;
  const hazeTop = hazeHeight + 0.24;
  const hazeCy = (hazeBottom + hazeTop) * 0.5;
  const hazeHalfH = (hazeTop - hazeBottom) * 0.5;
  const hazeHalfW = (groundSpan * 0.5) / 0.92;

  const wingHalfW = wingspan * WING_QUAD_W;
  const wingHalfH = wingspan * WING_QUAD_H;
  const tipLocalX = WING_TIP_UV * wingHalfW;
  const tipLocalY = (WING_YC0 + WING_DIHEDRAL) * wingHalfH;

  const bob = (u: number): number => (calm ? 0 : 0.065 * Math.sin(u * TAU + phBob));
  const bank = (u: number): number => BANK + (calm ? 0 : 0.055 * Math.sin(u * TAU + phBank));
  const drift = (u: number): number => (calm ? 0 : 0.045 * Math.sin(u * TAU + phDrift));
  const tipAt = (u: number, side: -1 | 1): Vec2 => {
    const r = bank(u);
    const c = Math.cos(r);
    const s = Math.sin(r);
    const lx = side * tipLocalX;
    const ly = tipLocalY;
    return [GX + drift(u) + c * lx - s * ly, GY + bob(u) + s * lx + c * ly];
  };

  // ---- 1. Heat shimmer over the stationary plain. Declared first so a scene warp is drawn first in the frame.
  const linesSpec: ShapeSpec = {
    name: 'haze',
    pos: [0, hazeCy],
    size: [hazeHalfW, hazeHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : 0.94,
    glow: flat ? 0 : 0.65,
    p: {
      waves: Math.max(3, Math.round(2.4 + 1.3 * wobble)),
      curl: calmWobble,
      thick: 0.23 * Math.sqrt(Math.max(0.05, hz)),
      strength: Math.max(0.2, hz),
      drift: calm ? 0 : 3,
      solid: flat ? 1 : 0,
    },
    close: flat ? { size: closeFlatSize } : { size: closeSoftSize, alpha: closeSoftAlpha },
  };
  if (calm) {
    fx.shape(groundHazeLines, linesSpec);
  } else {
    fx.post(groundHazeWarp, {
      name: 'haze',
      anchored: true,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: 1,
      p: {
        width: groundSpan,
        height: hazeHeight * 1.3,
        strength: 0.18 * hazeStrength * Math.min(1.3, k),
        waves: Math.max(2, Math.round(2 + 1.6 * wobble)),
        wobble,
      },
      close: { alpha: closeSoftAlpha },
      fallback: { shape: groundHazeLines, spec: linesSpec },
    });
  }

  // ---- 2. The stationary sunbaked plain (object): the hot ground the shimmer rises from.
  fx.shape(sunbakedPlain, {
    name: 'ground',
    pos: [0, groundCy],
    size: [groundHalfW, groundHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: flat ? 0 : 0.22,
    p: { horizon: GROUND_UV_TOP, ridge: 1, cracks: 1 },
    close: flat ? { size: closeFlatSize } : { size: closeSoftSize, alpha: closeSoftAlpha },
  });

  // ---- 3. Wingtip vapour ribbons: two soft trails streaming back from the wingtips, behind the wing.
  const taper = (s: number): number => sm(0, 0.24, s) * (0.45 + 0.55 * s) * (0.45 + 0.55 * sm(1.0, 0.92, s));
  const ribBase = ribbonWidth * k;
  for (const side of [-1, 1] as const) {
    const phase = side < 0 ? phWaveA : phWaveB;
    const dir = side < 0 ? 1 : -1;
    const freq = side < 0 ? 1.35 : 1.15;
    const liftAmt = (side < 0 ? 0.16 : 0.1) + 0.03 * wobble;
    const fallAmt = side < 0 ? 0.1 : 0.22;
    fx.ribbon({
      name: 'wingtipRibbons',
      segments: 28,
      path: (s, u) => {
        const tip = tipAt(u, side);
        const f = 1 - s; // 0 at the head (wingtip), 1 at the tail
        const back = f * ribbonLength;
        const amp = 0.14 * wobble * Math.pow(f, 0.85) * (calm ? 0.35 : 1);
        const travel = calm ? 0 : u * TAU * dir;
        const wave = amp * Math.sin(f * freq * TAU + phase + travel);
        const curl = 0.035 * ribbonLength * f * f * Math.sin(f * 1.6 * TAU + phase * 1.3 + (calm ? 0 : u * TAU));
        const lift = liftAmt * f - fallAmt * f * f;
        return [tip[0] - back + curl, tip[1] + lift + wave];
      },
      width: (u) => ribBase * (0.9 + 0.1 * Math.sin((calm ? 0 : u * TAU * 2) + phase)),
      taper,
      color: ['secondary', 'primary', 'core'],
      alpha: flat ? 1 : 0.88,
      glow: flat ? 0 : 0.7,
      close: { size: closeRibbonSize, alpha: closeRibbonAlpha },
    });
  }

  // ---- 4. The glider wings (object): banks and bobs gently as they glide across the sky.
  fx.shape(gliderWings, {
    name: 'wing',
    pos: (u) => [GX + drift(u), GY + bob(u)],
    rot: (u) => bank(u),
    size: [wingHalfW, wingHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: flat ? 0 : 0.35,
    p: { dihedral: WING_DIHEDRAL, chord: 0.36, sweep: 0.85 },
    close: flat ? { size: closeFlatSize } : { size: closeSoftSize, alpha: closeSoftAlpha },
  });

  // ---- 5. Soft vapour puffs peeling off each wingtip and drifting back in the slipstream.
  const flatSize = flat ? 0.66 : 1;
  const puffRate = vapourCount * (calm ? 0.5 : 1) * fx.intensity * 0.5;
  const cBank = Math.cos(BANK);
  const sBank = Math.sin(BANK);
  for (const side of [-1, 1] as const) {
    const lx = side * tipLocalX;
    const tx = GX + cBank * lx - sBank * tipLocalY;
    const ty = GY + sBank * lx + cBank * tipLocalY;
    fx.sprites({
      name: 'vapourPuffs',
      sprite: 'puff',
      rate: puffRate,
      life: [0.55, 1.0],
      from: { shape: 'point', at: [tx, ty] },
      dir: Math.PI + side * 0.06,
      spread: 0.5,
      speed: calm ? [0.15, 0.4] : [0.25, 0.75],
      drag: 1.4,
      gravity: -0.25,
      size: [0.09 * k * flatSize, 0.16 * k * flatSize],
      sizeOver: keys([0, 0.3], [0.45, 1], [0.75, 0.85], [1, 0]),
      alphaOver: fade(0.18, 0.5),
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.55,
      close: { size: closeParticleSize },
    });
  }

  // ---- 6. Tiny buoyant heat flecks lifting off the hot ground and blinking inside the shimmer.
  const glintRate = glints * (calm ? 0.35 : 1) * fx.intensity;
  const glintFlat = flat ? 0.42 : 1;
  fx.sprites({
    name: 'heatGlints',
    sprite: 'mote',
    rate: glintRate,
    life: [0.5, 1.0],
    from: { shape: 'box', w: groundSpan * 0.8, h: hazeHeight * 0.55, at: [0, 0.28 + hazeHeight * 0.28] },
    dir: Math.PI / 2,
    spread: 0.7,
    speed: calm ? [0.06, 0.18] : [0.1, 0.3],
    drag: 0.8,
    gravity: -0.4,
    size: [0.05 * k * glintFlat, 0.085 * k * glintFlat],
    aspect: [1.3, 2.2],
    rot: 0,
    sizeOver: keys([0, 0.25], [0.35, 1], [0.8, 0.7], [1, 0]),
    alphaOver: fade(0.2, 0.45),
    color: ['accent', 'core', 'primary'],
    glow: flat ? 0 : 0.85,
    close: { size: closeParticleSize },
  });

  // Soft looping wind and heat shimmer, stopped cleanly with the play.
  fx.sound('wind', { loop: true, volume: Math.min(0.5, 0.14 + 0.12 * hazeStrength), pitch: 0.85 });
  fx.sound('shimmer', { loop: true, volume: Math.min(0.4, 0.1 + 0.08 * hazeStrength), pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.heat-haze-glider-wings',
  title: 'Heat Haze Glider Wings',
  category: 'ambient',
  kind: 'shimmer',
  objects: ['ground', 'wing'],
  use: 'Hang heat shimmer over a sunbaked plain while a glider crosses the sky trailing vapour ribbons from its wingtips; place it over hot ground in an ambient sky scene.',
  find: {
    en: ['heat haze trailing glider wings', 'glider wing heat haze', 'wingtip vapour ribbons', 'heat shimmer glider', 'mirage under glider wings', 'sunbaked plain heat shimmer', 'trailing vapour wings'],
    zh: ['热浪滑翔翼', '翼尖水汽拖尾', '热雾中的滑翔机', '烈日地面热浪', '滑翔机热空气'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.6,
  extentMax: 3.9,
  center: [0, 0.7],
  needs: ['scene-image'],
  params: {
    hazeStrength: { default: 1, min: 0.35, max: 2, about: 'How strongly the hot ground shimmers: 0.35 is a faint ripple, 2 is blistering air.' },
    hazeHeight: { default: 1.15, min: 0.65, max: 1.7, about: 'Height of the shimmering air column above the ground in units.' },
    groundSpan: { default: 4.5, min: 3.4, max: 6, about: 'Width of the stationary sunbaked plain the haze shimmers over, in units.' },
    wingspan: { default: 1.95, min: 1.2, max: 2.5, about: 'Full wingspan of the glider crossing the sky, in units.' },
    ribbonLength: { default: 2.05, min: 1.3, max: 3.2, about: 'Length of each wingtip vapour ribbon trailing behind the glider, in units.' },
    ribbonWidth: { default: 0.26, min: 0.14, max: 0.4, about: 'Full thickness of the wingtip vapour ribbons, in units.' },
    wobble: { default: 1, min: 0.3, max: 2, about: 'How wavy the rising heat bands and the drifting vapour ribbons are.' },
    vapourCount: { default: 14, min: 4, max: 32, about: 'Soft vapour puffs shed from both wingtips per second.' },
    glints: { default: 12, min: 3, max: 30, about: 'Tiny heat flecks lifting off the hot ground per second.' },
  },
  variants: {
    desertNoon: {
      about: 'Scorching clear desert noon: tall amber-gold shimmer, wide sunlit plain and thin dry vapour trails.',
      colors: ['#ffb347', '#c2571a', '#ffe08a', '#ffe8b0'],
      speed: 0.85,
      params: { hazeStrength: 1.7, hazeHeight: 1.5, wobble: 1.4, ribbonWidth: 0.17, vapourCount: 8, glints: 18 },
    },
    dawnGlide: {
      about: 'Cool misty dawn glide: pale blue-silver air, long soft vapour ribbons and only a low gentle ground haze.',
      colors: ['#8fd3ff', '#2d5f8a', '#d8f4ff', '#f0fbff'],
      speed: 0.72,
      params: { hazeStrength: 0.6, hazeHeight: 0.85, ribbonLength: 2.9, ribbonWidth: 0.31, vapourCount: 22, glints: 6, wobble: 0.8 },
    },
    sailplane: {
      about: 'Broad-winged sailplane: huge wings trailing bold wide vapour ribbons over a shimmering plain.',
      colors: ['#e8eef2', '#4a5a6a', '#ffd27a', '#fff3d8'],
      params: { wingspan: 2.35, ribbonWidth: 0.38, ribbonLength: 2.9, wobble: 0.7, vapourCount: 24, glints: 10 },
    },
    lowPass: {
      about: 'Fast low pass over shimmering hot ground: compact glider, short tight vapour ribbons and intense heat shimmer.',
      colors: ['#ff9f68', '#7a2d18', '#ffcf6b', '#ffe6c2'],
      speed: 1.35,
      params: { hazeStrength: 1.5, hazeHeight: 0.78, groundSpan: 5.6, wingspan: 1.35, ribbonLength: 1.7, ribbonWidth: 0.18, wobble: 1.7, vapourCount: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
