import { defineShape } from '../core/define.ts';

export const spindleChair = defineShape({
  name: 'spindle-chair',
  about: 'A wooden chair at a slight angle, with a bowed crest, turned spindles and a rounded seat lip.',
  params: { rail: 0.78 },
  glsl: `float railDist(vec2 q, vec2 base, vec2 tip, float a, float b) {
  vec2 run = tip - base;
  float k = clamp(dot(q - base, run) / dot(run, run), 0.0, 1.0);
  return length(q - base - run*k) - mix(a,b,k);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float rear = min(railDist(q, vec2(-.72,-.645), vec2(-.62,.105), .032,.048),
                   railDist(q, vec2(.205,-.645), vec2(.155,.105), .032,.048));
  float leg = min(railDist(q, vec2(-.443,-.782), vec2(-.37,-.115), .032,.056),
                  railDist(q, vec2(.52,-.782), vec2(.445,-.115), .032,.056));
  float brace = min(railDist(q, vec2(-.41,-.49), vec2(.49,-.49),.021,.021),
                    railDist(q, vec2(-.41,-.49), vec2(-.68,-.355),.022,.022));
  float frame = min(leg,min(brace,rear));
  vec3 rgb = c0 * (rear < min(leg,brace) ? .41 : .68);
  float x = q.x + .235 + .113*(q.y - .1);
  float y = q.y - p_rail + .29*x*x;
  float posts = length(vec2(abs(x)-.394, q.y-clamp(q.y,.08,p_rail))) - .042;
  float cap = length(vec2(max(0.0,abs(x)-.362),y)) - .083;
  float bars = length(vec2(abs(x)-.194, q.y-clamp(q.y,.11,p_rail-.06))) - .026;
  bars = min(bars,length(vec2(x, q.y-clamp(q.y,.11,p_rail-.06))) - .032);
  float back = min(min(posts,bars),cap);
  if (back < frame) {
    rgb = mix(c0*.71, c1, .23 + .37*smoothstep(-.03,.04,y));
    rgb = mix(rgb,c2,.66 * fillw(abs(y-.027)-.009,.06)*fillw(abs(x)-.34,.08));
    rgb = mix(rgb,c1,.54*fillw(length(vec2(abs(x)-.394,y+.043))-.024,.06));
  }
  float d = min(back,frame);
  float depth = clamp((.08-q.y)/.165,0.0,1.0);
  float side = abs(q.x + .235 - .27*depth) - .43;
  float plane = max(side*.58,abs(q.y+.0025)-.0825)-.036;
  float apron = max(side*.58,abs(q.y+.049)-.112)-.032;
  float seat = min(plane,apron);
  if (seat < d) {
    rgb = mix(c0*.52,c1,.13+.2*depth);
    rgb = mix(rgb,c1,fillw(plane,.17)*.78);
    rgb = mix(rgb,c2,fillw(abs(plane+.014)-.009,.045)*.52);
  }
  d = min(d,seat);
  return vec4(inked(rgb, d*2.8), fillw(d,.125));
}`,
});

