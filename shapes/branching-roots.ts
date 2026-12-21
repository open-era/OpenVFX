// Shapes for earth.branching-roots-lifting-soil: a split, lifting heap of soil, jagged fissures opening
// across the ground around it, and a rough clod of lifted earth.
import { defineShape } from '../core/define.ts';

/**
 * A lumpy heap of soil heaving up from the ground line (uv.y = -0.5), lit from the upper left: lit clods and crest
 * (c0), body (c1), deep shade and fissure interiors (c2). `crack` opens radial fissures from the crown, `erode` 0..1
 * sinks and crumbles the heap away, `lump` roughens its silhouette and `turn` turns it.
 */
export const soilHeap = defineShape({
  name: 'soil-heap',
  about: 'A lumpy heaving heap of soil on the ground line with dark fissures splitting from its crown; erode 0..1 sinks it.',
  params: { erode: 0, crack: 0.4, lump: 0.8, turn: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn * 0.12) * uv;
  vec2 p = vec2(q.x, q.y + 0.50);
  vec2 sd = vec2(PLAY * 43.71, PLAY * 17.23);
  vec2 s = vec2(p.x / 0.90, p.y / 0.90);
  float rad = length(s);
  float ang = atan(p.y / 0.90 + 0.00001, p.x / 0.90);
  float lump = 1.0 + 0.11 * sin(3.0 * ang + 1.1) + 0.09 * p_lump * sin(6.0 * ang + 0.4)
    + 0.05 * cos(9.0 * ang + 2.2) + 0.04 * p_lump * sin(4.0 * ang - 1.7);
  float rimN = (fbm(p * 3.4 + sd) - 0.47) * (0.20 + 0.28 * p_lump) * (1.0 + 0.55 * p_erode);
  float d0 = (rad - lump) * 0.80 - rimN;
  d0 = max(d0, -p.y * 1.9);
  // Sink and eat it away: the heap shrinks from its rim until nothing is left at erode 1.
  float d = max(d0, (fbm(p * 3.0 + sd * 0.7) - (1.02 - 1.30 * p_erode)) * 0.46);
  float cov = fill(d);
  // Soil lit from upper-left, gritty clods.
  float nrmZ = sqrt(max(0.0, 1.0 - min(1.0, dot(s, s))));
  vec3 nrm = normalize(vec3(s * vec2(0.9, 1.0), nrmZ + 0.001));
  float lit = clamp(dot(nrm, normalize(vec3(-0.44, 0.52, 0.73))), 0.0, 1.0);
  float grit = fbm(p * 6.2 + sd * 1.6);
  float clod = smoothstep(0.55, 0.76, vnoise(p * 5.2 + sd));
  vec3 col = mix(c2, c1, smoothstep(0.10, 0.58, lit + 0.30 * (grit - 0.5)));
  col = mix(col, c0, smoothstep(0.60, 0.92, lit + 0.16 * (grit - 0.5)) * 0.84);
  col *= 0.86 + 0.26 * clod;
  // Fissures splitting outward from the crown as the heap lifts and breaks apart.
  float tip = 0.14 + 0.82 * p_crack;
  float fissure = 1.0;
  for (int i = 0; i < 5; i++) {
    float a = float(i) * 1.2566 + 0.31;
    vec2 r = rot2(-a) * p;
    float along = r.x;
    float wob = 0.055 * sin(along * 12.0 + float(i) * 2.1 + 0.6) + 0.02 * sin(along * 27.0 - float(i));
    float width = (0.030 + 0.038 * p_crack) * (1.0 - 0.72 * clamp(along / max(tip, 0.18), 0.0, 1.0));
    float ray = abs(r.y - wob) - width;
    ray = max(ray, along - tip);
    ray = max(ray, -along - 0.03);
    fissure = min(fissure, ray);
  }
  col = mix(col, c2, fillw(fissure, 0.06) * 0.86);
  return vec4(inked(col, d), cov);
}`,
});

/**
 * Jagged fissures radiating across the ground from the centre, each with a raised lip of displaced soil: soil lip
 * (c0), dark crevasse (c1), bright lifted crest (c2). `open` 0..1 widens and lengthens the cracks (0 draws nothing);
 * `turn` turns the whole burst.
 */
export const soilFissure = defineShape({
  name: 'soil-fissure',
  about: 'Jagged cracks radiating over the ground from the centre with lifted soil lips; open 0..1 widens them.',
  params: { open: 1, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  float d = 1.0;
  float lip = 1.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float a = fi * 0.7854 + 0.24 * hash21(vec2(fi, 3.1 + PLAY * 7.0));
    vec2 r = rot2(-a) * q;
    float along = r.x;
    float reachI = (0.62 + 0.32 * hash21(vec2(fi, 5.3 + PLAY * 3.0))) * p_open;
    float wob = 0.048 * sin(along * 5.6 + fi * 1.7 + PLAY * 6.0) + 0.022 * sin(along * 13.5 - fi * 1.1)
      + 0.010 * sin(along * 29.0 + fi * 0.7);
    float w = (0.062 - 0.042 * clamp(along / max(reachI, 0.05), 0.0, 1.0)) * p_open;
    float ray = abs(r.y - wob) - w;
    ray = max(ray, along - reachI);
    ray = max(ray, 0.04 - along);
    d = min(d, ray);
    // A raised crest of pushed-up soil just beside each fissure.
    float lw = 0.080 * p_open;
    float lb = abs(abs(r.y - wob) - w - lw) - lw;
    lb = max(lb, along - reachI);
    lb = max(lb, 0.06 - along);
    lip = min(lip, lb);
  }
  float core = fillw(d, 0.055);
  float crest = fillw(lip, 0.06);
  float cov = max(core, crest);
  vec3 col = mix(c0, c2, crest * 0.45);
  col = mix(col, c1, core);
  return vec4(inked(col, min(d, lip)), cov);
}`,
});

/**
 * A rough clod of lifted soil lit from the upper left: lit clods and crest (c0), body (c1), shade (c2). `erode`
 * 0..1 crumbles it raggedly away, `turn` turns it.
 */
export const soilChunk = defineShape({
  name: 'soil-chunk',
  about: 'A rough clod of lifted soil lit upper-left; erode 0..1 crumbles it away.',
  params: { erode: 0, lump: 0.6, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  vec2 sd = vec2(PLAY * 23.11, PLAY * 7.37);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.00001);
  float blob = 0.64 + 0.13 * sin(3.0 * ang + 0.8) + 0.08 * p_lump * sin(5.0 * ang - 1.4)
    + (fbm(q * 3.2 + sd) - 0.47) * 0.26;
  float d0 = r - blob * (1.0 - 0.80 * p_erode);
  float rag = fbm(q * 3.8 + sd * 0.7 + vec2(p_erode * 0.8, 0.0));
  float d = max(d0, (rag - (1.05 - 1.25 * p_erode)) * 0.50);
  float cov = fill(d);
  float lit = clamp(0.5 + 0.55 * dot(normalize(q + vec2(0.00001)), vec2(-0.52, 0.82))
    + 0.22 * (fbm(q * 4.4 + sd * 1.3) - 0.47), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.18, 0.60, lit));
  col = mix(col, c0, smoothstep(0.62, 0.94, lit) * 0.86);
  col *= 0.88 + 0.22 * smoothstep(0.52, 0.80, vnoise(q * 6.0 + sd));
  return vec4(inked(col, d), cov);
}`,
});
