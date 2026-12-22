import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec3 } from '../../core/index.ts';
import { HOOK_BOX, hookSway, netCast } from '../../shapes/hook-net-sway.ts';

type Control =
  | 'hookCount'
  | 'drop'
  | 'hookSize'
  | 'swing'
  | 'cycles'
  | 'netSpan'
  | 'netSway'
  | 'netSag'
  | 'rope'
  | 'shadowSpread'
  | 'shadowSoft';

/** Four seconds: sixty drawings in toon (15 a second) and forty-eight in pixel (12 a second). */
const PERIOD = 4;
const RELEASE = 0.55;
/** Height of the overhead anchors; the chains hang from here. */
const PIVOT_Y = 2.3;
/** Top rope and bottom hem of the loose net, in world height. */
const NET_TOP = 2.08;
const NET_BOTTOM = 0.62;
/** The hanging net sits behind the hooks; the shadow is thrown on the ground in front of it. */
const NET_Z = -0.55;
const SHADOW_AWAY = 0.15;
const TOP_SAG = 0.035;

type P3 = readonly [number, number, number];
type HookSolid = Extract<MeshSpec['geometry'], { kind: 'custom' }>;

/**
 * One forged hook in its own frame: eye ring at the origin, straight shank and a swept horn that tapers to a
 * point. Coordinates are the same normalised units as the fallback silhouette in shapes/hook-net-sway.ts.
 */
