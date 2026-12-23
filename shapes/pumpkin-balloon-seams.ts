import { defineShape } from '../core/define.ts';

// One camera-facing card holds the whole pumpkin balloon in depth: the visible front hemisphere of a ribbed
// sphere, a tied knot below it, and glowing seams that follow the meridians of its lobes.
export const pumpkinBalloon = defineShape({
  name: 'pumpkin-balloon',
  about: 'A plump ribbed pumpkin balloon with shaded lobes, a tied knot, curved seams of light and a soft halo.',
  params: {
    layer: 0, ribs: 8, phase: 0, swell: 0.55, line: 0.018, halo: 0.16,
    pulse: 0.45, flow: 0.6, trace: 0, reveal: 1, boost: 1,
  },
  glsl: `
vec4 overP(vec4 acc, vec4 e) {
  return vec4(e.rgb + acc.rgb * (1.0 - e.a), e.a + acc.a * (1.0 - e.a));
}
// Screen distance (in quad units) from the nearest visible meridian seam on the front of the balloon.
float seamDist(vec2 uv, float ribs, float phase) {
  vec2 p = uv / 0.75;
  float z = sqrt(max(0.0, 1.0 - dot(p, p)));
  float lon = atan(p.x, z + 0.0001);
  float stepA = 6.2831853 / max(ribs, 1.0);
  float k = floor((lon - phase) / stepA + 0.5);
  float phi = phase + k * stepA;
  if (cos(phi) < 0.0) phi -= sign(sin(phi)) * stepA;
  float y = clamp(p.y, -1.0, 1.0);
  float s = sqrt(max(0.0001, 1.0 - y * y));
  float sp = sin(phi);
  float dx = abs(p.x - s * sp);
  float slope = s / sqrt(max(0.0001, s * s + y * y * sp * sp));
  return dx * slope * 0.75;
}
vec4 shape(vec2 uv) {
  if (p_layer < 0.5) {
    vec2 p = uv / 0.75;
    float z = sqrt(max(0.0, 1.0 - dot(p, p)));
    float lon = atan(p.x, z + 0.0001);
    float groove = 0.5 + 0.5 * cos(p_ribs * (lon - p_phase));
    float dBody = length(uv) - 0.75;
    float bodyA = fill(dBody);
    vec3 n = vec3(p.x, p.y, z + 0.001);
    float key = dot(n, normalize(vec3(-0.42, 0.55, 0.72)));
    float gA = 1.0 - smoothstep(0.55, 0.95, length((uv - vec2(-0.20, 0.26)) / vec2(0.26, 0.40)));
    float gB = 1.0 - smoothstep(0.55, 0.95, length((uv - vec2(-0.10, 0.20)) / vec2(0.24, 0.36)));
    float gloss = clamp(gA - 0.84 * gB, 0.0, 1.0);
    vec3 col;
    if (EDGE < 0.2) {
      float band = step(0.55, groove * (0.45 + 0.55 * p_swell));
      col = mix(c0, c1, band);
      float fA = 1.0 - step(0.68, length((uv - vec2(-0.20, 0.26)) / vec2(0.26, 0.40)));
      float fB = 1.0 - step(0.68, length((uv - vec2(-0.10, 0.20)) / vec2(0.24, 0.36)));
      col = mix(col, c2, clamp(fA - fB, 0.0, 1.0));
    } else {
      float lit = smoothstep(-0.35, 0.95, key);
      float crease = groove * p_swell;
      col = mix(c1 * 0.78, c0, clamp(0.18 + 0.82 * lit, 0.0, 1.0));
      col = mix(col, c1 * 0.82, clamp(0.55 * crease, 0.0, 0.9));
      col = mix(col, c2, 0.34 * pow(1.0 - z, 2.4));
      col = mix(col, c2, 0.78 * gloss * (0.45 + 0.55 * lit));
    }
    vec2 kq = uv - vec2(0.0, -0.845);
    float dKnot = length(vec2(kq.x / 0.13, kq.y / 0.11)) - 1.0;
    float knotD = dKnot * 0.11;
    float knotA = fillw(knotD, 0.11);
    vec3 knotCol;
    if (EDGE < 0.2) {
      knotCol = mix(c1, c0, step(0.55, 0.5 + kq.y * 4.0));
    } else {
      knotCol = mix(c1 * 0.78, c0, clamp(0.35 - kq.y * 5.0, 0.0, 1.0));
    }
    col = mix(col, knotCol, knotA);
    col = inked(col, min(dBody, knotD));
    return vec4(col, max(bodyA, knotA));
  }
  if (p_layer > 1.5) {
    float r = length(uv);
    if (EDGE < 0.2) {
      float dRing = abs(r - 0.88) - 0.032;
      return vec4(c2, fillw(dRing, 0.06));
    }
    float h = clamp(1.0 - max(r - 0.75, 0.0) / 0.17, 0.0, 1.0);
    float a = pow(h, 2.2) * 0.35 * p_boost;
    return vec4(mix(c2, c1, h), a);
  }
  float sd = seamDist(uv, p_ribs, p_phase);
  vec2 p = uv / 0.75;
  float height = clamp(0.5 + 0.5 * p.y, 0.0, 1.0);
  float reveal = 1.0 - smoothstep(p_reveal - 0.06, p_reveal + 0.06, height);
  float tip = (1.0 - smoothstep(0.0, 0.14, abs(height - p_reveal)));
  float breathe = 1.0 - p_pulse * 0.45 * (0.5 - 0.5 * cos(6.2831853 * U));
  float wave = 0.5 + 0.5 * cos(6.2831853 * (height * 2.0 - p_trace));
  float glowAmt = p_boost * reveal * (0.70 + 0.30 * breathe) * (0.72 + 0.50 * p_flow * wave) + p_boost * tip * (0.35 + 0.40 * p_flow);
  float dB = length(uv) - 0.75;
  float inBody = fill(dB);
  if (EDGE < 0.2) {
    float on = step(0.01, reveal);
    float wOut = max(p_line * 1.7 + p_halo * 0.55, PIXEL * 0.62);
    float wCore = max(p_line * 0.9, PIXEL * 0.5);
    float aOut = on * inBody * stroke(sd, wOut);
    float aCore = on * inBody * stroke(sd, wCore * (0.85 + 0.25 * breathe + 0.30 * p_flow * wave));
    float a = max(aOut, aCore);
    vec3 col = mix(mix(c0, c1, 0.6), c1, clamp(aCore / max(a, 0.0001), 0.0, 1.0));
    return vec4(col, a);
  }
  float aHalo = halo(sd, max(p_halo, 0.015)) * glowAmt * fill(length(uv) - 0.90) * 0.85;
  float aBand = stroke(sd, p_line * (1.4 + 0.5 * breathe + 0.4 * p_flow * wave)) * glowAmt * 0.92 * inBody;
  float aCore = stroke(sd, p_line * (0.55 + 0.2 * breathe + 0.25 * p_flow * wave)) * clamp(glowAmt * 1.2, 0.0, 1.0) * inBody;
  float heat = clamp(0.08 + 0.55 * p_flow * wave + 0.30 * (breathe - 0.78), 0.0, 1.0);
  vec4 acc = vec4(c2 * aHalo, aHalo);
  acc = overP(acc, vec4(c0 * aBand, aBand));
  acc = overP(acc, vec4(mix(c0, c1, 0.85 * heat) * aCore, aCore));
  return vec4(acc.a > 0.001 ? acc.rgb / acc.a : vec3(0.0), acc.a);
}`,
});

