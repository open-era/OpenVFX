import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Curve, Fx, Role, ShapeSpec } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { brassConeNozzle, pipingRoofSill } from '../../shapes/ice-snow-piping-roofs.ts';

type Param =
  | 'squeezePressure'
  | 'nozzleTipWidth'
  | 'coilTurns'
  | 'sillWidth'
  | 'beadHeight'
  | 'nozzleTilt'
  | 'snowDust'
  | 'frostGlints';

const DURATION = 1.45;
// All layers close cleanly before this share so stepped themes (12 fps pixel, 15 fps toon) end spotless.
const END_SHARE = 0.86;

type Pt = readonly [number, number];
/** Height scale of the drawn sill and snow art when width scale is 1 (hScale / wScale). */
const YS = 0.86;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const step01 = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};

/** Right profile of a rounded box revolved around the up axis: radius w, half-height h, centre height cy. */
function roundProfile(w: number, h: number, cy: number, ys: number): Pt[] {
  const r = 0.85 * Math.min(w, h);
  const pts: Pt[] = [];
  for (let i = 0; i <= 2; i += 1) {
    const a = -Math.PI / 2 + (Math.PI / 4) * i;
    pts.push([w - r + Math.cos(a) * r, (cy - h + r + Math.sin(a) * r) * ys]);
  }
  for (let i = 0; i <= 2; i += 1) {
    const a = (Math.PI / 4) * i;
    pts.push([w - r + Math.cos(a) * r, (cy + h - r + Math.sin(a) * r) * ys]);
  }
  return pts;
}

/** Carved rooftop sill elevation: upper snow plank over a narrower base, chamfered corners (uv x, up). */
function sillOutline(): Pt[] {
  const uv: Pt[] = [
    [-0.72, -0.492], [-0.692, -0.52], [0.692, -0.52], [0.72, -0.492],
    [0.72, -0.415], [0.768, -0.415], [0.80, -0.383], [0.80, -0.297],
    [0.768, -0.265], [-0.768, -0.265], [-0.80, -0.297], [-0.80, -0.383],
    [-0.768, -0.415], [-0.72, -0.415],
  ];
  return uv.map(([x, y]) => [x, y * YS] as Pt);
}

/** Scalloped piped snow-lace trim resting along the front top edge of the sill. */
function laceOutline(tipW: number): Pt[] {
  const rl = 0.048 + 0.018 * tipW;
  const uv: Pt[] = [[-0.64 - rl, -0.315], [0.64 + rl, -0.315], [0.64 + rl, -0.255]];
  for (let j = 5; j >= 0; j -= 1) {
    const cx = -0.64 + 0.256 * j;
    if (j < 5) uv.push([cx + rl, -0.255]);
    uv.push([cx, -0.265 + rl]);
    uv.push([cx - rl, -0.255]);
  }
  return uv.map(([x, y]) => [x, y * YS] as Pt);
}

/** Fluted brass piping cone from its open star-tip mouth up into the rolled coupler collar. */
function coneProfile(tipW: number): Pt[] {
  const lip = (0.055 + 0.055 * tipW) * 1.06;
  return [[lip, 0], [lip, 0.035], [0.25, 0.54], [0.275, 0.558], [0.275, 0.602], [0.25, 0.622]];
}

/** Plump upright ellipsoid of snow icing showing at the nozzle mouth. */
function dropProfile(R: number): Pt[] {
  const zc = -0.45 * R;
  return [
    [0, zc - R], [0.62 * R, zc - 0.78 * R], [0.95 * R, zc - 0.31 * R], [R, zc],
    [0.95 * R, zc + 0.31 * R], [0.62 * R, zc + 0.78 * R], [0, zc + R],
  ];
}

