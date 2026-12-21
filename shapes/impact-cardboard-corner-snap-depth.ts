import { defineShape } from '../core/define.ts';

// Shapes for the 3D cardboard snap: the fluted cutout drawn as a tilted, thick slab whose scored tips
// tumble out of plane, and the contact shadow and torn chads its foot leaves on the floor.
// Every colour comes from c0, c1 and c2 (the layer's roles); no fixed colours in the GLSL.

/** Screen point s to the card-plane coordinates of the plane (o + a ux + b uy) seen from a camera at z = cam. */
const invPlane = `
vec2 invPlane(vec2 s, vec3 o, vec3 ux, vec3 uy, float cam) {
  float m00 = cam * ux.x + s.x * ux.z;
  float m01 = cam * uy.x + s.x * uy.z;
  float m10 = cam * ux.y + s.y * ux.z;
  float m11 = cam * uy.y + s.y * uy.z;
  float r0 = s.x * (cam - o.z) - cam * o.x;
  float r1 = s.y * (cam - o.z) - cam * o.y;
  float det = m00 * m11 - m01 * m10;
  if (abs(det) < 1e-6) return vec2(9.0);
  return vec2(r0 * m11 - m01 * r1, m00 * r1 - r0 * m10) / det;
}
vec3 spinAxis(vec3 v, vec3 axis, float ang) {
  float cs = cos(ang), sn = sin(ang);
  return v * cs + cross(axis, v) * sn + axis * dot(axis, v) * (1.0 - cs);
}
`;

