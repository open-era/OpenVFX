// A brass section: a short row of horns with their bells turned toward the room. Each horn lights up on its own.
import { defineShape } from '../core/define.ts';

/**
 * One section of horns, up to four, stacked on a line and all pointing the same way: a flared body, a bright lip on
 * the bell and a cone of light that thrusts out of the mouth while the horn is lit. The quad is square; its centre is
 * the middle of the row, the bells sit a little ahead of the centre and point at `tilt` radians above the +x axis
 * (mirrored with `face` -1 for a section that faces left). `l0` to `l3` are how lit each horn is, 0 to 1. Colours:
 * `c0` the section's own, `c1` the hot lip and the heart of the light, `c2` the dull brass of an unlit horn.
 */
export const brassSection = defineShape({
  name: 'brass-section',
  about: 'A row of up to four horns with flared bells, each lighting up on its own with a cone of light from the bell.',
  params: { face: 1, tilt: 0.4, count: 3, spacing: 0.55, bell: 0.3, reach: 1.3, l0: 0, l1: 0, l2: 0, l3: 0, shrink: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sz = SIZE.x;
  float sq = max(p_shrink, 0.02);
  float nk = sq / sz;
  vec2 q = uv * sz / sq;
  q.x *= p_face;
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  float mouth = 0.6;
  float len = 1.4;
  float dBody = 1000.0;
  float dLip = 1000.0;
  float dCone = 1000.0;
  float lBody = 0.0;
  float lLip = 0.0;
  float lCone = 0.0;
  float gCone = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float y = (fi - (p_count - 1.0) * 0.5) * p_spacing;
    float l = i == 0 ? p_l0 : (i == 1 ? p_l1 : (i == 2 ? p_l2 : p_l3));
    vec2 d0 = q - vec2(mouth, y);
    vec2 r = vec2(ca * d0.x + sa * d0.y, -sa * d0.x + ca * d0.y);
    // The body: a thin neck at the back that flares out to the bell.
    float t = clamp((r.x + len) / len, 0.0, 1.0);
    float w = 0.07 + (p_bell - 0.07) * t * t * t;
    float db = max(abs(r.y) - w, max(r.x, -len - r.x)) + (1.0 - on) * 1000.0;
    // The lip: a short bright bar across the mouth of the bell.
    float dl = max(abs(r.y) - (p_bell + 0.03), abs(r.x + 0.02) - 0.035) + (1.0 - on) * 1000.0;
    // The light: a cone from the mouth, as long as the horn is lit.
    float reach = p_reach * l;
    float hw = (p_bell * 0.9 + 0.4 * max(r.x, 0.0)) * (0.55 + 0.45 * l);
    float dc = max(abs(r.y) - hw, max(0.03 - r.x, r.x - reach)) + (1.0 - on) * 1000.0;
    float bb = step(db, dBody);
    dBody = mix(dBody, db, bb);
    lBody = mix(lBody, l, bb);
    float bl = step(dl, dLip);
    dLip = mix(dLip, dl, bl);
    lLip = mix(lLip, l, bl);
    float bc = step(dc, dCone);
    dCone = mix(dCone, dc, bc);
    lCone = mix(lCone, l, bc);
    gCone = mix(gCone, clamp(r.x / max(reach, 0.05), 0.0, 1.0), bc);
  }

  // The light, hot at the mouth and in the section's colour further out.
  float coneOn = smoothstep(0.04, 0.2, lCone);
  float aCone = fillw(dCone * nk, 0.5) * coneOn * mix(0.95, 0.95 * (1.0 - 0.7 * gCone), EDGE);
  vec3 cCone = mix(c1, c0, smoothstep(0.0, 0.8, gCone));
  // A soft bloom round a lit horn (soft styles only).
  float aBloom = EDGE * (0.04 + 0.4 * lBody) * halo(max(dBody * nk, 0.0), 0.12);
  // The brass: dull when still, in the section's colour when lit; faint-bodied in soft styles so the light carries it.
  float aBody = fillw(dBody * nk, 0.2) * mix(1.0, 0.92 + 0.08 * lBody, EDGE);
  vec3 cBody = inked(mix(c2, c0, 0.45 + 0.5 * lBody), dBody * nk);
  float aLip = fillw(dLip * nk, 0.08);
  vec3 cLip = mix(c0, c1, 0.25 + 0.75 * lLip);

  vec4 acc = vec4(cCone, aCone);
  vec4 bloom = vec4(c0, aBloom);
  float a1 = bloom.a + acc.a * (1.0 - bloom.a);
  acc = vec4((bloom.rgb * bloom.a + acc.rgb * acc.a * (1.0 - bloom.a)) / max(a1, 0.0001), a1);
  float a2 = aBody + acc.a * (1.0 - aBody);
  acc = vec4((cBody * aBody + acc.rgb * acc.a * (1.0 - aBody)) / max(a2, 0.0001), a2);
  float a3 = aLip + acc.a * (1.0 - aLip);
  acc = vec4((cLip * aLip + acc.rgb * acc.a * (1.0 - aLip)) / max(a3, 0.0001), a3);
  return acc;
}`,
});

function hornMeshes() {
  const segs = 10;
  const len = 1.4;
  const flareR = (t: number) => 0.075 + 0.245 * t * t * t;
  const stops = [0, 0.45, 0.78, 1];
  const make = () => ({ positions: [] as number[], normals: [] as number[], indices: [] as number[] });
  const push = (m: { positions: number[]; normals: number[]; indices: number[] }, x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    const idx = m.positions.length / 3;
    const d = Math.hypot(nx, ny, nz) || 1;
    m.positions.push(x, y, z);
    m.normals.push(nx / d, ny / d, nz / d);
    return idx;
  };
  const ring = (
    m: { positions: number[]; normals: number[]; indices: number[] },
    x0: number, r0: number, x1: number, r1: number,
    inward: boolean,
  ): void => {
    const dx = x1 - x0;
    const dr = r1 - r0;
    const nLen = Math.hypot(dx, dr) || 1;
    const nx = (inward ? dr : -dr) / nLen;
    const nr = (inward ? -dx : dx) / nLen;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const s0 = Math.sin(a0), c0 = Math.cos(a0);
      const s1 = Math.sin(a1), c1 = Math.cos(a1);
      const i00 = push(m, x0, r0 * s0, r0 * c0, nx, nr * s0, nr * c0);
      const i01 = push(m, x0, r0 * s1, r0 * c1, nx, nr * s1, nr * c1);
      const i10 = push(m, x1, r1 * s0, r1 * c0, nx, nr * s0, nr * c0);
      const i11 = push(m, x1, r1 * s1, r1 * c1, nx, nr * s1, nr * c1);
      if (inward) m.indices.push(i00, i11, i10, i00, i01, i11);
      else m.indices.push(i00, i10, i11, i00, i11, i01);
    }
  };
  const disc = (m: { positions: number[]; normals: number[]; indices: number[] }, x: number, r: number, posX: boolean): void => {
    const nx = posX ? 1 : -1;
    const c = push(m, x, 0, 0, nx, 0, 0);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const i0 = push(m, x, r * Math.sin(a0), r * Math.cos(a0), nx, 0, 0);
      const i1 = push(m, x, r * Math.sin(a1), r * Math.cos(a1), nx, 0, 0);
      if (posX) m.indices.push(c, i1, i0);
      else m.indices.push(c, i0, i1);
    }
  };

  const right = make();
  disc(right, -len, flareR(0), false);
  for (let i = 0; i < stops.length - 1; i++) {
    const t0 = stops[i]!, t1 = stops[i + 1]!;
    ring(right, -len * (1 - t0), flareR(t0), -len * (1 - t1), flareR(t1), false);
  }
  // Bell rim lip and hollow bell throat.
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const s0 = Math.sin(a0), c0 = Math.cos(a0);
    const s1 = Math.sin(a1), c1 = Math.cos(a1);
    const rOut = 0.32, rIn = 0.27;
    const i00 = push(right, 0, rIn * s0, rIn * c0, 1, 0, 0);
    const i01 = push(right, 0, rIn * s1, rIn * c1, 1, 0, 0);
    const i10 = push(right, 0, rOut * s0, rOut * c0, 1, 0, 0);
    const i11 = push(right, 0, rOut * s1, rOut * c1, 1, 0, 0);
    right.indices.push(i00, i01, i11, i00, i11, i10);
  }
  ring(right, -0.55, 0.14, 0, 0.27, true);
  disc(right, -0.55, 0.14, true);

  // Mirror across x for the left-facing section so 2D silhouettes keep their orientation too.
  const leftPos = right.positions.map((v, idx) => (idx % 3 === 0 ? -v : v));
  const leftNorm = right.normals.map((v, idx) => (idx % 3 === 0 ? -v : v));
  const leftIdx: number[] = [];
  for (let i = 0; i < right.indices.length; i += 3) {
    leftIdx.push(right.indices[i]!, right.indices[i + 2]!, right.indices[i + 1]!);
  }
  return {
    right: { kind: 'custom' as const, positions: right.positions, normals: right.normals, indices: right.indices },
    left: { kind: 'custom' as const, positions: leftPos, normals: leftNorm, indices: leftIdx },
  };
}

const HORN_MESHES = hornMeshes();
/** Hollow flared 3D brass horn pointing along +x with its bell mouth at the origin. */
export const brassHornRightMesh = HORN_MESHES.right;
/** Hollow flared 3D brass horn pointing along -x with its bell mouth at the origin. */
export const brassHornLeftMesh = HORN_MESHES.left;
