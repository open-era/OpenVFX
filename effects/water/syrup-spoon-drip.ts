import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { measuringSpoon, syrupBead, syrupDrop } from '../../shapes/water-syrup-spoon-drip.ts';

type Params =
  | 'beadSize'
  | 'dripInterval'
  | 'glossStrength'
  | 'wobble'
  | 'fallDistance'
  | 'threadStretch'
  | 'sprayDrops';

const PERIOD = 2;
const OPEN = 0.22;

/** Shared builder for normal and reduced-motion plays so both stay aligned. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { beadSize, dripInterval, glossStrength, wobble, fallDistance, threadStretch, sprayDrops } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const k = Math.sqrt(fx.intensity);

  // Quantise drip cycles to an exact integer divisor of the 2 s period (1, 2, or 3 drops per 2 s) so loops close
  // cleanly on stepped 15 fps and 12 fps themes, while continuously varying the swell-to-release duty ratio.
  const cycles = dripInterval <= 0.82 ? 3 : dripInterval <= 1.38 ? 2 : 1;
  const cycleDur = PERIOD / cycles;
  const intervalNorm = clamp01((dripInterval - 0.65) / 1.35);
  // Fraction of each cycle spent swelling on the spoon rim before necking and letting go (0.38..0.52).
  const releaseU = lerp(0.38, 0.52, intervalNorm);
  const detachU = Math.min(0.60, releaseU + 0.08);

  // Spatial anchors: bold tilted stainless-steel measuring spoon near top, pouring lip slightly right of centre.
  const spoonX = -0.26;
  const spoonY = 0.72;
  const spoonW = 1.12;
  const spoonH = 0.54;
  const lipX = spoonX + spoonW * 0.60;
  const lipY = spoonY - spoonH * 0.05;

  // Physical fall calculation honouring the game's gravity, wind and floor options.
  const gScale = fx.look.gravity;
  const wind = fx.look.wind;
  const floorY = fx.look.floor ? fx.look.floor.y : null;
  const dropReach = (t: number): readonly [number, number, boolean] => {
    // t is normalised fall progress 0..1 after detachment.
    const fallSec = t * Math.max(0.24, (1 - detachU) * cycleDur);
    // Real gravity acceleration plus gentle downward viscous release velocity so gravity: 0 visibly floats higher.
    const gAccel = 2.0 * fallDistance / Math.max(0.08, ((1 - detachU) * cycleDur) ** 2);
    const dyGrav = 0.5 * gAccel * gScale * fallSec * fallSec;
    const dyInit = 0.28 * fallSec * (gScale >= 0 ? 1 : -1);
    const rawY = lipY - 0.18 * beadSize - dyInit - dyGrav;
    const clampedY = floorY !== null ? Math.max(floorY + 0.06 * beadSize, rawY) : rawY;
    const hitFloor = floorY !== null && rawY <= floorY + 0.08 * beadSize;
    const dxWind = 0.5 * wind * fallSec * fallSec * 0.08;
    return [lipX + dxWind, clampedY, hitFloor];
  };

  // Clean flat-theme close curves (shrink to 0 within ~48% of release so no ghost or stray pixel lingers).
  const solidClose = { size: keys([0, 1], [0.12, 1.04], [0.48, 0]) };
  const softClose = { size: keys([0, 1], [0.65, 0.9]), alpha: keys([0, 1], [0.58, 0]) };
  const shapeClose = flat ? solidClose : softClose;

  // Periodic wobble curve on the spoon rim & hanging bead: builds right before detachment, then recoils softly.
  const beadWobble = (u: number): number => {
    if (calm) return 0;
    const build = clamp01((u - (releaseU - 0.24)) / 0.26);
    const pre = build * (1 - clamp01((u - detachU) / 0.06));
    const recoil = Math.exp(-Math.max(0, u - detachU) * 18) * (u > detachU ? 1 : 0);
    return (Math.sin(u * TAU * 4.5) * pre + Math.sin((u - detachU) * TAU * 3) * recoil * 0.45) * wobble;
  };

  // 1. The steel measuring spoon brimming with syrup: enters cleanly, holds across cycles, shrinks shut on stop.
  const spoonSpec = {
    name: 'spoon',
    pos: [spoonX, spoonY] as const,
    rot: -0.09,
    color: (own('spoon') ? 'primary' : 'secondary') as Role,
    color2: (own('spoon') ? 'secondary' : 'primary') as Role,
    color3: 'accent' as Role,
    glow: soft ? 0.35 : 0,
    p: {
      wobble: (u: number) => beadWobble((u * cycles) % 1),
      gloss: glossStrength,
    },
  };
  if (flat) {
    fx.shape(measuringSpoon, {
      ...spoonSpec,
      loop: false,
      dur: OPEN,
      size: [(u) => spoonW * ease.outBack(u), (u) => spoonH * ease.outBack(u)],
      close: solidClose,
    });
    fx.shape(measuringSpoon, {
      ...spoonSpec,
      at: OPEN,
      dur: PERIOD,
      size: [spoonW, spoonH],
      close: solidClose,
    });
  } else {
    fx.shape(measuringSpoon, {
      ...spoonSpec,
      dur: PERIOD,
      size: [spoonW, spoonH],
      close: softClose,
    });
  }

  // 2. The swelling, wobbling pendant bead clinging beneath the spoon lip (one full swell-and-release per cycle).
  const beadBox = 0.62 * beadSize * Math.min(1.15, Math.max(0.88, k));
  const beadSwell = (u: number): number => {
    if (u <= releaseU) {
      return lerp(0.26, 1.0, ease.outCubic(u / Math.max(0.1, releaseU)));
    }
    if (u <= detachU) {
      return lerp(1.0, 0.70, (u - releaseU) / Math.max(0.02, detachU - releaseU));
    }
    // Snap cleanly back to a small glistening residual rim bead after release, then begin next swell.
    const t = (u - detachU) / Math.max(0.05, 1 - detachU);
    return lerp(0.30, 0.26, ease.out(clamp01(t * 2.5)));
  };
  const beadStretch = (u: number): number => {
    if (u < releaseU - 0.14 || u > detachU + 0.06) return 0;
    if (u <= detachU) return ease.in(clamp01((u - (releaseU - 0.14)) / Math.max(0.06, detachU - (releaseU - 0.14))));
    return 1 - clamp01((u - detachU) / 0.06);
  };
  fx.shape(syrupBead, {
    name: 'syrupBead',
    dur: cycleDur,
    pos: [lipX, lipY - beadBox * 0.46],
    size: beadBox,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.58 : 0,
    p: {
      swell: beadSwell,
      wobble: beadWobble,
      stretch: beadStretch,
      gloss: glossStrength,
    },
    close: shapeClose,
  });

  // 3. The viscous syrup filament stretching between the spoon rim and the detaching drop before snapping.
  const threadStart = Math.min(detachU - 0.04, releaseU + 0.01);
  const threadEnd = Math.min(0.88, detachU + 0.18 * clamp01(0.45 + 0.45 * threadStretch));
  const threadW = 0.105 * beadSize * lerp(0.55, 1.45, clamp01((threadStretch - 0.3) / 1.5)) * (pixel ? 1.15 : 1);
  fx.ribbon({
    name: 'syrupThread',
    dur: cycleDur,
    path: (s, u) => {
      const f = clamp01((u - detachU) / Math.max(0.12, 0.94 - detachU));
      const [dx, dy] = dropReach(Math.min(0.52, f * 0.52 * threadStretch));
      const topY = lipY - 0.04;
      const botY = u < detachU
        ? lipY - beadBox * lerp(0.28, 0.66, clamp01((u - threadStart) / Math.max(0.04, detachU - threadStart)))
        : Math.max(dy + 0.08 * beadSize, lipY - 0.92 * threadStretch);
      const sway = beadWobble(u) * 0.06 * Math.sin(s * Math.PI);
      return [lerp(lipX, dx, s) + sway, lerp(topY, botY, s)];
    },
    head: (u) => clamp01((u - threadStart) / Math.max(0.04, detachU - threadStart)),
    tail: (u) => ease.in(clamp01((u - detachU) / Math.max(0.06, threadEnd - detachU))),
    width: (u) => {
      if (u < threadStart || u > threadEnd) return 0;
      const live = clamp01((u - threadStart) / Math.max(0.03, detachU - threadStart));
      const snap = 1 - ease.in(clamp01((u - detachU) / Math.max(0.05, threadEnd - detachU)));
      const w = threadW * (0.45 + 0.55 * live) * snap;
      return flat && w < 0.022 ? 0 : w;
    },
    // Pinch thinly in the middle like real sticky syrup necking down.
    taper: (s) => 0.34 + 0.66 * (2 * Math.abs(s - 0.5)) ** 1.4,
    color: own('syrupThread') ? ['secondary', 'primary', 'primary'] : ['primary', 'accent', 'core'],
    alpha: flat ? 1 : 0.94,
    glow: soft ? 0.58 : 0,
    segments: 20,
    close: { size: keys([0, 1], [0.40, 0]), alpha: keys([0, 1], [0.40, 0]) },
  });

  // 4. The heavy falling syrup drop catching a sharp sliding highlight as it descends.
  const dropBox = 0.50 * beadSize * Math.min(1.16, Math.max(0.88, k));
  const dropFallT = (u: number): number => clamp01((u - detachU) / Math.max(0.14, 0.94 - detachU));
  const dropSizeCurve = (u: number): number => {
    if (u < detachU - 0.02 || u > 0.96) return 0;
    const f = dropFallT(u);
    const appear = ease.out(clamp01((u - (detachU - 0.02)) / 0.05));
    const endFade = 1 - ease.in(clamp01((f - 0.80) / 0.20));
    const s = dropBox * appear * endFade;
    return flat && s < 0.07 ? 0 : s;
  };
  fx.shape(syrupDrop, {
    name: 'fallingDrop',
    dur: cycleDur,
    pos: (u) => {
      const [x, y] = dropReach(dropFallT(u));
      return [x, y];
    },
    size: dropSizeCurve,
    color: 'primary',
    color2: 'secondary',
    color3: own('fallingDrop') ? 'primary' : 'core',
    alpha: flat ? 1 : (u) => (u < detachU - 0.02 || u > 0.96 ? 0 : 1 - ease.in(clamp01((dropFallT(u) - 0.76) / 0.24))),
    glow: soft ? 0.68 : 0,
    p: {
      stretch: (u) => clamp01(0.25 + 0.75 * ease.outCubic(dropFallT(u))),
      glint: (u) => dropFallT(u),
      gloss: glossStrength,
    },
    close: shapeClose,
  });

  // 5. Sharp specular star glint flashing on the falling drop as it passes the lamp light + warm syrup glow light.
  const glintAt = (detachU + (0.94 - detachU) * 0.34) * cycleDur;
  const [glintX, glintY] = dropReach(0.38);
  const glintSize = (0.095 + 0.065 * glossStrength) * Math.sqrt(beadSize) * (pixel ? 0.72 : 1);
  fx.sprites({
    name: 'dropGlint',
    sprite: 'flare',
    at: glintAt,
    dur: cycleDur,
    count: Math.max(2, Math.round((2 + 2.5 * glossStrength) * fx.intensity)),
    emit: Math.min(0.12, cycleDur * 0.12),
    life: [Math.min(0.22, cycleDur * 0.24), Math.min(0.36, cycleDur * 0.34)],
    from: { shape: 'disc', r: 0.12 * beadSize, at: [glintX - 0.05 * beadSize, glintY + 0.04 * beadSize] },
    dir: -Math.PI * 0.5,
    spread: 1.4,
    speed: calm ? [0.15, 0.35] : [0.35, 0.95],
    drag: 2.5,
    gravity: -1.1,
    size: [glintSize * 0.72, glintSize * 1.3],
    sizeOver: flat ? keys([0, 0.3], [0.28, 1], [0.68, 0.52], [0.70, 0]) : bump(0.3),
    rot: pixel ? 0 : [0, 1.5],
    spin: pixel || calm ? 0 : [-2.2, 2.2],
    color: own('dropGlint') ? ['primary', 'secondary'] : ['core', 'accent'],
    alphaOver: flat ? fade(0, 0) : fade(0.08, 0.35),
    glow: soft ? 0.95 : 0,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.light({
    name: 'dropGlint',
    dur: cycleDur,
    pos: [lipX, lipY - fallDistance * 0.35],
    color: 'accent',
    intensity: (u) => {
      const f = dropFallT(u);
      return (0.42 + 0.65 * Math.sin(f * Math.PI)) * Math.min(1.5, glossStrength);
    },
    radius: 2.4,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // 6. Tiny Plateau-Rayleigh satellite droplets snapping off the breaking filament with real downward gravity
  // plus a soft landing ripple where the heavy drop hits below.
  if (sprayDrops >= 1) {
    const sprayLifeMax = Math.min(0.5, cycleDur * 0.44);
    const sprayLifeMin = sprayLifeMax * 0.55;
    const dropSpriteSize = flat ? ([0.058, 0.092] as const) : ([0.055, 0.095] as const);
    fx.sprites({
      name: 'dripSpray',
      sprite: 'drop',
      at: detachU * cycleDur,
      dur: cycleDur,
      emit: Math.min(0.10, cycleDur * 0.10),
      count: sprayDrops * 0.65 * fx.intensity,
      life: [sprayLifeMin, sprayLifeMax],
      from: { shape: 'disc', r: 0.08 * beadSize, at: [lipX, lipY - 0.22 * beadSize] },
      dir: -Math.PI * 0.5,
      spread: 1.05,
      speed: calm ? [0.25, 0.65] : [0.45, 1.25],
      drag: 1.4,
      gravity: 4.8,
      size: dropSpriteSize,
      aspect: pixel ? [1, 1.2] : [1.15, 1.7],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.72, 0.55], [0.74, 0]) : fall(0.45),
      color: ['primary', 'accent'],
      alphaOver: flat ? fade(0, 0) : fall(0.55),
      glow: soft ? 0.62 : 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Subtle ground ripple where each heavy drop lands at the bottom of its fall (repeats once per drip cycle).
    const [landX, landY] = dropReach(0.94);
    const ringSize = 0.46 * beadSize * Math.min(1.2, k);
    const landU0 = Math.max(detachU + 0.24, 0.84);
    const landSpan = Math.max(0.12, 0.99 - landU0);
    const landT = (u: number): number => clamp01((u - landU0) / landSpan);
    if (flat) {
      fx.shape(solidRing, {
        name: 'dripSpray',
        space: 'ground',
        dur: cycleDur,
        pos: [landX, landY],
        size: ringSize,
        color: 'primary',
        color2: 'accent',
        glow: 0,
        p: {
          radius: (u) => lerp(0.18, 0.86, ease.outCubic(landT(u))),
          width: (u) => (u < landU0 ? 0 : lerp(0.22, 0, landT(u))),
        },
        close: solidClose,
      });
    } else {
      fx.shape(ring, {
        name: 'dripSpray',
        space: 'ground',
        dur: cycleDur,
        pos: [landX, landY],
        size: ringSize,
        color: 'primary',
        color2: 'accent',
        alpha: (u) => (u < landU0 ? 0 : 1 - ease.out(clamp01((landT(u) - 0.25) / 0.75))),
        glow: 0.65,
        p: {
          radius: (u) => lerp(0.18, 0.86, ease.outCubic(landT(u))),
          width: (u) => (u < landU0 ? 0 : lerp(0.20, 0.03, landT(u))),
        },
        close: softClose,
      });
    }

    // Crisp closing droplet flick when the sustained effect is stopped (gone cleanly before release ends).
    fx.sprites({
      name: 'dripSpray',
      when: 'stop',
      sprite: 'drop',
      count: Math.max(4, sprayDrops * 0.5 * fx.intensity),
      life: [0.14, 0.26],
      from: { shape: 'disc', r: 0.10 * beadSize, at: [lipX, lipY - 0.16 * beadSize] },
      dir: -Math.PI * 0.5,
      spread: 1.5,
      speed: calm ? [0.3, 0.7] : [0.6, 1.6],
      drag: 2.2,
      gravity: 4.5,
      size: dropSpriteSize,
      sizeOver: flat ? keys([0, 0.4], [0.25, 1], [0.7, 0.5], [0.72, 0]) : fall(0.35),
      color: ['accent', 'primary'],
      alphaOver: flat ? fade(0, 0) : fall(0.45),
      glow: soft ? 0.75 : 0,
    });
  }

  // Tactile kitchen audio: soft periodic droplet pop on release & crisp closing pop on stop.
  fx.sound('pop', { at: detachU * cycleDur, pitch: 0.85 + 0.12 * (2 - beadSize), volume: 0.42 });
  fx.sound('sparkle', { at: glintAt, pitch: 1.3, volume: 0.24 });
  fx.sound('pop', { when: 'stop', pitch: 1.05, volume: 0.36 });
  if (!calm) {
    fx.feel({ at: detachU * cycleDur, shake: 0.02, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'water.syrup-spoon-drip',
  title: 'Syrup Spoon Drip',
  category: 'water',
  kind: 'drops',
  objects: ['spoon'],
  use: 'Play over a kitchen bench, alchemy pot or cozy cooking moment while thick amber syrup swells on a steel measuring spoon rim and releases glossy heavy drops.',
  find: {
    en: ['syrup spoon drip', 'honey drip', 'measuring spoon bead', 'viscous drop', 'amber syrup', 'kitchen pouring'],
    zh: ['糖浆勺滴落', '量勺挂珠', '蜂蜜滴落', '琥珀糖浆'],
  },
  events: ['weather.rain'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.22,
  release: 0.5,
  extent: 1.75,
  extentMax: 2.6,
  source: 'syrup-spoon-drip/measuring-spoon-lip-bead',
  params: {
    beadSize: { default: 1.0, min: 0.6, max: 1.55, about: 'Size of the swelling syrup bead clinging to the spoon rim and the heavy drop it releases.' },
    dripInterval: { default: 1.0, min: 0.65, max: 2.0, about: 'Seconds between heavy syrup drops across each two-second cycle: 0.65 brisk drips, 2.0 one slow viscous bead.' },
    glossStrength: { default: 1.0, min: 0.25, max: 2.0, about: 'Brightness and sharpness of the specular highlight on the syrup bead, spoon bowl and falling drop.' },
    wobble: { default: 1.0, min: 0.2, max: 2.0, about: 'How strongly the swollen syrup bead trembles side to side before letting go of the spoon rim.' },
    fallDistance: { default: 1.5, min: 0.95, max: 2.25, about: 'How far below the measuring spoon rim the heavy syrup drop falls before landing, in units.' },
    threadStretch: { default: 1.0, min: 0.3, max: 1.8, about: 'How far and thick the sticky syrup filament stretches behind the drop before snapping free.' },
    sprayDrops: { default: 8, min: 0, max: 20, about: 'Tiny satellite droplets snapped off the breaking syrup thread with real gravity; 0 for none.' },
  },
  variants: {
    mapleAmber: {
      about: 'Warm sunlit amber maple syrup swelling slowly into plump golden beads from a silver spoon with crisp highlights.',
      colors: ['#e88a1e', '#9ba7b8', '#ffe699', '#ffffff'],
      params: { beadSize: 1.3, dripInterval: 1.8, glossStrength: 1.65, threadStretch: 1.4 },
    },
    rawHoney: {
      about: 'Thick dark wildflower honey with heavy sticky filament stretch, deep wobble and lively satellite droplets.',
      colors: ['#d46a14', '#6b4226', '#ffc95c'],
      speed: 0.78,
      params: { beadSize: 1.42, wobble: 1.85, threadStretch: 1.75, sprayDrops: 16 },
    },
    berryGlaze: {
      about: 'Bright ruby berry glaze dripping briskly from a tilted spoon with sharp specular flares and no splash spray.',
      colors: ['#e62e6b', '#8d99ae', '#ffc2d9'],
      speed: 1.25,
      params: { dripInterval: 0.68, glossStrength: 1.7, sprayDrops: 0 },
      parts: { dripSpray: { off: true } },
    },
    stickySnap: {
      about: 'A glossy amber bead stretches beneath the spoon lip and snaps back without dripping away.',
      colors: ['#eb8816', '#92501e', '#ffdf75', '#fff3cd'],
      params: { beadSize: 1.55, dripInterval: 1.16, wobble: 1.7, glossStrength: 1.35, threadStretch: 0.5, sprayDrops: 0 },
      glow: 0.42,
      parts: {
        spoon: { colors: ['#9daab8', '#dd7912', '#fff0bf'] },
        syrupBead: { size: 1.12 },
        fallingDrop: { off: true },
        dropGlint: { off: true },
        dripSpray: { off: true },
      },
    },
    curvedWaterDrips: {
      about: 'A blue bead wobbles and breaks into smaller water drops that fan out and curve downward.',
      colors: ['#086ac5', '#123c80', '#24b6ef', '#b4f2ff'],
      scale: 1.65,
      glow: 0.15,
      params: { beadSize: 0.9, dripInterval: 1.1, wobble: 2, glossStrength: 1.15, threadStretch: 0.65, fallDistance: 0.95, sprayDrops: 11 },
      parts: {
        spoon: { off: true },
        dropGlint: { off: true },
        fallingDrop: { off: true },
        dripSpray: { size: 1.35 },
      },
    },
    liquidThreadSnap: {
      about: 'A thin blue liquid thread stretches between two beads, pinches in the middle and tears as the lower drop falls.',
      colors: ['#158cd6', '#104881', '#49c5ef', '#b6f4ff'],
      scale: 1.85,
      speed: 0.75,
      glow: 0.12,
      params: { beadSize: 0.88, dripInterval: 2, wobble: 0.45, glossStrength: 1.2, threadStretch: 1.8, fallDistance: 2.25, sprayDrops: 0 },
      parts: {
        spoon: { off: true },
        syrupBead: { size: 0.65 },
        syrupThread: { size: 0.78, colors: ['#239fe0', '#1979c3'] },
        fallingDrop: { size: 0.68 },
        dropGlint: { off: true },
        dripSpray: { off: true },
      },
    },
    bareDrop: {
      about: 'Just the swelling translucent syrup bead and falling drop without the measuring spoon, for hanging drips on any ledge.',
      colors: ['#56d4ff', '#2b5f9e', '#dff8ff'],
      params: { beadSize: 1.25, fallDistance: 1.95, glossStrength: 1.5 },
      parts: { spoon: { off: true } },
    },
    treeSapBead: {
      about: 'A heavy golden tree-sap bead rolls over the lip of a wooden spoon, stretches a sticky strand and drips slowly.',
      colors: ['#e8a41c', '#6a3c12', '#ffe08a', '#fff4cc'],
      speed: 0.72,
      glow: 0.24,
      params: { beadSize: 1.45, dripInterval: 2, wobble: 1.6, glossStrength: 1.35, fallDistance: 1.65, threadStretch: 1.25, sprayDrops: 4 },
      parts: {
        spoon: { colors: ['#8a5a2b', '#c9a06a', '#f0c878'] },
        syrupThread: { colors: ['#b86e10', '#7a4716'] },
      },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