export const cardboardSlab = defineShape({
  name: 'cardboard-slab',
  about: 'A punched star in fluted card with four detachable scored tips, drawn as a tilted thick slab with a corrugated cut edge that tumbles in space.',
  params: {
    piece: 0, cut: 0.19, hole: 0.21, gap: 0, shrink: 1, twist: 0, fold: 1, tooth: 0.01, grain: 0,
    yaw: 0, pitch: 0, thick: 0.024, cam: 4.5, tumble: 0, depth: 0,
  },
  glsl: `${invPlane}
/** The printed fluted card at card-space point u: front face of the board or one scored tip. */
vec4 cardboard(vec2 u, float piece, float pair) {
  vec2 q = abs(u);
  vec2 edge = vec2(0.49, 0.39);
  vec2 pivot = edge - vec2(p_cut / 3.0);
  if (piece > 0.5) {
    vec2 v = q - pivot - vec2(p_gap, p_gap * (0.83 + 0.07 * pair));
    float a = p_twist * (0.88 + 0.12 * pair);
    v = mat2(cos(a), -sin(a), sin(a), cos(a)) * v;
    // Bend about the scored diagonal, not the centre of the loose triangle.
    v -= 0.5 * (v.x + v.y + p_cut / 3.0) * (1.0 - 1.0 / max(p_fold, 0.05));
    q = pivot + v / max(p_shrink, 0.001);
  }
  vec2 inset = edge - q;
  float across = inset.x - inset.y;
  float flute = abs(fract(across * 19.0 + p_grain) - 0.5) * 2.0;
  float seam = (inset.x + inset.y - p_cut) * 0.7071 + p_tooth * (flute - 0.5);
  float d = -min(inset.x, inset.y);
  float hole = 1.0;
  if (piece < 0.5) {
    // Fold a five-point die about its nearest spoke and measure the straight cut.
    float a = abs(mod(atan(u.x, u.y + 0.00001) + 0.628319, 1.256637) - 0.628319);
    vec2 s = length(u) * vec2(sin(a), cos(a));
    hole = dot(s - vec2(0.0, p_hole), vec2(0.905, 0.425));
    d = max(max(d, -hole), -seam);
  } else {
    d = max(d, seam);
  }
  float fibre = hash21(floor(q * vec2(65.0, 145.0)) + vec2(p_grain));
  vec3 paper = mix(c0, c1, 0.09 + 0.16 * fibre);
  float fluteBand = fillw(abs(seam) - 0.045, 0.06);
  vec3 corrugation = mix(c1, c2, smoothstep(0.28, 0.52, flute));
  paper = mix(paper, corrugation, fluteBand);
  float stripe = fillw(abs(d + 0.044) - 0.014, 0.04);
  paper = mix(paper, c1, stripe * (1.0 - fluteBand));
  if (piece < 0.5) {
    // Exposed corrugated core runs along the lower edge between the two liners.
    float ripple = 0.014 * cos(u.x * 108.0 + p_grain * 6.28);
    float lower = fillw(u.y + 0.322, 0.035);
    float rib = fillw(abs(u.y + 0.355 - ripple) - 0.008, 0.025);
    paper = mix(paper, mix(c1, c2, rib), lower);
    float lip = fillw(hole - 0.045, 0.05);
    paper = mix(paper, mix(c1, c2, step(0.0, u.y)), lip);
  }
  return vec4(inked(paper, d * 3.0), fillw(d, 0.08));
}
/** The fluted cut edge of the slab at card-space point d, t of the way through the thickness. */
vec4 cutEdge(vec2 d, float t) {
  float along = d.x - d.y;
  float fl = abs(fract(along * 42.0 + p_grain * 3.0) - 0.5) * 2.0;
  vec3 wall = mix(mix(c1, c0, 0.14), c2, smoothstep(0.34, 0.68, fl));
  wall *= mix(0.94, 0.62, t);
  float inkD = t > 0.78 ? 0.05 : -0.6;
  return vec4(inked(wall, inkD), 1.0);
}
vec4 shape(vec2 uv) {
  float cam = max(1.8, p_cam);
  float cy = cos(p_yaw), sy = sin(p_yaw);
  float cp = cos(p_pitch), sp = sin(p_pitch);
  // Card axes after a yaw about the vertical and a pitch about the horizontal: positive pitch leans the top back,
  // so the nearer bottom cut edge and the turned side show.
  vec3 ex = vec3(cy, 0.0, -sy);
  vec3 ey = vec3(-sp * sy, cp, -sp * cy);
  vec3 en = normalize(cross(ex, ey));
  float thick = max(p_thick, 0.0005);

  if (p_piece < 0.5) {
    // The standing board: the cutout front face, then its corrugated edge swept along the projected thickness.
    vec2 d = invPlane(uv, vec3(0.0), ex, ey, cam);
    vec4 front = cardboard(d, 0.0, 1.0);
    if (front.a > 0.02) return front;
    vec3 ob = -en * thick;
    vec2 sB = ob.xy * cam / max(0.2, cam - ob.z);
    if (dot(sB, sB) > 1e-9) {
      for (int k = 1; k <= 5; k++) {
        float t = float(k) / 5.0;
        vec2 dd = invPlane(uv - sB * t, vec3(0.0), ex, ey, cam);
        if (cardboard(dd, 0.0, 1.0).a > 0.05) return cutEdge(dd, t);
      }
    }
    return vec4(0.0);
  }

  // Four loose corners: each spins in its own plane and tumbles out of plane about its radial axis while it drifts
  // toward or away from the camera.
  float qx = uv.x >= 0.0 ? 1.0 : -1.0;
  float qy = uv.y >= 0.0 ? 1.0 : -1.0;
  float pair = qx * qy;
  vec2 pivot = vec2(0.49, 0.39) - vec2(p_cut / 3.0);
  vec2 gapv = vec2(p_gap, p_gap * (0.83 + 0.07 * pair));
  vec2 cc = pivot + gapv;
  vec2 cs = vec2(qx * cc.x, qy * cc.y);
  vec3 ax2 = normalize(qx * 0.78 * ex + qy * 0.625 * ey);
  float ang = p_tumble * (0.72 + 0.28 * pair);
  vec3 px = spinAxis(ex, ax2, ang);
  vec3 py = spinAxis(ey, ax2, ang);
  vec3 pn = normalize(cross(px, py));
  vec3 po = cs.x * ex + cs.y * ey - cs.x * px - cs.y * py + pn * (p_depth * (0.4 + 0.6 * pair));
  vec2 d = invPlane(uv, po, px, py, cam);
  vec4 front = cardboard(d, 1.0, pair);
  if (front.a > 0.02) return front;
  vec3 ob = po - pn * thick;
  vec2 sF = po.xy * cam / max(0.2, cam - po.z);
  vec2 sB = ob.xy * cam / max(0.2, cam - ob.z);
  vec2 dv = sB - sF;
  if (dot(dv, dv) > 1e-9) {
    for (int k = 1; k <= 4; k++) {
      float t = float(k) / 4.0;
      vec2 dd = invPlane(uv - dv * t, po, px, py, cam);
      if (cardboard(dd, 1.0, pair).a > 0.05) return cutEdge(dd, t);
    }
  }
  return vec4(0.0);
}`,
});

