import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { copperBraid, solderPad, wettingMeniscus } from '../../shapes/tech-desolder-braid-wick.ts';

type Params =
  | 'wickSpeed'
  | 'braidWidth'
  | 'solderSheen'
  | 'braidLength'
  | 'blobSize'
  | 'weaveDensity'
  | 'fluxWisps'
  | 'glints';

const DURATION = 1.45;
const ACTIVE_DUR = 1.34;
const EXIT_U = 0.76;
const BOARD_CENTER = 1.02;

/** Shared builder for both normal and reduced-motion (`calm`) plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const solidFlag = flat ? 1 : 0;
  const lightBg = fx.look.backdrop === 'light';

  const speed = fx.p.wickSpeed;
  const braidW = fx.p.braidWidth;
  const sheen = fx.p.solderSheen;
  const braidLen = fx.p.braidLength;
  const blobScale = fx.p.blobSize;
  const weave = fx.p.weaveDensity;

  // Diagonal climbing angle (~20 deg upward-right) so molten silver visibly climbs upward from the solder joint pad.
  const angle = 0.34;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const halfLen = braidLen * 0.5;

  // Position the PCB pad clearly visible at the lower-left and overlap the braid's left tip right onto the solder dome
  // so both the shrinking molten solder mound and the plated copper through-hole pad stay clearly readable.
  const braidShiftX = 0.22;
  const braidShiftY = 0.06;
  const braidQuadH = Math.max(0.68, braidW * 1.15);
  const braidQuadW = halfLen + 0.32 * braidQuadH;
  const braidAsp = braidQuadW / braidQuadH;
  const braidHalfIso = braidAsp - 0.3;
  const braidThickUv = Math.min(0.6, Math.max(0.24, (braidW * 0.5) / braidQuadH));

  const padDist = halfLen * 0.96;
  const padX = braidShiftX - padDist * cosA;
  const padY = braidShiftY - padDist * sinA;
  const padQuad = 0.94 * blobScale;
  // Keep the lower edge above the work surface even for an oversized joint.
  const lift = Math.max(BOARD_CENTER, padQuad * 0.64 - padY + 0.025);
  const contactY = padY + lift;

  // Timing milestones driven by wickSpeed: brief iron melt-in, smooth step-by-step capillary climb, gleaming hold, exit.
  const meltT = 0.14;
  const climbDur = Math.min(0.76, Math.max(0.3, 0.62 / speed));
  const climbEndT = meltT + climbDur;

  const climbProg = (t: number): number => {
    if (t <= meltT) return 0;
    if (t >= climbEndT) return 1;
    return ease.inOut((t - meltT) / climbDur);
  };

  // Smooth exit: soft themes fade cleanly; flat themes collapse crisply at full alpha with pad locked to braid end.
  const exitScale = (u: number): number => {
    if (u < 0.06) return 0.85 + 0.15 * ease.outCubic(u / 0.06);
    if (flat && u > EXIT_U) {
      const s = 1 - ease.in((u - EXIT_U) / (1 - EXIT_U));
      return s < 0.35 ? 0 : s;
    }
    return 1;
  };
  const softAlpha = keys([0, 0.38], [0.06, 1], [EXIT_U, 1], [1, 0]);
  const layerAlpha = flat ? 1 : softAlpha;

  // Capillary climb stops cleanly around 82% of the braid length so the dry copper tip preserves clear wet/dry contrast.
  const startFrontIso = -braidHalfIso + 0.08;
  const endFrontIso = braidHalfIso * 0.64;

  // Helper: world position along the braid at normalized climb progress p (0 at contact tip -> 1 at saturation line).
  const alongBraid = (p: number, scale = 1): [number, number] => {
    const startDist = -halfLen + 0.08;
    const endDist = halfLen * 0.64;
    const d = startDist + (endDist - startDist) * p;
    return [(braidShiftX + d * cosA) * scale, (lift + braidShiftY + d * sinA) * scale];
  };

  // Round the board and woven strip to match the two surface masks. Baking their
  // offsets into the contours keeps both attached through the shared exit scale.
  const plate = (cx: number, cy: number, w: number, h: number, r: number, a: number): [number, number][] => {
    const outline: [number, number][] = [];
    for (let corner = 0; corner < 4; corner++) {
      const x = (corner === 0 || corner === 3 ? 1 : -1) * (w - r);
      const y = (corner < 2 ? 1 : -1) * (h - r);
      for (let j = 0; j <= 3; j++) {
        const t = (corner + j / 3) * Math.PI / 2;
        const px = x + r * Math.cos(t), py = y + r * Math.sin(t);
        outline.push([cx + px * Math.cos(a) - py * Math.sin(a), cy + px * Math.sin(a) + py * Math.cos(a)]);
      }
    }
    return outline;
  };
  const boardR = padQuad * 0.7;
  const boardDepth = boardR * 0.24;
  const stripDepth = braidThickUv * braidQuadH * 0.42;
  const stripZ = boardDepth * 0.5 + stripDepth * 0.5;
  const stripFace = (u: number): number => stripZ + stripDepth * 0.5 * exitScale(u) + 0.006;
  const drift = fx.rand.range(-0.16, 0.16);

  // ---- 1. PCB solder joint pad & shrinking dome of molten silver solder
  fx.mesh({
    name: 'pad', dur: ACTIVE_DUR, size: exitScale, alpha: layerAlpha,
    fallback: { shape: solderPad, spec: {
      name: 'pad', dur: ACTIVE_DUR, pos: u => [padX * exitScale(u), contactY * exitScale(u)],
      size: u => padQuad * exitScale(u), color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => 0.24 * (flat ? 1 : softAlpha(u)),
      p: { radius: 0.69, blob: 0, sheen, solid: solidFlag },
    } },
    geometry: { kind: 'extrude', outline: plate(padX, contactY, boardR * 0.95, boardR * 0.89, boardR * 0.26, 0),
      depth: boardDepth, bevel: boardDepth * 0.16 },
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.28,
  });
  fx.shape(solderPad, {
    name: 'pad',
    at: 0,
    dur: ACTIVE_DUR,
    facing: 'upright',
    pos: (u) => [padX * exitScale(u), contactY * exitScale(u), boardDepth * 0.5 * exitScale(u) + 0.003],
    size: (u) => padQuad * exitScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    alpha: layerAlpha,
    p: {
      radius: 0.7,
      blob: (u) => Math.max(0, 1 - climbProg(u * ACTIVE_DUR) * 1.15),
      sheen,
      solid: solidFlag,
    },
  });

  // ---- 2. Flat woven copper desoldering braid with advancing capillary silver front
  fx.mesh({
    name: 'braid', dur: ACTIVE_DUR, pos: [0, -stripZ, 0], size: exitScale, alpha: layerAlpha,
    fallback: { shape: copperBraid, spec: {
      name: 'braid', dur: ACTIVE_DUR, rot: angle,
      pos: u => [braidShiftX * exitScale(u), (lift + braidShiftY) * exitScale(u)],
      size: [u => braidQuadW * exitScale(u), u => braidQuadH * exitScale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', alpha: u => 0.24 * (flat ? 1 : softAlpha(u)),
      p: { thick: braidThickUv, frontX: u => startFrontIso + (endFrontIso - startFrontIso) * climbProg(u * ACTIVE_DUR),
        weave, sheen, heat: 0.22, solid: solidFlag },
    } },
    geometry: { kind: 'extrude', outline: plate(braidShiftX, lift + braidShiftY, braidHalfIso * braidQuadH,
      braidThickUv * braidQuadH, Math.min(0.10, braidThickUv * 0.36) * braidQuadH, angle),
      depth: stripDepth, bevel: stripDepth * 0.14 },
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.38,
  });
  fx.shape(copperBraid, {
    name: 'braid',
    at: 0,
    dur: ACTIVE_DUR,
    rot: angle,
    facing: 'upright',
    pos: (u) => [braidShiftX * exitScale(u), (lift + braidShiftY) * exitScale(u), stripFace(u)],
    size: [(u) => braidQuadW * exitScale(u), (u) => braidQuadH * exitScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.28 : 0,
    alpha: layerAlpha,
    p: {
      thick: braidThickUv,
      frontX: (u) => startFrontIso + (endFrontIso - startFrontIso) * climbProg(u * ACTIVE_DUR),
      weave,
      sheen,
      heat: (u) => {
        const t = u * ACTIVE_DUR;
        if (t <= climbEndT) return 1;
        return Math.max(0.22, 1 - ease.out((t - climbEndT) / Math.max(0.18, ACTIVE_DUR * EXIT_U - climbEndT)) * 0.78);
      },
      solid: solidFlag,
    },
  });

  // ---- 3. Focused bright capillary wetting meniscus riding right on the advancing silver line
  const menStart = meltT;
  const menDur = Math.max(0.28, climbDur + 0.14);
  fx.shape(wettingMeniscus, {
    name: 'meniscus',
    at: menStart,
    dur: menDur,
    rot: angle,
    facing: 'upright',
    pos: (u) => {
      const t = menStart + u * menDur;
      return [...alongBraid(climbProg(t), 1), stripFace(t / ACTIVE_DUR) + 0.01];
    },
    size: (u) => {
      const env = flat ? keys([0, 0.4], [0.15, 1], [0.76, 0.9], [0.92, 0.38], [0.921, 0])(u) : bump(0.32)(u);
      return braidW * 0.74 * env;
    },
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.92 : 0,
    alpha: flat ? 1 : fade(0.1, 0.35),
    p: {
      radius: 0.56,
      sheen,
      solid: solidFlag,
    },
  });

  // ---- 4. Crisp thermal wetting flash ring expanding from the solder pad as capillary action ignites
  if (flat) {
    fx.shape(solidRing, {
      name: 'heatRing',
      at: meltT,
      dur: 0.28,
      facing: 'upright',
      pos: [padX, contactY, boardDepth * 0.5 + 0.012],
      size: Math.max(0.82, padQuad * 1.28),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: keys([0, 0.2], [0.65, 0.11], [0.92, 0.04], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'heatRing',
      at: meltT,
      dur: 0.3,
      facing: 'upright',
      pos: [padX, contactY, boardDepth * 0.5 + 0.012],
      size: Math.max(0.88, padQuad * 1.36),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.82,
      alpha: keys([0, 0.82], [0.22, 0.85], [1, 0]),
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: ramp(0.12, 0.025, ease.out),
        bloom: 0.75,
      },
    });
  }

  // ---- 5. Buoyant rosin flux smoke wisps rising from the heated solder joint under negative gravity
  const fluxCount = fx.p.fluxWisps * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const fluxSizeOver = flat
    ? keys([0, 0.35], [0.2, 1], [0.74, 0.8], [0.9, 0.42], [0.901, 0])
    : keys([0, 0.3], [0.25, 1], [0.8, 1.18], [1, 0.3]);
  fx.sprites({
    name: 'fluxSmoke',
    depthOffset: p => stripFace(0.5) + (drift + (p.r[3] - 0.5) * braidW * 1.6) * p.u,
    at: meltT,
    sprite: 'puff',
    count: fluxCount,
    emit: Math.min(0.48, climbDur * 0.8),
    life: [0.46, 0.74],
    from: { shape: 'line', from: [padX, contactY], to: alongBraid(0.45) },
    dir: Math.PI * 0.5,
    spread: calm ? 0.45 : 0.78,
    speed: calm ? [0.4, 0.85] : [0.8, 1.55],
    drag: 0.82,
    gravity: calm ? -0.85 : -1.65,
    size: pix ? [0.085, 0.135] : [0.13, 0.22],
    sizeOver: fluxSizeOver,
    rot: [0, Math.PI],
    spin: [-1.2, 1.2],
    wobble: { amp: calm ? 0.04 : 0.13, freq: 1.8 },
    color: lightBg ? ['secondary', 'primary', 'accent'] : ['accent', 'secondary', 'primary'],
    alpha: soft ? 0.78 : 1,
    alphaOver: flat ? fade(0, 0) : fade(0.12, 0.42),
    glow: soft ? 0.52 : 0,
  });

  // ---- 6. Metallic wetting glints twinkling along the braided weave as molten silver climbs
  const glintCount = fx.p.glints * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const glintSizeOver = flat
    ? keys([0, 0.22], [0.28, 1], [0.72, 0.55], [0.721, 0])
    : bump(0.28);
  fx.sprites({
    name: 'glints',
    depthOffset: p => stripFace(0.5) + (p.r[3] - 0.35) * braidW * p.u,
    at: meltT + 0.04,
    sprite: 'flare',
    count: glintCount * 0.6,
    emit: Math.min(0.5, climbDur * 0.88),
    life: [0.24, 0.44],
    from: { shape: 'line', from: alongBraid(0.05), to: alongBraid(1.0) },
    dir: Math.PI * 0.5,
    spread: 1.8,
    speed: calm ? [0.25, 0.55] : [0.55, 1.25],
    drag: 3.0,
    gravity: -0.55,
    size: pix ? [0.08, 0.13] : [0.115, 0.2],
    sizeOver: glintSizeOver,
    rot: pix ? 0 : [0, 1.5],
    spin: pix ? 0 : [-2.5, 2.5],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? fade(0, 0) : fade(0.06, 0.36),
    glow: soft ? 0.92 : 0,
  });

  // Tiny falling solder flecks shedding off the pad under real downward gravity (sharing name 'glints').
  fx.sprites({
    name: 'glints',
    depthOffset: p => stripFace(0.5) + (p.r[3] - 0.35) * braidW * p.u,
    at: meltT + 0.03,
    sprite: 'shard',
    count: glintCount * 0.4,
    emit: Math.min(0.28, climbDur * 0.5),
    life: [0.36, 0.56],
    from: { shape: 'disc', r: padQuad * 0.42, at: [padX, contactY] },
    dir: Math.PI * 0.38,
    spread: 1.4,
    speed: calm ? [0.5, 1.0] : [1.0, 2.1],
    drag: 1.8,
    gravity: calm ? 1.5 : 3.2,
    size: pix ? [0.05, 0.08] : [0.062, 0.1],
    aspect: [1.2, 1.8],
    sizeOver: flat
      ? keys([0, 0.35], [0.16, 1], [0.75, 0.8], [0.9, 0.45], [0.901, 0])
      : keys([0, 0.3], [0.16, 1], [0.75, 0.85], [1, 0.2]),
    rot: [0, Math.PI],
    spin: [-6, 6],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? fade(0, 0) : fade(0.05, 0.32),
    glow: soft ? 0.72 : 0,
  });

  // ---- 7. Warm soldering contact light pulsing across the wick
  fx.light({
    name: 'light',
    at: 0,
    dur: ACTIVE_DUR,
    pos: [padX * 0.45, lift + padY * 0.45],
    color: 'accent',
    intensity: keys([0, 0.2], [meltT / ACTIVE_DUR, 1.25], [climbEndT / ACTIVE_DUR, 1.4], [EXIT_U, 0.75], [1, 0]),
    radius: braidLen * 1.5,
  });

  // Subtle tactile sizzle feedback when capillary climb ignites.
  fx.feel({ at: meltT, shake: 0.05, zoom: 0.012 });

  // Layered bench audio: rosin melt pop, capillary climb sweep, bright tinned-silver sparkle.
  fx.sound('pop', { at: meltT, volume: 0.6, pitch: 1.38 });
  fx.sound('sweep', { at: meltT + 0.03, volume: 0.65, pitch: 1.0 + 0.22 * speed });
  fx.sound('sparkle', { at: Math.max(meltT + 0.16, climbEndT - 0.1), volume: 0.58, pitch: 1.22 });
}

export default defineEffect({
  id: 'tech.desolder-braid-wick',
  title: 'Desoldering Braid Wick',
  category: 'tech',
  kind: 'creep',
  use: 'A solder joint is cleaned on a circuit board or crafting bench: molten silver solder climbs up a flat woven copper braid by capillary action, leaving a clean pad and rising rosin flux wisps.',
  find: {
    en: [
      'desoldering braid',
      'solder wick',
      'capillary climb',
      'copper braid',
      'solder pad',
      'circuit rework',
      'electronics repair',
      'flux smoke',
    ],
    zh: ['吸锡带', '铜编织吸锡', '焊点清理', '毛细虹吸', '电路维修', '助焊剂烟雾'],
  },
  events: ['debuff.clear', 'ui.confirm', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  center: [0, BOARD_CENTER],
  // At braidLength 3.2, braidWidth 0.86, blobSize 1.55, fluxWisps 34, the inclined pad reaches x ~-2.8
  // and buoyant flux wisps rise to ~3.5 units.
  extentMax: 4.3,
  source: 'desolder-braid-wick/braid-capillary-climb',
  params: {
    wickSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How fast molten silver solder climbs up the copper weave by capillary action.',
    },
    braidWidth: {
      default: 0.56,
      min: 0.34,
      max: 0.86,
      about: 'Width of the flat woven copper desoldering braid strip, in units.',
    },
    solderSheen: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Metallic brightness and specular gloss of the molten solder and advancing silver front.',
    },
    braidLength: {
      default: 2.35,
      min: 1.5,
      max: 3.2,
      about: 'Length of the copper braid strip extending from the solder joint, in units.',
    },
    blobSize: {
      default: 1,
      min: 0.6,
      max: 1.55,
      about: 'Size of the molten solder mound and plated circuit pad at the base of the wick.',
    },
    weaveDensity: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'Fineness of the criss-cross braided copper weave pattern along the strip.',
    },
    fluxWisps: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Buoyant rosin flux smoke wisps lifting from the heated joint; 0 for none.',
    },
    glints: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Metallic wetting glints and solder flecks sparking along the capillary climb; 0 for none.',
    },
  },
  variants: {
    rosinCore: {
      about: 'Classic green-board copper wick: warm amber copper weave, bright silver climb and curling rosin flux wisps.',
      colors: ['#e88a3c', '#1c593c', '#d8ecff'],
      params: { solderSheen: 1.45, fluxWisps: 24, braidWidth: 0.62, glints: 18 },
    },
    heavyDesolder: {
      about: 'Wide industrial ground-plane wick: broad braid, big molten solder pool, slow climb and dense flux smoke.',
      colors: ['#ffaa44', '#26384a', '#a8d8ff'],
      speed: 0.8,
      params: { braidWidth: 0.84, blobSize: 1.45, wickSpeed: 0.65, braidLength: 2.8, fluxWisps: 30 },
      volume: 1.2,
    },
    microSmd: {
      about: 'Fine SMD rework braid: narrow quick-wicking strip, tight dense weave and bright cyan-silver glints.',
      colors: ['#4be8ff', '#1a2f4d', '#e6fbff'],
      speed: 1.35,
      params: { braidWidth: 0.36, braidLength: 1.7, wickSpeed: 1.65, weaveDensity: 1.65, blobSize: 0.68, fluxWisps: 6 },
      volume: 0.7,
    },
    dryWick: {
      about: 'No-clean flux rework: blazing silver capillary front across bare copper with zero rising flux smoke.',
      colors: ['#ff6b4a', '#401e2b', '#ffe680'],
      params: { fluxWisps: 0, solderSheen: 1.7, glints: 26, braidLength: 2.65 },
      parts: { heatRing: { off: true } },
    },
    quickTap: {
      about: 'A brief touch-and-lift desolder dab: short braid, muted sheen and light glints without the heat ring.',
      params: { braidLength: 1.6, solderSheen: 0.55, fluxWisps: 4, glints: 6 },
      parts: { heatRing: { off: true } },
      volume: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