/** Rounded frost curl crowning the piped snow rosette. */
function peakProfile(R: number): Pt[] {
  const pts: Pt[] = [[0, -R * YS]];
  for (const [sx, sy] of [[0.5, -0.866], [0.866, -0.5], [1, 0], [0.866, 0.5], [0.5, 0.866]] as const) {
    pts.push([sx * R, sy * R * YS]);
  }
  pts.push([0, R * YS]);
  return pts;
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function buildSnowPiping(fx: Fx<Param>, calm: boolean): void {
  const { squeezePressure, nozzleTipWidth, sillWidth, beadHeight, nozzleTilt } = fx.p;
  const coilTurns = Math.round(fx.p.coilTurns);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const endTime = DURATION * END_SHARE;
  const wScale = sillWidth * (0.9 + 0.1 * k);
  const hScale = sillWidth * 0.86 * (0.9 + 0.1 * k);
  // Solid meshes stand on the host floor through the effect origin: lift the whole composition so the sill's
  // underside rests on y = 0, while the declared center keeps the 2D framing unchanged.
  const liftY = 0.6 * hScale;
  const closeU = 0.7;

  // Higher squeezePressure completes the snow coil faster and gives a crisper lift-off & frost set.
  const pipeEndU = calm ? 0.28 : lerp(0.66, 0.44, Math.min(1, Math.max(0, (squeezePressure - 0.5) / 1.3)));

  const shrinkCurve = (u: number): number => {
    if (u < 0.08) return calm ? 1 : 0.82 + 0.18 * ease.outCubic(u / 0.08);
    if (u < closeU) return 1;
    const p = Math.min(1, (u - closeU) / Math.max(0.01, 0.94 - closeU));
    const s = 1 - ease.in(p);
    return flat && s < 0.34 ? 0 : Math.max(0, s);
  };

  // Frost coil growth curve: builds smoothly while squeezing, then holds full & firm as frost sets.
  const coilGrow = (u: number): number => {
    if (calm) return 0.92;
    if (u < 0.08) return 0.06;
    const t = Math.min(1, (u - 0.08) / Math.max(0.1, pipeEndU - 0.08));
    return 0.06 + 0.94 * ease.outCubic(t);
  };

  // Crystalline frost-setting sheen gliding across the settled snow bead right after the nozzle lifts away.
  const setSheen = (u: number): number => {
    if (u < pipeEndU) return 0;
    const t = (u - pipeEndU) / 0.22;
    return t >= 1 ? 0 : ease.outCubic(t);
  };

  // 1. Carved wooden rooftop eave sill: a solid extruded beam with real thickness, its scalloped snow-lace trim,
  //    the stacked lathe-turned tiers of the piped snow rosette and the rounded curl crowning it.
  const tipW = Math.max(0.55, Math.min(1.6, nozzleTipWidth));
  const roofAlpha = flat ? 1 : keys([0, 0.72], [0.09, 1], [closeU, 1], [0.95, 0]);
  const shadowScale = keys([0, 0], [0.09, 1], [closeU, 1], [0.95, 0]);
  const roofSpec = (coil: Curve, set: Curve): ShapeSpec => ({
    dur: endTime,
    pos: [0, liftY - hScale * 0.08],
    size: [wScale, hScale],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.54 : 0.08,
    alpha: roofAlpha,
    p: { coil, set, turns: coilTurns, height: beadHeight, tip: nozzleTipWidth, shrink: shrinkCurve, px },
  });
  fx.shape(glow, {
    name: 'roofSill',
    dur: endTime,
    space: 'ground',
    pos: [0, 0, 0.01],
    size: [
      (u: number) => 0.98 * wScale * shadowScale(u),
      (u: number) => 0.62 * wScale * shadowScale(u),
    ],
    color: 'secondary',
    color2: 'secondary',
    alpha: flat ? 0 : 0.42,
    glow: 0,
    p: { radius: 0.86, power: 1.8 },
  });
  fx.mesh({
    name: 'roofSill',
    dur: endTime,
    geometry: { kind: 'extrude', outline: sillOutline(), depth: 0.95, bevel: 0.012 },
    size: (u: number) => wScale * shrinkCurve(u),
    pos: [0, 0, liftY - hScale * 0.08],
    color: 'secondary',
    color2: 'secondary',
    color3: 'primary',
    rim: 0.22,
    emissive: flat ? 0.1 : soft ? 0.12 : 0.02,
    alpha: roofAlpha,
    fallback: { shape: pipingRoofSill, spec: roofSpec(0, 0) },
  });
  fx.mesh({
    name: 'roofSill',
    dur: endTime,
    geometry: { kind: 'extrude', outline: laceOutline(tipW), depth: 0.14, bevel: 0.01 },
    size: (u: number) => wScale * step01(0.32, 0.92, coilGrow(u)) * shrinkCurve(u),
    pos: [0, -0.4 * wScale, liftY - hScale * 0.08],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.4,
    emissive: flat ? 0.1 : soft ? 0.2 : 0.04,
    alpha: roofAlpha,
    fallback: 'none',
  });
  const cnt = Math.max(2, Math.min(5, coilTurns));
  let topY = -0.25;
  for (let fi = 0; fi < cnt; fi += 1) {
    const uu = cnt > 1.5 ? fi / (cnt - 1) : 0;
    const w = lerp(0.40, 0.14, uu) * (0.85 + 0.15 * tipW);
    const h = (0.088 + 0.022 * beadHeight) * (0.95 - 0.18 * uu);
    const ty = -0.23 + uu * (0.34 * beadHeight);
    const tx = (fi % 2 === 0 ? -0.02 : 0.02) * (1 - uu);
    const tierStart = (fi / cnt) * 0.78;
    topY = Math.max(topY, ty + h);
    fx.mesh({
      name: 'roofSill',
      dur: endTime,
      geometry: { kind: 'lathe', profile: roundProfile(w, h, 0, YS), segments: 14 },
      size: (u: number) => wScale * step01(tierStart, tierStart + 0.28, coilGrow(u)) * shrinkCurve(u),
      pos: [tx * wScale, 0, (ty - 0.08) * hScale + liftY],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.42,
      emissive: flat ? 0.1 : soft ? 0.24 : 0.04,
      alpha: roofAlpha,
      fallback: 'none',
    });
  }
  const peakR = 0.088 * (0.82 + 0.18 * tipW);
  fx.mesh({
    name: 'roofSill',
    dur: endTime,
    geometry: { kind: 'lathe', profile: peakProfile(peakR), segments: 12 },
    size: (u: number) => wScale * step01(0.65, 0.98, coilGrow(u)) * shrinkCurve(u),
    pos: [0.015 * wScale, 0, (topY - 0.012 - 0.08) * hScale + liftY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.45,
    emissive: flat ? 0.1 : soft ? 0.26 : 0.04,
    alpha: roofAlpha,
    fallback: { shape: pipingRoofSill, spec: roofSpec(coilGrow, setSheen) },
  });

  // 2. Spiraling first thread of white snow extruded downward from the nozzle tip into a neat 3D helical coil on the sill.
  const threadDur = Math.max(0.36, endTime * (pipeEndU + 0.06));
  const threadW = (0.065 + 0.055 * nozzleTipWidth) * (sillWidth / 1.8) * (0.9 + 0.1 * k);
  fx.ribbon({
    name: 'snowThread',
    at: 0.06,
    dur: threadDur,
    path: (s) => {
      // Spiral narrows upward from the wide base on the sill toward the lifted brass nozzle tip.
      const theta = s * Math.PI * 2 * coilTurns;
      const rad = lerp(0.43, 0.05, s) * wScale * (0.85 + 0.15 * nozzleTipWidth);
      const x = Math.cos(theta) * rad;
      const y = liftY + lerp(-0.28, 0.16 * beadHeight, s) * hScale + Math.sin(theta) * 0.05 * hScale;
      const z = Math.sin(theta) * rad;
      return [x, y, z];
    },
    head: calm ? 0.92 : ramp(0.06, 1, ease.outCubic),
    tail: calm ? 0.08 : keys([0, 0], [0.58, 0], [0.94, 1]),
    width: keys([0, threadW * 0.85], [0.25, threadW], [0.76, threadW * 0.78], [0.95, 0]),
    taper: (s: number) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.4,
    color: own('snowThread') ? ['primary', 'accent'] : soft ? ['primary', hot('snowThread'), 'accent'] : 'primary',
    alpha: flat ? 1 : fall(0.74),
    glow: soft ? 0.78 : 0.1,
    segments: 36,
  });

  // 3. Conical fluted brass piping nozzle hovering, circling gently while squeezing, then lifting gracefully away.
  const nozzleSize = wScale * 0.58;
  const tiltAng = Math.max(0.1, Math.min(0.8, nozzleTilt));
  const tOf = (u: number): number => (calm ? 0 : Math.min(1, Math.max(0, (u - 0.06) / Math.max(0.1, pipeEndU - 0.06))));
  const liftOf = (u: number): number => (calm || u <= pipeEndU ? 0 : ease.outCubic(Math.min(1, (u - pipeEndU) / 0.22)));
  const nozzlePos = (u: number): [number, number] => {
    if (calm) return [0.06 * wScale, (0.34 + 0.12 * beadHeight) * hScale];
    const t = tOf(u);
    const lift = liftOf(u);
    const swirlR = lerp(0.18, 0.02, t) * wScale * (1 - lift);
    const ang = t * Math.PI * 2 * coilTurns;
    const x = Math.cos(ang) * swirlR + 0.12 * wScale * Math.sin(nozzleTilt);
    const yBase = lerp(0.08, 0.28 + 0.12 * beadHeight, t) * hScale;
    const y = yBase + lift * 0.22 * hScale;
    return [x, y];
  };
  const nozzleSqueeze = (u: number): number => {
    if (calm) return 0.55;
    if (u > pipeEndU) return Math.max(0, 1 - (u - pipeEndU) / 0.12) * 0.6;
    return (0.45 + 0.55 * Math.min(1, squeezePressure / 1.4)) * (0.85 + 0.15 * Math.sin(u * Math.PI * 6));
  };
  const nozzleAlphaCurve = keys([0, 0.72], [0.09, 1], [closeU, 1], [0.94, 0]);
  const nozzleAlpha = (u: number): number => (flat ? 1 : nozzleAlphaCurve(u));
  const nozzleShapePos = (u: number): [number, number] => {
    const [x, y] = nozzlePos(u);
    return [x, y + liftY];
  };
  // The solid nozzle assembly orbits the rosette in three dimensions: its tip starts at the squeezed thread head,
  // swings around the mound in depth, and rises clear as the squeeze ends.
  const nozzleX = calm ? 0.06 * wScale : 0.12 * wScale * Math.sin(nozzleTilt);
  const nozzleY = (calm ? (0.34 + 0.12 * beadHeight) * hScale : 0.08 * hScale) - 0.34 * nozzleSize + liftY;
  const nozzleRad = (u: number): number => (calm ? 0 : lerp(0.18, 0.02, tOf(u)) * wScale * (1 - liftOf(u)));
  const nozzleRot = (u: number): number => (calm ? 0 : -tOf(u) * Math.PI * 2 * coilTurns);
  const nozzleLift = calm ? 0 : ((0.42 + 0.12 * beadHeight) * hScale) / (0.88 * endTime);
  const sqBake = calm ? 0.55 : (0.45 + 0.55 * Math.min(1, squeezePressure / 1.4)) * 0.925;
  const sackW = 0.31 - 0.055 * sqBake;
  const dropR = (0.055 + 0.055 * tipW) * (0.65 + 0.45 * sqBake);
  const nozzleSizeOf = (u: number): number => nozzleSize * shrinkCurve(u);
  fx.mesh({
    name: 'nozzle',
    dur: endTime,
    geometry: { kind: 'lathe', profile: roundProfile(sackW, 0.15, 0.76, 1), segments: 14 },
    size: (u: number) => nozzleSizeOf(u) * Math.max(0.4, (0.31 - 0.055 * nozzleSqueeze(u)) / sackW),
    pos: [nozzleX, 0, nozzleY],
    radius: nozzleRad,
    rot: nozzleRot,
    tilt: tiltAng,
    lift: nozzleLift,
    variation: 0,
    color: 'secondary',
    color2: 'secondary',
    color3: 'primary',
    rim: 0.22,
    emissive: flat ? 0.1 : soft ? 0.2 : 0.04,
    alpha: nozzleAlpha,
    fallback: 'none',
  });
  fx.mesh({
    name: 'nozzle',
    dur: endTime,
    geometry: { kind: 'lathe', profile: dropProfile(dropR), segments: 10 },
    size: (u: number) => nozzleSizeOf(u) * Math.max(0.001, (0.65 + 0.45 * nozzleSqueeze(u)) / (0.65 + 0.45 * sqBake)),
    pos: [nozzleX, 0, nozzleY],
    radius: nozzleRad,
    rot: nozzleRot,
    tilt: tiltAng,
    lift: nozzleLift,
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.4,
    emissive: flat ? 0.12 : soft ? 0.28 : 0.05,
    alpha: (u: number) => (nozzleSqueeze(u) > 0.05 ? nozzleAlpha(u) : 0),
    fallback: 'none',
  });
  fx.mesh({
    name: 'nozzle',
    dur: endTime,
    geometry: { kind: 'lathe', profile: coneProfile(tipW), segments: 14 },
    size: nozzleSizeOf,
    pos: [nozzleX, 0, nozzleY],
    radius: nozzleRad,
    rot: nozzleRot,
    tilt: tiltAng,
    lift: nozzleLift,
    variation: 0,
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    rim: 0.5,
    emissive: flat ? 0.12 : soft ? 0.26 : 0.04,
    alpha: nozzleAlpha,
    fallback: {
      shape: brassConeNozzle,
      spec: {
        dur: endTime,
        pos: nozzleShapePos,
        size: [nozzleSize, nozzleSize],
        color: 'accent',
        color2: 'secondary',
        color3: 'primary',
        glow: soft ? 0.56 : 0.08,
        alpha: nozzleAlpha,
        p: { tip: nozzleTipWidth, squeeze: nozzleSqueeze, tilt: nozzleTilt, shrink: shrinkCurve, px },
      },
    },
  });

  // 4. Fine cold snow dust puffs spilling off the nozzle tip and settling onto the wooden sill under real downward gravity.
  if (fx.p.snowDust >= 1) {
    fx.sprites({
      name: 'snowDust',
      sprite: 'puff',
      at: 0.1,
      count: fx.p.snowDust * n,
      emit: Math.max(0.24, endTime * pipeEndU * 0.8),
      life: [0.24, 0.44],
      from: { shape: 'line', from: [-0.46 * wScale, liftY + 0.04 * hScale], to: [0.46 * wScale, liftY + 0.04 * hScale] },
      flight: { from3d: { shape: 'sphere', at: [0, liftY + 0.04 * hScale, 0], r: 0.5 * wScale } },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * wScale * (0.3 + 0.7 * p.u),
      dir: -Math.PI / 2,
      spread: 1.9,
      speed: [0.85 * squeezePressure * k, 1.85 * squeezePressure * k],
      drag: 1.8,
      gravity: 5.4,
      size: [0.09, 0.16],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.38], [0.25, 1], [0.75, 0.82], [1, 0.12]),
      alphaOver: pix ? undefined : fall(0.48),
      color: own('snowDust') ? ['primary', 'secondary'] : ['primary', 'accent'],
      glow: soft ? 0.52 : 0,
    });
  }

  // 5. Crisp frost-crystal star glints twinkling around the newly set snow rosette bead.
  if (fx.p.frostGlints >= 1) {
    const glintAt = endTime * pipeEndU * 0.65;
    fx.sprites({
      name: 'frostGlints',
      sprite: 'flare',
      at: glintAt,
      count: fx.p.frostGlints * n,
      emit: Math.max(0.2, endTime * 0.32),
      life: [0.18, 0.34],
      from: { shape: 'box', w: wScale * 0.95, h: hScale * 0.52 * beadHeight, at: [0, liftY - 0.06 * hScale] },
      flight: { from3d: { shape: 'sphere', at: [0, liftY - 0.06 * hScale, 0], r: 0.36 * wScale } },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.35 * wScale * (0.3 + 0.7 * p.u),
      spread: 6.28,
      speed: [0.18 * k, 0.62 * k],
      drag: 2.5,
      gravity: -0.6,
      size: [0.09, 0.16],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.25], [0.24, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fall(0.5),
      color: own('frostGlints') ? ['accent', 'primary'] : soft ? [hot('frostGlints'), 'accent'] : ['accent', 'primary'],
      glow: soft ? 0.92 : 0.14,
    });
  }

  // 6. Soft wintry frost sheen illuminating the freshly piped coil as it sets on the wooden sill.
  fx.light({
    name: 'light',
    dur: endTime - 0.04,
    pos: [0, liftY + 0.04 * hScale],
    color: 'accent',
    intensity: keys([0, 0.45 * k], [pipeEndU, 1.55 * k], [closeU, 1.15 * k], [1, 0]),
    radius: Math.max(3.4, wScale * 2.3),
  });

  fx.sound('whoosh', { at: 0.05, pitch: 1.05 + 0.15 * squeezePressure, volume: 0.42 });
  fx.sound('sparkle', { at: endTime * pipeEndU, pitch: 1.35, volume: 0.58 });
}

