import { defineShape } from '../core/index.ts';

// The dormant staff's artwork, now standing in space above the floor. Design coordinates are effect units at normal
// intensity and size, with the floor at y = 0 and the quad's centre at (0, origin). The staff is a real solid: round
// tapered shaft, grip, butt cap and collar; two round curved prongs in the crown plane; a faceted cut crystal (an
// octahedron whose face-on projection is the original diamond). It leans out of the resting place, rises off the
// floor and turns about its own vertical axis as it wakes, so every cylinder's highlight, the binding threads, the
// climbing inlay wave and the crystal's facets move in depth while the 2D projection keeps the original silhouette.
export const wakingStaffDepth = defineShape({
  name: 'arcane-staff-awakening-depth',
  about: 'A tapered bound staff with a forked crown and cut jewel, drawn as a solid standing in space: round shaft, curved prongs and a turned faceted crystal.',
  params: { layer: 0, tilt: 0, yaw: 0, base: 0, origin: 0, gem: 0.23, shaft: 0.068, heat: 0, bloom: 0, scatter: 0.5 },
  glsl: `// Front-most hit depth of an octahedron (half-sizes ga, gb, gc) centred at world Y = 0.79, seen along the turned
// view ray. The ray's local point is (cy*u - sy*w, qy, sy*u + cy*w). Returns -1 when it misses.
float octDepth(float u, float gq, float cy, float sy, float ga, float gb, float gc) {
  float best = -1.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float sx = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    float sz = mod(floor(fi * 0.5), 2.0) < 0.5 ? -1.0 : 1.0;
    float syy = i < 4 ? -1.0 : 1.0;
    float den = -sx * sy / ga + sz * cy / gc;
    if (abs(den) > 1e-4) {
      float rhs = 1.0 - sx * cy * u / ga - syy * gq / gb - sz * sy * u / gc;
      float w = rhs / den;
      float qx = cy * u - sy * w;
      float qz = sy * u + cy * w;
      if (qx * sx >= -1e-4 && gq * syy >= -1e-4 && qz * sz >= -1e-4) best = max(best, w);
    }
  }
  return best;
}
// Waking heat climbs the round shaft as a slightly wrapped front: higher across the middle of the visible face.
float warmAt(float y, float sinPhi, float front, float warmK) {
  float wy = y + 0.10 * clamp(sinPhi, -1.0, 1.0);
  return warmK * (1.0 - smoothstep(front - 0.16, front + 0.08, wy));
}
vec4 shape(vec2 uv) {
  // Design coordinates: the floor is y = 0; the quad is centred (0, origin).
  vec2 e = uv * 1.65 + vec2(0.0, p_origin);
  float ct = cos(p_tilt), st = sin(p_tilt);
  float cy = cos(p_yaw), sy = sin(p_yaw);
  vec2 ds = vec2(e.x, e.y - p_base);
  // Un-leaned screen lateral axis and staff-local height (the original q.x and q.y).
  float u = ct * ds.x - st * ds.y;
  float qy = st * ds.x + ct * ds.y;
  float front = mix(-0.78, 1.04, p_heat);
  float warmK = smoothstep(0.0, 0.18, p_heat);
  // Key light fixed in the scene (upper left, in front), turned into the staff's local frame: its highlight
  // slides across each round part as the staff turns about its vertical axis.
  vec3 Lw = normalize(vec3(-0.45, 0.55, 0.70));
  vec3 Ll = vec3(cy * ct * Lw.x - cy * st * Lw.y - sy * Lw.z,
                 st * Lw.x + ct * Lw.y,
                 sy * ct * Lw.x - sy * st * Lw.y + cy * Lw.z);

  if (p_layer < 0.5) {
    float wr = p_shaft * (0.91 + 0.16 * qy);
    float rg = p_shaft * 1.35, rb = p_shaft * 1.42, rc = p_shaft * 1.74;
    float ft = clamp((qy - 0.46) / 0.47, 0.0, 1.0);
    float xc = 0.03 + p_gem * (1.15 * ft + 0.27 * sin(3.14159 * ft));
    float rt = 0.068 - 0.058 * ft;
    float ga = p_gem / 1.38, gb = p_gem, gc = p_gem * 0.72;
    float gq = qy - 0.79;

    float rodD = max(abs(u) - wr, abs(qy + 0.225) - 0.85);
    float gripD = max(abs(u) - rg, abs(qy + 0.33) - 0.25);
    float buttD = max(abs(u) - rb, abs(qy + 1.01) - 0.065);
    float colD = max(abs(u) - rc, abs(qy - 0.435) - 0.062);
    float prongD = max(abs(abs(u) - cy * xc) - rt, abs(qy - 0.695) - 0.235);
    float diamW = max(ga * cy, gc * sy);
    float jewelD = (abs(u) / max(diamW, 1e-4) + abs(gq) / gb - 1.0) * p_gem * 0.6;

    float wRod = sqrt(max(wr * wr - u * u, 0.0));
    float wGrip = sqrt(max(rg * rg - u * u, 0.0));
    float wButt = sqrt(max(rb * rb - u * u, 0.0));
    float wCol = sqrt(max(rc * rc - u * u, 0.0));
    float dp1 = u - cy * xc, dp2 = u + cy * xc;
    float s1 = sqrt(max(rt * rt - dp1 * dp1, 0.0));
    float s2 = sqrt(max(rt * rt - dp2 * dp2, 0.0));
    float wP1 = -sy * xc + s1, wP2 = sy * xc + s2;
    float wFork = max(wP1, wP2);
    float nFork = (wP1 >= wP2) ? (cy * dp1 - sy * s1) / max(rt, 1e-4) : (cy * dp2 + sy * s2) / max(rt, 1e-4);
    float nForkZ = (wP1 >= wP2) ? (sy * dp1 + cy * s1) / max(rt, 1e-4) : (sy * dp2 + cy * s2) / max(rt, 1e-4);
    float wJewel = octDepth(u, gq, cy, sy, ga, gb, gc);

    float qxR = cy * u - sy * wRod;
    float qzR = sy * u + cy * wRod;
    float qxG = cy * u - sy * wGrip;
    float qzG = sy * u + cy * wGrip;
    float qxB = cy * u - sy * wButt;
    float qzB = sy * u + cy * wButt;
    float qxC = cy * u - sy * wCol;
    float qzC = sy * u + cy * wCol;
    float jx = cy * u - sy * wJewel;
    float jz = sy * u + cy * wJewel;

    float covRod = fillw(rodD / 1.65, 0.045);
    float covGrip = fillw(gripD / 1.65, 0.045);
    float covButt = fillw(buttD / 1.65, 0.045);
    float covCol = fillw(colD / 1.65, 0.045);
    float covFork = fillw(prongD / 1.65, 0.045);
    float covJewel = fillw(jewelD / 1.65, 0.045);
    float outer = min(min(min(rodD, gripD), min(buttD, colD)), min(prongD, jewelD));
    float alpha = fillw(outer / 1.65, 0.045);

    float nR = qxR / max(wr, 1e-4);
    float nG = qxG / max(rg, 1e-4);
    float nB = qxB / max(rb, 1e-4);
    float nC = qxC / max(rc, 1e-4);
    float wR = warmAt(qy, nR, front, warmK);
    float wG = warmAt(qy, nG, front, warmK);
    float wB = warmAt(qy, nB, front, warmK);
    float wC = warmAt(qy, nC, front, warmK);
    float wF = warmAt(qy, nFork, front, warmK);
    float wJ = warmAt(qy, jx / max(ga, 1e-4), front, warmK);

    vec3 paintRod = mix(c1, c0, 0.18 + 0.48 * smoothstep(-0.8, 0.35, -nR));
    paintRod = mix(paintRod, c2, 0.42 * smoothstep(0.15, 0.85, (qxR * Ll.x + qzR * Ll.z) / max(wr, 1e-4)));
    paintRod *= mix(0.48, 1.0, wR);
    float thread = fract(9.0 * qy + qxG * 2.4);
    vec3 paintGrip = mix(c1, c0, 0.16 + 0.38 * step(0.73, thread));
    paintGrip = mix(paintGrip, c2, 0.34 * smoothstep(0.15, 0.85, (qxG * Ll.x + qzG * Ll.z) / max(rg, 1e-4)));
    paintGrip *= mix(0.48, 1.0, wG);
    vec3 paintButt = mix(c1, c2, 0.36 + 0.50 * smoothstep(-0.8, 0.35, -nB) + 0.14 * wB);
    paintButt = mix(paintButt, c2, 0.30 * smoothstep(0.15, 0.85, (qxB * Ll.x + qzB * Ll.z) / max(rb, 1e-4)));
    paintButt *= mix(0.48, 1.0, wB);
    vec3 paintCol = mix(c1, c2, 0.36 + 0.50 * smoothstep(-0.8, 0.35, -nC) + 0.14 * wC);
    paintCol = mix(paintCol, c2, 0.30 * smoothstep(0.15, 0.85, (qxC * Ll.x + qzC * Ll.z) / max(rc, 1e-4)));
    paintCol *= mix(0.48, 1.0, wC);
    vec3 paintFork = mix(c1, c2, 0.36 + 0.50 * smoothstep(-0.8, 0.35, -nFork) + 0.14 * wF);
    paintFork = mix(paintFork, c2, 0.30 * smoothstep(0.15, 0.85, nFork * Ll.x + nForkZ * Ll.z));
    paintFork *= mix(0.48, 1.0, wF);
    float face = 0.16 + 0.24 * step(0.0, -jx) + 0.24 * step(0.0, gq + 0.5 * jx);
    vec3 paintJewel = mix(c1, c2, face * (0.62 + 0.38 * wJ));
    vec3 nJ = normalize(vec3(sign(jx) / ga, sign(gq) / gb, sign(jz) / gc));
    paintJewel *= 0.80 + 0.30 * clamp(dot(nJ, Ll), 0.0, 1.0);
    paintJewel *= mix(0.48, 1.0, wJ);

    // Front-most part paints the pixel; coverage softens the rims and the overlaps between parts.
    float wm = -1e4;
    if (covRod > 0.001) wm = max(wm, wRod);
    if (covGrip > 0.001) wm = max(wm, wGrip);
    if (covButt > 0.001) wm = max(wm, wButt);
    if (covCol > 0.001) wm = max(wm, wCol);
    if (covFork > 0.001) wm = max(wm, wFork);
    if (covJewel > 0.001) wm = max(wm, wJewel);
    float sRod = covRod * exp(clamp((wRod - wm) * 70.0, -24.0, 0.0));
    float sGrip = covGrip * exp(clamp((wGrip - wm) * 70.0, -24.0, 0.0));
    float sButt = covButt * exp(clamp((wButt - wm) * 70.0, -24.0, 0.0));
    float sCol = covCol * exp(clamp((wCol - wm) * 70.0, -24.0, 0.0));
    float sFork = covFork * exp(clamp((wFork - wm) * 70.0, -24.0, 0.0));
    float sJewel = covJewel * exp(clamp((wJewel - wm) * 70.0, -24.0, 0.0));
    float sum = sRod + sGrip + sButt + sCol + sFork + sJewel;
    vec3 paint = paintRod;
    if (sum > 1e-4) paint = (paintRod * sRod + paintGrip * sGrip + paintButt * sButt + paintCol * sCol + paintFork * sFork + paintJewel * sJewel) / sum;
    return vec4(inked(paint, outer * 1.35), alpha);
  }
  if (p_layer < 1.5) {
    float w = p_shaft * (0.91 + 0.16 * qy);
    float wd = sqrt(max(w * w - u * u, 0.0));
    float qxR = cy * u - sy * wd;
    float xr = abs(qxR);
    float seam = max(max(abs(qxR + 0.012) - w * 0.54, abs(u) - w), abs(qy + 0.055) - 0.635);
    float wave = max(abs(qy - front + 0.08) + 0.42 * xr - 0.087, xr - 0.18);
    wave = max(wave, abs(qy + 0.04) - 0.61);
    float band = max(abs(u) - p_shaft * 1.56, abs(abs(qy + 0.33) - 0.23) - 0.025);
    float tip = max(abs(u) - p_shaft * 1.85, abs(qy - 0.435) - 0.025);
    float d = max(min(wave, min(seam, min(band, tip))), qy - front);
    float edge = abs(qy - front);
    vec3 metal = mix(c0, c1, smoothstep(0.0, 0.26, edge));
    return vec4(metal, fillw(d / 1.65, 0.025));
  }
  if (p_layer < 2.5) {
    float ga = p_gem / 1.38, gb = p_gem, gc = p_gem * 0.72;
    float gq = qy - 0.79;
    float diamW = max(ga * cy, gc * sy);
    float jewelD = (abs(u) / max(diamW, 1e-4) + abs(gq) / gb - 1.0) * p_gem * 0.6;
    float wJ = octDepth(u, gq, cy, sy, ga, gb, gc);
    float jx = cy * u - sy * wJ;
    float facetL = abs(jx) / ga + abs(gq) / gb;
    float d = (facetL - 0.94 * p_bloom) * p_gem * 0.6;
    float face = 0.22 + 0.38 * step(jx, 0.0) + 0.24 * step(0.0, gq + 0.4 * jx);
    vec3 stone = mix(c1, c0, face);
    stone = mix(stone, c2, 1.0 - smoothstep(0.12, 0.54, facetL));
    float a = fillw(d / 1.65, 0.06) * fillw(jewelD / 1.65, 0.06);
    return vec4(stone, a);
  }
  vec2 g = vec2(u, qy) - vec2(0.0, 0.79);
  float radius = p_bloom * p_scatter;
  vec2 b = abs(g);
  float star = (sqrt(b.x) + sqrt(b.y * 1.5));
  float d = star * star - radius;
  float a = fillw(d / 1.65, 0.035);
  if (EDGE > 0.2) a = max(a, 0.60 * halo(length(g), max(radius, 0.001)));
  return vec4(mix(c0, c1, smoothstep(0.0, 0.47, length(g))), a);
}`,
});