// Invert the projection of the throw, from the seat through the hanging panel to the gathered hem.
// Both passes use the same cloth coordinates so the knotted ends stay on the scallops as they land.
export const knitThrow = defineShape({
  name: 'knit-throw',
  about: 'A moving knit with ribbed edges, raised stitches, a contrast border and a trailing row of knots.',
  params: { travel: 0, width: .39, folds: 4, gauge: 13, fringe: .095, phase: 0, drift: 0, skew: .08, trim: 0, swell: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_travel;
  float lower = smoothstep(.26,.83,t);
  float floorHit = smoothstep(.36,.68,t);
  float heap = smoothstep(.64,1.0,t);
  float across = clamp((.116-uv.y)/.222,0.0,1.0);
  float down = clamp((-.09-uv.y)/.64,0.0,1.0);
  float mid = -.22 + .274*across + lower*.167 + down*(.065+.062*floorHit);
  mid += p_drift*(.2+.8*down) + .02*sin(p_phase+down*5.0)*down;
  float halfW = p_width*(.90+.1*across+.13*down+.20*heap);
  float x = (uv.x-mid)/halfW;
  float unit = clamp(x,-1.0,1.0);
  float tSide = t + p_skew*unit*sin(3.14159*clamp(t,.0,1.0));
  float fall = max(0.0,(tSide-.45)/.55);
  float rip = p_phase + 3.14159*p_folds*unit + down*.95 + .46*sin(5.0*unit+4.0*t);
  float pleat = sin(rip);
  float edge = .025*pleat + .014*sin(2.2*rip) + .025*unit;
  float top = .154 - .246*min(1.0,tSide/.45) - .54*fall*fall;
  top += edge*(.58-.25*heap) + heap*(.124-.10*unit*unit) + .024*cos(unit*7.0+p_phase);
  float hem = max(-.755,-.72*tSide-.403) + edge*(1.0-.6*floorHit);
  hem += .027*heap*unit*unit;
  float hang = max(.085,top-hem);
  float v = (top-uv.y)/hang;
  float lateral = (abs(x)-1.0)*halfW + .015*sin(6.0*v+p_phase)*down;
  float cut = max(lateral, max(uv.y-top,hem-uv.y));
  float threads = PIXEL > .0 ? min(12.0,p_gauge) : p_gauge;
  float yarn = (x+1.0)*.5*threads;
  float knot = (hem-uv.y)/p_fringe;
  float cord = abs(fract(yarn+.12*knot*sin(p_phase+6.0*x+t*6.0))-.5);
  if (p_trim > .5) {
    float tips = (1.0-.48*floorHit)*(.86+.12*sin(24.0*x+p_phase));
    float tassel = max((cord-.22-.105*smoothstep(.29,.8,knot))*(2.0*halfW/threads),
                       max(-knot-.16,knot-tips)*p_fringe);
    float knots = length(vec2(cord*2.0*halfW/threads,(knot-.09)*p_fringe))-.018;
    float ends = max(lateral,min(knots,tassel));
    return vec4(inked(mix(c0,c1,.48+.4*pleat),ends*5.0),fillw(ends,.045));
  }
  float row = (uv.y-hem) / hang;
  float ridge = cos(row*13.0+1.2*sin(4.7*x+p_phase)+.65*pleat);
  float relief = mix(pleat, ridge, heap*.88);
  float lit = smoothstep(-.9,.85,relief*p_swell + .28*cos(rip*2.0));
  float band = max(fillw(abs(row-.147)-.048,.04),fillw(abs(row-.052)-.012,.025));
  band = max(band,fillw(abs(row-.91)-.023,.04));
  vec3 body = mix(c1,c0,.22+.77*lit);
  body = mix(body,c2,band*.96);
  float rib = smoothstep(.91,.965,abs(x));
  body = mix(body,c1,.76*rib);
  float stitchX = abs(fract(yarn)-.5);
  float stitchY = fract(row*mix(8.0,4.0,heap)-stitchX*.74);
  float thread = (1.0-smoothstep(.10,.21,abs(stitchY-.5)))*(1.0-smoothstep(.32,.49,stitchX));
  body = mix(body,c2,.52*thread*(1.0-band));
  float facing = smoothstep(-.122,-.036,uv.y);
  body *= (.69+.31*lit+.12*facing)*(.84+.16*smoothstep(.0,.07,row));
  body = mix(body,c2,.21*fillw(abs(uv.y+.086)-.014,.06));
  return vec4(inked(body,cut*2.65),fillw(cut,.11));
}`,
});

// ---- Solid chair for ambient.knit-blanket-slip ---------------------------------------------------------
// The spindle chair is modelled in the drawing's own uv coordinates: x is the drawn right axis, y the drawn
// up axis and the third local axis carries real depth. Heights are stretched by 2/sqrt(3) so flat 2D hosts,
// which look down 30 degrees at ground solids, show the same silhouette the drawing had. Every outline is
// the zero contour of the drawn shader's own signed distance, so the parts keep its shape and detail.

export const CHAIR_KL = 2 / Math.sqrt(3);
/** Lowest uv y of the drawn chair (bottom of the front leg feet): 0.814, times the base shape size 1.7. */
export const chairLift = 0.814 * 1.7;

type Pt = [number, number];
type Region = (x: number, y: number) => number;
export type ChairSolid = { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number; bevel?: number };

function rdp(pts: readonly Pt[], lo: number, hi: number, tol: number, keep: boolean[]): void {
  if (hi - lo < 2) return;
  const ax = pts[lo]![0], ay = pts[lo]![1], bx = pts[hi]![0], by = pts[hi]![1];
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  let far = -1, fd = 0;
  for (let i = lo + 1; i < hi; i++) {
    const d = Math.abs(dy * (pts[i]![0] - ax) - dx * (pts[i]![1] - ay)) / len;
    if (d > fd) { fd = d; far = i; }
  }
  if (fd > tol && far > lo) {
    keep[far] = true;
    rdp(pts, lo, far, tol, keep);
    rdp(pts, far, hi, tol, keep);
  }
}

function simplify(pts: readonly Pt[], tol: number): Pt[] {
  if (pts.length < 4) return pts.map((p) => [p[0], p[1]] as Pt);
  const closed = [...pts, pts[0]!];
  let split = -1, far = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i]![0] - pts[0]![0], pts[i]![1] - pts[0]![1]);
    if (d > far) { far = d; split = i; }
  }
  const keep = new Array<boolean>(closed.length).fill(false);
  keep[0] = true; keep[split] = true; keep[closed.length - 1] = true;
  rdp(closed, 0, split, tol, keep);
  rdp(closed, split, closed.length - 1, tol, keep);
  const out: Pt[] = [];
  for (let i = 0; i < closed.length - 1; i++) if (keep[i]) out.push(closed[i]!);
  return out;
}

/** Trace the outer zero contour of a signed-distance region (negative inside) and return its outline. */
function contour(region: Region, x0: number, x1: number, y0: number, y1: number, nx: number, ny: number, tol: number): Pt[] {
  const X = (i: number): number => x0 + ((x1 - x0) * i) / nx;
  const Y = (j: number): number => y0 + ((y1 - y0) * j) / ny;
  const W = nx + 1;
  const v = new Float64Array(W * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * W + i] = region(X(i), Y(j));
  const segs: [Pt, Pt][] = [];
  const key = (p: Pt): string => Math.round(p[0] * 1e5) + ',' + Math.round(p[1] * 1e5);
  const frac = (a: number, b: number): number => a / (a - b);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const ax = X(i), ay = Y(j), bx = X(i + 1), by = Y(j), cx = X(i + 1), cy = Y(j + 1), dx = X(i), dy = Y(j + 1);
    const av = v[j * W + i]!, bv = v[j * W + i + 1]!, cv = v[(j + 1) * W + i + 1]!, dv = v[(j + 1) * W + i]!;
    const idx = (av < 0 ? 1 : 0) | (bv < 0 ? 2 : 0) | (cv < 0 ? 4 : 0) | (dv < 0 ? 8 : 0);
    if (idx !== 0 && idx !== 15) {
      const edges: (() => Pt)[] = [
        () => [ax + (bx - ax) * frac(av, bv), ay],
        () => [bx, by + (cy - by) * frac(bv, cv)],
        () => [dx + (cx - dx) * frac(dv, cv), dy],
        () => [ax, ay + (dy - ay) * frac(av, dv)],
      ];
      const pairs: [number, number][] = [];
      const mid = (av + bv + cv + dv) / 4;
      if (idx === 1 || idx === 14) pairs.push([0, 3]);
      else if (idx === 2 || idx === 13) pairs.push([0, 1]);
      else if (idx === 3 || idx === 12) pairs.push([3, 1]);
      else if (idx === 4 || idx === 11) pairs.push([1, 2]);
      else if (idx === 6 || idx === 9) pairs.push([0, 2]);
      else if (idx === 7 || idx === 8) pairs.push([3, 2]);
      else if (idx === 5) pairs.push(...(mid < 0 ? [[0, 1], [2, 3]] : [[0, 3], [1, 2]]) as [number, number][]);
      else pairs.push(...(mid < 0 ? [[0, 3], [1, 2]] : [[0, 1], [2, 3]]) as [number, number][]);
      for (const [i0, i1] of pairs) segs.push([edges[i0]!(), edges[i1]!()]);
    }
  }
  // Stitch the unordered segments into closed loops by matching endpoints.
  const links = new Map<string, number[]>();
  segs.forEach(([a, b], s) => {
    const ka = key(a), kb = key(b);
    if (ka === kb) return;
    for (const k of [ka, kb]) {
      const list = links.get(k) ?? [];
      list.push(s);
      links.set(k, list);
    }
  });
  const used = new Array<boolean>(segs.length).fill(false);
  let best: Pt[] = [];
  let bestArea = 0;
  for (let s = 0; s < segs.length; s++) {
    if (!used[s]) {
      const loop: Pt[] = [];
      let current = s;
      let from = segs[s]![0]!;
      let live = true;
      for (let guard = 0; guard <= segs.length && live; guard++) {
        used[current] = true;
        const [a, b] = segs[current]!;
        const next = key(from) === key(a) ? b : a;
        loop.push(from);
        from = next;
        const candidates = (links.get(key(from)) ?? []).filter((j) => !used[j]);
        if (candidates.length) current = candidates[0]!;
        else live = false;
      }
      if (loop.length >= 6) {
        let area = 0;
        for (let i = 0; i < loop.length; i++) {
          const a = loop[i]!, b = loop[(i + 1) % loop.length]!;
          area += a[0] * b[1] - b[0] * a[1];
        }
        if (Math.abs(area) > bestArea) { bestArea = Math.abs(area); best = loop; }
      }
    }
  }
  return simplify(best, tol);
}

function extrude(outline: readonly Pt[], depth: number, bevel: number): ChairSolid {
  const pts = outline.map(([x, y]) => [x, CHAIR_KL * y] as const);
  let short = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    short = Math.min(short, Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { kind: 'extrude', outline: pts, depth, bevel: Math.min(bevel, 0.3 * short, 0.45 * depth) };
}

function capsule(x: number, y: number, bx: number, by: number, tx: number, ty: number, a: number, b: number): number {
  const rx = tx - bx, ry = ty - by;
  const k = Math.max(0, Math.min(1, ((x - bx) * rx + (y - by) * ry) / (rx * rx + ry * ry)));
  return Math.hypot(x - bx - rx * k, y - by - ry * k) - (a + (b - a) * k);
}

/** Shear of the drawn chair back: back-local X against drawing x, inverting the shader's x = q.x + .235 + .113*(q.y-.1). */
const backQx = (X: number, v: number): number => X - 0.235 - 0.113 * (v - 0.1);

function traceBack(region: Region, nx: number, ny: number): Pt[] {
  return contour(region, -0.5, 0.5, 0.03, 0.93, nx, ny, 0.0025).map(([X, v]) => [backQx(X, v), v] as Pt);
}

export type ChairParts = {
  back: ChairSolid;
  inlay: ChairSolid;
  knobL: ChairSolid;
  knobR: ChairSolid;
  seat: ChairSolid;
  apron: ChairSolid;
  lip: ChairSolid;
  brace: ChairSolid;
  legFL: ChairSolid;
  legFR: ChairSolid;
  legRL: ChairSolid;
  legRR: ChairSolid;
};

const chairs = new Map<number, ChairParts>();

/** The spindle chair as solid extruded parts in the drawing's uv space, keyed on the seat-back height `rail`. */
export function chairSolids(rail: number): ChairParts {
  const key = Math.round(rail * 1e4);
  const hit = chairs.get(key);
  if (hit) return hit;
  const R = rail;
  // Back: two posts, the bowed crest capsule and three turned spindles, exactly as the drawn back.
  const backRegion: Region = (X, v) => {
    const posts = Math.hypot(Math.abs(X) - 0.394, v - Math.max(0.08, Math.min(R, v))) - 0.042;
    const cap = Math.hypot(Math.max(0, Math.abs(X) - 0.362), v - R + 0.29 * X * X) - 0.083;
    const vb = Math.max(0.11, Math.min(R - 0.06, v));
    const bars = Math.min(Math.hypot(Math.abs(X) - 0.194, v - vb) - 0.026, Math.hypot(X, v - vb) - 0.032);
    return Math.min(posts, Math.min(cap, bars));
  };
  const back = extrude(traceBack(backRegion, 190, 190), 0.10, 0.008);
  // Core highlight stripe along the crest and the two accent knobs at the post tops.
  const inlayRegion: Region = (X, v) => {
    const yb = v - R + 0.29 * X * X - 0.027;
    return Math.max(Math.abs(yb) - 0.0125, Math.abs(X) - 0.34);
  };
  const inlay = extrude(traceBack(inlayRegion, 150, 120), 0.05, 0.004);
  const knob = (side: number): ChairSolid => {
    const X = side * 0.394;
    const cv = R - 0.29 * X * X - 0.043;
    const r = (X0: number, v: number): number => Math.hypot(X0 - X, v - cv) - 0.024;
    return extrude(traceBack(r, 46, 46), 0.06, 0.005);
  };
  const knobL = knob(-1), knobR = knob(1);
  // Seat plane and apron: the skewed rounded shapes of the drawing.
  const seatSide = (qx: number, qy: number): number => {
    const depth = Math.max(0, Math.min(1, (0.08 - qy) / 0.165));
    return Math.abs(qx + 0.235 - 0.27 * depth) - 0.43;
  };
  const seatRegion: Region = (qx, qy) => Math.max(seatSide(qx, qy) * 0.58, Math.abs(qy + 0.0025) - 0.0825) - 0.036;
  const apronRegion: Region = (qx, qy) => Math.max(seatSide(qx, qy) * 0.58, Math.abs(qy + 0.049) - 0.112) - 0.032;
  const seat = extrude(contour(seatRegion, -0.78, 0.58, -0.24, 0.16, 170, 100, 0.003), 0.24, 0.01);
  const apron = extrude(contour(apronRegion, -0.78, 0.58, -0.24, 0.16, 170, 100, 0.003), 0.18, 0.01);
  // Highlight bar along the seat's front lip.
  const lipRegion: Region = (qx, qy) => Math.max(Math.abs(qx - 0.035) - 0.39, Math.abs(qy + 0.086) - 0.009);
  const lip = extrude(contour(lipRegion, -0.45, 0.53, -0.14, -0.03, 120, 28, 0.0025), 0.05, 0.006);
  // Stretcher brace: the horizontal rail joined to the diagonal from the left leg.
  const braceRegion: Region = (qx, qy) => Math.min(
    capsule(qx, qy, -0.41, -0.49, 0.49, -0.49, 0.021, 0.021),
    capsule(qx, qy, -0.41, -0.49, -0.68, -0.355, 0.022, 0.022));
  const brace = extrude(contour(braceRegion, -0.8, 0.6, -0.6, -0.28, 170, 80, 0.0025), 0.08, 0.008);
  const leg = (bx: number, by: number, tx: number, ty: number, a: number, b: number): ChairSolid => {
    const r: Region = (qx, qy) => capsule(qx, qy, bx, by, tx, ty, a, b);
    const x0 = Math.min(bx, tx) - 0.14, x1 = Math.max(bx, tx) + 0.14;
    return extrude(contour(r, x0, x1, by - 0.1, ty + 0.1, 90, 190, 0.0025), 0.10, 0.008);
  };
  const legFL = leg(-0.443, -0.782, -0.37, -0.115, 0.032, 0.056);
  const legFR = leg(0.52, -0.782, 0.445, -0.115, 0.032, 0.056);
  const legRL = leg(-0.72, -0.645, -0.62, 0.105, 0.032, 0.048);
  const legRR = leg(0.205, -0.645, 0.155, 0.105, 0.032, 0.048);
  const parts: ChairParts = { back, inlay, knobL, knobR, seat, apron, lip, brace, legFL, legFR, legRL, legRR };
  chairs.set(key, parts);
  return parts;
}
