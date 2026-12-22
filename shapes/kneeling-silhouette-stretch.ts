// Shapes for shadow.kneeling-silhouette-stretch: a kneeling figure in profile (one knee down, front foot
// planted), the long cast shadow the same pose lays flat across the paving, the paving slabs lit by the lamp,
// and the low lamp glow behind the figure.
import { defineShape } from '../core/define.ts';

/** Shared kneeling pose in figure units: floor at y = 0, profile facing +x, about 1.6 units tall. */
const KNEEL = `
float klCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float klSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
// reach 0 is a settled upright kneel; 1 leans the torso forward and reaches the front arm out toward the floor.
float kneelPose(vec2 p, float reach) {
  float r = clamp(reach, 0.0, 1.2);
  vec2 hip = vec2(0.02, 0.74);
  vec2 sh = vec2(0.10 + 0.22 * r, 1.26 - 0.05 * r);
  vec2 head = sh + vec2(0.04 + 0.10 * r, 0.24 - 0.03 * r);
  float body = klCap(p, hip, sh, 0.175, 0.150);
  body = klSmin(body, length(p - (hip + vec2(0.02, 0.04))) - 0.180, 0.05);
  float skull = length(p - head) - 0.112;
  float face = klCap(p, head + vec2(0.04, 0.005), head + vec2(0.12, -0.022), 0.046, 0.024);
  float bun = length(p - (head + vec2(-0.10, 0.045))) - 0.058;
  float neck = klCap(p, sh + vec2(0.02, 0.05), head + vec2(-0.01, -0.06), 0.052, 0.045);
  float upper = klSmin(skull, min(face, bun), 0.022);
  upper = klSmin(upper, neck, 0.030);
  body = klSmin(body, upper, 0.040);
  // rear leg kneeling: thigh down to the knee on the floor, shin along the floor, toes behind
  vec2 rKnee = vec2(-0.24, 0.118);
  vec2 rAnkle = vec2(-0.70, 0.088);
  vec2 rToe = vec2(-0.86, 0.062);
  float rear = klCap(p, hip + vec2(-0.04, -0.03), rKnee, 0.112, 0.098);
  rear = klSmin(rear, klCap(p, rKnee, rAnkle, 0.094, 0.066), 0.030);
  rear = min(rear, klCap(p, rAnkle, rToe, 0.066, 0.040));
  // front leg bent: thigh forward to the raised knee, shin down to the planted foot
  vec2 fKnee = vec2(0.46, 0.585);
  vec2 fAnkle = vec2(0.475, 0.118);
  vec2 fHeel = vec2(0.43, 0.072);
  vec2 fToe = vec2(0.74, 0.058);
  float front = klCap(p, hip + vec2(0.03, -0.02), fKnee, 0.112, 0.094);
  front = klSmin(front, klCap(p, fKnee, fAnkle, 0.092, 0.066), 0.030);
  front = klSmin(front, klCap(p, fHeel, fToe, 0.070, 0.040), 0.025);
  // front arm rests on the knee, then reaches forward and down; back arm hangs by the hip
  vec2 shF = sh + vec2(0.05, -0.04);
  vec2 elbF = mix(vec2(0.32, 0.88), vec2(0.46, 0.68), r);
  vec2 handF = mix(vec2(0.50, 0.66), vec2(0.80, 0.36), r);
  float armF = klCap(p, shF, elbF, 0.062, 0.052);
  armF = klSmin(armF, klCap(p, elbF, handF, 0.052, 0.044), 0.025);
  armF = min(armF, klCap(p, handF, handF + vec2(0.07 + 0.05 * r, -0.02 - 0.03 * r), 0.040, 0.024));
  vec2 shB = sh + vec2(-0.05, -0.06);
  vec2 elbB = shB + vec2(-0.16 + 0.03 * r, -0.28);
  vec2 handB = elbB + vec2(0.06 + 0.09 * r, -0.32 + 0.04 * r);
  float armB = klCap(p, shB, elbB, 0.060, 0.050);
  armB = klSmin(armB, klCap(p, elbB, handB, 0.050, 0.040), 0.025);
  float limbs = min(min(rear, front), klSmin(armF, armB, 0.040));
  return klSmin(body, limbs, 0.035);
}
`;