// The floor mark under the standing staff: the grip's warm spill and the crown's light pool on the floor, with the
// staff's contact umbra under its foot. Soft styles feather it into light; flat styles draw opaque tones so it never
// becomes a see-through patch. It lives in ground space, lying flat on the floor and squashed by the 2D view.
export const staffGroundGlow = defineShape({
  name: 'arcane-staff-awakening-ground',
  about: 'A pool of waking light and the contact shadow under the staff foot, laid flat on the floor.',
  params: { glow: 0, heat: 0, contact: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.65;
  float d = length(q);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float lit = clamp(max(p_glow, 0.6 * p_heat), 0.0, 1.0);
  // Soft styles: a feathered light pool with a dark contact umbra beneath the foot.
  float pool = halo(d, 1.38);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.8, pool) * clamp(max(p_glow, 0.55 * p_heat), 0.0, 1.0));
  float contact = (1.0 - smoothstep(0.10, 0.52, d)) * p_contact;
  col = mix(col, c2 * 0.42, contact);
  float aSoft = clamp(pool * (0.55 * p_glow + 0.34 * p_heat) + contact * 0.60, 0.0, 0.95);
  // Flat styles: a modest opaque disc that grows with the light and darkens under the foot.
  float extent = mix(0.30, 0.76, lit);
  float disc = fillw(d - extent, 0.45);
  vec3 colFlat = mix(c2 * 0.55, c1, smoothstep(0.0, 0.35, lit));
  colFlat = mix(colFlat, c0, clamp(lit * 1.15, 0.0, 1.0) * fillw(d - extent * 0.58, 0.4));
  colFlat = mix(colFlat, c2 * 0.42, p_contact * (1.0 - lit) * fillw(d - 0.4 * extent, 0.35));
  float aFlat = disc;
  return vec4(mix(colFlat, col, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});

export type StaffSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[] };

