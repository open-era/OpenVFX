import { defineShape } from '../core/define.ts';

/** A patch of barley seen from above: furrowed rows of stalk tufts and nodding heads. */
export const barleyPatch = defineShape({
  name: 'barley-patch',
  about: 'A sunlit patch of barley heads and stalks seen from above, furrowed in rows.',
  params: { tufts: 8, offset: 0, phase: 0, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float mottle = vnoise(p * 3.1 + p_offset * 1.7);
  float grain = vnoise(p * 9.0 + p_offset * 4.3);
  float edge = length(p) - (0.93 + 0.06 * (mottle - 0.5) + 0.025 * (grain - 0.5));
  vec2 g = p * p_tufts + vec2(p_offset * 3.0, p_offset);
  g.x += 0.36 * floor(g.y) + 0.10 * sin(g.y * 1.3 + p_offset * 5.0);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float hs = hash21(cell + p_offset);
  float hs2 = hash21(cell + 7.13 + p_offset * 2.0);
  float hs3 = hash21(cell + 13.7 + p_offset * 3.0);
  vec2 ctr = f - vec2((hs - 0.5) * 0.34, (hs2 - 0.5) * 0.34);
  float r = length(ctr);
  float a = atan(ctr.y, ctr.x);
  a += p_sway * sin(p_phase + T * 2.1 + cell.x * 0.55 + cell.y * 0.35);
  float spokes = 3.0 + floor(hs * 3.0);
  float awn = abs(sin(a * spokes + hs2 * 6.2831853 + r * 3.0));
  float reach = 0.34 + 0.16 * hs3;
  float tuft = smoothstep(0.40, 0.72, awn) * (1.0 - smoothstep(reach * 0.52, reach, r));
  float ear = 1.0 - smoothstep(0.08, 0.18 + 0.06 * hs2, r);
  float cover = max(tuft, ear);
  float furrow = (1.0 - smoothstep(0.30, 0.50, abs(f.y))) * (1.0 - smoothstep(0.34, 0.50, abs(f.x)));
  vec3 soil = mix(c0, c1, 0.38) * 0.50;
  vec3 stalk = mix(c0, c1, 0.38 + 0.32 * hs) * (0.92 + 0.20 * hs3);
  vec3 headA = mix(c0, c2, 0.78 + 0.18 * hs2);
  vec3 headB = mix(c0, c1, 0.78 + 0.18 * hs2);
  vec3 head = mix(headA, headB, step(0.35, hs3));
  vec3 tuftCol = mix(stalk, head, smoothstep(0.03, 0.30, r) * (0.64 + 0.36 * hs3));
  vec3 rgb = mix(soil, tuftCol, cover * (0.90 + 0.10 * furrow));
  float sun = vnoise(p * 2.3 + p_offset * 0.7);
  rgb *= 0.90 + 0.22 * sun;
  rgb = mix(rgb, c2, 0.32 * smoothstep(0.48, 0.88, sun) * cover);
  return vec4(inked(rgb, edge), fillw(edge, 0.22));
}`,
});

/** The cast shadow of the tilted spinning rotor: three sweeping blades and a round hub on the floor. */
export const rotorShadow = defineShape({
  name: 'rotor-shadow',
  about: 'The cast shadow of a tilted spinning rotor: tapered blade shadows and a hub shadow on the floor.',
  params: {
    radius: 1, span: 1, hub: 0.2, bladeW: 0.2, sx: 0, sy: 0,
    angle: 0, tau: 0, psi: 0, blades: 3, cx: 0, cy: 0, solid: 0, paint: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * p_radius;
  vec2 C = vec2(p_cx, p_cy);
  float r0 = p_hub * 0.7;
  float ctau = cos(p_tau), stau = sin(p_tau);
  float cpsi = cos(p_psi), spsi = sin(p_psi);
  vec3 e1 = vec3(ctau * cpsi, ctau * spsi, -stau);
  vec3 e2 = vec3(-spsi, cpsi, 0.0);
  float dmin = 1e3;
  float tbest = 0.18;
  for (int i = 0; i < 5; i++) {
    float on = step(float(i), p_blades - 0.5);
    float phi = p_angle + 6.2831853 * float(i) / p_blades;
    float cp = cos(phi), sp = sin(phi);
    vec3 dirv = cp * e1 + sp * e2;
    vec3 perp = -sp * e1 + cp * e2;
    vec2 v = vec2(dirv.x + dirv.z * p_sx, dirv.y + dirv.z * p_sy);
    vec2 qs = vec2(perp.x + perp.z * p_sx, perp.y + perp.z * p_sy);
    vec2 A = C + r0 * v;
    vec2 B = C + p_span * v;
    vec2 AB = B - A;
    float ss = clamp(dot(P - A, AB) / max(dot(AB, AB), 1e-5), 0.0, 1.0);
    float hw = p_bladeW * mix(0.50, 1.0, sin(3.14159 * ss)) * (1.0 - 0.76 * smoothstep(0.62, 1.0, ss));
    float db = length(P - (A + ss * AB)) - hw * length(qs);
    float trial = mix(1e3, db, on);
    if (trial < dmin) { dmin = trial; tbest = ss; }
  }
  float dh = length(P - C) - p_hub * 1.05;
  dmin = min(dmin, dh);
  float du = dmin / p_radius;
  float a = max(fillw(du, 0.30), (1.0 - p_solid) * 0.55 * EDGE * halo(max(du, 0.0), 0.075));
  vec3 rgb = mix(c0, c1, 0.06 + 0.28 * smoothstep(-0.16, 0.0, du));
  float rim = smoothstep(-0.07, 0.01, du);
  rgb = mix(rgb, c2, 0.65 * smoothstep(-0.045, 0.010, du));
  if (p_paint > 0.5) {
    vec3 pal = mix(c1, c0, smoothstep(0.04, 0.30, tbest));
    pal = mix(pal, c2, smoothstep(0.32, 0.48, tbest));
    rgb = mix(pal, c2, 0.70 * smoothstep(-0.045, 0.010, du));
  }
  rgb *= 1.0 - 0.14 * rim * (1.0 - p_solid);
  float level = mix(0.92, 1.0, p_solid);
  return vec4(rgb, a * level);
}`,
});