/**
 * The backlit kneeling figure in silhouette, facing right: one knee on the floor with the shin back, the front
 * leg bent to a planted foot, the torso leaning forward as `reach` grows. Rim-lit along the side toward the lamp.
 * c0 is the body, c1 the rim, c2 the hot rim.
 */
export const kneelingFigure = defineShape({
  name: 'kneeling-figure',
  about: 'A backlit kneeling figure in profile with one knee down and a bent front leg, rim-lit on the lamp side. c0 body, c1 rim, c2 hot rim.',
  params: { reach: 1, vanish: 0, rim: 1, lampX: -0.95, lampY: 0.32 },
  thin: '',
  glsl: `${KNEEL}
vec4 shape(vec2 uv) {
  if (p_vanish >= 0.999) return vec4(c0, 0.0);
  // Padded pose box: q.y spans -0.16 (floor margin for the spill) to 1.76 (head margin).
  vec2 q = vec2(uv.x * 1.12, -0.16 + (uv.y + 1.0) * 0.96);
  float d = kneelPose(q, p_reach);
  vec2 e = vec2(0.008, 0.0);
  vec2 gr = vec2(kneelPose(q + e.xy, p_reach) - d, kneelPose(q + e.yx, p_reach) - d) / e.x;
  vec2 nrm = gr / max(length(gr), 1e-4);
  vec2 lamp = normalize(vec2(p_lampX, p_lampY));
  float facing = dot(nrm, lamp);
  float n = vnoise(q * 9.0 + vec2(PLAY * 23.0, 4.1));
  float dE = d + p_vanish * (0.60 + 0.70 * n);
  float soft = step(0.2, EDGE);
  float cover = fillw(dE, 0.12);
  float rimW = mix(0.125, 0.045, soft) * p_rim;
  float band = cover * (1.0 - fillw(dE + rimW, 0.12));
  float lit = smoothstep(-0.12, 0.70, facing);
  float rim = clamp(band * lit + cover * 0.22 * lit, 0.0, 1.0);
  vec3 rimCol = mix(c1, c2, smoothstep(0.55, 1.0, facing) * p_rim);
  vec3 body = mix(mix(c0, c1, 0.10 + 0.14 * lit), rimCol, rim);
  float spill = soft * EDGE * 0.36 * halo(max(dE, 0.0), 0.11) * (1.0 - p_vanish) * max(lit, 0.35);
  float a = max(cover, spill);
  vec3 rgb = mix(rimCol, inked(body, dE), cover);
  return vec4(rgb, a);
}`,
});

/**
 * The kneeling profile laid flat on the paving as a long cast shadow: its height stretched along local x
 * (uv.x -1..1 with margins), its front-to-back axis across the ground (local y). `soft` sets the penumbra fringe,
 * `fan` widens it toward the far end, `vanish` erodes it away. c0 is the shadow, c1 the light fringe, c2 the
 * shaded inner tone.
 */
