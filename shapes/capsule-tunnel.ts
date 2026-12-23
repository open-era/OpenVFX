import { defineShape } from '../core/define.ts';

/** A receding round tunnel: recessed wall bays, raised ribs, a lit rim and a glowing far exit. */
export const tunnelBore = defineShape({
  name: 'capsule-tunnel-bore',
  about: 'A round tunnel receding to a glowing exit, with recessed panelled bays, raised ribs and a lit mouth rim.',
  params: { ribs: 5, flow: 1, bore: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2((PLAY - 0.5) * 0.8) * uv;
  float r = length(q);
  float outer = 0.955;
  float bore = clamp(p_bore, 0.04, 0.5);
  if (r > outer + 0.01) return vec4(0.0);
  float mask = fillw(r - outer, 1.0);
  float turn = atan(q.y, q.x + 0.00001) / 6.2831853 + PLAY;
  float z = clamp(log(max(r, bore) / bore) / log(outer / bore), 0.0, 1.0);
  float bay = z * p_ribs - p_flow * U;
  float f = fract(bay);
  float dRib = min(f, 1.0 - f);
  float bayT = smoothstep(0.0, 0.5, dRib);
  float seg = fract(turn * 9.0);
  float panel = smoothstep(0.02, 0.12, min(seg, 1.0 - seg));
  float side = 0.70 + 0.30 * clamp(1.0 + dot(normalize(q + vec2(1e-5)), vec2(-0.5, 0.86)) * 0.5, 0.0, 1.0);
  vec3 wall = mix(c1, c0, 0.12 + 0.88 * z * z);
  wall *= (0.50 + 0.50 * panel) * (1.0 - 0.48 * bayT) * side * (0.65 + 0.35 * z);
  float rib = 1.0 - smoothstep(0.025, 0.085, dRib);
  float ribLit = mix(0.55, 1.0, clamp(f * 2.5, 0.0, 1.0));
  wall = mix(wall, c2 * ribLit, rib * (0.42 + 0.58 * z));
  float lipR = 1.0 - smoothstep(0.0, max(bore * 0.085, 0.006), abs(r - bore));
  wall = mix(wall, mix(c2, c0, 0.3), lipR * 0.9);
  float m = clamp(r / bore, 0.0, 1.0);
  float hot = 1.0 - m * m;
  vec3 mouthRim = mix(c0, c2, 0.45);
  vec3 mouthHot = mix(c1, c0, 0.6);
  vec3 mouth = mix(mouthRim, mouthHot, (1.0 - smoothstep(0.05, 0.75, m)) * hot);
  float inMouth = 1.0 - smoothstep(bore * 0.94, bore * 1.04, r);
  vec3 col = mix(wall, mouth, inMouth);
  float softK = clamp((EDGE - 0.2) / 0.6, 0.0, 1.0);
  float bloom = softK * 0.34 * halo(max(r - bore, 0.0), max(bore * 1.1, 0.04)) * (1.0 - inMouth);
  col = mix(col, mix(c2, c0, 0.35), clamp(bloom, 0.0, 1.0));
  float rim = 1.0 - smoothstep(0.0, 0.022, abs(r - outer * 0.972));
  col = mix(col, mix(c1, c2, 0.45), rim * 0.8);
  return vec4(inked(col, r - outer), mask);
}`,
});

/** Glowing pill capsules flying outward along tunnel lanes; each parts across its middle around a hot orb. */
export const capsuleStream = defineShape({
  name: 'capsule-tunnel-capsules',
  about: 'Glowing pill capsules flying outward down a tunnel, each splitting across its middle into two rounded halves around a hot core.',
  params: { count: 4, size: 1, split: 0.8, flow: 1, bore: 0.17, calm: 0, sMin: 0, sMax: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2((PLAY - 0.5) * 0.8) * uv;
  float r = length(q);
  if (r > 0.96) return vec4(0.0);
  float mask = fillw(r - 0.95, 0.5);
  float softK = clamp((EDGE - 0.2) / 0.6, 0.0, 1.0);
  float n = clamp(floor(p_count + 0.5), 1.0, 8.0);
  float bore = clamp(p_bore, 0.04, 0.5);
  float rFar = bore * 1.6;
  float rNear = 0.66;
  vec3 rgb = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 1.37 + 2.1, PLAY * 61.0));
    float h2 = hash21(vec2(fi * 2.71 + 5.3, PLAY * 47.0 + 3.0));
    float on = step(fi + 0.5, n);
    float s = p_calm > 0.5 ? 0.42 + 0.34 * h2 : fract(U * p_flow + h2);
    float inBand = step(p_sMin, s) * (p_sMax >= 0.999 ? 1.0 : step(s, p_sMax));
    float env = smoothstep(0.0, 0.07, s) * (1.0 - smoothstep(0.86, 1.0, s)) * inBand;
    float rc = rFar * pow(rNear / rFar, s);
    float ang = 6.2831853 * (fi + 0.18 + 0.64 * h1) / n;
    float ca = cos(ang);
    float sa = sin(ang);
    vec2 d = q - vec2(ca, sa) * rc;
    float lx = d.x * ca + d.y * sa;
    float ly = -d.x * sa + d.y * ca;
    float w = 0.22 * rc * p_size * env;
    float L = 0.64 * rc * p_size * env;
    float sp = smoothstep(0.30, 0.78, s);
    float gap = clamp(max(p_split, 0.0) * 0.34 * L * sp, 0.0, max(L - w, 0.0));
    float dA = max(length(vec2(lx - clamp(lx, -L + w, -gap), ly)) - w, lx + gap);
    float dB = max(length(vec2(lx - clamp(lx, gap, L - w), ly)) - w, gap - lx);
    float dHalf = min(dA, dB);
    float rs = max(w * 0.45, 0.008);
    float cov = max(fillw(dA, rs), fillw(dB, rs)) * on;
    float gapN = clamp(gap / max(L, 0.0001), 0.0, 1.0);
    float coreOn = smoothstep(0.02, 0.12, gapN);
    float rcore = w * (0.55 + 0.95 * gapN);
    float dCore = length(vec2(lx, ly)) - rcore;
    float core = fillw(dCore, max(rcore * 0.9, 0.012)) * coreOn * on;
    float isA = step(dA, dB);
    float faceX = mix(gap - lx, lx + gap, isA);
    float seamK = 1.0 - smoothstep(0.0, max(w * 0.42, 0.003), faceX);
    float body = clamp(-dHalf / max(w, 0.0001), 0.0, 1.0);
    float band = 1.0 - smoothstep(0.0, max(w * 0.15, 0.002), abs(ly + 0.05 * w));
    float streak = 1.0 - smoothstep(0.0, max(w * 0.20, 0.002), abs(ly + 0.46 * w));
    float inkK = max(1.0, 0.030 / max(w * 0.32, 0.002));
    vec3 shell = mix(c1, mix(c1, c0, 0.62), clamp(body * body * 1.25, 0.0, 1.0));
    shell = mix(shell, mix(c1, c0, 0.8), 0.5 * streak * body);
    shell = mix(shell, mix(c1, c0, 0.35), 0.42 * band);
    shell = mix(shell, c2, 0.85 * seamK);
    vec3 inkedShell = inked(shell, dHalf * inkK);
    float solidA = clamp(max(cov, core), 0.0, 1.0);
    float halo = softK * 0.34 * halo(max(dHalf, 0.0), w * 1.9 + 0.02) * on * smoothstep(0.004, 0.02, w);
    float aHere = clamp(max(solidA, halo), 0.0, 1.0) * inBand;
    vec3 coreCol = mix(c2, c0, clamp(-dCore / max(rcore, 0.001), 0.0, 1.0) * 0.55);
    vec3 paintCol = mix(mix(c1, c0, 0.35), inkedShell, cov);
    paintCol = mix(paintCol, coreCol, clamp(core * (1.0 - cov), 0.0, 1.0));
    vec3 haloCol = mix(c1, c0, 0.5);
    vec3 col = mix(haloCol, paintCol, solidA / max(solidA + halo, 0.0001));
    rgb = rgb * (1.0 - aHere) + col * aHere;
    alpha = alpha + (1.0 - alpha) * aHere;
  }
  return vec4(rgb / max(alpha, 0.0001), alpha * mask);
}`,
});
