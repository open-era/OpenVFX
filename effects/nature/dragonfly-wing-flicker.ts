import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { dragonflyGauzeWing, shoulderLightSeam } from '../../shapes/nature-dragonfly-wing-flicker.ts';

type Params =
  | 'wingSpan'
  | 'unfoldSpeed'
  | 'gauzeGlow'
  | 'spreadAngle'
  | 'tremor'
  | 'veinDensity'
  | 'glints'
  | 'motes';

/** Total play duration in seconds. */
const DURATION = 1.85;

/**
 * Shared builder for both normal and reduced-motion plays.
 * In `calm` (reduced-motion) mode: minimal wing tremor and gentler sparkle speed while keeping the full
 * shoulder-seam split, staggered four-wing gauze unfold, dusk sheen, and silk audio intact.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const span = fx.p.wingSpan;
  const unfoldSpd = fx.p.unfoldSpeed;
  const gGlow = fx.p.gauzeGlow;
  const spread = fx.p.spreadAngle;
  const tremorAmp = calm ? 0.012 : 0.065 * fx.p.tremor;
  const veins = fx.p.veinDensity;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const hot: Role = 'core';

  // ---- 3D layout: a shoulder seam faces the viewer, the forewing pair sweeps forward toward the viewer and the
  // hindwing pair sweeps back behind it, so the four gauze wings stand at distinct depths and angles in space.
  const FORE_YAW = 0.46;
  const HIND_YAW = -0.48;
  const FORE_Z = 0.08;
  const HIND_Z = -0.09;

  // Wing quad dimensions: wing root sits at -0.76 of quad width, so placing center at side * quadW * 0.74 pins root at the seam!
  const foreW = span * 0.68 * (flat ? Math.sqrt(chunk) : 1);
  const foreH = span * 0.40 * (flat ? Math.sqrt(chunk) : 1);
  const hindW = span * 0.60 * (flat ? Math.sqrt(chunk) : 1);
  const hindH = span * 0.42 * (flat ? Math.sqrt(chunk) : 1);

  // Unfold timing controlled cleanly by unfoldSpeed: faster values snap open earlier and hold dusk sheen longer
  const unfoldFrac = Math.min(0.42, 0.26 / unfoldSpd);
  const hindDelay = Math.min(0.24, 0.14 / unfoldSpd);

  // ---- 1. Shoulder-Blade Light Seam (`shoulderSeam`): pale vertical slit opening along the back as wings slide out.
  fx.shape(shoulderLightSeam, {
    name: 'shoulderSeam',
    at: 0,
    dur: DURATION * 0.9,
    pos: [0, 0.04, 0.02],
    facing: [0, 0, 1],
    size: [0.48 + 0.12 * gGlow, 1.24 + 0.22 * spread],
    color: 'primary',
    color2: hot,
    color3: 'accent',
    glow: soft ? 0.92 : 0,
    alpha: flat ? (u) => (u < 0.94 ? 1 : 0) : keys([0, 0], [0.1, 0.96], [0.68, 0.72], [1, 0]),
    p: {
      open: (u) => {
        const o = keys([0, 0.12], [0.14, 1], [0.62, 0.78], [1, 0])(u);
        return flat && o < 0.22 ? 0 : o;
      },
      glowAmt: gGlow,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'shoulderSeam',
      at: 0,
      dur: DURATION * 0.92,
      pos: [0, 0.04, 0.0],
      facing: [0, 0, 1],
      size: [span * 0.65 + 0.35, span * 0.55 + 0.35],
      color: 'accent',
      color2: hot,
      glow: 0.88,
      alpha: keys([0, 0], [0.16, 0.34 + 0.16 * gGlow], [0.68, 0.24], [1, 0]),
      p: { power: 1.8 },
    });
  }

  fx.light({
    name: 'shoulderSeam',
    at: 0,
    dur: DURATION,
    pos: [0, 0.06],
    color: 'accent',
    intensity: keys([0, 0], [0.18, 0.85 + 0.3 * gGlow], [0.66, 0.72], [1, 0]),
    radius: span * 1.45 + 1.4,
  });

  // Helper to compute pinned-root center for a wing angled by `angle` from root `(rootX, rootY)`
  const wingCenter = (rootX: number, rootY: number, side: number, quadW: number, angle: number): [number, number] => {
    const dist = quadW * 0.74;
    return [rootX + side * Math.cos(angle) * dist, rootY + Math.sin(angle) * dist];
  };
  // Center in space for a wing yawed by `yaw` about the vertical axis (tips toward the viewer when yaw > 0):
  // the planar x/y stay the 2D projection, and z carries the wing plane through the same root hinge.
  const wingCenter3 = (rootX: number, rootY: number, rootZ: number, side: number, quadW: number, angle: number,
    yaw: number): [number, number, number] => {
    const dist = quadW * 0.74;
    return [rootX + side * Math.cos(angle) * dist, rootY + Math.sin(angle) * dist,
      rootZ + Math.sin(yaw) * Math.cos(angle) * dist];
  };
  const wingFacing = (side: number, yaw: number): [number, number, number] =>
    [-side * Math.sin(yaw), 0, Math.cos(yaw)];

  // ---- 2. Upper Forewings (`forewings`): first pair slides out of the seam, trembles briefly, then steadies in dusk light.
  const wingEnd = DURATION - 0.06;
  const closeStartT = DURATION * 0.74;
  const foreAt = 0.06;
  const foreDur = wingEnd - foreAt;
  const foreCloseU = (closeStartT - foreAt) / foreDur;
  for (let side = -1; side <= 1; side += 2) {
    const rootX = side * 0.06;
    const rootY = 0.12;
    const targetAng = 0.16 + spread * 0.72;
    const angAt = (u: number): number => {
      const lift = ease.outBack(Math.min(1, u / unfoldFrac));
      // Rapid dragonfly wing-tip tremor right after opening, damping completely still as it catches the dusk!
      const damp = Math.exp(-Math.max(0, u - unfoldFrac * 0.5) * 6.5) * smoothstepJS(0.05, 0.16, u);
      const flutter = Math.sin(u * Math.PI * 16 + (side < 0 ? 0.4 : 0)) * tremorAmp * damp;
      return (-0.35 + (targetAng + 0.35) * lift) + flutter;
    };

    fx.shape(dragonflyGauzeWing, {
      name: 'forewings',
      at: foreAt,
      dur: foreDur,
      pos: (u) => wingCenter3(rootX, rootY, FORE_Z, side, foreW, angAt(u), FORE_YAW),
      facing: wingFacing(side, FORE_YAW),
      size: [foreW, foreH],
      rot: (u) => side * angAt(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.58 + 0.28 * gGlow : 0,
      alpha: flat ? (u) => (u < 0.94 ? 1 : 0) : keys([0, 0], [0.08, 0.96], [0.76, 0.9], [1, 0]),
      p: {
        side,
        hind: 0,
        unfold: (u) => ease.out(Math.min(1, u / unfoldFrac)),
        veins,
        glowAmt: gGlow,
        sheen: (u) => ease.inOut(Math.min(1, u * 1.18)),
        close: (u) => {
          if (u < foreCloseU) return 0;
          const c = ease.in((u - foreCloseU) / (1 - foreCloseU));
          return flat && c > 0.76 ? 1 : c;
        },
      },
    });
  }

  // ---- 3. Lower Hindwings (`hindwings`): second pair fans out a beat behind the forewings to complete the four-wing silhouette.
  const hindAt = 0.06 + hindDelay;
  const hindDur = Math.max(0.75, wingEnd - hindAt);
  const hindCloseU = Math.max(0.55, (closeStartT - hindAt) / hindDur);
  for (let side = -1; side <= 1; side += 2) {
    const rootX = side * 0.05;
    const rootY = -0.06;
    const targetAng = -(0.12 + spread * 0.78);
    const angAt = (u: number): number => {
      const lift = ease.outBack(Math.min(1, u / unfoldFrac));
      const damp = Math.exp(-Math.max(0, u - unfoldFrac * 0.5) * 6.2) * smoothstepJS(0.05, 0.16, u);
      const flutter = Math.sin(u * Math.PI * 15 + 1.1 + (side < 0 ? 0.4 : 0)) * tremorAmp * 1.08 * damp;
      return (-0.65 + (targetAng + 0.65) * lift) + flutter;
    };

    fx.shape(dragonflyGauzeWing, {
      name: 'hindwings',
      at: hindAt,
      dur: hindDur,
      pos: (u) => wingCenter3(rootX, rootY, HIND_Z, side, hindW, angAt(u), HIND_YAW),
      facing: wingFacing(side, HIND_YAW),
      size: [hindW, hindH],
      rot: (u) => side * angAt(u),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.62 + 0.28 * gGlow : 0,
      alpha: flat ? (u) => (u < 0.94 ? 1 : 0) : keys([0, 0], [0.08, 0.94], [0.76, 0.88], [1, 0]),
      p: {
        side,
        hind: 1,
        unfold: (u) => ease.out(Math.min(1, u / unfoldFrac)),
        veins,
        glowAmt: gGlow,
        sheen: (u) => ease.inOut(Math.min(1, u * 1.18)),
        close: (u) => {
          if (u < hindCloseU) return 0;
          const c = ease.in((u - hindCloseU) / (1 - hindCloseU));
          return flat && c > 0.76 ? 1 : c;
        },
      },
    });
  }

  // ---- 4. Silk-Draw Unfold Trails (`silkTrails`): pale silk ribbons streaming out of the shoulder seam along each wing's arc.
  const silkW = (0.065 + 0.03 * gGlow) * k * (flat ? Math.sqrt(chunk) : 1);
  const trailSpecs = [
    { side: -1, y0: 0.12, ang: 0.16 + spread * 0.72, len: span * 0.96, at: 0.05, yaw: FORE_YAW, z0: FORE_Z },
    { side: 1, y0: 0.12, ang: 0.16 + spread * 0.72, len: span * 0.96, at: 0.05, yaw: FORE_YAW, z0: FORE_Z },
    { side: -1, y0: -0.06, ang: -(0.12 + spread * 0.78), len: span * 0.84, at: hindAt, yaw: HIND_YAW, z0: HIND_Z },
    { side: 1, y0: -0.06, ang: -(0.12 + spread * 0.78), len: span * 0.84, at: hindAt, yaw: HIND_YAW, z0: HIND_Z },
  ];
  const silkDur = Math.max(0.45, Math.min(0.95, 0.72 / Math.sqrt(unfoldSpd)));

  for (const tr of trailSpecs) {
    fx.ribbon({
      name: 'silkTrails',
      at: tr.at,
      dur: silkDur,
      segments: 14,
      path: (s, u) => {
        const reach = ease.out(Math.min(1, u * 1.65)) * tr.len;
        const arc = Math.sin(s * Math.PI) * 0.12 * (tr.y0 >= 0 ? 1 : -1);
        const x = tr.side * (0.05 + Math.cos(tr.ang) * reach * s);
        const y = tr.y0 + Math.sin(tr.ang) * reach * s + arc;
        const z = tr.z0 + Math.tan(tr.yaw) * Math.cos(tr.ang) * reach * s
          + Math.sin(s * Math.PI) * 0.08 * (tr.y0 >= 0 ? 1 : -1);
        return [x, y, z];
      },
      head: (u) => ease.out(Math.min(1, u * 2.1)),
      tail: (u) => ease.in(Math.max(0, (u - 0.35) / 0.65)),
      width: (u) => {
        const w = silkW * keys([0, 0.35], [0.22, 1], [0.76, 0.55], [1, 0])(u);
        return flat && w < silkW * 0.28 ? 0 : w;
      },
      taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
      color: tr.y0 >= 0 ? ['accent', hot, 'primary'] : ['accent', hot, 'secondary'],
      alpha: flat ? keys([0, 1], [0.84, 1], [0.94, 0]) : keys([0, 0], [0.14, 0.92], [0.68, 0.65], [1, 0]),
      glow: soft ? 0.92 : 0,
    });
  }

  // ---- 5. Iridescent Wing Glints (`gauzeGlints`): crisp sunlit sparks snapping off the unfolding wing veins & tips.
  const glintCount = Math.round(fx.p.glints * fx.intensity);
  if (glintCount > 0) {
    fx.sprites({
      name: 'gauzeGlints',
      sprite: 'spark',
      at: 0.14,
      dur: 0.62,
      count: glintCount,
      life: [0.35, 0.72],
      from: { shape: 'box', w: span * 1.45, h: span * 0.62, at: [0, 0.02] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.04, 0.08], r: span * 0.52 }, dragZ: 1.1, flowZ: 0.1 },
      depthOffset: (p) => (p.r[3] - 0.5) * span * 0.3 * p.u,
      dir: Math.PI / 2,
      spread: Math.PI * 1.3,
      speed: calm ? [0.45, 0.95] : [0.75, 1.65],
      // Real gentle downward fall so gravity: 0 noticeably shifts the sparkle arcs (forces-kept).
      gravity: 3.6,
      drag: 1.5,
      size: flat ? [0.036, 0.058] : [0.044, 0.076],
      aspect: [1.4, 2.3],
      sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.76, 0.72], [1, 0.1]),
      alphaOver: pix ? undefined : fade(0.08, 0.34),
      color: [hot, 'accent', 'primary'],
      glow: 0.94,
    });
  }

  // ---- 6. Dusk Marsh Motes (`marshMotes`): luminous twilight pollen & dew beads lifted by the unfurling wing draft.
  const moteCount = Math.round(fx.p.motes * fx.intensity);
  if (moteCount > 0) {
    fx.sprites({
      name: 'marshMotes',
      sprite: 'mote',
      at: 0.1,
      dur: 0.72,
      count: moteCount,
      life: [0.45, 0.85],
      from: { shape: 'box', w: span * 1.5, h: span * 0.72, at: [0, 0.0] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.06, 0.02], r: span * 0.55 }, dragZ: 1.8 },
      depthOffset: (p) => (p.r[3] - 0.5) * span * 0.28 * p.u,
      dir: Math.PI / 2,
      spread: 1.2,
      speed: calm ? [0.22, 0.5] : [0.35, 0.82],
      gravity: -1.7,
      drag: 1.8,
      wobble: calm ? undefined : { amp: 0.09, freq: 2.3 },
      size: flat ? [0.036, 0.058] : [0.048, 0.086],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.74, 0.76], [1, 0.1]),
      alphaOver: pix ? undefined : fade(0.14, 0.36),
      color: ['accent', 'secondary', hot],
      glow: 0.88,
    });
  }

  // Shoulder seam split pop + staggered silk-draw wing whooshes + dusk shimmer chime
  fx.sound('pop', { at: 0.04, volume: 0.4, pitch: 1.35 });
  fx.sound('whoosh', { at: 0.08, volume: 0.48, pitch: 1.25 });
  fx.sound('whoosh', { at: hindAt + 0.02, volume: 0.42, pitch: 1.05 });
  fx.sound('sparkle', { at: 0.36, volume: 0.36, pitch: 1.45 });
  if (!calm) {
    fx.feel({ at: 0.1, shake: 0.12, zoom: 0.018 });
  }
}

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.dragonfly-wing-flicker',
  title: 'Dragonfly Wing Flicker',
  category: 'nature',
  kind: 'strips',
  objects: ['forewings', 'hindwings'],
  use: 'A pale seam of light splits between the shoulders and four veined dragonfly gauze wings slide out, flutter briefly and catch the dusk.',
  find: {
    en: [
      'dragonfly wings',
      'wing flicker',
      'gauze wings',
      'wing unfold',
      'insect wings',
      'fairy wings',
      'mirewing',
      'shoulder wings',
    ],
    zh: ['蜻蜓翅', '薄纱羽翼', '展翅微颤', '肩胛光缝', '水泽蝶翼', '透明翅脉'],
  },
  events: ['jump', 'dash', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.02],
  // At wingSpan 2.35, spreadAngle 0.72, glints 52, motes 40: four unfolded wings & sparkle drift stay inside 3.9 units.
  extentMax: 3.9,
  elemental: true,
  params: {
    wingSpan: {
      default: 1.65,
      min: 1.0,
      max: 2.35,
      about: 'Half-span of each unfolded dragonfly gauze wing from the shoulder seam to the tip, in units.',
    },
    unfoldSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How rapidly the forewings and hindwings slide from the seam and fan open; higher values snap open faster.',
    },
    gauzeGlow: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Strength of the dusk iridescence and luminous gauze sheen running along the wing veins.',
    },
    spreadAngle: {
      default: 0.42,
      min: 0.18,
      max: 0.72,
      about: 'Vertical fan separation angle between the upper forewings and lower hindwings, in radians.',
    },
    tremor: {
      default: 1.0,
      min: 0.15,
      max: 2.0,
      about: 'Amplitude of the rapid dragonfly wing-tip flutter before the four wings catch the dusk and settle.',
    },
    veinDensity: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'Density of the delicate cross-vein lattice etched across the translucent wing membrane.',
    },
    glints: {
      default: 22,
      min: 0,
      max: 52,
      about: 'Iridescent sunlight glints snapping off the unfolding gauze veins and tips; 0 for none.',
    },
    motes: {
      default: 16,
      min: 0,
      max: 40,
      about: 'Fine dusk marsh pollen and dew motes lifted by the unfurling wing draft; 0 for none.',
    },
  },
  variants: {
    emeraldDusk: {
      about: 'A twilight marsh-jade emergence with glowing emerald-cyan gauze, golden vein sheen and lively sunlit glints.',
      colors: ['#2fe8b8', '#154d59', '#ffe078'],
      params: { wingSpan: 1.9, gauzeGlow: 1.45, glints: 38, motes: 26 },
    },
    amberLantern: {
      about: 'A slow warm lamplight unfold with broad amber-gold wings, dense amber vein lattice and gentle tremor.',
      colors: ['#ffaa3b', '#5e2c14', '#fff0b3'],
      speed: 0.78,
      params: { unfoldSpeed: 0.65, spreadAngle: 0.62, veinDensity: 1.65, tremor: 0.4 },
    },
    sapphireDart: {
      about: 'A crisp cobalt-and-violet high-speed snap-open with wide spread, brisk flutter and dense iridescent sparks.',
      colors: ['#4da3ff', '#251e6e', '#d6b8ff'],
      params: { unfoldSpeed: 1.65, wingSpan: 2.1, tremor: 1.85, glints: 46, motes: 10 },
    },
    guardianVeil: {
      about: 'Four translucent blue wings fan out quickly and hold a protective stance around a golden seam of light.',
      colors: ['#43c9ee', '#355bc4', '#ffdb87'],
      speed: 0.72,
      glow: 0.65,
      parts: { hindwings: { size: 1.16 } },
      params: {
        wingSpan: 2.15, unfoldSpeed: 1.7, spreadAngle: 0.43, tremor: 0.18,
        gauzeGlow: 0.65, veinDensity: 1.2, glints: 8, motes: 0,
      },
    },
    quietSilk: {
      about: 'A slender pale-gauze emergence with narrow span, soft vein shimmer and no pollen motes or glints.',
      params: { wingSpan: 1.15, spreadAngle: 0.26, gauzeGlow: 0.55, glints: 0, motes: 0 },
    },
  },
  source: 'dragonfly-wing-flicker/mirewing-shoulder-split',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