export default defineEffect({
  id: 'ice.snow-piping-roofs',
  title: 'Snow Piping on Roofs',
  category: 'ice',
  kind: 'growth',
  objects: ['roofSill', 'nozzle'],
  use: 'Decorate a winter sill, festive roof eave, or crafting beat: a conical brass nozzle squeezes out a coiled thread of white snow that mounds into a neat fluted bead of frost.',
  find: {
    en: ['snow piping', 'cone nozzle', 'icing snow', 'frost rosette', 'roof sill', 'winter craft', 'piped frost'],
    zh: ['挤雪裱花', '屋檐雪蕾丝', '锥形裱花嘴', '霜花卷', '冬日雪饰'],
  },
  events: ['pickup.item', 'checkpoint', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 2.4,
  center: [0, 0.93],
  elemental: true,
  params: {
    squeezePressure: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Pressure squeezing snow through the brass cone nozzle, setting extrusion speed and frost puff spread.',
    },
    nozzleTipWidth: {
      default: 1,
      min: 0.55,
      max: 1.6,
      about: 'Opening width of the fluted cone nozzle tip and thickness of the extruded snow coil.',
    },
    coilTurns: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of neat spiraling tiers stacked into the piped snow rosette; rounded to a whole number.',
    },
    sillWidth: {
      default: 1.8,
      min: 1.25,
      max: 2.35,
      about: 'Half-width scale of the wooden rooftop sill and snow-piping scene in units.',
    },
    beadHeight: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Vertical height of the fluted snow coil mounding up on the wooden sill.',
    },
    nozzleTilt: {
      default: 0.42,
      min: 0.15,
      max: 0.75,
      about: 'Lean angle of the conical brass piping nozzle hovering over the sill, in radians.',
    },
    snowDust: {
      default: 11,
      min: 0,
      max: 24,
      about: 'Fine puffs of cold snow mist spilling from the nozzle tip onto the sill; 0 for none.',
    },
    frostGlints: {
      default: 12,
      min: 0,
      max: 24,
      about: 'Crisp ice-crystal sparkles twinkling along the newly set frost bead; 0 for none.',
    },
  },
  variants: {
    gingerbreadIcing: {
      about: 'Warm winter bakery roof: creamy white snow icing over a chestnut wooden sill squeezed from a gleaming brass cone.',
      colors: ['#f5f8ff', '#7a4a2e', '#f0b84a'],
      params: { coilTurns: 4, beadHeight: 1.2, nozzleTipWidth: 1.15, frostGlints: 16 },
    },
    glacierFiligree: {
      about: 'Crisp sub-zero ice craft: pale glacier-cyan frost coiled onto deep indigo slate with silver-cyan crystal glints.',
      colors: ['#8ef2ff', '#25396e', '#e3fbff'],
      params: { squeezePressure: 1.35, coilTurns: 5, nozzleTipWidth: 0.75, frostGlints: 22 },
    },
    sugarPlum: {
      about: 'Whimsical berry-rose snow frosting piped briskly from a wide star tip with plump powder puffs.',
      colors: ['#ff8ec6', '#4a2b69', '#ffe678'],
      speed: 1.18,
      params: { squeezePressure: 1.55, nozzleTipWidth: 1.45, snowDust: 20, frostGlints: 18 },
    },
    delicateLace: {
      about: 'Slow slender piping: a fine five-turn mint-frost spire with snow dust and frost glints switched off.',
      colors: ['#b5ffe4', '#2e5963', '#e0d6ff'],
      speed: 0.82,
      params: { nozzleTipWidth: 0.6, coilTurns: 5, beadHeight: 1.35, snowDust: 0, frostGlints: 0 },
      parts: { snowDust: { off: true }, frostGlints: { off: true } },
    },
    powderedSugar: {
      about: 'White sugar sifts down over the sloping sides of a gingerbread roof.',
      colors: ['#ffffff', '#884022', '#fffdf6'],
      speed: 0.8,
      glow: 0.08,
      density: 3,
      intensity: 1.45,
      params: {
        coilTurns: 5, beadHeight: 0.75, nozzleTipWidth: 1.35, squeezePressure: 0.65, snowDust: 24, frostGlints: 12,
      },
      parts: {
        roofSill: { colors: ['#a95729', '#703216', '#fff8e9'] },
        nozzle: { off: true },
        snowThread: { off: true },
        light: { off: true },
        snowDust: { size: 0.62 },
        frostGlints: { size: 0.52 },
      },
    },
    heavyDrift: {
      about: 'Wide snowbound eave: heavy squeeze laying a broad two-tier snow mound with generous tumbling frost puffs.',
      colors: ['#dcecff', '#344b7a', '#ffd27a'],
      params: { sillWidth: 2.25, coilTurns: 2, nozzleTipWidth: 1.55, squeezePressure: 1.65, snowDust: 22 },
    },
  },
  source: 'snow-piping-roofs/cone-nozzle-first-squeeze',
  build(fx) {
    buildSnowPiping(fx, false);
  },
  reduced(fx) {
    buildSnowPiping(fx, true);
  },
});
