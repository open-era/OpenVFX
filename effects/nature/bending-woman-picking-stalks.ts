import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import {
  contactPatch,
  sleeveLink,
  stalkBundle,
  stalkRow,
  womanBody,
  womanHead,
} from '../../shapes/bending-woman-picking-stalks.ts';

type Params =
  | 'stalkHeight'
  | 'stalkCount'
  | 'rowSpread'
  | 'bendDepth'
  | 'sway'
  | 'pluckTime'
  | 'chaffCount'
  | 'dustCount';

/** Whole play in seconds. */
const D = 2.6;
/** Hip joint of the woman above the floor, and the length of her torso from hip to shoulder. */
const HIP: Vec2 = [0.42, 1.0];
const TORSO = 0.92;
const L1 = 0.46;
const L2 = 0.50;
const ARM = L1 + L2;
/** Centre x of the standing row of stalks. */
const ROW_X = -1.15;
const REST_BEND = 0.16;
const HOLD_BEND = 0.42;
const PHI_HOLD = 0.50;
/** Basket position on the floor: x and depth. */
const BASKET_X = 0.98;
const BASKET_Z = 0.30;
const BASKET_PROFILE: readonly (readonly [number, number])[] = [
  [0.14, 0.0], [0.20, 0.03], [0.245, 0.15], [0.265, 0.30], [0.255, 0.38], [0.27, 0.42],
];
/** Depth lanes for the parts, back to front. */
const Z = { back: -0.58, farArm: -0.20, body: 0.0, head: 0.07, mid: 0.02, picked: 0.14, nearArm: 0.16, basket: 0.30, bundle: 0.32, front: 0.50 };

/** An upright-card normal with a yaw angle around up. */
function face(yaw: number): Vec3 {
  return [Math.sin(yaw), 0, Math.cos(yaw)];
}

const seg = (u: number, a: number, b: number): number => clamp01((u - a) / Math.max(1e-4, b - a));

const mix2 = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Clamp a hand target to the reach of two links. */
function reachable(s: Vec2, t: Vec2, l1: number, l2: number): Vec2 {
  const dx = t[0] - s[0];
  const dy = t[1] - s[1];
  const d = Math.hypot(dx, dy) || 1e-4;
  const maxD = l1 + l2 - 0.008;
  const minD = Math.max(0.05, Math.abs(l1 - l2) + 0.008);
  const k = d > maxD ? maxD / d : d < minD ? minD / d : 1;
  return [s[0] + dx * k, s[1] + dy * k];
}

/** Two-link inverse kinematics: the forward-facing (or bracing) elbow and the reachable hand. */
function solveArm(s: Vec2, t: Vec2, side: number): { elbow: Vec2; hand: Vec2 } {
  const hand = reachable(s, t, L1, L2);
  const dx = hand[0] - s[0];
  const dy = hand[1] - s[1];
  const d = Math.max(1e-4, Math.hypot(dx, dy));
  const ux = dx / d;
  const uy = dy / d;
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const elbow: Vec2 = [s[0] + ux * a - uy * h * side, s[1] + uy * a + ux * h * side];
  return { elbow, hand };
}