/** The hovering propeller: a tilted spinning disc seen from a raised viewpoint. */
export const tiltingRotor = defineShape({
  name: 'tilting-rotor',
  about: 'A spinning propeller disc tilted and foreshortened as seen from a raised viewpoint.',
  params: { quad: 1, angle: 0, tau: 0, psi: 0, blades: 3, span: 1, hub: 0.2, bladeW: 0.2, elev: 0.873 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * p_quad;
  float sE = sin(p_elev), cE = cos(p_elev);
  float ctau = cos(p_tau), stau = sin(p_tau);
  float cpsi = cos(p_psi), spsi = sin(p_psi);
  vec3 e1 = vec3(ctau * cpsi, ctau * spsi, -stau);
  vec3 e2 = vec3(-spsi, cpsi, 0.0);
  vec2 A = vec2(e1.x, e1.y * sE + e1.z * cE);
  vec2 B = vec2(e2.x, e2.y * sE + e2.z * cE);
  float det = A.x * B.y - A.y * B.x;
  float id = 1.0 / (abs(det) < 0.12 ? (det < 0.0 ? -0.12 : 0.12) : det);
  float r0 = p_hub * 0.7;
  float dmin = 1e3;
  float tbest = 0.0;
  float wbest = 0.0;
  float hwbest = 0.5;
  for (int i = 0; i < 5; i++) {
    float on = step(float(i), p_blades - 0.5);
    float phi = p_angle + 6.2831853 * float(i) / p_blades;
    float cp = cos(phi), sp = sin(phi);
    vec2 ad = cp * A + sp * B;
    vec2 aq = -sp * A + cp * B;
    float r = (P.x * aq.y - P.y * aq.x) * id;
    float w = (ad.x * P.y - ad.y * P.x) * id;
    float t = clamp((r - r0) / max(p_span - r0, 1e-4), 0.0, 1.0);
    float hw = p_bladeW * mix(0.50, 1.0, sin(3.14159 * t)) * (1.0 - 0.76 * smoothstep(0.62, 1.0, t));
    float dr = max(r0 - r, r - p_span);
    float dw = abs(w) - hw;
    vec2 box = vec2(dr, dw);
    float dl = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0);
    float d = mix(1e3, dl * min(length(ad), length(aq)), on);
    if (d < dmin) { dmin = d; tbest = t; wbest = w; hwbest = max(hw, 1e-3); }
  }
  float hu = (P.x * B.y - P.y * B.x) * id;
  float hv = (A.x * P.y - A.y * P.x) * id;
  float hr = length(vec2(hu, hv));
  float dh = (hr - p_hub) * min(length(A), length(B));
  float duv = min(dmin, dh) / p_quad;
  vec3 blade = mix(c1, c0, smoothstep(0.04, 0.40, tbest));
  blade = mix(blade, c2, smoothstep(0.42, 0.58, tbest) * (1.0 - 0.25 * smoothstep(0.80, 1.0, tbest)));
  blade = mix(blade, c0, 0.22 * smoothstep(0.15, 0.90, wbest / hwbest));
  blade = mix(blade, c1, 0.26 * smoothstep(0.15, 0.90, -wbest / hwbest));
  vec3 hubc = mix(c1, c2, 0.35 + 0.42 * smoothstep(-p_hub, p_hub, P.y));
  float spin = hr - p_hub * 0.42;
  hubc = mix(hubc, c0, fillw(spin / p_quad, 0.10));
  vec3 rgb = dh <= dmin ? hubc : blade;
  return vec4(inked(rgb, duv), fillw(duv, 0.16));
}`,
});
