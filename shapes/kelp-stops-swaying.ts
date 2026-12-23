import { defineShape } from '../core/define.ts';

// A fan of kelp fronds rooted at the holdfast. Each frond is pinned at the seabed, leans outward with
// the fan and carries a travelling bend that one curve drives (`sway`) while another turns it (`phase`).
// When both stop changing the fan stands still in its resting pose, so the shader itself has no clock.
export const kelpFan = defineShape({
  name: 'kelp-fan',
  about: 'A fan of kelp fronds rooted at the holdfast, swaying in a current that dies away until the fronds rest still.',
  params: {
    span: 2.3, height: 3, width: 0.2, spread: 1, curl: 0.2, sway: 0.56, phase: 0, seed: 0.3, blades: 7,
  },
  glsl: `float frondRnd(float k, float n) {
  return hash21(vec2(k * 1.73 + 0.41, p_seed * 4.31 + n * 2.17));
}
float frondSide(float k) {
  return p_blades > 1.5 ? (2.0 * k / (p_blades - 1.0) - 1.0) : (frondRnd(k, 1.0) * 2.0 - 1.0) * 0.85;
}
vec4 shape(vec2 uv) {
  float Y = ((uv.y * 0.5 + 0.5) * 1.12 - 0.06) * p_height;
  float X = uv.x * p_span;
  float ref = max(0.56 * p_height, 0.001);
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float live = step(fk + 0.5, p_blades);
    float side = frondSide(fk);
    float len = (0.66 + 0.34 * frondRnd(fk, 2.0)) * (1.0 - 0.14 * abs(side));
    float hk = p_height * len;
    float s = Y / max(hk, 0.001);
    float inY = step(0.0, s) * step(s, 1.0);
    float sc = clamp(s, 0.0, 1.0);
    float r5 = frondRnd(fk, 5.0);
    float r6 = frondRnd(fk, 6.0);
    float r7 = frondRnd(fk, 7.0);
    float rootX = side * p_spread * 0.22 + (frondRnd(fk, 3.0) - 0.5) * 0.12 * p_spread;
    float lean = side * p_spread * (0.36 + 0.20 * r5) * len;
    float rest = p_curl * (0.35 + 0.85 * r6) * sin(3.4 * sc + 6.2831853 * r7) * sc * (1.35 - 0.45 * sc);
    float bPhase = 3.14159265 * r7 + side * 1.7;
    float wp = p_phase - 2.8 * sc + bPhase;
    float osc = sin(wp) + 0.3 * sin(2.0 * wp + 0.9) * sc;
    float bendProfile = pow(sc, 1.1) * (1.25 - 0.2 * sc);
    float axis = rootX + lean * sc * (1.55 - 0.55 * sc) + rest + p_sway * bendProfile * osc;
    float wBase = p_width * (0.84 + 0.30 * frondRnd(fk, 4.0)) * (0.82 + 0.18 * len);
    float wProfile = (0.13 + 0.87 * smoothstep(0.0, 0.42, sc)) * pow(max(0.0, sin(3.14159265 * (0.06 + 0.9 * sc))), 0.68);
    float w = wBase * wProfile;
    float x = X - axis;
    float d = (abs(x) - w) / ref;
    float cov = fillw(d, 0.24) * inY * live;
    if (cov > 0.002) {
      float across = clamp(x / max(w, 0.001), -1.0, 1.0);
      float depthTone = p_blades > 1.5 ? fk / (p_blades - 1.0) : 0.5;
      float turn = sin(bPhase + 5.2 * sc + 0.7 - p_phase);
      float fold = smoothstep(-0.28, 0.18, across - 0.32 * turn);
      float tone = clamp(0.28 + 0.46 * fold + 0.24 * depthTone, 0.0, 1.0);
      vec3 face = mix(c1, c0, tone);
      float vein = fillw(abs(x - 0.18 * turn * w) / ref - 0.009, 0.05);
      float rim = smoothstep(0.44, 0.92, abs(across));
      float tip = smoothstep(0.48, 0.98, sc) * (0.42 + 0.4 * fold);
      float shine = pow(max(0.0, cos(8.5 * sc - p_phase + across * 0.7 + bPhase)), 7.0);
      float accent = clamp(0.6 * vein + 0.62 * rim + 0.48 * tip + 0.22 * shine * (0.4 + 0.6 * fold), 0.0, 1.0);
      vec3 paint = mix(face, c2, accent);
      vec3 col = inked(paint, d);
      float a = cov * (1.0 - accA);
      acc += col * a;
      accA += a;
    }
  }
  return vec4(accA > 0.001 ? acc / accA : vec3(0.0), accA);
}`,
});

// The holdfast: a knotted root crown lying flat on the seabed (space: ground).
export const kelpRoot = defineShape({
  name: 'kelp-root',
  about: 'A knotted kelp holdfast with radial root ridges lying flat on the seabed.',
  params: { radius: 0.84, lobes: 7, phase: 0, seed: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float wob = 0.76 + 0.13 * cos(a * p_lobes + p_phase) + 0.07 * cos(a * (p_lobes * 2.0 - 1.0) - 1.7 * p_phase);
  float edge = p_radius * wob;
  float d = r - edge;
  float rr = r / max(edge, 0.001);
  float ridge = 0.5 + 0.5 * cos(a * p_lobes + 1.8 * rr + p_phase);
  float knuckle = smoothstep(0.2, 0.95, ridge);
  vec3 body = mix(c1, c0, clamp(0.22 + 0.68 * knuckle * (1.15 - 0.45 * rr), 0.0, 1.0));
  float rim = smoothstep(0.78, 0.98, rr);
  float core = (1.0 - smoothstep(0.04, 0.45, rr));
  vec3 paint = mix(body, c2, clamp(0.55 * rim + 0.35 * core, 0.0, 1.0));
  return vec4(inked(paint, d), fillw(d, 0.34));
}`,
});
