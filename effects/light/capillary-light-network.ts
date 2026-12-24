import { clamp01, defineEffect, ease, fade, keys, lerp, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { capillaryWeb, silhouetteBody } from '../../shapes/light-capillary-light-network.ts';

type Params =
  | 'lineWidth'
  | 'edgeSoftness'
  | 'glowFalloff'
  | 'figureScale'
  | 'branchDepth'
  | 'waveCount'
  | 'nodeCount';

// 2.0 s period = exact whole frames at both 15 fps (toon: 30) and 12 fps (pixel: 24), so the loop never stutters.
const PERIOD = 2;
const RELEASE = 0.6;
const ATTACK = 0.25;

function closeCurve(e: number): number {
  if (e < 0.10) return 1 + 0.04 * ease.out(e / 0.10);
  return 1.04 * Math.max(0, 1 - ease.in(Math.min(1, (e - 0.10) / 0.66)));
}

function buildCapillaryNetwork(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const sc = fx.p.figureScale * k;
  const lineW = fx.p.lineWidth;
  const edgeSoft = fx.p.edgeSoftness;
  const falloff = fx.p.glowFalloff;
  const depth = fx.p.branchDepth;
  const waves = Math.max(1, Math.round(fx.p.waveCount));
  const phase = fx.rand.next();

  // Standing figure quad half-size: poised taller silhouette, framed cleanly inside extent / extentMax.
  const quadW = 1.24 * sc;
  const quadH = 1.54 * sc;
  const closeStand = flat
    ? { size: (e: number) => (closeCurve(e) < 0.22 ? 0 : closeCurve(e)) }
    : { size: closeCurve, alpha: keys([0, 1], [0.62, 0.22], [0.76, 0]) };
  const closeParticles = { size: keys([0, 1], [0.35, 0]) };

  // 1) Dark standing silhouette hosting the light network (painted in theme secondary/primary/accent).
  fx.shape(silhouetteBody, {
    name: 'silhouette',
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : 0.94,
    glow: flat ? 0 : 0.18,
    p: {
      edgeSoft,
      falloff,
      waves,
      phase,
      breath: calm ? 0.35 : 1.0,
      solid: flat ? 1 : 0,
    },
    close: closeStand,
  });

  // 2) Luminous capillary outline & inward-branching web breathing in a seamless foot-to-crown wave.
  fx.shape(capillaryWeb, {
    name: 'capillaryWeb',
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: 1,
    glow: flat ? 0 : Math.min(1, 0.65 + 0.25 * falloff),
    p: {
      width: lineW,
      edgeSoft,
      falloff,
      depth,
      waves,
      phase,
      breath: calm ? 0.35 : 1.0,
      solid: flat ? 1 : 0,
    },
    close: closeStand,
  });

  // Warm breathing light for lit 3D hosts, sharing the capillaryWeb part name.
  fx.light({
    name: 'capillaryWeb',
    color: 'primary',
    intensity: (u) => (0.55 + 0.45 * pulse(waves)(u)) * Math.min(1.6, 0.55 + 0.45 * falloff),
    radius: 2.6 * sc * (0.75 + 0.25 * falloff),
    pos: [0, 0.08 * sc],
    close: { alpha: keys([0, 1], [0.82, 0]) },
  });

  // 3) Symmetric rolling contour ribbons sweeping smoothly from feet to crown along the silhouette's flanks.
  const ribbonW = (flat ? 0.075 : 0.068) * sc * (0.55 + 0.45 * lineW) * (0.8 + 0.3 * edgeSoft);
  const sides: readonly number[] = [-1, 1];
  for (const side of sides) {
    fx.ribbon({
      name: 'waveRibbons',
      path: (s, u) => {
        // Hug the standing silhouette contour closely from feet -> hem -> waist -> shoulders -> neck -> crown.
        const y = lerp(-1.02, 1.06, s) * sc;
        const shoulder = Math.exp(-((s - 0.63) ** 2) / 0.012) * 0.12;
        const neckPinch = Math.exp(-((s - 0.75) ** 2) / 0.006) * -0.11;
        const headCurve = Math.exp(-((s - 0.85) ** 2) / 0.008) * 0.04;
        const torsoBase = lerp(0.35, 0.24, clamp01(s / 0.62));
        const upperBase = s > 0.68 ? lerp(0.24, 0.06, clamp01((s - 0.68) / 0.32)) : torsoBase;
        const breathe = calm ? 0 : Math.sin(u * TAU * waves + s * 4.0) * 0.015;
        const x = side * Math.max(0.03, (upperBase + shoulder + neckPinch + headCurve) * smoothPinch(s) + breathe) * sc;
        return [x, y];
      },
      head: (u) => clamp01(ease.out(u * 1.25)),
      tail: (u) => clamp01((u - 0.18) / 0.82),
      width: (u) => ribbonW * Math.sin(u * Math.PI) * (calm ? 0.55 : 1.0),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : (u) => Math.sin(u * Math.PI) * 0.88,
      glow: flat ? 0 : 0.85,
      segments: 18,
      close: { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.45, 0]) },
    });
  }

  // 4) Buoyant light motes drifting gently upward off the silhouette & crown (longest life 1.0 s divides PERIOD 2 s).
  const moteRate = Math.max(4, (7 + 5 * falloff) * fx.intensity * (calm ? 0.5 : 1) * (pixel ? 0.72 : 1));
  const moteColors: readonly Role[] = ['core', 'accent', 'primary'];
  fx.sprites({
    name: 'crownMotes',
    sprite: 'mote',
    rate: moteRate,
    life: [0.6, 1.0],
    from: { shape: 'box', w: 0.62 * sc, h: 1.75 * sc, at: [0, 0.02 * sc] },
    dir: Math.PI / 2,
    spread: 0.55,
    speed: calm ? [0.18, 0.45] : [0.32, 0.75],
    drag: 1.1,
    gravity: -1.45,
    size: [0.055 * sc, 0.105 * sc],
    sizeOver: flat
      ? keys([0, 0.4], [0.22, 1], [0.74, 0.6], [0.75, 0])
      : keys([0, 0.3], [0.22, 1], [0.78, 0.7], [1, 0]),
    alphaOver: flat ? fade(0, 0) : fade(0.15, 0.38),
    color: moteColors,
    glow: flat ? 0 : 0.9,
    wobble: calm ? undefined : { amp: 0.12, freq: 2.2 },
    close: closeParticles,
  });

  // 5) Twinkling junction node flares along the branching capillary web (longest life 1.0 s divides PERIOD 2 s).
  if (fx.p.nodeCount >= 1) {
    const nodeRate = fx.p.nodeCount * fx.intensity * (calm ? 0.5 : 1) * (pixel ? 0.7 : 1);
    fx.sprites({
      name: 'nodeSparks',
      sprite: 'flare',
      rate: nodeRate,
      life: [0.45, 1.0],
      from: { shape: 'box', w: 0.48 * sc, h: 1.55 * sc, at: [0, 0.0] },
      dir: Math.PI / 2,
      spread: 0.9,
      speed: calm ? [0.1, 0.28] : [0.18, 0.52],
      drag: 1.8,
      gravity: -0.95,
      size: pixel ? [0.08 * sc, 0.14 * sc] : [0.09 * sc, 0.17 * sc],
      sizeOver: flat
        ? keys([0, 0.25], [0.3, 1], [0.7, 0.5], [0.71, 0])
        : keys([0, 0.15], [0.3, 1], [0.8, 0.45], [1, 0]),
      rot: pixel ? 0 : [0, 1.57],
      spin: pixel ? 0 : [-1.8, 1.8],
      alphaOver: flat ? fade(0, 0) : fade(0.14, 0.38),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.92,
      close: closeParticles,
    });
  }

  // Soft opening breath, gentle looping hum, and delicate stop chime.
  fx.sound('rise', { loop: false, pitch: 1.1, volume: 0.32 });
  fx.sound('charge', { loop: true, pitch: 0.85, volume: 0.24 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.15, volume: 0.34 });
  fx.feel({ at: 0.06, zoom: 0.015 });
}

