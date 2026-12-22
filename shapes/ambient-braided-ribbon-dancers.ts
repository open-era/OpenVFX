// Shapes for the braided ribbon between two dancers: the two dancer figures, the wrapped knots that bind the braid
// ends, and the soft contact pools on the floor beneath the dancers and the sagging braid.
import { defineShape } from '../core/define.ts';

const SDF = `
float cap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float circ(vec2 p, vec2 c, float r) { return length(p - c) - r; }
vec4 over(vec4 base, vec3 rgb, float cov) {
  float a = cov + base.a * (1.0 - cov);
  vec3 c = (rgb * cov + base.rgb * base.a * (1.0 - cov)) / max(a, 1e-4);
  return vec4(c, a);
}
float softEll(vec2 q, vec2 c, vec2 r) {
  vec2 p = q - c;
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
`;

/** A dancer silhouette: c0 is limbs and head, c1 the flared skirt, c2 the bodice and waist/hem trims. */
export const braidDancer = defineShape({
  name: 'braid-dancer',
  about: 'A swaying dancer figure with one arm raised to the ribbon grip; flip mirrors the raised arm to the inner side.',
  params: { flip: 1, swing: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 d = vec2(uv.x * p_flip, uv.y);
  float sw = p_swing;
  // Legs and feet standing on the floor.
  float legs = min(cap(d, vec2(-0.10, -0.24), vec2(-0.07, -0.88), 0.05), cap(d, vec2(0.10, -0.24), vec2(0.07, -0.88), 0.05));
  legs = min(legs, min(cap(d, vec2(-0.07, -0.91), vec2(-0.20, -0.91), 0.042), cap(d, vec2(0.07, -0.91), vec2(0.20, -0.91), 0.042)));
  // Head with a hair bun, and the neck.
  float head = min(circ(d, vec2(0.0, 0.64), 0.135), circ(d, vec2(-0.075, 0.745), 0.065));
  float neck = cap(d, vec2(0.0, 0.46), vec2(0.0, 0.56), 0.046);
  // Bodice and shoulders.
  float bodice = min(cap(d, vec2(0.0, 0.08), vec2(0.0, 0.40), 0.13), cap(d, vec2(-0.085, 0.41), vec2(0.085, 0.41), 0.068));
  // Raised inner arm whose hand stays fixed at the ribbon grip (0.80, 0.62).
  float armIn = min(cap(d, vec2(0.13, 0.40), vec2(0.42, 0.40), 0.048), cap(d, vec2(0.42, 0.40), vec2(0.77, 0.60), 0.042));
  armIn = min(armIn, circ(d, vec2(0.80, 0.62), 0.072));
  // Outer arm sways out and lifts with the swing.
  float armOut = min(cap(d, vec2(-0.13, 0.40), vec2(-0.38, 0.30), 0.048), cap(d, vec2(-0.38, 0.30), vec2(-0.60, 0.38 + 0.07 * sw), 0.042));
  armOut = min(armOut, circ(d, vec2(-0.63, 0.39 + 0.07 * sw), 0.065));
  float body = min(min(legs, min(head, neck)), min(min(bodice, armIn), armOut));
  // Flared skirt swinging from the waist.
  float sk = clamp((0.10 - d.y) / 0.56, 0.0, 1.0);
  float sx = d.x - sw * 0.10 * sk * sk;
  float hw = mix(0.13, 0.36, sk);
  float skirt = max(abs(sx) - hw, max(d.y - 0.10, -0.46 - d.y));
  float all = min(body, skirt);
  float waist = max(skirt, 0.02 - d.y);
  float hem = max(skirt, d.y + 0.39);
  vec4 o = vec4(0.0);
  o = over(o, c0, fill(all));
  o = over(o, c1, fill(skirt));
  o = over(o, c2, fill(bodice));
  o = over(o, c2, fill(min(waist, hem)));
  o.rgb = inked(o.rgb, all);
  return o;
}`,
});

/** The wrapped knot that binds the three braid strands at each grip: c0 and c1 stripes with a c2 glint. */
export const braidKnot = defineShape({
  name: 'braid-knot',
  about: 'A small wrapped knot binding the braid strands, striped in c0 and c1 with a moving glint in c2.',
  params: { glint: 0, flip: 1 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 d = uv;
  float body = length(vec2(d.x / 0.64, d.y / 0.84)) - 0.72;
  float wrap = sin((d.x * 1.5 - d.y * 1.9) * 3.4 + p_glint * 0.9 + atan(d.y, d.x) * 0.5);
  vec3 col = mix(c0, c1, smoothstep(-0.3, 0.35, wrap));
  col = mix(col, c2, smoothstep(0.55, 0.95, wrap) * 0.85);
  float gl = length(d - vec2(0.14 * p_flip, 0.3)) - 0.12;
  col = mix(col, c2, fillw(gl, 0.35));
  col = inked(col, body);
  return vec4(col, fill(body));
}`,
});

/** Soft contact pools on the floor: one under each dancer and one elongated pool under the sagging braid. */
export const braidFloor = defineShape({
  name: 'braid-floor',
  about: 'Floor contact pools for two dancers and a sagging braid, shading from c1 in the middle to c0 at the rim.',
  params: { sep: 1.8, dz: 0.26, footX: 0.41, footY: 0.21, len: 1.1, bx: 0, bz: 0, soft: 0.21 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec4 o = vec4(0.0);
  for (int i = 0; i < 2; i++) {
    float sgn = i == 0 ? -1.0 : 1.0;
    vec2 c = vec2(sgn * p_sep, sgn * p_dz);
    vec2 r = vec2(p_footX, p_footY);
    float d = softEll(q, c, r);
    float t = clamp(length((q - c) / r), 0.0, 1.0);
    float a = max(fillw(d, 0.5), EDGE * 0.55 * halo(max(d, 0.0), p_soft));
    o = over(o, inked(mix(c1, c0, t), d), a);
  }
  vec2 bc = vec2(p_bx, p_bz);
  vec2 br = vec2(p_len, p_footY * 0.46);
  float dB = softEll(q, bc, br);
  float tB = clamp(length((q - bc) / br), 0.0, 1.0);
  float aB = max(fillw(dB, 0.5), EDGE * 0.45 * halo(max(dB, 0.0), p_soft * 0.7));
  o = over(o, inked(mix(c1, c0, tB), dB), aB);
  return o;
}`,
});
