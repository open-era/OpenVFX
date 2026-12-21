import { defineShape } from '../core/define.ts';

// One studded cleat print pressed into sand, pointing along +x: a separate forefoot plate and heel plate joined by a
// narrow waist, each with distinct round stud holes (six under the forefoot, four under the heel). The edge banks up
// into a low sand lip, every hole is a deep pit with a lit far wall and a bright sun-side collar, and the pressed
// plate carries grain speckle. `wear` fills the holes and flattens the lip as the print softens back into the sand.
export const cleatPrint = defineShape({
  name: 'cleat-print',
  about: 'One cleat boot print in sand with distinct round stud holes, a banked sand lip and sun shading; wear fills it in.',
  params: { wear: 0, depth: 1, stud: 1, sunX: -0.55, sunY: 0.83 },
  glsl: `float cpSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float cpEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float cpCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float cpBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float cpPlate(vec2 p) {
  float heel = cpBox(p, vec2(-1.16, 0.0), vec2(0.58, 0.48), 0.36);
  float waist = cpCap(p, vec2(-1.05, 0.0), vec2(-0.25, 0.0), 0.22);
  float fore = cpBox(p, vec2(0.70, 0.0), vec2(0.92, 0.72), 0.46);
  float toe = cpEll(p, vec2(1.35, 0.04), vec2(0.42, 0.56));
  return cpSmin(cpSmin(cpSmin(heel, waist, 0.16), fore, 0.16), toe, 0.12);
}
vec4 shape(vec2 uv) {
  float A = max(0.5, ASPECT);
  vec2 P = vec2(uv.x * A, uv.y);
  float Um = 1.0 / A;
  float wear = clamp(p_wear, 0.0, 1.0);
  float stud = clamp(p_stud, 0.35, 1.7);
  float depth = clamp(p_depth, 0.0, 2.0);
  vec2 sun = normalize(vec2(p_sunX, p_sunY) + vec2(1e-4, 0.0));
  float press = 1.0 - pow(1.0 - clamp(T / 0.075, 0.0, 1.0), 3.0);
  float k = mix(0.84, 1.0, press);
  vec2 S = P / k;
  float dPlate = cpPlate(S);
  float bankW = mix(0.18, 0.03, wear) * (0.55 + 0.45 * press);
  float cov = fillw((dPlate - bankW) * Um, 0.45);
  cov *= 1.0 - smoothstep(0.93, 0.995, max(abs(uv.x), abs(uv.y)));
  if (cov <= 0.002) return vec4(0.0);

  float e = 0.03;
  vec2 g = normalize(vec2(cpPlate(S + vec2(e, 0.0)) - cpPlate(S - vec2(e, 0.0)),
                          cpPlate(S + vec2(0.0, e)) - cpPlate(S - vec2(0.0, e))) + vec2(1e-4, 0.0));
  float sunFace = dot(g, sun);
  float inside = 1.0 - smoothstep(-0.025, 0.025, dPlate);
  float dpt = clamp(depth * (0.45 + 0.55 * press), 0.0, 1.8);
  float grain = vnoise(S * 8.5 + vec2(SEED * 19.0, 3.7)) - 0.5;
  float grit = hash21(floor(S * 28.0) + floor(SEED * 31.0));

  // Loose sand banked up around the sole, catching the sun on one side.
  float bankLit = clamp(0.5 + 0.5 * sunFace, 0.0, 1.0);
  vec3 bankCol = mix(mix(c1, c1 * 0.55, 0.45), mix(c0, c2, 0.6), smoothstep(0.10, 0.95, bankLit));
  bankCol = mix(bankCol, mix(c0, c1, 0.35), 0.22 + 0.20 * grain);

  // Pressed plate: packed sand, slightly deeper and darker than the surface, with grain speckle.
  vec3 plateCol = mix(c1 * 0.62, c0, 0.28 + 0.16 * grain);
  plateCol = mix(plateCol, c1, 0.25 * step(0.80, grit));
  plateCol = mix(plateCol, c2, 0.22 * step(0.93, grit));
  // Inner wall of the pressed plate: shaded toward the sun, lit on the far wall.
  float rimW = 0.30 * (0.7 + 0.3 * press);
  float rim = smoothstep(-rimW, -0.015, dPlate) * inside;
  float wallLit = clamp(0.5 - 0.5 * sunFace, 0.0, 1.0);
  vec3 wallDark = mix(c1, c1 * 0.5, clamp(dpt * 0.55, 0.0, 1.0));
  vec3 wallLight = mix(c0, c2, 0.65);
  vec3 wallCol = mix(wallDark, wallLight, wallLit);
  vec3 col = mix(bankCol, plateCol, inside);
  col = mix(col, wallCol, rim * (0.55 + 0.35 * min(dpt, 1.2)));

  // Stud holes: distinct round pits. The nearest one to each pixel is shaded.
  float r0 = 0.15 * stud * (1.0 - 0.68 * wear);
  float dH = 9.0;
  vec2 hRel = vec2(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float row = floor(fi * 0.5);
    float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    float ay = row < 0.5 ? 0.38 : (row < 1.5 ? 0.44 : 0.38);
    vec2 dv = S - vec2(1.30 - 0.52 * row, side * ay);
    float dd = length(dv) - r0;
    if (dd < dH) { dH = dd; hRel = dv; }
  }
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float row = floor(fi * 0.5);
    float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    vec2 dv = S - vec2(-0.96 - 0.44 * row, side * 0.21);
    float dd = length(dv) - r0;
    if (dd < dH) { dH = dd; hRel = dv; }
  }
  float keep = 1.0 - wear;
  float holeIn = 1.0 - smoothstep(-0.02, 0.02, dH);
  float lipW = mix(0.085, 0.02, wear);
  float ring = (1.0 - smoothstep(lipW - 0.02, lipW + 0.02, dH)) * smoothstep(-0.025, 0.025, dH);
  vec2 hn = normalize(hRel + vec2(1e-4, 0.0));
  float hRad = clamp(length(hRel) / max(r0, 1e-3), 0.0, 1.0);
  float hSide = clamp(0.5 - 0.5 * dot(hn, sun), 0.0, 1.0);
  float hNear = clamp(0.5 + 0.5 * dot(hn, sun), 0.0, 1.0);
  float pitWall = smoothstep(0.10, 0.92, hRad) * hSide;
  vec3 deep = mix(c1, c1 * 0.24, clamp(dpt * 0.72, 0.0, 1.0));
  vec3 pitCol = mix(deep, mix(c1, c0, 0.58), pitWall * keep);
  vec3 lipCol = mix(mix(c0, c1, 0.30), c2, 0.18 + 0.78 * hNear);
  col = mix(col, lipCol, ring * keep * (0.55 + 0.45 * press));
  col = mix(col, pitCol, holeIn * keep);
  // The softening print settles back toward plain sand.
  col = mix(col, mix(c0, c1, 0.28), 0.22 * wear);
  col = inked(col, (dPlate - bankW) * Um * 0.55);
  return vec4(col, cov);
}`,
});