export const kneelingShadow = defineShape({
  name: 'kneeling-shadow',
  about: 'A kneeling profile laid flat on the paving as a long cast shadow with a bright fringe. c0 shadow, c1 fringe, c2 inner shade.',
  params: { reach: 1, width: 1, fig: 1, soft: 0.5, fan: 0.55, vanish: 0 },
  thin: '',
  glsl: `${KNEEL}
vec4 shape(vec2 uv) {
  if (p_vanish >= 0.999) return vec4(c0, 0.0);
  float along = 0.5 + 0.5 * uv.x / 0.72;
  float fy = along * 1.80 - 0.02;
  float lat = uv.y * SIZE.y / max(p_width, 0.05);
  lat /= (1.0 + 0.34 * along * p_fan);
  float fg = max(p_fig, 0.2);
  float d = fg * kneelPose(vec2(lat / fg, fy), p_reach);
  float n = vnoise(vec2(lat, fy) * 7.0 + vec2(PLAY * 19.0, 1.3));
  d += p_vanish * (0.95 + 1.10 * n);
  float soft = step(0.2, EDGE);
  float bodyA = fillw(d, 0.12);
  float w = soft > 0.5 ? mix(0.014, 0.062, p_soft) : mix(0.045, 0.085, p_soft);
  float outerA = fillw(d - w * fg, 0.12);
  float rim = clamp(outerA - bodyA, 0.0, 1.0);
  float bloom = soft * EDGE * 0.30 * p_soft * halo(max(d - w * fg, 0.0), 0.20);
  float a = max(bodyA, max(rim * 0.95, bloom * 0.75));
  vec3 bodyCol = mix(c0, c2, soft * 0.10);
  vec3 rgb = mix(bodyCol, c1, clamp(rim * (0.88 - 0.18 * soft) + bloom, 0.0, 1.0));
  rgb = mix(rgb, inked(rgb, d), bodyA);
  return vec4(rgb, a);
}`,
});

/**
 * The paving under the lamp: staggered flagstones with rounded worn edges and dark joints, lit by a warm pool
 * falling off from the lamp position `lx`/`ly` (in quad units). `rows` sets the courses, `joint` the gap width in
 * effect units, `reach` the pool radius. c0 is the lit slab face, c1 the shaded stone and joints, c2 the warm pool.
 */
