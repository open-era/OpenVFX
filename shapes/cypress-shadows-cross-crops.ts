import { defineShape } from '../core/index.ts';

// Tilled crop bed lying on the ground: mounded furrow ridges between the planted rows.
export const cropField = defineShape({
  name: 'cypress-crops-field',
  about: 'Tilled crop bed with raised furrow ridges between the planted rows.',
  params: { rows: 7, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, -0.2);
  vec2 hb = vec2(0.895, 0.615);
  vec2 q = abs(uv - c) - hb + 0.085;
  float bed = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.085;
  float n = max(1.0, floor(p_rows + 0.5));
  float lane = (uv.y + 0.815) / (1.23 / n);
  float ridge = 1.0 - abs(fract(lane) - 0.5) * 2.0;
  float mound = smoothstep(0.0, 0.4, ridge);
  float grain = hash21(floor(uv * vec2(58.0, 74.0)) + p_seed);
  float clod = vnoise(uv * 13.0 + p_seed * 2.7);
  float sun = 0.7 + 0.3 * smoothstep(-0.9, 0.9, uv.x * 0.5 - uv.y * 0.62);
  float light = clamp(0.18 + 0.5 * mound + 0.16 * grain + 0.14 * clod, 0.0, 1.0);
  vec3 soil = mix(c1, c0, light * 0.92);
  soil = mix(soil, c2, 0.34 * (1.0 - smoothstep(0.12, 0.46, ridge)) * (0.55 + 0.45 * grain) + 0.1 * clod);
  soil = mix(soil, c0, 0.28 * sun * mound);
  soil *= 0.62 + 0.42 * light * sun;
  soil *= 1.0 - 0.3 * smoothstep(-0.06, -0.015, bed);
  return vec4(inked(soil, bed * 1.9), fillw(bed, 0.1));
}`,
});

// One barley tuft per cell: a leaning stalk, a beaded ear with awns and a pair of curved blades.
export const cropRows = defineShape({
  name: 'cypress-crops-rows',
  about: 'Rows of barley tufts with beaded ears, awns and paired blades that lean in the wind.',
  params: { rows: 7, seed: 1, grain: 1, sway: 0.1, turns: 2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, -0.2);
  vec2 hb = vec2(0.895, 0.615);
  vec2 qb = abs(uv - c) - hb + 0.085;
  float bed = length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - 0.085;
  float n = max(1.0, floor(p_rows + 0.5));
  float G = 1.23 / n;
  float x0 = -0.895, yF = -0.815;
  float pitch = 0.118;
  vec2 g = vec2((uv.x - x0) / pitch, (uv.y - yF) / G);
  vec2 id = floor(g);
  vec2 f = fract(g);
  vec2 p = vec2((f.x - 0.5) * pitch, (f.y - 0.05) * G);
  float best = 1e5;
  vec3 col = c0;
  for (int j = 0; j < 3; ++j) {
    float dx = float(j) - 1.0;
    vec2 pid = vec2(id.x + dx, id.y);
    float xb = x0 + (pid.x + 0.5) * pitch;
    float yb = yF + (pid.y + 0.05) * G;
    float valid = step(0.0, pid.y) * step(pid.y, n - 0.5) * step(x0 + 0.05, xb) * step(xb, -x0 - 0.1);
    vec2 pp = vec2(p.x - dx * pitch, p.y);
    float r1 = hash21(pid + p_seed);
    float r2 = hash21(pid + p_seed + 7.3);
    float r3 = hash21(pid + p_seed + 13.7);
    float H = G * (0.34 + 0.12 * r1);
    float ph = 6.28318 * (U * p_turns) + pid.x * 0.41 + pid.y * 0.29 + r2 * 2.0;
    float wv = p_sway * G * (0.55 + 0.45 * sin(ph)) * (0.8 + 0.2 * sin(ph * 2.0 + 1.3));
    float lean = (r2 - 0.5) * 0.16 * G + wv;
    vec2 tip = vec2(lean, H);
    vec2 dt = normalize(tip + vec2(0.0, 1e-4));
    vec2 np = vec2(-dt.y, dt.x);
    float ts = clamp(dot(pp, tip) / max(dot(tip, tip), 1e-6), 0.0, 1.0);
    float dStem = length(pp - tip * ts) - 0.006 * (1.0 - 0.35 * ts);
    float eL = G * (0.26 + 0.10 * r3) * p_grain;
    float eW = G * 0.1 * p_grain;
    vec2 ec = tip + dt * eL * 0.5;
    vec2 eq = vec2(dot(pp - ec, np), dot(pp - ec, dt));
    float halfE = max(0.5 * eL, 1e-4);
    float t2 = clamp(1.0 - (eq.y / halfE) * (eq.y / halfE), 0.0, 1.0);
    float kern = 0.86 + 0.14 * sin(eq.y * 6.28318 * 5.0 / max(eL, 1e-4) + r1 * 6.0);
    float dEar = max(abs(eq.x) - eW * sqrt(t2) * kern, abs(eq.y) - halfE);
    vec2 a0 = tip + dt * eL;
    float ta = clamp(dot(pp - a0, dt) / max(eL * 0.75, 1e-4), 0.0, 1.0);
    float dAwn = length(pp - (a0 + dt * eL * 0.75 * ta)) - 0.0032 * (1.0 - 0.7 * ta);
    float dBlade = 1e5;
    for (int b = 0; b < 2; ++b) {
      float fb = float(b);
      float sgn = fb < 0.5 ? -1.0 : 1.0;
      float ang = sgn * (0.34 + 0.2 * hash21(pid + 3.1 + fb)) + (r1 - 0.5) * 0.18;
      vec2 dir = vec2(sin(ang), cos(ang));
      float bl = G * (0.34 + 0.17 * hash21(pid + 9.4 + fb)) * (0.72 + 0.28 * p_grain);
      vec2 btip = dir * bl + vec2(wv * 1.3, 0.0);
      float tb = clamp(dot(pp, btip) / max(dot(btip, btip), 1e-6), 0.0, 1.0);
      vec2 bow = vec2(dir.y, -dir.x) * 0.16 * bl * tb * (1.0 - tb) * -sgn;
      float dBl = length(pp - (btip * tb + bow)) - 0.0086 * (1.0 - 0.85 * tb * tb);
      dBlade = min(dBlade, dBl);
    }
    float d = min(dStem, min(dEar, min(dAwn, dBlade))) + (1.0 - valid) * 2.0;
    vec3 leafCol = mix(c0, c2, 0.08 + 0.18 * r1);
    vec3 stemCol = mix(c0, c2, 0.55);
    vec3 earCol = mix(c1, c0, 0.08 + 0.22 * r3);
    vec3 tuftCol = leafCol;
    if (d <= dBlade && d <= dEar && d <= dAwn) tuftCol = d == dStem ? stemCol : leafCol;
    if (dEar <= dBlade && dEar <= dAwn && dEar < dStem) tuftCol = earCol;
    if (dAwn < dBlade && dAwn < dEar && dAwn < dStem) tuftCol = mix(c1, c0, 0.5);
    if (d < best) { best = d; col = tuftCol; }
  }
  float mask = fillw(best, 0.045) * (1.0 - smoothstep(-0.025, 0.025, bed));
  return vec4(inked(col, best * 4.5), mask);
}`,
});

