import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { keepsakeHalo, keepsakeShelf, keepsakeTokens } from '../../shapes/ui-cloud-save-upload.ts';

type Param = 'slotCount' | 'glowWarmth' | 'bobHeight' | 'selectedSlot' | 'shelfWidth' | 'tokenSize' | 'moteRate' | 'dustRate';

// Two seconds: exact whole frames in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const RELEASE = 0.65;
const GONE = 0.78;
// The solid shelf and tokens make the play a grounded one: three.js hosts stand its origin on the floor and
// draw solid meshes against it. Lifting the whole keepsake display (and its declared centre) by LIFT keeps it
// hovering clear of the floor there while every 2D host frames and draws the unchanged picture.
const LIFT = 1.0;

// Flat 2D hosts tilt a ground solid 30 degrees, projecting its height by cos 30 (0.866) while a shape keeps full
// height. Placing a solid's away coordinate at FLAT_DROP times its centre height lands that centre on the painted
// face at the same flat height; the solid then sits just inside the face's opaque core in both views.
const FLAT_DROP = 2 - Math.sqrt(3);
const FLAT_SQUASH = Math.sqrt(3) / 2;
const OCT_CORNER = Math.SQRT2 - 1;
const clampNum = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** Signed distance to an octagon with flat sides at radius r (same outline as the painted keepsake medallions). */
const octSdf = (qx: number, qy: number): number =>
  Math.max(Math.abs(qx), Math.abs(qy), (Math.abs(qx) + Math.abs(qy)) * Math.SQRT1_2);

/** Faceted octagonal outline in effect units, centred at [cx, cz] (right, up). */
function octagonOutline(radius: number, cx: number, cz: number): Vec2[] {
  const c = radius * OCT_CORNER;
  const pts: readonly (readonly [number, number])[] = [
    [cx + radius, cz + c], [cx + c, cz + radius], [cx - c, cz + radius], [cx - radius, cz + c],
    [cx - radius, cz - c], [cx - c, cz - radius], [cx + c, cz - radius], [cx + radius, cz - c],
  ];
  return pts.map(([x, y]) => [Number(x.toFixed(5)), Number(y.toFixed(5))] as Vec2);
}

/** Rectangular outline in effect units, centred at [cx, cz] (right, up). */
function boxOutline(hx: number, hy: number, cx: number, cz: number): Vec2[] {
  const pts: readonly (readonly [number, number])[] = [
    [cx + hx, cz + hy], [cx - hx, cz + hy], [cx - hx, cz - hy], [cx + hx, cz - hy],
  ];
  return pts.map(([x, y]) => [Number(x.toFixed(5)), Number(y.toFixed(5))] as Vec2);
}

/**
 * Keepsake save tokens sit on a beveled wooden shelf with glowing recessed slots; the selected token floats
 * upward with a steady pulsing halo and rising cloud-upload motes, then confirms on stop().
 * `calm` is the reduced-motion version: gentle static lift, calm steady glow, fewer slow motes.
 */