export const pavingSlabs = defineShape({
  name: 'paving-slabs',
  about: 'A patch of flagstone paving with worn joints, lit by a lamp pool: c0 lit slab, c1 shaded stone and joints, c2 warm pool.',
  params: { lx: 0, ly: 0, reach: 4.5, rows: 5, joint: 0.07, grain: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 g = uv * SIZE;
  // irregular rounded patch boundary, kept inside the quad
  vec2 hb = SIZE * vec2(0.88, 0.84);
  float rad = min(SIZE.y, SIZE.x) * 0.36;
  vec2 bq = abs(g) - hb + rad;
  float dEdge = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - rad;
  dEdge += 0.14 * (vnoise(g * 2.4 + vec2(p_grain, PLAY * 13.0)) - 0.5) * min(SIZE.y, 1.6);
  float safe = max(0.0, min(SIZE.x - hb.x, SIZE.y - hb.y) - 0.10 * min(SIZE.y, 1.6));
  // lamp pool
  vec2 lampG = vec2(p_lx, p_ly) * SIZE;
  float dist = length(g - lampG);
  float pool = clamp(1.0 - dist / max(p_reach, 0.3), 0.0, 1.0);
  float lit = 0.08 + 0.92 * pow(pool, 1.3);
  // staggered courses of slabs
  float rows = max(p_rows, 1.0);
  float rowh = SIZE.y * 2.0 / rows;
  float colw = rowh * 1.55;
  float ry = (g.y + SIZE.y) / rowh;
  float row = floor(ry);
  float fy = fract(ry) - 0.5;
  float cx = g.x / colw + 0.5 * mod(row, 2.0) + hash21(vec2(row, 4.3 + p_grain)) * 0.35;
  float col = floor(cx);
  float fx = fract(cx) - 0.5;
  float id = hash21(vec2(col + 13.0, row * 3.7 + p_grain));
  float id2 = hash21(vec2(col * 2.3 + 4.0, row + p_grain * 1.7));
  vec2 cell = vec2(fx * colw, fy * rowh);
  vec2 halfc = vec2(colw, rowh) * 0.5;
  float rad2 = 0.055 * colw / 0.94 + 0.045 * id;
  vec2 sq = abs(cell) - (halfc - vec2(0.022 + 0.020 * id2)) + rad2;
  float dSlab = length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0) - rad2;
  dSlab += 0.03 * rowh * (vnoise(g * 10.0 + id * 9.0) - 0.5);
  float jw = max(p_joint, 0.8 * PIXEL * SIZE.y);
  float slab = fillw(dSlab - jw * 0.5, 0.16 * rowh);
  // slab face light, wear and the warm pool from the lamp
  float tilt = (fx * 0.9 + fy * 0.7) * (id - 0.5) * 0.55;
  float wear = 0.84 + 0.30 * id + 0.10 * vnoise(g * 13.0 + id * 27.0) + tilt;
  float l = clamp(lit * wear, 0.0, 1.35);
  vec3 face = mix(c1, c0, clamp(0.10 + 0.90 * l, 0.0, 1.0));
  float warm = pool * pool * 0.85 + pool * 0.15;
  face = mix(face, c2, clamp(warm * (0.38 + 0.22 * id), 0.0, 0.58));
  face *= (0.86 + 0.24 * vnoise(g * 8.0 + id * 19.0)) * (0.52 + 0.48 * clamp(lit * 1.25, 0.0, 1.0));
  vec3 joint = mix(c1 * 0.30, c0 * 0.16, 0.35);
  vec3 colr = mix(joint, face, slab);
  colr = inked(colr, dEdge);
  float soft = step(0.2, EDGE);
  float unit = min(SIZE.x, SIZE.y);
  float cover = fillw(dEdge, 0.24 * unit);
  float spillR = max(0.01, safe * 0.9);
  float spill = soft * EDGE * 0.38 * halo(max(dEdge, 0.0), spillR) * (0.25 + 0.75 * pool);
  float a = max(cover, spill);
  vec3 rgb = mix(mix(c0, c1, 0.45), colr, cover);
  return vec4(rgb, a);
}`,
});

/**
 * The low lamp glow behind the figure: a hot centre (c2) through mid light (c1) to an outer shade (c0), with a
 * soft bloom and fanned rays in soft themes, and a crisp disc, ring and short rays in flat themes.
 */
export const lampHalo = defineShape({
  name: 'lamp-halo',
  about: 'A low lamp glow with a hot centre, mid light and outer shade, with fanned rays. c0 outer shade, c1 mid light, c2 hot centre.',
  params: { radius: 0.52, rays: 11, rayLen: 0.72, turn: 0, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = step(0.2, EDGE);
  float edgeFade = mix(1.0 - step(0.96, r), 1.0 - smoothstep(0.80, 0.98, r), soft);
  float radius = max(p_radius * p_open, 0.05);
  float rr = clamp(r / radius, 0.0, 1.0);
  vec3 discCol = rr < 0.36 ? mix(c1, c2, 1.0 - rr / 0.36) : mix(c1, c0, (rr - 0.36) / 0.64);
  float d = r - radius;
  float coreA = fillw(d, 0.4);
  float haloA = soft * EDGE * 0.68 * halo(max(d, 0.0), 0.34);
  float ringA = (1.0 - soft) * fillw(abs(r - radius * 1.16) - 0.028, 0.15);
  float ang = atan(uv.y, uv.x);
  float sector = ((ang + p_turn) / 6.2831853 + 0.5) * max(p_rays, 1.0);
  float idx = floor(sector);
  float f = abs(fract(sector) - 0.5) * 2.0;
  float rnd = hash21(vec2(mod(idx, 64.0), 7.3 + PLAY * 19.0));
  float tip = radius * (1.0 + p_rayLen * (0.36 + 0.64 * rnd));
  float along = clamp((r - radius * 0.92) / max(tip - radius * 0.92, 1e-3), 0.0, 1.0);
  float beam = 1.0 - smoothstep(0.10, 0.62, f);
  float raySoft = pow(1.0 - along, 1.6) * beam * soft * 0.55 * EDGE;
  float rayFlat = (1.0 - soft) * step(r, tip) * step(radius * 0.94, r) * step(f, 0.32) * 0.85;
  float rayA = max(raySoft, rayFlat);
  vec3 rayCol = mix(c1, c0, 0.30 + 0.45 * along);
  float back = max(haloA, max(ringA, rayA));
  vec3 backCol = ringA > max(haloA, rayA) ? c0 : (haloA > rayA ? mix(c1, c0, 0.55) : rayCol);
  vec3 rgb = mix(backCol, discCol, coreA);
  float a = max(coreA, back) * edgeFade * p_open;
  return vec4(rgb, a);
}`,
});
