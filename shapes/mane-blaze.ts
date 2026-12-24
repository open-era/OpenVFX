import { defineShape } from '../core/define.ts';

/**
 * A thick lion-like ruff of combed locks around a face opening, burning from the crown down:
 * c0 is the lit mane and flame body, c1 the deep fur shade and inner collar, c2 the hot core at the fire front.
 */
export const maneRuff = defineShape({
  name: 'mane-ruff',
  about: 'A round mane of drooping locks around a face opening; front 0 to 1 runs a fire front from crown to chin.',
  params: { front: 0, locks: 18, curl: 1, phase: 0, shade: 1 },
  glsl: `vec4 maneLock(float r, float a, float n, float phase, float lenMul, float curl, float rIn, float seed) {
  float t0 = clamp((r - rIn) / 0.62, 0.0, 1.35);
  float a0 = a + curl * 0.42 * cos(a) * t0 * t0;
  float cell = (a0 / 6.2831853 + 0.5) * n + phase;
  float id = floor(cell);
  float q = fract(cell) - 0.5;
  float mid = mod(id, n);
  float h = hash21(vec2(mid * 1.37 + seed, phase * 5.1 + PLAY * 7.3));
  float aRoot = ((mid + 0.5 - phase) / n - 0.5) * 6.2831853;
  float rRound = 0.80 - 0.11 * sin(aRoot) + 0.05 * cos(2.0 * aRoot);
  float rTip = rIn + max(0.16, rRound - rIn) * lenMul * (0.72 + 0.42 * h);
  float span = max(0.14, rTip - rIn);
  float t = (r - rIn) / span;
  float hw = 0.5 * pow(max(0.0, 1.0 - t), 0.62) * (0.88 + 0.12 * cos(t * 5.2 + h * 6.0));
  float qw = q - 0.10 * sin(t * 4.6 + h * 7.0) * max(t, 0.0);
  float arc = 6.2831853 / n * max(r, 0.08);
  float lat = (abs(qw) - hw) * arc;
  float rad = (t - 1.0) * span * 0.72;
  float d = max(max(lat, rad), rIn - r);
  return vec4(d, qw, mid, t);
}
vec3 manePaint(vec2 uv, float q, float id, float t, float seed, float phase, float phi, float front, float shade, float rIn, float rr) {
  float h = hash21(vec2(id * 1.37 + seed, phase * 5.1 + PLAY * 7.3));
  float tc = clamp(t, 0.0, 1.2);
  float strand = 0.5 + 0.5 * cos(6.2831853 * (q * 1.5 + tc * 1.1 + h * 0.5));
  float grain = 0.5 + 0.5 * sin(q * 23.0 + h * 9.0 + tc * 8.0);
  float lit = clamp(0.16 + 0.50 * strand + 0.18 * grain + 0.34 * tc, 0.0, 1.0);
  float litS = smoothstep(0.12, 0.86, lit);
  vec3 fur = mix(c1, c0, litS);
  fur = mix(fur, c2, 0.10 * tc * tc);
  float frontPhi = mix(-0.45, 4.1, clamp(front, 0.0, 1.0));
  float reach = frontPhi - (phi + 0.45 * tc);
  float burned = smoothstep(-0.14, 0.26, reach);
  float fn = fbm(uv * 3.2 + vec2(h * 4.0, id * 1.7 - T * 1.9));
  float lick = 0.5 + 0.5 * sin(q * 16.0 + tc * 9.0 - T * 7.0 + fn * 4.0 + h * 8.0);
  float heat = clamp(0.22 + 0.60 * fn + 0.34 * lick + 0.24 * (1.0 - tc), 0.0, 1.0);
  vec3 fire = mix(c0, c2, smoothstep(0.42, 0.98, heat));
  float seam = exp(-reach * reach * 6.0) * smoothstep(0.02, 0.12, clamp(front, 0.0, 1.0));
  float collar = 1.0 - smoothstep(rIn + 0.03, rIn + 0.16, rr);
  vec3 rgb = mix(fur, fire, burned);
  rgb = mix(rgb, c1 * (0.92 + 0.16 * litS), collar * 0.82);
  rgb = mix(rgb, c2 * 1.14, clamp(seam * 0.85, 0.0, 0.85) * (1.0 - collar * 0.55));
  return rgb * shade;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float phi = abs(atan(uv.x, uv.y + 0.00001));
  float n = max(6.0, floor(p_locks + 0.5));
  float rIn = 0.285 + 0.012 * sin(7.0 * a + PLAY * 6.2831853);
  float seed1 = PLAY * 5.3;
  float seed2 = PLAY * 5.3 + 2.7;
  vec4 L1 = maneLock(r, a, n, p_phase, 1.0, p_curl, rIn, seed1);
  vec4 L2 = maneLock(r, a, n, p_phase + 0.5, 0.58, p_curl * 0.7, rIn + 0.015, seed2);
  vec3 col1 = manePaint(uv, L1.y, L1.z, L1.w, seed1, p_phase, phi, p_front, p_shade, rIn, r);
  vec3 col2 = manePaint(uv, L2.y, L2.z, L2.w, seed2, p_phase + 0.5, phi, p_front, p_shade, rIn, r);
  float top = 1.0 - smoothstep(-0.012, 0.012, L2.x);
  vec3 rgb = mix(col1 * 0.84, col2, top);
  float d = min(L1.x, L2.x);
  return vec4(inked(rgb, d * 2.0), fillw(d, 0.055));
}`,
});

