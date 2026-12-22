import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { slopedGlassCover, solarStillBasin } from '../../shapes/water-solar-still-brine-basins.ts';

type Params =
  | 'beadCount'
  | 'fogDensity'
  | 'glassTilt'
  | 'stillWidth'
  | 'sunGlare'
  | 'vapourRate'
  | 'brineHeat'
  | 'dripSpeed';

// Two seconds: a whole number of frames in both stepped themes (30 at 15 fps, 24 at 12 fps), so the sustained loop wraps cleanly.
const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.55;

/** Closing collapse over the release: shrinks cleanly to zero well before the release ends (zero flat-theme ghosts). */
function closeStill(flat: boolean, endAt = 0.62): (e: number) => number {
  return (e) => {
    if (e >= endAt) return 0;
    const v = 1 - ease.in(clamp01(e / endAt));
    return flat && v < 0.24 ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion plays. `calm` slows bead slide and removes wobble & camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.stillWidth;
  const beads = Math.round(fx.p.beadCount);
  const fog = fx.p.fogDensity;
  const tilt = fx.p.glassTilt;
  const glareW = fx.p.sunGlare;
  const vapRate = fx.p.vapourRate;
  const heat = fx.p.brineHeat;
  const speedCyc = calm ? 1 : Math.max(1, Math.round(fx.p.dripSpeed));
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Basin rests near y = 0 while sloped glass canopy angles upward to the left and drains into the right trough.
  const quadW = W * 1.12;
  const quadH = W * 0.96;
  const pos: Vec2 = [0, 0.58 * quadH];
  // The still stands in space: its painted basin and sloped glass cover are upright front faces at distinct depths,
  // and a solid extruded basin body sits behind the painted basin face with real depth.
  const basinZ = 0.19 * W;
  const canopyZ = 0.22 * W;
  const stillPos: Vec3 = [0, pos[1], basinZ];
  const canopyPos: Vec3 = [0, pos[1], canopyZ];
  const uprightFacing: [number, number, number] = [0, 0, 1];
  // The glass canopy tips toward the raised 0 degree view so its painting reads face-on there, then turns away.
  const canopyFacing: [number, number, number] = [0, 0.427, 0.904];
  const openScale = (u: number): number => 0.38 + 0.62 * ease.outBack(clamp01(u));
  const openAlpha = flat ? 1 : fade(0.22, 0);
  const shut = closeStill(flat, 0.62);
  const closeRib = closeStill(flat, 0.4);
  const closeRibAlpha = keys([0, 1], [0.4, 1], [0.44, 0]);

  // ---- 0. Solid still body behind the painted basin face: one bevelled extruded housing whose elevation is the
  // basin, right collecting trough and left riser wall as a single concave profile, extruded in depth. The painted
  // basin and glass cards are partly additive (their glow share), so the flat 2D cutout takes the backdrop's own
  // neutral ink role to leave their 2D colours untouched, and nearly fades out over a light backdrop. In the lit
  // 3D view the body reads as a dark basin housing with a theme rim. The cutout is placed and sized about the
  // painted card's centre, inside its opaque body, so flat 2D hosts draw the same picture.
  const stillProfile = [
    [-0.7143, -0.6605], [0.6336, -0.6605], [0.6336, -0.4993], [0.7143, -0.4993], [0.7143, -0.2977],
    [0.6336, -0.2977], [0.6336, -0.2776], [-0.6394, -0.2776], [-0.6394, -0.0423], [-0.7028, -0.0423],
    [-0.7028, -0.2776], [-0.7143, -0.2776],
  ] as const;
  const stillSolid = {
    kind: 'extrude' as const,
    outline: stillProfile.map(([u, v]): [number, number] => [u * quadW, (v * quadH) / 0.866]),
    depth: 0.40 * W,
    bevel: 0.025,
  };
  const solidCz = -0.03 * W;
  const solidAt: Vec3 = [0, -solidCz, (pos[1] + 0.5 * solidCz) / 0.866];
  const solidAlpha = fx.look.backdrop === 'light' ? 0.04 : 1;
  fx.mesh({
    name: 'basin', geometry: stillSolid, size: 1, pos: solidAt, variation: 0, at: OPEN,
    color: 'ink', color2: 'ink', color3: 'accent', rim: 0.70, emissive: 0.05,
    alpha: solidAlpha, close: { size: shut }, fallback: 'none',
  });

  // ---- 1. Shallow solar-still brine basin, salt margin, and right-hand fresh-water collecting trough.
  const basinP = { tilt, heat, solid: flat ? 1 : 0 };
  fx.shape(solarStillBasin, {
    name: 'basin',
    loop: false,
    dur: OPEN,
    pos: stillPos,
    facing: uprightFacing,
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.34 : 0.05,
    alpha: openAlpha,
    p: basinP,
  });
  fx.shape(solarStillBasin, {
    name: 'basin',
    at: OPEN,
    pos: stillPos,
    facing: uprightFacing,
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.34 : 0.05,
    p: basinP,
    close: { size: shut },
  });

  // ---- 2. Sloped framed glass cover blooming with silver condensation fog and sliding water beads.
  const glassP = { beads, fog, tilt, speed: speedCyc, solid: flat ? 1 : 0 };
  fx.shape(slopedGlassCover, {
    name: 'glassCover',
    loop: false,
    dur: OPEN,
    pos: canopyPos,
    facing: canopyFacing,
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.56 : 0.05,
    alpha: openAlpha,
    p: glassP,
  });
  fx.shape(slopedGlassCover, {
    name: 'glassCover',
    at: OPEN,
    pos: canopyPos,
    facing: canopyFacing,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.56 : 0.05,
    p: glassP,
    close: { size: shut },
  });

  // ---- 3. Sweeping solar glare & distillate trickle ribbons running down the sloped glass cover into the trough.
  if (glareW > 0) {
    const leftY = pos[1] + (-0.08 + 0.31 * tilt) * quadH;
    const rightY = pos[1] - 0.25 * quadH;
    const ribBaseW = (0.044 + 0.028 * glareW) * Math.sqrt(W) * (flat ? Math.sqrt(chunk) * 0.85 : 1);
    for (let i = 0; i < 2; i += 1) {
      const yOff = (0.06 + 0.2 * i) * quadH;
      const path = (s: number, u: number): Vec3 => {
        const x = lerp(-0.62, 0.58, s) * quadW;
        const ySlope = lerp(leftY, rightY, s) + yOff;
        const ripple = Math.sin(s * 7.0 - u * (calm ? 0 : 6.283 * speedCyc) + i * 2.2) * 0.024 * quadH;
        const y = ySlope + ripple;
        // Ride the tipped glass canopy: the ribbon lies on the canopy's plane just in front of its painting.
        return [x, y, canopyZ - (0.427 / 0.904) * (y - pos[1]) + 0.018];
      };
      const startU = 0.08 + 0.12 * i;
      const endU = 0.82 + 0.1 * i;
      fx.ribbon({
        name: 'sunRays',
        at: OPEN,
        path,
        head: (u) => ease.outCubic(clamp01((u - startU) / 0.42)),
        tail: (u) => ease.in(clamp01((u - (startU + 0.32)) / Math.max(0.1, endU - (startU + 0.32)))),
        width: (u) => {
          const env = u <= startU || u >= endU ? 0 : Math.sin(clamp01((u - startU) / (endU - startU)) * Math.PI);
          return flat && env < 0.22 ? 0 : ribBaseW * env;
        },
        taper: (s) => Math.sin(Math.min(1, s) * Math.PI) ** 0.7,
        color: i === 0 ? ['accent', 'core', 'primary'] : ['primary', 'core', 'secondary'],
        alpha: flat ? 1 : 0.76,
        glow: soft ? 0.9 : 0.08,
        segments: 18,
        close: { size: closeRib, alpha: closeRibAlpha },
      });
    }
  }

  // ---- 4. Warm rising vapour motes lifting off the brine pool & fresh distillate drops falling into the trough.
  // Max life 1.0 divides PERIOD (2 s) cleanly so both sustained streams loop seamlessly.
  if (vapRate > 0) {
    const rate = vapRate * fx.intensity;
    const pScale = Math.sqrt(W / 1.5) * (pix ? 0.8 : 1);
    const sizeCurve = pix ? keys([0, 0.45], [0.18, 1], [0.76, 0.78], [1, 0]) : keys([0, 0.24], [0.2, 1], [0.78, 0.78], [1, 0]);
    const alphaCurve = pix ? undefined : fade(0.12, 0.34);
    const shrinkOut = { size: keys([0, 1], [0.3, 0]) };

    fx.sprites({
      name: 'vapour',
      sprite: 'mote',
      rate: rate * 0.6,
      life: [0.55, 1],
      from: { shape: 'box', w: 0.95 * quadW, h: 0.14 * quadH, at: [-0.1 * quadW, pos[1] - 0.36 * quadH] },
      dir: Math.PI * 0.5,
      spread: 0.65,
      speed: [0.16 * W, 0.42 * W],
      gravity: -1.35,
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.06, freq: 1.9 },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.30 + 0.06 * p.u) * W,
      size: [0.062 * pScale, 0.115 * pScale],
      sizeOver: sizeCurve,
      alphaOver: alphaCurve,
      color: ['primary', 'core', 'secondary'],
      glow: 0.85,
      close: shrinkOut,
    });

    fx.sprites({
      name: 'vapour',
      sprite: 'spark',
      rate: rate * 0.4,
      life: [0.24, 0.5],
      from: { shape: 'box', w: 0.16 * quadW, h: 0.08 * quadH, at: [0.59 * quadW, pos[1] - 0.19 * quadH] },
      dir: -Math.PI * 0.5,
      spread: 0.35,
      speed: [0.08 * W, 0.24 * W],
      gravity: 2.4,
      drag: 0.8,
      rot: 'velocity',
      depthOffset: (p) => (p.r[3] - 0.5) * 0.22 * W,
      size: [0.042 * pScale, 0.074 * pScale],
      aspect: [1.6, 2.8],
      sizeOver: sizeCurve,
      alphaOver: alphaCurve,
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: shrinkOut,
    });

    // Gentle vent mist puff when the still is stopped, finishing cleanly inside RELEASE.
    fx.sprites({
      name: 'vapour',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(2, Math.round(vapRate * 0.45 * k)),
      emit: 0.04,
      life: [0.18, 0.32],
      from: { shape: 'box', w: 0.9 * quadW, h: 0.25 * quadH, at: [0, pos[1] + 0.02 * quadH] },
      dir: Math.PI * 0.5,
      spread: 0.9,
      speed: [0.35 * W, 0.85 * W],
      gravity: -1.6,
      drag: 1.8,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.34 * W,
      size: [0.065 * pScale, 0.11 * pScale],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.75, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.3),
      color: ['core', 'primary', 'accent'],
      glow: 0.85,
    });
  }

  // Warm accent light of the still, declared last so the vapour sprite layers keep their original indices.
  fx.light({
    name: 'glassCover',
    at: OPEN,
    pos: [0, pos[1] + 0.14 * quadH],
    color: 'accent',
    intensity: (u) => (0.52 + 0.28 * (0.5 - 0.5 * Math.cos(u * Math.PI * 2 * speedCyc))) * (0.6 + 0.4 * heat) * k,
    radius: W * 2.4,
    close: { alpha: keys([0, 1], [0.58, 0]) },
  });

  // ---- Audio & subtle warm distillation feel
  fx.sound('rain', { loop: true, pitch: 1.15, volume: 0.3 });
  fx.sound('heal', { at: 0.04, pitch: 1.05, volume: 0.35 });
  fx.sound('sweep', { when: 'stop', pitch: 1.1, volume: 0.35 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.015, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'water.solar-still-brine-basins',
  title: 'Solar Still Brine Basins',
  category: 'water',
  source: 'solar-still-brine-basins/glass-cover-bead-fog-bloom',
  use: 'Warm vapour rises from a shallow brine basin to cloud a sloped glass cover with silver condensation fog and sliding water beads dripping into a fresh-water trough.',
  find: {
    en: ['solar still', 'brine basin', 'condensation', 'glass fog', 'water beads', 'desalination', 'solarpunk', 'distillate trough'],
    zh: ['太阳能蒸馏器', '盐水盆', '玻璃凝露', '水汽冷凝', '蒸馏水槽', '太阳朋克'],
  },
  events: ['heal', 'weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.05,
  // Basin sits near (0, 0) while the tilted glass canopy, rising vapour, and glare ribbons sit cleanly above.
  center: [0, 0.66],
  // At stillWidth 2.1, vapourRate 44, glassTilt 1.75: rising vapour and falling distillate drops reach ~3.4 from center.
  extentMax: 3.7,
  elemental: true,
  params: {
    beadCount: { default: 6, min: 2, max: 8, about: 'Number of growing, sliding water condensation beads forming across the sloped glass; rounded to a whole number.' },
    fogDensity: { default: 1, min: 0.2, max: 1.8, about: 'Thickness of the silver condensation fog clouding the underside of the sloped glass cover.' },
    glassTilt: { default: 1, min: 0.35, max: 1.75, about: 'Slope angle of the framed solar-still glass canopy tilting down toward the distillate trough.' },
    stillWidth: { default: 1.55, min: 0.9, max: 2.1, about: 'Overall width and scale of the solar still brine basin and sloped glass canopy, in units.' },
    sunGlare: { default: 1, min: 0, max: 1.8, about: 'Thickness of the sweeping solar glare and condensation trickle ribbons sliding down the glass; 0 for none.' },
    vapourRate: { default: 18, min: 0, max: 44, about: 'Warm rising vapour motes and fresh distillate droplets falling into the trough per second; 0 for none.' },
    brineHeat: { default: 1, min: 0.25, max: 1.8, about: 'Strength of the sunlit heat shimmer and warm glow rippling across the shallow brine pool.' },
    dripSpeed: { default: 2, min: 1, max: 4, about: 'Cycles per 2 s loop for condensation beads sliding down the glass pane; rounded to a whole number.' },
  },
  variants: {
    middayStill: {
      about: 'Sun-drenched turquoise brine and bright golden-white midday glare with dense silver bead fog and brisk drops.',
      colors: ['#06b6d4', '#334155', '#fde047', '#f0f9ff'],
      params: { fogDensity: 1.45, beadCount: 8, brineHeat: 1.5, vapourRate: 28 },
    },
    dawnMist: {
      about: 'Cool misty-mint early morning vapour blooming softly under a low-angle glass cover with gentle slow droplets.',
      colors: ['#5eead4', '#475569', '#93c5fd', '#ecfeff'],
      speed: 0.72,
      params: { glassTilt: 0.5, fogDensity: 1.65, beadCount: 4, dripSpeed: 1, sunGlare: 0.55 },
    },
    sunsetSalt: {
      about: 'Warm amber-orange sunset reflection over copper-framed basins with gleaming salt margins and shimmering brine.',
      colors: ['#f97316', '#78350f', '#facc15', '#fffbeb'],
      params: { brineHeat: 1.75, sunGlare: 1.55, beadCount: 6, vapourRate: 24 },
    },
    steepYield: {
      about: 'A steeply pitched high-output solarpunk collector with rapid sliding water beads and lively distillate drips.',
      colors: ['#0ea5e9', '#1e3a5f', '#34d399', '#e0f2fe'],
      speed: 1.3,
      params: { glassTilt: 1.7, dripSpeed: 4, beadCount: 8, vapourRate: 40, sunGlare: 1.6 },
    },
    nightCalm: {
      about: 'A compact, cool evening still with faint lingering fog, quiet shimmer, no glare streaks, and no rising vapour.',
      params: { stillWidth: 0.95, fogDensity: 0.45, sunGlare: 0, vapourRate: 0, brineHeat: 0.4 },
      volume: 0.45,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