function makeHookSolid(): HookSolid {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const tri = (a: P3, b: P3, c: P3, hint: P3): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const flip = nx * hint[0] + ny * hint[1] + nz * hint[2] < 0;
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const p1 = flip ? c : b;
    const p2 = flip ? b : c;
    const base = positions.length / 3;
    positions.push(a[0], a[1], a[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    indices.push(base, base + 1, base + 2);
  };
  const quad = (a: P3, b: P3, c: P3, d: P3, hint: P3): void => { tri(a, b, c, hint); tri(a, c, d, hint); };

  // 1. Eye ring: a small torus in the x-y plane with its axis toward the viewer.
  const R = 0.078, r = 0.030, ringN = 10, tubeN = 6;
  const ringPt = (i: number, j: number): P3 => {
    const phi = (i / ringN) * TAU;
    const psi = (j / tubeN) * TAU;
    const cr = Math.cos(psi) * r;
    return [Math.cos(phi) * (R + cr), Math.sin(phi) * (R + cr), Math.sin(psi) * r];
  };
  for (let i = 0; i < ringN; i += 1) {
    for (let j = 0; j < tubeN; j += 1) {
      const phi = ((i + 0.5) / ringN) * TAU;
      const psi = ((j + 0.5) / tubeN) * TAU;
      const hint: P3 = [Math.cos(psi) * Math.cos(phi), Math.cos(psi) * Math.sin(phi), Math.sin(psi)];
      quad(ringPt(i, j), ringPt(i + 1, j), ringPt(i + 1, j + 1), ringPt(i, j + 1), hint);
    }
  }

  // 2. Forged bar: two straight shank segments, then the horn arc; a tapered rectangular section swept along it.
  const spine: { x: number; y: number; w: number }[] = [];
  for (let i = 0; i <= 2; i += 1) {
    const t = i / 2;
    spine.push({ x: 0, y: -0.1 - 0.5 * t, w: 0.044 + 0.008 * t });
  }
  const sweep = 4.7752, bendR = 0.185, arcSteps = 10;
  for (let j = 1; j <= arcSteps; j += 1) {
    const t = j / arcSteps;
    const ang = Math.PI + sweep * t;
    spine.push({ x: 0.185 + bendR * Math.cos(ang), y: -0.6 + bendR * Math.sin(ang), w: 0.052 - 0.028 * Math.pow(t, 1.45) });
  }
  const rings = spine.map((p, i) => {
    const a = spine[Math.max(0, i - 1)]!;
    const b = spine[Math.min(spine.length - 1, i + 1)]!;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len, ty = dy / len;
    const nx = -ty, ny = tx;
    const w = p.w, d = p.w * 0.86;
    return {
      tx, ty, nx, ny,
      lf: [p.x + nx * w, p.y + ny * w, d] as P3,
      rf: [p.x - nx * w, p.y - ny * w, d] as P3,
      lb: [p.x + nx * w, p.y + ny * w, -d] as P3,
      rb: [p.x - nx * w, p.y - ny * w, -d] as P3,
    };
  });
  for (let i = 0; i < rings.length - 1; i += 1) {
    const a = rings[i]!, b = rings[i + 1]!;
    quad(a.lf, a.rf, b.rf, b.lf, [0, 0, 1]);
    quad(a.rb, a.lb, b.lb, b.rb, [0, 0, -1]);
    quad(a.lf, a.lb, b.lb, b.lf, [-a.ty, a.tx, 0]);
    quad(a.rf, a.rb, b.rb, b.rf, [a.ty, -a.tx, 0]);
  }
  const first = rings[0]!, last = rings[rings.length - 1]!;
  quad(first.lf, first.rf, first.rb, first.lb, [-first.tx, -first.ty, 0]);
  quad(last.lf, last.rf, last.rb, last.lb, [last.tx, last.ty, 0]);
  return { kind: 'custom', positions, indices, normals };
}

const HOOK_SOLID = makeHookSolid();

type Leg = { len: number; at: (q: number, u: number) => Vec3 };

/** A serpentine ribbon path made of weighted legs, parameterised by arc share along the whole walk. */
function serpentine(legs: readonly Leg[]): (s: number, u: number) => Vec3 {
  const total = legs.reduce((sum, leg) => sum + leg.len, 0) || 1;
  const cum: number[] = [];
  let acc = 0;
  for (const leg of legs) { acc += leg.len / total; cum.push(acc); }
  return (s, u) => {
    const sc = Math.min(0.999999, Math.max(0, s));
    let k = 0;
    while (k < cum.length - 1 && sc >= cum[k]!) k += 1;
    const lo = k ? cum[k - 1]! : 0;
    const span = (cum[k] ?? 1) - lo || 1;
    return legs[k]!.at((sc - lo) / span, u);
  };
}

function make(fx: Fx<Control>): void {
  const { hookCount, drop, hookSize, swing, cycles, netSpan, netSway, netSag, rope, shadowSpread, shadowSoft } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const motion = calm ? 0.28 : 1;
  const soft = fx.look.edge > 0.2;
  const swings = Math.max(1, Math.round(cycles));
  const count = Math.max(2, Math.min(4, Math.round(hookCount)));

  // Horizontal reach grows gently with intensity; vertical hanging sizes stay inside the height of the scene.
  const span = netSpan * k;
  const S = hookSize * (0.9 + 0.1 * k);
  const swayAmp = netSway * k;
  const sag = netSag * (1 + 0.25 * (k - 1));
  const ropeW = rope * (0.85 + 0.15 * k);
  const swingArc = swing * (0.85 + 0.15 * k) * motion;
  const spacing = span * 0.58;

  const netPhase = fx.rand.range(0, TAU);
  const phaseBase = fx.rand.range(0, TAU);
  const skew = 0.16 + fx.rand.range(-0.04, 0.04);
  const closeShape = keys([0, 1], [0.12, 1], [0.72, 0], [1, 0]);
  const closeRibbon = keys([0, 1], [0.16, 1], [0.68, 0], [1, 0]);
  const closeRibbonAlpha = keys([0, 1], [0.2, 1], [0.62, 0], [1, 0]);

  // ---- The loose net: a sheet hung at the top, sagging along its bottom hem and swaying in 3D.
  const netAt = (xn: number, v: number, u: number): Vec3 => {
    const topY = NET_TOP - TOP_SAG * (1 - xn * xn);
    const botY = NET_BOTTOM - sag * (1 - xn * xn);
    const y = botY + v * (topY - botY);
    const ph = TAU * swings * u + netPhase;
    const sway = swayAmp * motion * Math.pow(1 - v, 1.35) * Math.sin(ph + 0.28 * xn);
    const belly = (0.08 + 0.30 * sag) * motion * Math.sin(Math.PI * v) * (0.55 + 0.45 * Math.sin(ph - 0.5 + 0.35 * xn));
    const ripple = 0.03 * motion * Math.sin(TAU * 2 * u + xn * 2.6 + netPhase) * Math.sin(Math.PI * v);
    return [xn * span + sway, y, NET_Z + belly + ripple];
  };

  // ---- Floor shadow first, under everything. It follows the same sway and sag as the net above it.
  const latticeHalf = span * 1.12 * shadowSpread;
  const swayWorld = 1.3 * swayAmp;
  const shadowW = latticeHalf + swayWorld + 0.14 * span;
  const shadowD = (0.62 + sag) * shadowSpread;
  const sagN = Math.min(0.42, sag / shadowD);
  fx.shape(netCast, {
    name: 'netShadow', space: 'ground', pos: [0, SHADOW_AWAY],
    size: [shadowW, shadowD],
    color: fx.recoloured('netShadow', true) ? 'primary' : 'secondary',
    color2: 'primary', color3: 'accent', glow: 0,
    close: { size: closeShape },
    p: {
      sway: (u: number) => (1.3 * swayAmp * motion * Math.sin(TAU * swings * u + netPhase)) / shadowW,
      sag: sagN, rope: ropeW * 0.72, soft: shadowSoft, skew, fit: latticeHalf / shadowW,
    },
  });

  // ---- Net rope: four upright strands and three cross strands walked as two serpentine cords, plus a top
  // header rope and a loose sagging bottom hem. All are spatial ribbons with z in their paths.
  const vertLegs: Leg[] = [];
  const vertLen = (xn: number) => NET_TOP - NET_BOTTOM + TOP_SAG * (1 - xn * xn) + sag * (1 - xn * xn);
  const vLeg = (xn: number, v0: number, v1: number): void => {
    vertLegs.push({ len: vertLen(xn), at: (q, u) => netAt(xn, v0 + (v1 - v0) * q, u) });
  };
  const hConn = (xn0: number, xn1: number, v: number, len: number): Leg => ({
    len, at: (q, u) => netAt(xn0 + (xn1 - xn0) * q, v, u),
  });
  vLeg(-1, 0, 1);
  vertLegs.push(hConn(-1, -1 / 3, 1, (2 / 3) * span));
  vLeg(-1 / 3, 1, 0);
  vertLegs.push(hConn(-1 / 3, 1 / 3, 0, (2 / 3) * span));
  vLeg(1 / 3, 0, 1);
  vertLegs.push(hConn(1 / 3, 1, 1, (2 / 3) * span));
  vLeg(1, 1, 0);
  fx.ribbon({
    name: 'net', segments: 46, path: serpentine(vertLegs),
    width: ropeW, taper: () => 1, color: ['primary', 'accent', 'primary'],
    glow: soft ? 0.42 : 0.1, close: { size: closeRibbon, alpha: closeRibbonAlpha },
  });

  const rowLegs: Leg[] = [];
  const rowLen = 2 * span;
  const rowEdge = (v0: number, v1: number, xn: number): Leg => ({
    len: (NET_TOP - NET_BOTTOM) * Math.abs(v1 - v0),
    at: (q, u) => netAt(xn, v0 + (v1 - v0) * q, u),
  });
  rowLegs.push({ len: rowLen, at: (q, u) => netAt(-1 + 2 * q, 0.25, u) });
  rowLegs.push(rowEdge(0.25, 0.5, 1));
  rowLegs.push({ len: rowLen, at: (q, u) => netAt(1 - 2 * q, 0.5, u) });
  rowLegs.push(rowEdge(0.5, 0.75, -1));
  rowLegs.push({ len: rowLen, at: (q, u) => netAt(-1 + 2 * q, 0.75, u) });
  fx.ribbon({
    name: 'net', segments: 36, path: serpentine(rowLegs),
    width: ropeW * 0.94, taper: () => 1, color: ['accent', 'primary', 'accent'],
    glow: soft ? 0.42 : 0.1, close: { size: closeRibbon, alpha: closeRibbonAlpha },
  });

  fx.ribbon({
    name: 'net', segments: 14, path: (s, u) => netAt(-1 + 2 * s, 1, u),
    width: ropeW * 1.3, taper: () => 1, color: 'secondary',
    glow: soft ? 0.36 : 0.08, close: { size: closeRibbon, alpha: closeRibbonAlpha },
  });
  fx.ribbon({
    name: 'net', segments: 18, path: (s, u) => netAt(-1 + 2 * s, 0, u),
    width: ropeW * 1.35, taper: () => 1, color: 'secondary',
    glow: soft ? 0.36 : 0.08, close: { size: closeRibbon, alpha: closeRibbonAlpha },
  });

  // ---- The hooks: each hangs from its own overhead pivot on a ribbon chain and swings freely, at its own
  // phase and depth. They pass in front of the net and never touch it.
  const chainLinks = Math.max(3, Math.round(drop * 8));
  const chainTaper = (s: number) => 0.8 + 0.2 * Math.abs(Math.sin(Math.PI * chainLinks * s));
  for (let i = 0; i < count; i += 1) {
    const phase = phaseBase + i * (TAU / count) * 0.78 + fx.rand.range(-0.35, 0.35);
    const ampK = fx.rand.range(0.88, 1.12);
    const zJit = fx.rand.range(-0.05, 0.05);
    const pivotX = (i - (count - 1) / 2) * spacing;
    const hookZ = NET_Z + 0.45 + ((i + 0.5) / count) * 0.55 + zJit;
    const amp = swingArc * ampK;
    const angleAt = (u: number): number => amp * Math.sin(TAU * swings * u + phase);
    const eyeAt = (u: number): Vec3 => {
      const a = angleAt(u);
      return [pivotX + drop * Math.sin(a), PIVOT_Y - drop * Math.cos(a), hookZ];
    };
    const fallbackAt = (u: number): Vec3 => {
      const a = angleAt(u);
      const ex = pivotX + drop * Math.sin(a);
      const ey = PIVOT_Y - drop * Math.cos(a);
      const ca = Math.cos(a), sa = Math.sin(a);
      return [
        ex + S * (HOOK_BOX.cx * ca - HOOK_BOX.cy * sa),
        ey + S * (HOOK_BOX.cx * sa + HOOK_BOX.cy * ca),
        hookZ,
      ];
    };
    fx.ribbon({
      name: 'hooks', segments: 8, path: (s, u) => {
        const [ex, ey, ez] = eyeAt(u);
        return [pivotX + (ex - pivotX) * s, PIVOT_Y + (ey - PIVOT_Y) * s, ez];
      },
      width: ropeW * 1.2, taper: chainTaper,
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.36 : 0.08, close: { size: closeRibbon, alpha: closeRibbonAlpha },
    });
    fx.mesh({
      name: 'hooks', space: 'view', geometry: HOOK_SOLID, size: S,
      pos: eyeAt, rot: angleAt, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.62, emissive: soft ? 0.22 : 0.08,
      close: { size: closeShape },
      fallback: {
        shape: hookSway,
        spec: {
          pos: fallbackAt, size: [HOOK_BOX.hw * S, HOOK_BOX.hh * S], rot: angleAt,
          color: 'primary', color2: 'secondary', color3: 'accent',
          glow: soft ? 0.32 : 0.06, p: { sheen: soft ? 0.9 : 0.55 },
          close: { size: closeShape },
        },
      },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.075, pitch: 0.74 });
}

export default defineEffect({
  id: 'shadow.hook-net-sway',
  title: 'Swinging hooks over a hanging net',
  category: 'shadow',
  use: 'Place at ground level beneath a hanging net and its hooks: the hooks sway freely in front while the loose net casts its moving shadow across the floor.',
  find: {
    en: ['swinging hooks over a hanging net', 'loose net casting moving shadow', 'hooks swinging freely in front of a net', 'swaying rope net floor shadow', 'hanging hook rack and net shadow'],
    zh: ['悬挂的钩子在网前自由摆动', '松垂的网投下移动阴影', '摇摆的绳网影子', '吊钩与渔网投影', '地面上移动的网影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.05,
  extentMax: 2.8,
  center: [0, 0.78],
  kind: 'shadow',
  objects: ['hooks', 'net'],
  params: {
    hookCount: { default: 3, min: 2, max: 4, about: 'Number of hooks hanging on chains in front of the net.' },
    drop: { default: 1, min: 0.68, max: 1.2, about: 'Chain length from the overhead pivot to the hook eye, in units.' },
    hookSize: { default: 1, min: 0.8, max: 1.18, about: 'Size of each forged hook below its chain.' },
    swing: { default: 0.4, min: 0.14, max: 0.55, about: 'Swing arc of each free hook to either side, in radians.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings each hook makes per loop; rounded to a whole number.' },
    netSpan: { default: 1.35, min: 1.05, max: 1.65, about: 'Half-width of the hanging net in units.' },
    netSway: { default: 0.3, min: 0.08, max: 0.5, about: 'How far the loose net sways at its bottom hem, in units.' },
    netSag: { default: 0.24, min: 0.06, max: 0.46, about: 'How far the loose bottom hem of the net sags, in units.' },
    rope: { default: 0.058, min: 0.04, max: 0.085, about: 'Thickness of the net ropes and hook chains, in units.' },
    shadowSpread: { default: 1, min: 0.72, max: 1.32, about: 'Size of the net shadow cast on the floor, relative to the net.' },
    shadowSoft: { default: 0.35, min: 0.08, max: 0.85, about: 'Softness of the cast shadow edge; low keeps it crisp.' },
  },
  variants: {
    heavyHaul: {
      about: 'Two long heavy bronze hooks swing wide over a broad, deeply sagging net.',
      colors: ['#f5a742', '#6b3b1e', '#ffe8b0'], speed: 0.68,
      params: { hookCount: 2, drop: 1.12, hookSize: 1.03, swing: 0.52, cycles: 1, netSpan: 1.55, netSag: 0.38, netSway: 0.22, rope: 0.07, shadowSpread: 1.18, shadowSoft: 0.28 },
    },
    stormSweep: {
      about: 'Three thin hooks whip fast across a taut net whose wide shadow sweeps in a gale.',
      colors: ['#9fd3e8', '#2f4f6f', '#f2fbff'], speed: 1.35,
      params: { hookCount: 3, drop: 0.98, hookSize: 0.8, swing: 0.54, cycles: 3, netSpan: 1.28, netSway: 0.48, netSag: 0.15, rope: 0.04, shadowSpread: 1.25, shadowSoft: 0.7 },
    },
    quietDock: {
      about: 'Two small hooks rock gently beside a compact tight net with a crisp pale shadow.',
      colors: ['#cfd6dd', '#3c4756', '#ffffff'], speed: 0.85,
      params: { hookCount: 2, drop: 0.68, hookSize: 0.8, swing: 0.16, cycles: 1, netSpan: 1.08, netSway: 0.1, netSag: 0.08, rope: 0.04, shadowSpread: 0.75, shadowSoft: 0.15 },
    },
    gilded: {
      about: 'Four gilded hooks dance over a wide loose net with a deep warm shadow.',
      colors: ['#ffd34d', '#8a4a1d', '#fff6d8'], speed: 1.15,
      params: { hookCount: 4, drop: 1, hookSize: 0.95, swing: 0.44, cycles: 3, netSpan: 1.6, netSway: 0.34, netSag: 0.3, rope: 0.06, shadowSpread: 1.15, shadowSoft: 0.4 },
    },
  },
  build: make,
  reduced: make,
});