/** Solid 3D staff matching wakingStaffDepth: butt cap, tapered shaft, wrapped grip, collar, two curved prongs, and octahedral jewel. */
export function wakingStaffSolid(shaft: number, gem: number): StaffSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };
  const tri = (a: number, b: number, c: number) => { indices.push(a, b, c); };
  const quad = (a: number, b: number, c: number, d: number) => { tri(a, b, c); tri(a, c, d); };

  // Turned shaft, butt cap, grip and collar (profile [r, z] along local +z up).
  const segs = 12;
  const wr = (z: number) => shaft * (0.91 + 0.16 * z);
  const rb = shaft * 1.42;
  const rg = shaft * 1.35;
  const rc = shaft * 1.74;
  const profile: readonly [number, number][] = [
    [rb, -1.075], [rb, -0.945], [wr(-0.945), -0.945],
    [wr(-0.58), -0.58], [rg, -0.58], [rg, -0.42], [rg * 0.94, -0.33], [rg, -0.24], [rg, -0.08], [wr(-0.08), -0.08],
    [wr(0.373), 0.373], [rc, 0.373], [rc, 0.497], [wr(0.497), 0.497], [wr(0.625) * 0.6, 0.625],
  ];
  const rings = profile.map(([r, z]) =>
    Array.from({ length: segs }, (_, i) => {
      const a = (i / segs) * Math.PI * 2;
      return add(r * Math.cos(a), r * Math.sin(a), z);
    }),
  );
  for (let j = 0; j < rings.length - 1; j++) {
    const r0 = rings[j]!, r1 = rings[j + 1]!;
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      quad(r0[i]!, r0[k]!, r1[k]!, r1[i]!);
    }
  }
  const bc = add(0, 0, -1.075);
  const tc = add(0, 0, 0.625);
  const first = rings[0]!, last = rings[rings.length - 1]!;
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    tri(bc, first[k]!, first[i]!);
    tri(tc, last[i]!, last[k]!);
  }

  // Two curved tapered prongs flanking the crystal.
  const sides = 6;
  const steps = 6;
  for (const dir of [-1, 1] as const) {
    const pRings: number[][] = [];
    for (let s = 0; s <= steps; s++) {
      const ft = s / steps;
      const z = 0.46 + 0.47 * ft;
      const xc = dir * (0.03 + gem * (1.15 * ft + 0.27 * Math.sin(Math.PI * ft)));
      const rt = Math.max(0.012, 0.068 - 0.056 * ft);
      pRings.push(Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return add(xc + rt * Math.cos(a), rt * Math.sin(a), z);
      }));
    }
    for (let s = 0; s < steps; s++) {
      const r0 = pRings[s]!, r1 = pRings[s + 1]!;
      for (let i = 0; i < sides; i++) {
        const k = (i + 1) % sides;
        quad(r0[i]!, r0[k]!, r1[k]!, r1[i]!);
      }
    }
    const baseC = add(dir * 0.03, 0, 0.46);
    const tipC = add(dir * (0.03 + gem * 1.15), 0, 0.945);
    const pr0 = pRings[0]!, prL = pRings[steps]!;
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      tri(baseC, pr0[k]!, pr0[i]!);
      tri(tipC, prL[i]!, prL[k]!);
    }
  }

  // Faceted octahedral crystal centred at z = 0.79.
  const ga = gem / 1.38;
  const gb = gem;
  const gc = gem * 0.72;
  const cz = 0.79;
  const px = add(ga, 0, cz), nx = add(-ga, 0, cz);
  const py = add(0, gb * 0 + gc, cz), ny = add(0, -gc, cz);
  const pz = add(0, 0, cz + gb), nz = add(0, 0, cz - gb);
  tri(px, py, pz); tri(py, nx, pz); tri(nx, ny, pz); tri(ny, px, pz);
  tri(py, px, nz); tri(nx, py, nz); tri(ny, nx, nz); tri(px, ny, nz);

  return { kind: 'custom', positions, indices };
}