function smoothPinch(s: number): number {
  if (s > 0.88) return Math.max(0.08, 1 - ease.in((s - 0.88) / 0.12));
  if (s < 0.08) return 0.7 + 0.3 * (s / 0.08);
  return 1;
}

export default defineEffect({
  id: 'light.capillary-light-network',
  title: 'Capillary Light Network',
  category: 'light',
  kind: 'branch',
  objects: ['silhouette'],
  use: 'A dark standing silhouette fills with fine branching capillary lines that trace its outline and breathe in a rolling wave of light from feet to crown.',
  find: {
    en: [
      'capillary light network',
      'lumen lacework',
      'silhouette outline',
      'branching filaments',
      'breathing light wave',
      'glowing veins',
      'body aura',
      'amber filigree',
    ],
    zh: ['毛细光网', '剪影光蕾丝', '轮廓呼吸光波', '分支光丝', '人体光脉', '琥珀光网'],
  },
  events: ['charge.gather', 'buff.regen', 'buff.defense'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.82,
  extentMax: 2.85,
  center: [0, 0.14],
  elemental: true,
  source: 'capillary-light-network/lumen-lacework-outline-wave',
  params: {
    lineWidth: {
      default: 1.0,
      min: 0.45,
      max: 2.0,
      about: 'Thickness of the glowing silhouette outline and inward-branching capillary lines.',
    },
    edgeSoftness: {
      default: 0.5,
      min: 0.1,
      max: 1.0,
      about: 'Softness of the standing silhouette edge and outer outline transition.',
    },
    glowFalloff: {
      default: 1.0,
      min: 0.35,
      max: 1.9,
      about: 'Reach and brightness of the outer glow halo radiating from the capillary web.',
    },
    figureScale: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall height and breadth of the standing silhouette and capillary lacework.',
    },
    branchDepth: {
      default: 0.85,
      min: 0.25,
      max: 1.35,
      about: 'How deeply the fine capillary lacework branches inward from the outline into the silhouette.',
    },
    waveCount: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of rolling foot-to-crown brightness waves per 2 s loop; rounded to a whole number.',
    },
    nodeCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Rate of twinkling capillary node sparks rising from the silhouette per second; 0 for none.',
    },
  },
  variants: {
    amberLace: {
      about: 'Warm golden-amber capillary filaments threading a deep bronze silhouette with lush outer glow.',
      colors: ['#ffad33', '#3b1e0a', '#ffe48a'],
      params: { lineWidth: 1.35, glowFalloff: 1.55, branchDepth: 1.15, nodeCount: 24 },
    },
    frostVein: {
      about: 'Razor-sharp icy cyan filigree pulsing in two brisk waves across a crisp slate silhouette.',
      colors: ['#68e8ff', '#1b2d4f', '#d4f7ff'],
      params: { lineWidth: 0.72, edgeSoftness: 0.15, glowFalloff: 0.75, waveCount: 2, nodeCount: 18 },
      speed: 1.25,
    },
    radiantGiant: {
      about: 'A towering silhouette ablaze with wide capillary veins, triple breathing waves and dense rising sparks.',
      params: { figureScale: 1.35, lineWidth: 1.75, glowFalloff: 1.7, waveCount: 3, nodeCount: 30 },
      scale: 1.1,
      volume: 1.2,
    },
    quietOutline: {
      about: 'A minimalist luminous silhouette contour with faint inner branching and no sparks or ribbons, for subtle idle states.',
      params: { lineWidth: 0.7, branchDepth: 0.3, glowFalloff: 0.65, nodeCount: 0 },
      parts: { waveRibbons: { off: true } },
      speed: 0.8,
      volume: 0.65,
    },
  },
  build(fx) {
    buildCapillaryNetwork(fx, false);
  },
  reduced(fx) {
    buildCapillaryNetwork(fx, true);
  },
});