// One long cypress shadow cast flat over the crop bed, bending and swinging in the wind.
export const cypressShadow = defineShape({
  name: 'cypress-shadow-spire',
  about: 'A long flame-shaped cypress shadow with a slim foot, pointed tip and soft penumbra, swaying over the crops.',
  params: {
    rootX: 0, rootY: 0.4, slant: 0.42, len: 0.95, width: 0.075, bend: 0, sway: 0.06,
    phase: 0, turns: 2, soft: 0.55, seed: 1, tint: 0.22, weight: 0.82,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, -0.2);
  vec2 hb = vec2(0.895, 0.615);
  vec2 qb = abs(uv - c) - hb + 0.085;
  float bed = length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - 0.085;
  vec2 root = vec2(p_rootX, p_rootY);
  vec2 dir = normalize(vec2(-p_slant, -1.0));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 rel = uv - root;
  float along = dot(rel, dir);
  float lat = dot(rel, perp);
  float s = along / max(p_len, 0.001);
  float sc = clamp(s, 0.0, 1.0);
  float ang = 6.28318 * (U * p_turns) + p_phase;
  float wave = 0.28 + 0.78 * sin(ang) + 0.16 * sin(2.0 * ang + 0.9);
  float wob = p_sway * wave * pow(sc, 1.55);
  float flutter = p_sway * 0.10 * pow(sc, 1.9) * sin(2.0 * ang + p_phase * 0.7 + sc * 6.0);
  float centre = wob + flutter + p_bend * sc * sc;
  float prof = pow(max(sin(3.14159 * pow(sc, 0.54)), 0.0), 0.78);
  float edge = smoothstep(0.05, 0.22, sc) * (1.0 - smoothstep(0.82, 0.99, sc));
  float twig = vnoise(vec2(sc * 17.0 + p_seed, p_seed * 1.7)) - 0.5;
  float lobe = sin(sc * 30.0 + p_seed * 4.1) * 0.5 + vnoise(vec2(sc * 43.0 + p_seed * 3.1, 4.2)) - 0.5;
  float w = p_width * (0.09 + 0.91 * prof) * (1.0 + 0.34 * twig * edge)
          + p_width * 0.2 * lobe * edge;
  float d = abs(lat - centre) - w;
  float cap = length(vec2(max(-along, 0.0), lat)) - p_width * 0.1;
  d = min(d, cap);
  float blur = p_soft * (0.016 + 0.052 * sc);
  float body = fillw(d, 0.08);
  float fringe = halo(max(d, 0.0), max(blur, 0.004));
  float mask = EDGE > 0.2 ? mix(body, fringe * 0.85, 0.55) : fillw(d - blur * 0.1, 0.08);
  mask *= (1.0 - smoothstep(-0.025, 0.02, bed));
  float core = smoothstep(0.0, p_width * 1.25, -d);
  vec3 deep = mix(c1, c0, p_tint * (0.55 + 0.45 * core));
  vec3 fringeCol = mix(c0, c2, 0.35);
  vec3 shade = mix(deep, fringeCol, EDGE > 0.2 ? (1.0 - body) * 0.32 : 0.0);
  return vec4(shade, mask * p_weight);
}`,
});

// Upright cypress crown drawn for flat hosts: a slender dark spire with feathery needle clumps and a sunlit edge.
export const cypressTree = defineShape({
  name: 'cypress-tree-spire',
  about: 'An upright cypress spire with feathery needle clumps, dark shaded side and sunlit rim.',
  params: { seed: 1, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float asp = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * asp, uv.y);
  float t = clamp((q.y + 1.0) * 0.5, 0.0, 1.0);
  float prof = pow(max(sin(3.14159 * pow(t, 0.52)), 0.0), 0.72);
  float hw = 0.215 * (0.08 + 0.92 * prof);
  float lean = p_lean * pow(t, 1.6);
  float tier = sin(t * 33.0 + p_seed * 3.1) * 0.5 + 0.5;
  float rag = 0.04 * (vnoise(vec2(t * 24.0 + p_seed, p_seed * 2.3)) - 0.5) + 0.024 * (tier - 0.42);
  rag *= smoothstep(0.04, 0.2, t) * (1.0 - smoothstep(0.85, 0.99, t));
  float x = q.x - lean;
  float edgeW = hw + rag;
  float d = abs(x) - edgeW;
  float trunk = max(abs(x - p_lean * 0.05) - 0.03, -(t + 0.02));
  d = min(d, trunk);
  float side = x / max(edgeW, 0.03);
  float clump = vnoise(vec2(x * 13.0 + p_seed, t * 22.0 + p_seed * 0.7));
  float needles = vnoise(vec2(x * 36.0 + t * 14.0, t * 11.0 - p_seed));
  vec3 body = mix(c1, c0, 0.12 + 0.38 * clump + 0.22 * needles);
  body = mix(body, c1, 0.66 * (1.0 - smoothstep(-0.85, 0.0, side)));
  body = mix(body, c2, 0.6 * smoothstep(0.18, 0.88, side) * (0.3 + 0.7 * clump));
  body *= 0.7 + 0.36 * smoothstep(0.0, 0.4, t);
  body *= 0.74 + 0.26 * smoothstep(0.12, 0.55, tier + 0.25 * needles);
  float mask = fillw(d, 0.08);
  return vec4(inked(body, d * 4.5), mask);
}`,
});