export const cardboardContact = defineShape({
  name: 'cardboard-contact',
  about: 'The floor contact mark under a standing cardboard cutout: feathered shadow with two opaque tones in flat themes, and torn paper chads scattered around the foot.',
  params: { soft: 0.6, dense: 0.85, spread: 0, dust: 1, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float r = length(uv);
  float rimR = 0.80 + 0.12 * p_soft;
  float innerR = rimR - mix(0.06, 0.42, p_soft);

  // Soft styles: a feathered dark pool with a denser umbra under the foot.
  float pen = 1.0 - smoothstep(innerR, rimR, r);
  float umb = 1.0 - smoothstep(innerR * 0.25, innerR, r);
  float aSoft = clamp((pen * 0.40 + umb * 0.18) * p_dense * (1.0 - 0.25 * p_spread), 0.0, 0.78);
  vec3 softCol = mix(mix(c1, c0, 0.20) * 0.18, mix(c0, c1, 0.28) * 0.46, smoothstep(0.0, max(innerR, 0.05), r));

  // Flat styles: two opaque tones, shaded darker while the card presses down, with an ink rim.
  float dIn = r - innerR;
  float dOut = r - rimR;
  float dense = clamp(p_dense, 0.0, 1.0);
  vec3 colInner = mix(c1, c0, 0.16) * mix(0.46, 0.18, dense);
  vec3 colOuter = mix(c0, c1, 0.44) * mix(0.96, 0.52, dense);
  vec3 colFlat = mix(colOuter, colInner, fillw(dIn, 0.5));
  float aFlat = max(fillw(dIn, 0.5), fillw(dOut, 0.42));
  colFlat = inked(colFlat, dOut);

  vec3 col = mix(colFlat, softCol, softTheme);
  float a = mix(aFlat, aSoft, softTheme);

  // Torn paper chads and fibre bits kicked across the floor at the break.
  if (p_dust > 0.02) {
    float ang = atan(uv.y, uv.x);
    float sector = floor((ang / 6.2831853 + 0.5) * 10.0);
    float sa = (sector + 0.5) / 10.0 * 6.2831853;
    float h1 = hash21(vec2(sector + 3.0, p_grain * 7.0 + 1.5));
    float h2 = hash21(vec2(sector + 11.0, p_grain * 5.0 + 4.0));
    float h3 = hash21(vec2(sector + 29.0, p_grain * 3.0 + 9.0));
    vec2 dir = vec2(cos(sa), sin(sa));
    vec2 perp = vec2(-dir.y, dir.x);
    float rad = mix(0.72, 0.93, h1) * (1.0 + 0.10 * p_spread);
    vec2 lp = uv - dir * rad;
    vec2 ax = vec2(dot(lp, dir), dot(lp, perp));
    float sz = (0.018 + 0.022 * h2) * p_dust;
    float a2 = sa + (h3 - 0.5) * 1.3;
    vec2 rax = vec2(ax.x * cos(a2) - ax.y * sin(a2), ax.x * sin(a2) + ax.y * cos(a2));
    vec2 bx = abs(rax) - vec2(sz, sz * mix(0.34, 0.9, h3));
    float dF = max(bx.x, bx.y);
    float show = step(0.22, h3) * fillw(dF, 0.06);
    vec3 fcol = mix(c0, c2, 0.35 + 0.35 * h2);
    if (softTheme < 0.5) fcol = inked(fcol, dF);
    col = mix(col, fcol, show);
    a = max(a, show);
  }
  return vec4(col, a);
}`,
});