/**
 * The fire body lying around the mane: a ring of flame tongues licking outward where the front has passed.
 * It also serves as the ordinary shape fallback for the fire volume.
 */
export const maneBlaze = defineShape({
  name: 'mane-blaze',
  about: 'A ring of upright flame tongues around a mane, burning outward where the fire front has passed.',
  params: { front: 0, tall: 1, flicker: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float phi = abs(atan(uv.x, uv.y + 0.00001));
  float n = 14.0;
  float cell = a / 6.2831853 * n + p_phase;
  float id = mod(floor(cell), n);
  float q = fract(cell) - 0.5;
  float h = hash21(vec2(id * 1.7 + PLAY * 5.1, 3.3));
  float frontPhi = mix(-0.45, 4.1, clamp(p_front, 0.0, 1.0));
  float passed = smoothstep(0.0, 0.55, frontPhi - phi);
  float beat = 0.5 + 0.5 * sin(T * (2.6 + 1.4 * h) + 31.0 * h + id);
  float rBase = 0.48 + 0.04 * sin(3.0 * a + PLAY * 6.2831853);
  float len = p_tall * (0.12 + 0.20 * h) * (0.6 + 0.4 * beat) * passed;
  float t = (r - rBase) / max(0.05, len);
  float sway = p_flicker * 0.11 * t * sin(t * 6.0 - T * 6.0 + id * 1.7 + PLAY * 6.0);
  float qw = q - sway;
  float hw = 0.5 * pow(max(0.0, 1.0 - t), 0.68) * (0.86 + 0.14 * sin(t * 7.0 + h * 7.0));
  float arc = 6.2831853 / n * max(r, 0.1);
  float lat = (abs(qw) - hw) * arc;
  float rad = (t - 1.0) * max(0.05, len);
  float root = rBase - r;
  float d = max(max(lat, rad), max(root, 0.03 - len));
  float nz = fbm(uv * 3.6 + vec2(-T * 1.3, -T * 2.1));
  float heat = clamp(0.94 - 0.96 * t + (nz - 0.47) * 0.9, 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.26, 0.76, heat));
  rgb = mix(rgb, c0 * 1.15, smoothstep(0.74, 0.99, heat));
  return vec4(inked(rgb, d * 2.1), fillw(d, 0.06));
}`,
});