/** Build the scene once, shared by the full and the calm reduced-motion play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { stalkHeight, stalkCount, rowSpread, bendDepth, sway, pluckTime, chaffCount, dustCount } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(3, Math.round(stalkCount));
  const pick = Math.min(3, count - 1);
  const depth = calm ? Math.min(bendDepth, 1.0) : bendDepth;
  const swayA = sway * (calm ? 0.35 : 1);
  const rowHalf = rowSpread;
  const H = stalkHeight * 1.04;
  const tP = pluckTime;
  const tG = Math.max(0.06, tP - 0.10);
  const tR = Math.min(0.90, tP + 0.30);
  const tS = Math.min(0.98, tR + 0.12);

  const soft = fx.look.edge > 0.2;

  // The picked stalk's root position inside the middle row matches the shape's own spacing.
  const pickFrac = -0.56 + 1.12 * (pick + 0.5) / count;
  const rootX = ROW_X + rowHalf * pickFrac;
  const pickedH = H * (0.80 + 0.16 * ((pick % 3) / 2));
  const pickedHalf = pickedH * 0.5;
  const pickedY = pickedHalf / 0.85;

  // Bend of the torso at the waist over the play.
  const bendAt = (u: number): number => {
    if (u <= tG) return REST_BEND + (depth - REST_BEND) * ease.inOut(seg(u, 0, tG));
    if (u <= tP) return depth + 0.03 * Math.sin(Math.PI * seg(u, tG, tP));
    if (u <= tR) return depth + (HOLD_BEND - depth) * ease.inOut(seg(u, tP, tR));
    return HOLD_BEND - 0.03 * Math.sin(Math.PI * ease.outCubic(seg(u, tR, 1)));
  };
  const shoulderAt = (u: number): Vec2 => {
    const b = bendAt(u);
    return [HIP[0] - TORSO * Math.sin(b), HIP[1] + TORSO * Math.cos(b)];
  };

  // Grip point on the picked stalk's stem, always within the arm's reach at the deepest bend.
  const deepS: Vec2 = [HIP[0] - TORSO * Math.sin(depth), HIP[1] + TORSO * Math.cos(depth)];
  const dxRoot = rootX - deepS[0];
  const armMax = ARM - 0.02;
  const reachY = deepS[1] - Math.sqrt(Math.max(0.0004, armMax * armMax - dxRoot * dxRoot));
  const gripY = Math.max(0.18, Math.min(0.58 * pickedH, reachY));
  const G: Vec2 = [rootX, gripY];
  const SNAP_H: Vec2 = [G[0] + 0.02, G[1] - 0.02];
  const gripLen = Math.max(0.10, gripY - 0.02);

  // Hand targets: near hand reaches down, grabs, pulls, lifts the stalk to her chest and holds it.
  const REST_H: Vec2 = [HIP[0] - 0.52, 1.18];
  const HOVER: Vec2 = [rootX + 0.05, Math.min(gripY + 0.40, 1.22)];
  const HOLD_H: Vec2 = [-0.10, 1.30];
  const ARC_C: Vec2 = [Math.min(rootX - 0.14, SNAP_H[0] - 0.10), (SNAP_H[1] + HOLD_H[1]) * 0.5 + 0.42];
  const nearTarget = (u: number): Vec2 => {
    if (u <= tG) {
      if (u <= tG * 0.72) return mix2(REST_H, HOVER, ease.inOut(seg(u, 0, tG * 0.72)));
      return mix2(HOVER, G, ease.inOut(seg(u, tG * 0.72, tG)));
    }
    if (u <= tP) return mix2(G, SNAP_H, ease.inOut(seg(u, tG, tP)));
    if (u <= tR) {
      const s = ease.inOut(seg(u, tP, tR));
      return mix2(mix2(SNAP_H, ARC_C, s), mix2(ARC_C, HOLD_H, s), s);
    }
    const bob = 0.015 * Math.sin(Math.PI * seg(u, tR, 1));
    return [HOLD_H[0], HOLD_H[1] + bob];
  };
  // Far hand braces on her thigh while bent and rests at her side when upright.
  const FAR_REST: Vec2 = [-0.06, 1.08];
  const FAR_BRACE: Vec2 = [0.04, 0.74];
  const farTarget = (u: number): Vec2 => {
    const b = bendAt(u);
    const kk = ease.inOut(clamp01((b - 0.22) / Math.max(0.1, depth - 0.22)));
    return mix2(FAR_REST, FAR_BRACE, kk);
  };

  const nearArm = (u: number) => solveArm(shoulderAt(u), nearTarget(u), 1);
  const farArm = (u: number) => solveArm(shoulderAt(u), farTarget(u), 1);

  // The carried stalk leans from vertical at the snap to cradled at her chest.
  const phiAt = (u: number): number => {
    if (u <= tP) return 0;
    if (u <= tR) return PHI_HOLD * ease.inOut(seg(u, tP, tR));
    return PHI_HOLD + 0.05 * Math.sin(Math.PI * seg(u, tR, tS));
  };
  const stalkBase = (u: number): Vec2 => {
    if (u <= tP) return [rootX, 0];
    const hand = nearArm(u).hand;
    const phi = phiAt(u);
    return [hand[0] + gripLen * Math.sin(phi), hand[1] - gripLen * Math.cos(phi)];
  };

  const alphaMain = keys([0, 0], [0.06, 1], [0.90, 1], [0.96, 0], [1, 0]);
  const alphaSoft = keys([0, 0], [0.08, 1], [0.88, 1], [0.95, 0], [1, 0]);

  // 1. Ground contact: shadow under the woman and basket, boot marks and the parted ring at the stalk root.
  fx.shape(contactPatch, {
    name: 'contact', space: 'ground', dur: D,
    pos: [0.05, 0.06], size: [1.56, 0.62],
    color: 'dark', color2: 'accent', color3: 'primary', glow: 0,
    alpha: alphaSoft,
    p: { root: rootX - 0.05, pulled: u => ease.outCubic(seg(u, tP, tP + 0.18)), reach: 1 },
  });

  // 2. Back row of standing stalks, furthest in depth.
  fx.shape(stalkRow, {
    name: 'stalks', dur: D,
    pos: [ROW_X, stalkHeight * 0.52, Z.back], facing: face(0.10),
    size: [rowHalf, stalkHeight * 0.52],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: alphaMain,
    p: { count, sway: swayA, lean: 0.02, pick: -1, salt: 1 },
  });

  // 3. Far arm, bracing on her thigh and resting at her side; a little behind the body plane.
  const emitLink = (name: string, a: (u: number) => Vec2, b: (u: number) => Vec2, width: number, z: number, yaw: number,
    col: Role, col2: Role, col3: Role, hand: number, alpha: ReturnType<typeof keys>) => {
    const Y = width / 0.76;
    const pad = 0.95 * Y;
    fx.shape(sleeveLink, {
      name, dur: D,
      pos: u => {
        const A = a(u);
        const B = b(u);
        return [(A[0] + B[0]) * 0.5, (A[1] + B[1]) * 0.5, z];
      },
      facing: face(yaw),
      rot: u => {
        const A = a(u);
        const B = b(u);
        return Math.atan2(B[1] - A[1], B[0] - A[0]);
      },
      size: [u => {
        const A = a(u);
        const B = b(u);
        return Math.hypot(B[0] - A[0], B[1] - A[1]) * 0.5 + pad;
      }, Y],
      color: col, color2: col2, color3: col3, glow: 0,
      alpha,
      p: {
        span: u => {
          const A = a(u);
          const B = b(u);
          const half = Math.hypot(B[0] - A[0], B[1] - A[1]) * 0.5;
          return half / (half + pad);
        },
        r0: 0.76, r1: hand > 0.5 ? 0.58 : 0.66, hand, cuff: 1,
      },
    });
  };
  emitLink('arms', shoulderAt, u => farArm(u).elbow, 0.092, Z.farArm, 0.22, 'secondary', 'primary', 'core', 0, alphaMain);
  emitLink('arms', u => farArm(u).elbow, u => farArm(u).hand, 0.082, Z.farArm, 0.22, 'secondary', 'primary', 'core', 1, alphaMain);

  // 4. The woman's body and head, standing upright in space with the torso curving forward.
  fx.shape(womanBody, {
    name: 'woman', dur: D,
    pos: [HIP[0], HIP[1], Z.body], facing: face(0.12),
    size: [1.10, 1.10],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: alphaMain,
    p: {
      bend: bendAt,
      sway: u => -0.045 * clamp01((bendAt(u) - REST_BEND) / Math.max(0.1, depth - REST_BEND)),
    },
  });
  fx.shape(womanHead, {
    name: 'woman', dur: D,
    pos: u => {
      const S = shoulderAt(u);
      const b = bendAt(u);
      return [S[0] - 0.16 * Math.sin(b * 0.85), S[1] + 0.16 * Math.cos(b * 0.85), Z.head];
    },
    facing: face(0.28),
    rot: u => bendAt(u) * 0.34 - 0.12,
    size: [0.30, 0.30],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    alpha: alphaMain,
  });

  // 5. Middle row of standing stalks, with the picked stalk left out.
  fx.shape(stalkRow, {
    name: 'stalks', dur: D,
    pos: [ROW_X, stalkHeight * 0.52, Z.mid], facing: face(-0.04),
    size: [rowHalf, stalkHeight * 0.52],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0,
    alpha: alphaMain,
    p: { count, sway: swayA, lean: 0.0, pick, salt: 2 },
  });

  // 6. The picked stalk: stands in the gap of the middle row, then rides the hand up to her chest.
  fx.shape(stalkBundle, {
    name: 'stalks', dur: D,
    pos: u => {
      const base = stalkBase(u);
      const phi = phiAt(u);
      return [base[0] - pickedY * Math.sin(phi), base[1] + pickedY * Math.cos(phi), Z.picked];
    },
    facing: face(-0.02),
    rot: phiAt,
    size: [0.34, pickedY],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: alphaMain,
    p: { count: 1, fan: 0, sway: swayA * 0.45, salt: 3 },
  });

  // 7. Near arm, reaching down and carrying the stalk to her chest.
  emitLink('arms', shoulderAt, u => nearArm(u).elbow, 0.095, Z.nearArm, -0.20, 'primary', 'secondary', 'core', 0, alphaMain);
  emitLink('arms', u => nearArm(u).elbow, u => nearArm(u).hand, 0.085, Z.nearArm, -0.20, 'primary', 'secondary', 'core', 1, alphaMain);

  // 8. Woven basket standing on the floor to her right and a gathered bundle of stalks in it.
  fx.mesh({
    name: 'basket', dur: D,
    geometry: { kind: 'lathe', profile: BASKET_PROFILE, segments: 14 },
    pos: [BASKET_X, BASKET_Z, 0], size: 1, spin: 0, rot: 0,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.55, emissive: soft ? 0.10 : 0.05,
    alpha: alphaMain, fallback: 'none',
  });
  fx.shape(stalkBundle, {
    name: 'stalks', dur: D,
    pos: [BASKET_X - 0.088, 0.831, Z.bundle], facing: face(-0.10), rot: 0.20,
    size: [0.34, 0.44],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: alphaMain,
    p: { count: 3, fan: 0.85, sway: swayA * 0.7, salt: 4 },
  });

  // 9. Front row of shorter stalks on the far left, nearest the viewer.
  const frontCount = Math.max(3, count - 2);
  fx.shape(stalkRow, {
    name: 'stalks', dur: D,
    pos: [-1.42, stalkHeight * 0.50, Z.front], facing: face(-0.16),
    size: [rowHalf * 0.62, stalkHeight * 0.50 * 0.96],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: alphaMain,
    p: { count: frontCount, sway: swayA * 1.15, lean: -0.03, pick: -1, salt: 5 },
  });

  // 10. Chaff and seeds flung when the stalk breaks free, born in space at the grip point.
  fx.field({
    name: 'chaff', sprite: 'mote', count: Math.round(chaffCount * fx.intensity) || 1,
    at: tP * D, emit: 0.16, life: [0.55, 0.95],
    from3d: { shape: 'sphere', at: [rootX, gripY + 0.06, Z.picked], r: 0.14 },
    speed: [0.5, 1.9], gravity: 1.4, drag: 1.6,
    flow: { strength: 0.18, scale: 0.5, scroll: 1.0, z: 0.06 },
    size: [0.030 * k, 0.068 * k], sizeOver: u => 1 - 0.45 * u,
    aspect: [1.6, 2.6], spin: [-4, 4],
    color: ['core', 'primary', 'accent'],
    alphaOver: u => (u < 0.08 ? u / 0.08 : 1 - ((u - 0.08) / 0.92) ** 1.6),
    glow: soft ? 0.7 : 0.2,
  });

  // 11. Dust lifted at the stalk roots as it is tugged free.
  fx.field({
    name: 'dust', sprite: 'puff', count: Math.round(dustCount * fx.intensity) || 1,
    at: Math.max(0, tP - 0.04) * D, emit: 0.30, life: [0.5, 0.9],
    from3d: { shape: 'box', w: 0.34 * k, h: 0.12, d: 0.30, at: [rootX + 0.02, 0.10, Z.mid] },
    speed: [0.12, 0.5], gravity: -0.25, drag: 2.2,
    size: [0.07 * k, 0.15 * k], sizeOver: u => 1 + 0.8 * u,
    color: ['secondary', 'primary', 'accent'],
    alphaOver: u => (u < 0.1 ? u / 0.1 : 1 - ((u - 0.1) / 0.9) ** 1.5),
    glow: soft ? 0.35 : 0.1,
  });

  fx.sound('wind', { volume: 0.22, pitch: 0.9 });
  fx.sound('pickup', { at: tP * D, volume: 0.5, pitch: 0.85 });
}

export default defineEffect({
  id: 'nature.bending-woman-picking-stalks',
  title: 'Bending woman picking stalks',
  category: 'nature',
  use: 'Place on the floor of a field when a field hand bends to pick a standing stalk; the stalks sit to the left and the basket to the right.',
  find: {
    en: ['bending woman picking stalks', 'woman harvesting grain', 'field hand gathering reeds', 'bending worker picking stalks', 'harvest woman stooping'],
    zh: ['弯腰女子采摘', '女子弯腰拾穗', '农妇弯腰收割', '弯腰采割芦苇', '人物弯腰捡拾'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: D,
  extent: 1.80,
  extentMax: 1.98,
  center: [-0.38, 1.15],
  kind: 'figure',
  objects: ['woman', 'arms', 'stalks', 'basket'],
  params: {
    stalkHeight: { default: 1.25, min: 0.85, max: 1.65, about: 'Height of the standing stalks in units.' },
    stalkCount: { default: 6, min: 3, max: 7, about: 'Stalks in each standing row, rounded to a whole number.' },
    rowSpread: { default: 0.74, min: 0.52, max: 0.95, about: 'Half-width of the standing row from its centre.' },
    bendDepth: { default: 1.18, min: 0.95, max: 1.35, about: 'How far forward the woman bends at the waist, in radians.' },
    sway: { default: 0.06, min: 0.01, max: 0.14, about: 'Sway of the stalk tops relative to the row width.' },
    pluckTime: { default: 0.42, min: 0.30, max: 0.56, about: 'Share of the play when the stalk breaks free.' },
    chaffCount: { default: 26, min: 8, max: 48, about: 'Husks and seeds flung when the stalk snaps, rounded to a whole number.' },
    dustCount: { default: 18, min: 6, max: 34, about: 'Dust motes lifted at the stalk roots, rounded to a whole number.' },
  },
  variants: {
    brisk: { about: 'A breezy, quicker pick with taller swaying stalks and a flurry of chaff.', speed: 1.3, params: { sway: 0.12, stalkHeight: 1.5, chaffCount: 40 } },
    quiet: { about: 'A slow close pick in still air with only a few motes and warm colours.', speed: 0.8, colors: ['#ffb347', '#7a4a12', '#fff0a8'], params: { sway: 0.015, bendDepth: 0.98, chaffCount: 10, dustCount: 8 } },
    abundant: { about: 'Dense, tall rows of stalks spread wide with many seeds flying.', params: { stalkCount: 7, rowSpread: 0.92, stalkHeight: 1.55, chaffCount: 46, dustCount: 30 } },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
