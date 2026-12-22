import { defineShape } from '../core/define.ts';

export const dateHamper = defineShape({
  name: 'date-hamper',
  about: 'A flared palm basket with alternating plaits, a rolled edge and an arched bail.',
  params: { reeds: 11, lip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float bowl = y - 0.14*x*x;
  float w = 0.74 + 0.20*bowl - 0.13*bowl*bowl;
  float wall = max(abs(x)-w, max(-0.76-bowl, bowl-0.21));
  vec2 mouth = vec2(x, (y-0.35)*3.6);
  float oval = (length(mouth)-0.80)*0.32;
  float edge = abs(oval)-0.052;
  float hoop = abs(length(vec2(x, (y-0.26)*1.07))-0.69)-0.045;
  hoop = max(hoop, 0.31-y);
  float s = x/max(w,0.34);
  float row = (bowl+0.76)*6.3;
  float col = (s+1.0)*0.5*p_reeds;
  float over = mod(floor(col)+floor(row),2.0);
  vec2 cane = abs(fract(vec2(col,row))-0.5);
  float rib = mix(cane.x,cane.y,over);
  float groove = smoothstep(0.34,0.48,rib);
  vec3 plait = mix(c0,c2,0.18 + 0.32*over);
  plait = mix(plait,c1,0.65*groove);
  plait *= (0.80+0.20*cos(5.4*rib))*(1.0-0.37*s*s);
  float seam = abs(bowl+0.675)-0.044;
  plait = mix(plait,c1,fillw(seam,0.08));
  float d = min(wall,min(oval,hoop));
  vec3 paint = mix(plait,0.35*c1,fillw(oval,0.23));
  float twist = sin(30.0*atan(mouth.y,mouth.x)+35.0*oval);
  vec3 braid = mix(c0,c2,0.54+0.40*twist)*(0.92-0.23*abs(oval)/0.052);
  paint = mix(paint,mix(c0,c1,0.43+0.25*sin(38.0*x)),fillw(hoop,0.09));
  if (p_lip > 0.5) {
    d = max(edge,y-0.35);
    paint = braid;
  } else {
    paint = mix(paint,braid,fillw(edge,0.1));
    d = min(d,edge);
  }
  return vec4(inked(paint,d*1.9),fillw(d,0.24));
}`,
});

export type BasketSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[] };

function makeBuilder() {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number) => {
    const i = positions.length / 3;
    positions.push(x, y, z);
    return i;
  };
  const tri = (a: number, b: number, c: number) => { indices.push(a, b, c); };
  const quad = (a: number, b: number, c: number, d: number) => { tri(a, b, c); tri(a, c, d); };
  const tubeArc = (
    pts: readonly [number, number, number][],
    r: number,
    sides: number,
    closed: boolean,
  ) => {
    const rings: number[][] = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[closed ? (i - 1 + pts.length) % pts.length : Math.max(0, i - 1)]!;
      const next = pts[closed ? (i + 1) % pts.length : Math.min(pts.length - 1, i + 1)]!;
      const tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      const ux = tx / tl, uy = ty / tl, uz = tz / tl;
      // Pick reference axis not parallel to tangent.
      const rx = Math.abs(uy) < 0.9 ? 0 : 1, ry = Math.abs(uy) < 0.9 ? 1 : 0, rz = 0;
      let nx = uy * rz - uz * ry, ny = uz * rx - ux * rz, nz = ux * ry - uy * rx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const bx = uy * nz - uz * ny, by = uz * nx - ux * nz, bz = ux * ny - uy * nx;
      const p = pts[i]!;
      const ring: number[] = [];
      for (let j = 0; j < sides; j++) {
        const a = j * 2 * Math.PI / sides;
        const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
        ring.push(add(p[0] + nx * ca + bx * sa, p[1] + ny * ca + by * sa, p[2] + nz * ca + bz * sa));
      }
      rings.push(ring);
    }
    const segs = closed ? rings.length : rings.length - 1;
    for (let i = 0; i < segs; i++) {
      const a = rings[i]!, b = rings[(i + 1) % rings.length]!;
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        quad(a[j]!, a[k]!, b[k]!, b[j]!);
      }
    }
    if (!closed && rings.length > 1) {
      const s = pts[0]!, e = pts[pts.length - 1]!;
      const sc = add(s[0], s[1], s[2]), ec = add(e[0], e[1], e[2]);
      const r0 = rings[0]!, r1 = rings[rings.length - 1]!;
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        tri(sc, r0[k]!, r0[j]!);
        tri(ec, r1[j]!, r1[k]!);
      }
    }
  };
  return { positions, indices, add, tri, quad, tubeArc };
}

function rimPoints(from: number, to: number, segs: number): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const t = from + (to - from) * (i / segs);
    pts.push([0.8 * Math.cos(t), 0.8 * Math.sin(t), 0.35]);
  }
  return pts;
}

/** Hollow flared palm basket matching dateHamper silhouette, with reeds, back rim and arched bail. */
export function dateBasketSolid(reeds: number): BasketSolid {
  const b = makeBuilder();
  const segs = Math.min(34, Math.max(16, Math.round(reeds) * 2));
  const outerLevels: readonly [number, number][] = [
    [-0.76, 0.56],
    [-0.4, 0.66],
    [-0.02, 0.74],
    [0.34, 0.8],
  ];
  const innerLevels: readonly [number, number][] = [
    [-0.66, 0.49],
    [0.34, 0.72],
  ];
  const outerRings = outerLevels.map(([z, r], li) =>
    Array.from({ length: segs }, (_, i) => {
      const a = i * 2 * Math.PI / segs;
      const rib = li === 0 ? 1 : ((i + li) % 2 === 0 ? 1.03 : 0.985);
      return b.add(r * rib * Math.cos(a), r * rib * Math.sin(a), z);
    }),
  );
  const innerRings = innerLevels.map(([z, r]) =>
    Array.from({ length: segs }, (_, i) => {
      const a = i * 2 * Math.PI / segs;
      return b.add(r * Math.cos(a), r * Math.sin(a), z);
    }),
  );
  for (let li = 0; li < outerRings.length - 1; li++) {
    const r0 = outerRings[li]!, r1 = outerRings[li + 1]!;
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      b.quad(r0[i]!, r0[k]!, r1[k]!, r1[i]!);
    }
  }
  const inBot = innerRings[0]!, inTop = innerRings[1]!;
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    // Inner wall faces inward toward the axis.
    b.quad(inBot[k]!, inBot[i]!, inTop[i]!, inTop[k]!);
  }
  const outTop = outerRings[outerRings.length - 1]!, outBot = outerRings[0]!;
  const botCenter = b.add(0, 0, -0.76);
  const inCenter = b.add(0, 0, -0.66);
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    b.quad(outTop[i]!, outTop[k]!, inTop[k]!, inTop[i]!);
    b.tri(botCenter, outBot[k]!, outBot[i]!);
    b.tri(inCenter, inBot[i]!, inBot[k]!);
  }
  // Back half of the rolled rim (y >= 0).
  b.tubeArc(rimPoints(0, Math.PI, 10), 0.056, 5, false);
  // Arched bail handle rising in +z from rim sides.
  const handlePts: [number, number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (i / 12);
    handlePts.push([0.69 * Math.cos(a), 0, 0.26 + (0.69 / 1.07) * Math.sin(a)]);
  }
  b.tubeArc(handlePts, 0.045, 5, false);
  return { kind: 'custom', positions: b.positions, indices: b.indices };
}

/** Front half of the rolled braided rim (y <= 0), matching dateHamper with lip: 1. */
export function dateBasketRimSolid(): BasketSolid {
  const b = makeBuilder();
  b.tubeArc(rimPoints(Math.PI, Math.PI * 2, 10), 0.056, 5, false);
  return { kind: 'custom', positions: b.positions, indices: b.indices };
}
