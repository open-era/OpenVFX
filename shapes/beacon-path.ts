import { defineShape } from '../core/define.ts';

// One pair of standing way-beacons: tapered stone pillars with plinths, lantern cages and cap stones, their halos of
// light and the hot flames in the glass. Both beacons live in one quad, picked left or right of uv.x = 0, so a whole
// pair costs one draw item per layer. `brightL/R` and `flareL/R` are driven by the glowing steps passing between them,
// so each beacon warms from a dim ember to a full flame as the walk nears it. Layers: 0 the pillar (an object a game
// may switch off), 1 the halo and 2 the lamp core.
export const beaconPost = defineShape({
  name: 'beacon-post',
  about: 'A pair of standing stone beacons with lantern cages, brightening lamp cores and halos that grow and flare as light builds.',
  params: { layer: 0, center: 1.4, brightL: 0.4, brightR: 0.4, flareL: 0, flareR: 0, grainL: 0, grainR: 0 },
  glsl: `float bpBox(vec2 p, vec2 c, vec2 h) {
  vec2 q = abs(p - c) - h;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float bpRoof(vec2 p, float baseY, float halfW, float h) {
  vec2 q = vec2(abs(p.x), p.y - baseY);
  float k = halfW / h;
  float side = (q.x + q.y * k - halfW) / sqrt(1.0 + k * k);
  return max(side, -q.y);
}
vec4 shape(vec2 uv) {
  float side = uv.x < 0.0 ? -1.0 : 1.0;
  float grain = side < 0.0 ? p_grainL : p_grainR;
  float b = clamp(side < 0.0 ? p_brightL : p_brightR, 0.0, 1.5);
  float f = clamp(side < 0.0 ? p_flareL : p_flareR, 0.0, 1.0);
  vec2 lc = vec2(uv.x * (p_center + 1.0) - side * p_center, uv.y);
  vec2 lamp = vec2(0.0, 0.245);
  if (p_layer < 0.5) {
    // Plinth, foot, tapered shaft, collar, lantern cage, pointed cap and finial.
    float t = clamp((lc.y + 0.68) / 0.62, 0.0, 1.0);
    float halfShaft = mix(0.16, 0.105, t);
    float dPlinth = bpBox(lc, vec2(0.0, -0.80), vec2(0.29, 0.06));
    float dFoot = bpBox(lc, vec2(0.0, -0.71), vec2(0.2, 0.035));
    float dShaft = max(abs(lc.x) - halfShaft, abs(lc.y + 0.37) - 0.31);
    float dCollar = bpBox(lc, vec2(0.0, -0.02), vec2(0.185, 0.04));
    float dCage = bpBox(lc, vec2(0.0, 0.22), vec2(0.16, 0.18));
    float dRoof = bpRoof(lc, 0.40, 0.225, 0.17);
    float dKnob = length(lc - vec2(0.0, 0.61)) - 0.048;
    float d = min(min(min(dPlinth, dFoot), min(dShaft, dCollar)), min(min(dCage, dRoof), dKnob));
    float tone = vnoise(lc * 9.0 + grain * 3.1);
    float lit = clamp(0.48 + 0.5 * lc.x / 0.28, 0.0, 1.0);
    vec3 col = mix(c1, c0, 0.3 + 0.55 * lit + 0.15 * (tone - 0.5));
    float band = 1.0 - smoothstep(0.0, 0.03, abs(lc.y + 0.655) - 0.014);
    col = mix(col, c1, band * 0.55);
    float rimBand = 1.0 - smoothstep(0.0, 0.032, abs(lc.y - 0.402));
    col = mix(col, c1, rimBand * 0.45);
    // A carved seam up the shaft lights up as the steps pass and the beacon warms.
    float dSeam = max(abs(lc.x) - 0.018, abs(lc.y + 0.37) - 0.24);
    col = mix(col, c2, fillw(dSeam, 0.04) * clamp(0.24 + 0.68 * b, 0.0, 1.0));
    // Lantern glass shifts from dark shade to bright accent, crossed by a dark mullion.
    float dGlass = bpBox(lc, lamp, vec2(0.092, 0.128));
    vec3 glass = mix(c1 * 0.34, c2, clamp(0.28 + 0.62 * b, 0.0, 1.0));
    glass = mix(glass, mix(c1, c2, 0.55), fillw(max(dGlass, abs(lc.x) - 0.015), 0.03));
    col = mix(col, glass, fillw(dGlass, 0.05));
    col = inked(col, d);
    return vec4(col, fillw(d, 0.12));
  }
  vec2 q = lc - lamp;
  float r = length(q);
  if (p_layer < 1.5) {
    // Halo of light: a soft pool in glowing themes, a hard star with a ring in flat ones.
    if (EDGE <= 0.2) {
      float R = mix(0.24, 0.62, clamp(b, 0.0, 1.0));
      vec2 a = abs(q);
      float E = (0.55 + 0.16 * f) * R;
      float dStar = pow(a.x + 0.0006, 0.45) + pow(a.y + 0.0006, 0.45) - pow(E, 0.45);
      float dRing = abs(r - 0.82 * R) - 0.032;
      float d = min(dStar, dRing);
      vec3 col = mix(c1, c0, clamp(r / max(R, 0.001), 0.0, 1.0));
      col = mix(col, c1, clamp(f, 0.0, 1.0) * 0.45 * (1.0 - smoothstep(0.0, 0.45 * R, r)));
      return vec4(col, fillw(d, 0.04) * step(0.012, b));
    }
    float R = 0.26 + 0.38 * clamp(b, 0.0, 1.15);
    float x = clamp(1.0 - r / R, 0.0, 1.0);
    float a = pow(x, 1.85) * clamp(1.25 * b, 0.0, 1.35);
    float dcos = (q.x * q.x - q.y * q.y) / max(r * r, 0.00000001);
    float spikes = pow(max(abs(dcos), 0.00001), 10.0);
    a = max(a, pow(x, 2.2) * spikes * 0.9 * f);
    vec3 col = mix(c0, c1, x * x);
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  // Lamp core: a hot flame swelling inside the lantern glass.
  float Rc = 0.052 + 0.075 * clamp(b, 0.0, 1.1) + 0.034 * f;
  vec2 e = vec2(q.x, q.y * 0.84);
  if (EDGE <= 0.2) {
    vec2 a = abs(q);
    float d = length(e) - Rc;
    float G = 0.06 + 0.14 * f;
    float glint = pow(a.x + 0.0006, 0.35) + pow(a.y + 0.0006, 0.35) - pow(G, 0.35);
    vec3 col = mix(c2, c0, clamp(1.0 - length(e) / max(Rc, 0.001), 0.0, 1.0));
    float cov = max(fillw(d, 0.05), fillw(glint, 0.04) * step(0.08, f));
    return vec4(col, cov * step(0.012, b));
  }
  float x = clamp(1.0 - length(e) / max(Rc * 1.3, 0.001), 0.0, 1.0);
  float a = pow(x, 1.35) * clamp(1.15 * b, 0.0, 1.3);
  vec3 col = mix(c2, mix(c1, c0, x), smoothstep(0.12, 0.85, x));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// A stride of glowing barefoot prints between the beacons, drawn as one quad: the prints run from left to right on
// alternating sides, each one popping in at its own step time, flashing hot, cooling and shrinking away in turn so the
// trail reads as a walk. Parametric so a game can change the count, spacing, foot offsets and walking speed.
export const beaconPrints = defineShape({
  name: 'beacon-prints',
  about: 'A stride of glowing barefoot prints walking between two points, each print popping in, cooling and shrinking away in turn.',
  params: { count: 6, span: 0.78, stance: 0.15, rad: 0.25, uStart: 0.06, uStep: 0.07, uLife: 0.41, halo: 1.1, solid: 0 },
  glsl: `float prEll(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
float prMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec3 prem = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float live = step(fi, p_count - 0.5);
    float along = p_count > 1.5 ? fi / max(p_count - 1.0, 1.0) : 0.5;
    float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    float rnd = hash21(vec2(fi + 1.0, floor(PLAY * 97.0) + 3.0));
    float rnd2 = hash21(vec2(fi + 7.0, floor(PLAY * 97.0) + 11.0));
    vec2 centre = vec2(mix(-p_span, p_span, along), side * p_stance + (rnd - 0.5) * 0.26 * p_rad);
    float age = (U - (p_uStart + p_uStep * fi)) / max(p_uLife, 0.001);
    float inAge = step(0.0, age) * step(age, 1.0) * live;
    float ac = clamp(age, 0.0, 1.0);
    float life = smoothstep(0.0, 0.045, ac) * (1.0 - smoothstep(0.62, 0.98, ac));
    float scale = mix(1.0, pow(max(life, 0.0001), 0.68), S);
    vec2 q = (uv - centre) / max(p_rad * scale, 0.0005);
    q = rot2(side * 0.07 + (rnd2 - 0.5) * 0.22) * q;
    float dHeel = prEll(q, vec2(-0.44, -0.02), vec2(0.24, 0.20));
    float dArch = prEll(q, vec2(-0.16, -0.055), vec2(0.22, 0.135));
    float dBall = prEll(q, vec2(0.10, 0.015), vec2(0.24, 0.235));
    float dSole = prMin(prMin(dHeel, dArch, 0.13), dBall, 0.13);
    float dToes = prEll(q, vec2(0.52, 0.27), vec2(0.115, 0.145));
    dToes = min(dToes, prEll(q, vec2(0.63, 0.09), vec2(0.09, 0.12)));
    dToes = min(dToes, prEll(q, vec2(0.62, -0.08), vec2(0.08, 0.105)));
    dToes = min(dToes, prEll(q, vec2(0.55, -0.23), vec2(0.07, 0.09)));
    float dAll = min(dSole, dToes);
    float d = dAll * p_rad * scale;
    float H = 1.0 - 0.08 * smoothstep(0.0, 0.14, ac);
    H = mix(H, 0.45, smoothstep(0.14, 0.36, ac));
    H = mix(H, 0.14, smoothstep(0.36, 0.84, ac));
    float rim = smoothstep(-0.14 * scale, 0.0, dAll * scale);
    float inner = 1.0 - rim;
    float hot = clamp(inner * (0.08 + 0.88 * H), 0.0, 1.0);
    vec3 pc = mix(c2, c1, smoothstep(0.05, 0.68, H * 0.82 + inner * 0.32));
    pc = mix(pc, c0, smoothstep(0.45, 0.9, hot));
    pc = inked(pc, dAll * scale);
    float body = fillw(d * 2.4, 0.08) * mix(pow(life, 0.85), 1.0, S);
    float gl = (1.0 - S) * EDGE * clamp(0.38 + 0.55 * H, 0.0, 1.0) * clamp(p_halo, 0.25, 1.8) * halo(max(d, 0.0), 0.05) * life;
    float ga = gl * (1.0 - body);
    vec3 pg = mix(c2, mix(c1, c0, H * 0.5), clamp(H * 0.85 + 0.15, 0.0, 1.0));
    float pa = clamp(body + ga, 0.0, 1.0) * inAge;
    vec3 prgb = mix(pc, pg, ga / max(body + ga, 0.0001));
    float kn = pa * (1.0 - alpha);
    prem += prgb * kn;
    alpha += kn;
  }
  return vec4(prem / max(alpha, 0.0001), clamp(alpha, 0.0, 1.0));
}`,
});
