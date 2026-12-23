import { defineShape } from '../core/define.ts';

// Shared frame for the blade fan: every blade's root, lean, sway and half width, so the shape reads the same
// from every distance and the card can be placed upright in space at any depth.
const bladeFrame = `
float sgRnd(float k, float n) { return hash21(vec2(k * 1.37 + n * 5.11 + 0.5, p_seed * 3.71 + n * 2.53)); }
float sgSide(float k) { return p_blades > 1.5 ? (2.0 * k / (p_blades - 1.0) - 1.0) : (sgRnd(k, 1.0) * 2.0 - 1.0) * 0.8; }
float sgPhase(float k) { float sd = sgSide(k); return p_seed * 6.2831853 + sd * 1.7 + sgRnd(k, 2.0) * 2.4; }
float sgLen(float k) { float sd = sgSide(k); return (0.74 + 0.26 * sgRnd(k, 3.0)) * (1.0 - 0.22 * sd * sd); }
float sgZ(float k) { return sgRnd(k, 4.0) * 2.0 - 1.0; }
float sgAxis(float k, float s) {
  float sd = sgSide(k);
  float len = sgLen(k);
  float ph = sgPhase(k);
  float lean = (sd * p_spread * 0.62 + p_lean * 0.42 + (sgRnd(k, 5.0) - 0.5) * p_spread * 0.22) * len;
  float cur = sin(p_tide - 2.5 * s + 0.55 * ph + sd * 0.5);
  float rip = sin(ph + 7.6 * s - 1.6 * p_tide);
  return p_root + sd * p_spread * 0.18
       + lean * s * (1.44 - 0.44 * s)
       + p_sway * (0.72 + 0.28 * len) * s * s * cur
       + p_curl * (0.6 + 0.4 * sgRnd(k, 6.0)) * s * (1.5 - 0.5 * s) * rip;
}
float sgHalfWidth(float k, float s) {
  float w = p_width * (0.82 + 0.32 * sgRnd(k, 7.0));
  float root = smoothstep(0.0, 0.11, s) * 0.72 + 0.28;
  float tip = 1.0 - smoothstep(0.68, 1.0, s);
  float ruffle = 0.93 + 0.07 * sin(11.0 * s + sgPhase(k) * 1.5 + p_tide);
  return w * root * tip * ruffle;
}
`;

/** A tuft of slender seagrass blades rooted at the base of an upright card, folding and swaying in the current. */
export const seagrassFan = defineShape({
  name: 'seagrass-fan',
  about: 'A tuft of slender seagrass blades rooted at the seabed, folding and swaying in the current.',
  params: { span: 1.4, height: 2.6, width: 0.125, spread: 0.5, blades: 6, sway: 0.32, curl: 0.13, seed: 0.3, tide: 0, lean: 0, root: 0 },
  glsl: `${bladeFrame}vec4 shape(vec2 uv) {
  float Y = ((uv.y * 0.5 + 0.5) * 1.12 - 0.06) * p_height;
  float X = uv.x * p_span;
  float ref = max(p_height * 0.5, 0.001);
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float live = step(fk + 0.5, p_blades);
    float s = Y / max(p_height * sgLen(fk), 0.001);
    float inY = step(0.0, s) * step(s, 1.0);
    float sc = clamp(s, 0.0, 1.0);
    float ph = sgPhase(fk);
    float w = sgHalfWidth(fk, sc);
    float ax = sgAxis(fk, sc);
    float x = X - ax;
    float d = (abs(x) - w) / ref;
    float cov = fillw(d, 0.2) * inY * live;
    if (cov > 0.002) {
      float across = clamp(x / max(w, 0.001), -1.0, 1.0);
      float aedge = abs(across);
      float z = sgZ(fk);
      float foldP = sin(ph + 5.2 * sc - 1.4 * p_tide + z * 1.3);
      float fold = smoothstep(-0.18, 0.16, x / max(w, 0.001) - 0.26 * foldP);
      float depthTone = smoothstep(-1.0, 1.0, z);
      float vein = 0.5 + 0.5 * sin(across * 6.5 + sc * 4.0 + ph);
      vec3 face = mix(c1, c0, 0.2 + 0.62 * fold + 0.12 * depthTone);
      face *= 0.93 + 0.09 * vein;
      float rib = (1.0 - smoothstep(0.0, 0.2, abs(x - 0.1 * foldP * w) / max(w, 0.001))) * 0.7;
      float rim = smoothstep(0.7, 1.0, aedge);
      float sheen = pow(max(0.0, cos(6.5 * sc - 2.0 * p_tide + across * 0.7 + ph)), 6.0);
      vec3 paint = mix(face, c2, clamp(0.52 * rim + 0.24 * rib + 0.28 * sheen, 0.0, 1.0));
      vec3 col = inked(paint, d * 3.4);
      acc = mix(acc, col, cov);
      accA = cov + accA * (1.0 - cov);
    }
  }
  return vec4(acc, accA);
}`,
});

/** A sandy patch of rippled seabed with a darker root mat where the seagrass is rooted, laid on the floor. */
export const seabedBed = defineShape({
  name: 'seabed-bed',
  about: 'A sandy patch of rippled seabed with a darker root mat where the seagrass is rooted.',
  params: { seed: 0.3, ripple: 1, roots: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(0.95, 1.08));
  float n = fbm(uv * 2.3 + vec2(p_seed * 7.0, p_seed * 3.0));
  float edge = 0.88 + 0.1 * (n - 0.5);
  float d = r - edge;
  float a = fillw(d, 1.0);
  float f = fbm(uv * 4.1 + vec2(p_seed * 3.0, p_seed * 11.0));
  float ripples = 0.5 + 0.5 * sin((uv.y * 9.5 + uv.x * 1.6 + f * 2.4 + p_seed * 5.0) * p_ripple);
  float mat = (1.0 - smoothstep(0.08, 0.62, length(uv * vec2(0.85, 1.0)))) * p_roots;
  vec3 sand = mix(c1, c0, 0.06 + 0.44 * ripples * (0.7 + 0.3 * n));
  vec3 soil = mix(c1, c0, 0.02 + 0.08 * n);
  vec3 paint = mix(sand, soil, clamp(mat, 0.0, 1.0));
  float grit = step(0.93, hash21(floor(uv * 26.0) + vec2(p_seed * 9.0, 1.7)));
  paint = mix(paint, c2, 0.55 * grit * (1.0 - 0.5 * mat));
  float rim = smoothstep(-0.12, 0.0, d) * 0.35;
  paint = mix(paint, c1, rim);
  return vec4(inked(paint, d), a);
}`,
});