// A warm elliptical pool of ribbed light on the floor below the floating pumpkin balloon.
export const pumpkinGroundPool = defineShape({
  name: 'pumpkin-ground-pool',
  about: 'A warm elliptical pool of ribbed light cast on the floor beneath a glowing pumpkin balloon.',
  params: { spread: 0.85, pulse: 0.5, phase: 0, glow: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rad = clamp(0.44 + 0.16 * p_spread + 0.04 * p_pulse, 0.30, 0.78);
  float dPool = r - rad;
  float lobes = 0.5 + 0.5 * cos(8.0 * ang + 6.2831853 * p_phase);
  float inner = smoothstep(rad, 0.02, r);
  float ringD = abs(r - rad * (0.64 + 0.10 * lobes)) - rad * 0.075;
  float ringA = fillw(ringD, 0.16);
  float softMode = smoothstep(0.15, 0.35, EDGE);
  vec3 col = mix(c0, c1, clamp(0.04 + 0.72 * inner, 0.0, 1.0));
  col = mix(col, c2, ringA * 0.85);
  col = mix(inked(col, dPool), col, softMode);
  float aPool = fillw(dPool, 0.26) * mix(1.0, 0.46 * inner + 0.14, softMode);
  float aBody = max(aPool, ringA * mix(0.95, 0.68, softMode));
  float softHalo = EDGE * 0.38 * p_glow * halo(max(dPool, 0.0), 0.20);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