function keepsakeShelfGlow(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const slots = Math.round(fx.p.slotCount);
  const selIdx = Math.max(0, Math.min(slots - 1, Math.round(fx.p.selectedSlot) - 1));
  const warmth = fx.p.glowWarmth;
  const bob = fx.p.bobHeight;
  const shelfW = fx.p.shelfWidth * k;
  const tokS = fx.p.tokenSize;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // World coordinates of the shelf and the selected keepsake token.
  const SHELF_UV_SPAN = 0.8;
  const shelfQuadW = (shelfW * 0.5) / SHELF_UV_SPAN;
  const shelfY = -0.56;
  const innerSpanWorld = (shelfW * 0.5) * 0.86;
  const dxWorld = (2 * innerSpanWorld) / slots;
  const selX = -innerSpanWorld + (selIdx + 0.5) * dxWorld;

  const tokensQuadW = shelfQuadW;
  const tokensQuadH = 1.18 * (0.85 + 0.15 * bob) * k;
  const tokensCenterY = 0.25 * k;
  const bobUv = Math.min(0.46, (calm ? 0.24 : 0.36) * bob);
  const selRestY = tokensCenterY - 0.3 * tokensQuadH + bobUv * 0.85 * tokensQuadH;

  const shelfClose = {
    size: keys([0, 1], [GONE, 0]),
    alpha: flat ? undefined : keys([0, 1], [0.5, 1], [GONE, 0]),
  };
  const tokenClose = {
    size: keys([0, 1], [0.28, 1.08], [GONE, 0]),
    alpha: flat ? undefined : keys([0, 1], [0.52, 1], [GONE, 0]),
    p: { bob: keys([0, 1], [0.35, 1.55], [GONE, 1.55]) },
  };
  const haloClose = {
    size: keys([0, 1], [0.24, 1.18], [GONE - 0.05, 0]),
    alpha: flat ? undefined : keys([0, 1], [0.45, 0.9], [GONE - 0.05, 0]),
  };
  // Token solids vanish at the very start of the release; the painted medallions keep their own close curves.
  const solidsClose = { alpha: keys([0, 1], [0.02, 0], [1, 0]) };

  // ---- Solid shelf and keepsake tokens: their painted faces are the front surfaces of real beveled solids
  // standing in space at distinct depths. Each solid silhouette is kept strictly inside the opaque core of the
  // face it backs (painted anti-aliased edge band and glow excluded), so flat 2D hosts draw the same picture.
  const PX_WORLD = 0.02; // conservative pixel footprint for the painted faces' soft edge
  const marginUv = 0.008;
  const marginWorld = 0.012;
  const edge = fx.look.edge;

  // Shelf: a beveled wooden board extruded from its front outline, with two corbel brackets under it.
  const shelfHalfH = 0.44 * k;
  const shelfYL = shelfY + LIFT;
  const shelfZ = -FLAT_DROP * shelfYL;
  const shelfDepth = 0.34 * k;
  const shelfCardZ = shelfZ + shelfDepth / 2 + 0.015 * k;
  const wShelf = Math.max(edge * 0.12 * 0.3,
    0.75 * (PX_WORLD / Math.max(Math.min(shelfQuadW, shelfHalfH), 1e-3)) + 0.0005);
  const shelfInsetUv = 2 * wShelf + marginUv;
  const plankHx = (SHELF_UV_SPAN - shelfInsetUv) * shelfQuadW;
  const plankHy = (0.28 - shelfInsetUv) * shelfHalfH;
  const plankCy = 0.04 * shelfHalfH;
  const corbelHx = (0.105 - shelfInsetUv) * shelfQuadW;
  const corbelHy = (0.17 - shelfInsetUv) * shelfHalfH;
  const corbelCx = SHELF_UV_SPAN * 0.72 * shelfQuadW;
  const corbelCy = -0.34 * shelfHalfH;
  const shelfPlankGeom: MeshSpec['geometry'] | null = plankHx > 0.02 && plankHy > 0.006 ? {
    kind: 'extrude', outline: boxOutline(plankHx, plankHy, 0, plankCy),
    depth: shelfDepth, bevel: Math.min(0.16 * shelfDepth, 0.4 * plankHy),
  } : null;
  const shelfCorbelGeom = (side: number): MeshSpec['geometry'] | null =>
    corbelHx > 0.02 && corbelHy > 0.008 ? {
      kind: 'extrude', outline: boxOutline(corbelHx, corbelHy, side * corbelCx, corbelCy),
      depth: 0.24 * k, bevel: Math.min(0.12 * 0.24 * k, 0.3 * Math.min(corbelHx, corbelHy)),
    } : null;
  const shelfPos: Vec3 = [0, FLAT_DROP * shelfYL, shelfYL];
  if (shelfPlankGeom) {
    fx.mesh({
      name: 'shelf', geometry: shelfPlankGeom, size: 1, pos: shelfPos, variation: 0, close: shelfClose,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.07, fallback: 'none',
    });
  }
  for (const side of [-1, 1]) {
    const geom = shelfCorbelGeom(side);
    if (geom) {
      fx.mesh({
        name: 'shelf', geometry: geom, size: 1, pos: shelfPos, variation: 0, close: shelfClose,
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.05, fallback: 'none',
      });
    }
  }

  // Tokens: each faceted octagonal medallion is a beveled solid behind its painted face. The selected medallion
  // hovers with the painted face: its solid is turned by a tiny tilt about a far pivot so its centre rises with
  // the face in 3D (and at cos 30 in flat view, kept inside the face's opaque core).
  const wTok = Math.max(edge * 0.12 * 0.28,
    0.75 * (PX_WORLD / Math.max(tokensQuadH, 1e-3)) + 0.0005);
  const softTok = 2 * wTok;
  const innerSpanUv = SHELF_UV_SPAN * 0.86;
  const dxUv = (2 * innerSpanUv) / slots;
  const aspTok = tokensQuadW / tokensQuadH;
  const maxCellR = dxUv * aspTok * 0.42;
  const radiusBase = Math.min(Math.min(0.32, 0.25 * tokS), maxCellR);
  const bobWave = (u: number): number => -0.3 + Math.min(0.68, bobUv * (0.78 + 0.22 * Math.sin(u * TAU)));
  const cyRef = -0.3 + Math.min(0.68, bobUv * 0.56);
  const yRest = tokensCenterY + LIFT - 0.3 * tokensQuadH;
  const ySelRef = tokensCenterY + LIFT + cyRef * tokensQuadH;
  const zRest = -FLAT_DROP * yRest;
  const zSel = -FLAT_DROP * ySelRef;
  // The painted faces sit just in front of the solid front faces. Depth goes back from there so the medallions
  // read as thick beveled solids from the side; an extrusion's depth does not change its flat 2D silhouette.
  const zFront = zRest + 0.13 * k;
  const restDepth = 2 * (zFront - zRest);
  const tokenCardZ = zFront + 0.015 * k;
  const haloZ = tokenCardZ - 0.004;
  const ringZ = tokenCardZ + 0.02;
  const restOp = Math.max(0, radiusBase - softTok) * tokensQuadH;
  const restSolidR = restOp - marginWorld;
  const restPos: Vec3 = [0, FLAT_DROP * yRest, yRest];
  for (let i = 0; i < slots; i += 1) {
    if (i !== selIdx && restSolidR > 0.02) {
      const xRest = (-innerSpanUv + (i + 0.5) * dxUv) * tokensQuadW;
      const geom: MeshSpec['geometry'] = {
        kind: 'extrude', outline: octagonOutline(restSolidR, 0, 0), depth: restDepth,
        bevel: Math.min(0.18 * restDepth, 0.24 * restSolidR),
      };
      fx.mesh({
        name: 'tokens', geometry: geom, size: 1, pos: [xRest, restPos[1], restPos[2]],
        variation: 0, close: solidsClose, fallback: 'none',
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.12,
      });
    }
  }
  // Selected medallion solid: its pivot sits far to the side at its own height; the geometry is offset back to
  // the token, and a small tilt lifts it along the hover wave.
  const selRad = radiusBase * 1.12;
  const selOp = Math.max(0, selRad - softTok) * tokensQuadH;
  // The tilt pivot sits far to the side so a small tilt lifts the solid by the face's hover; it stays within the
  // widest painted-face span so a stretched 2D play still reports the same reach as its faces.
  const plainAxesX = Math.max(shelfQuadW, (0.62 + 0.3 * warmth) * (0.78 + 0.22 * tokS) * k);
  const V = Math.min(4 * tokensQuadH,
    Math.max(0.9 * tokensQuadH, 2.05 * plainAxesX - 2 * Math.abs(selX) - 0.7 * selRad * tokensQuadH));
  const selPivotX = selX + V;
  const awaySel = FLAT_DROP * ySelRef;
  const tiltAt = (u: number): number =>
    Math.asin(clampNum((bobWave(u) - cyRef) * tokensQuadH / V, -1, 1));
  const octs: readonly (readonly [number, number])[] = [
    [1, OCT_CORNER], [OCT_CORNER, 1], [-OCT_CORNER, 1], [-1, OCT_CORNER],
    [-1, -OCT_CORNER], [-OCT_CORNER, -1], [OCT_CORNER, -1], [1, -OCT_CORNER],
  ];
  let selSolidR = 0;
  for (let step = 1, fitSoFar = true; step <= 160 && fitSoFar; step += 1) {
    const r = (step / 160) * selOp;
    let fit = true;
    for (let sample = 0; sample < 32 && fit; sample += 1) {
      const cy = bobWave(sample / 32);
      const b = Math.asin(clampNum((cy - cyRef) * tokensQuadH / V, -1, 1));
      const cb = Math.cos(b), sb = Math.sin(b);
      const py = tokensCenterY + LIFT + cy * tokensQuadH;
      for (const [ox, oy] of octs) {
        if (fit) {
          const gx = -V + ox * r;
          const gz = oy * r;
          const wx = selPivotX + gx * cb + gz * sb;
          const wy = ySelRef - gx * sb + gz * cb;
          const fy = 0.5 * awaySel + FLAT_SQUASH * ySelRef + FLAT_SQUASH * (-gx * sb + gz * cb);
          if (octSdf(wx - selX, wy - py) > selOp - marginWorld ||
              octSdf(wx - selX, fy - py) > selOp - marginWorld) fit = false;
        }
      }
    }
    if (fit) selSolidR = r; else fitSoFar = false;
  }
  const selDepth = Math.min(2 * (zFront - zSel), 1.45 * Math.max(selSolidR, 0.05));
  if (selSolidR > 0.02) {
    const geom: MeshSpec['geometry'] = {
      kind: 'extrude', outline: octagonOutline(selSolidR, -V, 0), depth: selDepth,
      bevel: Math.min(0.18 * selDepth, 0.24 * selSolidR),
    };
    fx.mesh({
      name: 'tokens', geometry: geom, size: 1, pos: [selPivotX, awaySel, ySelRef],
      tilt: tiltAt, variation: 0, close: solidsClose, fallback: 'none',
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.14,
    });
  }

  // 1. Warm steady pulsing halo behind the selected floating keepsake token.
  const haloSize = (0.62 + 0.3 * warmth) * (0.78 + 0.22 * tokS) * k;
  fx.shape(keepsakeHalo, {
    name: 'slotGlow',
    pos: (u): Vec3 => {
      const hover = calm ? 0 : 0.22 * Math.sin(u * TAU) * bobUv * tokensQuadH;
      return [selX, selRestY + LIFT + hover, haloZ];
    },
    facing: 'upright',
    size: haloSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 0.92 : Math.min(1, 0.65 + 0.3 * warmth),
    glow: 0.78,
    p: {
      radius: 0.66,
      pulse: (u) => (calm ? 0.65 : 0.5 + 0.5 * Math.cos(u * TAU)),
      warmth,
    },
    close: haloClose,
  });

  // Warm steady shelf lamp light centred on the selected slot, sharing `slotGlow`.
  fx.light({
    name: 'slotGlow',
    color: 'accent',
    pos: [selX, selRestY + LIFT],
    intensity: (u) => (0.85 + 0.35 * (calm ? 0.5 : Math.cos(u * TAU))) * warmth,
    radius: 2.6 * (0.75 + 0.25 * warmth),
    close: { alpha: keys([0, 1], [0.25, 1.5], [GONE, 0]) },
  });

  // 2. Beveled wooden shelf with glowing recessed slots directly beneath every keepsake token.
  fx.shape(keepsakeShelf, {
    name: 'shelf',
    pos: [0, shelfY + LIFT, shelfCardZ],
    facing: 'upright',
    size: [shelfQuadW, 0.44 * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: 0.25,
    p: {
      span: SHELF_UV_SPAN,
      slots,
      sel: selIdx,
      warmth,
      pulse: (u) => (calm ? 0.6 : 0.5 + 0.5 * Math.cos(u * TAU)),
    },
    close: shelfClose,
  });

  // 3. Faceted keepsake medallions sitting along the shelf; the selected token hovers higher and pulses steadily.
  fx.shape(keepsakeTokens, {
    name: 'tokens',
    pos: [0, tokensCenterY + LIFT, tokenCardZ],
    facing: 'upright',
    size: [tokensQuadW, tokensQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0.42,
    p: {
      span: SHELF_UV_SPAN,
      slots,
      sel: selIdx,
      tokSize: Math.min(0.32, 0.25 * tokS),
      bob: bobUv,
      warmth,
      pulse: (u) => (calm ? 0.6 : 0.5 + 0.5 * Math.cos(u * TAU)),
    },
    close: tokenClose,
  });

  // Celebratory sync confirmation ring expanding off the selected token on stop(), sharing `tokens`.
  if (flat) {
    fx.shape(solidRing, {
      name: 'tokens',
      when: 'stop',
      at: 0.03,
      dur: RELEASE * 0.64,
      pos: [selX, selRestY + LIFT + 0.14, ringZ],
      facing: 'upright',
      size: (0.72 + 0.25 * warmth) * k,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.22, 0.84, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'tokens',
      when: 'stop',
      at: 0.03,
      dur: RELEASE * 0.64,
      pos: [selX, selRestY + LIFT + 0.14, ringZ],
      facing: 'upright',
      size: (0.72 + 0.25 * warmth) * k,
      color: 'accent',
      color2: 'core',
      alpha: fall(0.15, ease.out),
      glow: 0.88,
      p: { radius: ramp(0.22, 0.84, ease.outCubic), width: ramp(0.14, 0.02, ease.out) },
    });
  }

  // 4. Warm cloud-upload motes rising upward from the selected hovering keepsake (longest life 0.5 s divides PERIOD 2 s).
  if (fx.p.moteRate >= 1) {
    fx.sprites({
      name: 'uploadMotes',
      sprite: 'mote',
      rate: fx.p.moteRate * fx.intensity,
      life: [0.35, 0.5],
      from: { shape: 'disc', r: 0.28 * tokS, at: [selX, selRestY + LIFT] },
      depthOffset: (p) => 0.08 + (p.r[3] - 0.5) * 0.5 * (0.3 + 0.7 * p.u),
      dir: Math.PI / 2,
      spread: calm ? 0.45 : 0.85,
      speed: calm ? [0.45, 0.9] : [0.75, 1.55],
      drag: 1.6,
      // Buoyant upward lift toward the cloud so motes respond clearly to gravity: 0 and wind.
      gravity: calm ? -1.4 : -2.6,
      size: [0.058 * (0.78 + 0.22 * warmth), 0.098 * (0.78 + 0.22 * warmth)],
      sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.72, 0.72], [1, 0]) : keys([0, 0.15], [0.22, 1], [0.75, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.88,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Brief upload spark burst when stop() confirms the save slot.
    fx.sprites({
      name: 'uploadMotes',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, fx.p.moteRate * 0.75 * k),
      emit: 0.06,
      life: [0.22, 0.38],
      from: { shape: 'disc', r: 0.2, at: [selX, selRestY + LIFT + 0.1] },
      depthOffset: (p) => 0.1 + (p.r[3] - 0.5) * 0.6,
      dir: Math.PI / 2,
      spread: 1.6,
      speed: [1.5, 3.0],
      drag: 2.8,
      gravity: -2.2,
      size: [0.052, 0.088],
      aspect: [2.4, 4.0],
      rot: 'velocity',
      sizeOver: fall(0.3),
      color: ['core', 'accent', 'primary'],
      glow: 0.92,
    });
  }

  // 5. Quiet attic-shelf dust flecks drifting slowly down across the wooden shelf (longest life 1.0 s divides PERIOD 2 s).
  if (fx.p.dustRate >= 1) {
    fx.sprites({
      name: 'shelfDust',
      sprite: 'shard',
      rate: fx.p.dustRate * fx.intensity,
      life: [0.6, 1.0],
      from: { shape: 'box', w: shelfW * 0.9, h: 0.5, at: [0, LIFT + 0.15] },
      depthOffset: (p) => 0.15 + (p.r[3] - 0.5) * 0.7,
      dir: -Math.PI / 2,
      spread: 1.4,
      speed: [0.1, 0.35],
      drag: 2.4,
      // Real gentle downward gravity so shelf dust responds to gravity: 0 and floor.
      gravity: 1.4,
      size: [0.05, 0.082],
      aspect: [1.1, 1.5],
      rot: [0, 6.28],
      spin: [-1.8, 1.8],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.15], [0.2, 1], [0.78, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.15, 0.35),
      color: ['secondary', 'primary', 'accent'],
      glow: 0.32,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.sound('heal', { loop: true, pitch: 1.05, volume: 0.25 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.18, volume: 0.65 });
}

export default defineEffect({
  id: 'ui.cloud-save-upload',
  title: 'Cloud Save Upload',
  category: 'ui',
  use: 'Keepsake save tokens rest on a lit wooden shelf while the selected slot floats higher with a warm steady pulse and rising upload motes. Place centred on the save-slot panel.',
  find: {
    en: ['cloud save', 'save slot', 'keepsake glow', 'save shelf', 'upload tokens', 'save menu', 'slot selection'],
    zh: ['云存档', '存档槽', '信物发光', '云端上传', '存档界面'],
  },
  events: ['ui.target'],
  timing: 'loop',
  kind: 'glow',
  objects: ['shelf', 'tokens'],
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 1.92,
  // At max shelfWidth 3.8, glowWarmth 1.85 and bobHeight 1.85, the shelf, lifted halo and rising motes stay inside 3.6 units.
  extentMax: 3.65,
  center: [0, 0.1 + LIFT],
  elemental: true,
  source: 'cloud-save-upload/save-slot-keepsake-glow',
  params: {
    slotCount: { default: 3, min: 2, max: 5, about: 'Number of keepsake save slots arranged along the wooden shelf; rounded to a whole number.' },
    glowWarmth: { default: 1, min: 0.35, max: 1.85, about: 'Size and brightness of the warm steady glow pulsing behind the selected keepsake token.' },
    bobHeight: { default: 1, min: 0.3, max: 1.85, about: 'How high the selected keepsake token floats and bobs above its shelf slot.' },
    selectedSlot: { default: 2, min: 1, max: 5, about: 'Which keepsake slot along the shelf is lifted and selected (1-based, clamped to slotCount).' },
    shelfWidth: { default: 2.6, min: 1.8, max: 3.8, about: 'Total horizontal span of the wooden keepsake shelf in units.' },
    tokenSize: { default: 1, min: 0.65, max: 1.4, about: 'Size of each faceted keepsake medallion sitting along the shelf.' },
    moteRate: { default: 12, min: 0, max: 28, about: 'Warm cloud-upload motes per second drifting upward from the selected token; 0 for none.' },
    dustRate: { default: 8, min: 0, max: 22, about: 'Quiet settling dust flecks per second drifting over the shelf; 0 for none.' },
  },
  variants: {
    amberHearth: {
      about: 'Warm amber-and-oak keepsake shelf: rich golden glow behind the lifted middle medallion and cozy rising motes.',
      colors: ['#ffbd4a', '#8c4b22', '#ffe994', '#fffaf0'],
      params: { glowWarmth: 1.45, bobHeight: 1.25, moteRate: 18 },
    },
    cloudCyan: {
      about: 'Cool sky-blue cloud sync theme: four floating tokens with a crisp azure upload halo and brisk upward motes.',
      colors: ['#54d4ff', '#255687', '#b5f3ff', '#ffffff'],
      params: { slotCount: 4, selectedSlot: 3, glowWarmth: 1.35, bobHeight: 1.48, moteRate: 24, dustRate: 0 },
    },
    quietAttic: {
      about: 'A dim, hushed two-slot wooden shelf with a gentle low hover, soft dust flecks and no rising upload motes.',
      colors: ['#c9a476', '#5e4733', '#f2d399', '#fff5e0'],
      params: { slotCount: 2, selectedSlot: 1, glowWarmth: 0.6, bobHeight: 0.55, moteRate: 0, dustRate: 16 },
    },
    fiveVault: {
      about: 'A wide five-slot archive shelf in royal violet and gold with bold medallions and a high-floating final slot.',
      colors: ['#a370ff', '#4b2987', '#ffce57', '#ffffff'],
      params: { slotCount: 5, selectedSlot: 5, shelfWidth: 3.5, tokenSize: 1.15, bobHeight: 1.45, glowWarmth: 1.4 },
    },
  },
  build(fx) {
    keepsakeShelfGlow(fx, false);
  },
  reduced(fx) {
    keepsakeShelfGlow(fx, true);
  },
});
