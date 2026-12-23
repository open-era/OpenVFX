// Shapes for nature.grub-cracking-roots: the plump body segments and head of a burrowing grub, the cracked
// soil fissure along its tunnel, and a clod of thrown soil (also the flat-host fallback for the tumbling chunks).
import { defineShape } from '../core/define.ts';

/**
 * One plump body segment of a grub, lit from the upper left: lit crown (c0), mid body (c1), shaded belly and
 * folds (c2). `plump` squashes the oval, `phase` shifts the banded folds along the segment.
 */
export const grubBody = defineShape({
  name: 'grub-body',
  about: 'A plump, folded larva body segment lit upper-left, with a soft crease band and a pale crown.',
  params: { plump: 0.86, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 s = q / vec2(1.0, p_plump);
  float ang = atan(s.y, s.x + 0.00001);
  float lump = 1.0 + 0.05 * sin(3.0 * ang + 0.6 + p_phase * 6.0) + 0.03 * sin(5.0 * ang - 1.2);
  float r = length(s);
  float d = r - 0.78 * lump;
  float cov = fill(d);
  float nz = sqrt(max(0.0, 1.0 - min(1.0, r * r)));
  vec3 nrm = normalize(vec3(s * vec2(0.92, 1.0), nz + 0.02));
  float lit = clamp(dot(nrm, normalize(vec3(-0.42, 0.62, 0.66))), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.14, 0.58, lit));
  col = mix(col, c0, smoothstep(0.60, 0.94, lit) * 0.88);
  // Banded folds across the segment.
  float fold = sin((q.x + 0.22 * q.y * q.y) * 7.2 + p_phase * 4.0);
  col = mix(col, c2, smoothstep(0.70, 0.96, fold) * 0.34);
  col = mix(col, c0, smoothstep(0.76, 0.98, -fold) * 0.22);
  // Shaded belly.
  col = mix(col, c2, (1.0 - smoothstep(-0.72, 0.05, q.y)) * 0.46);
  return vec4(inked(col, d), cov);
}`,
});

/**
 * The rounded head of the grub, facing +x, with two curved mandibles that open about the mouth and a tiny dark
 * eye. Lit crown (c0), face (c1), shadow, eye and mandibles (c2). `open` 0..1 spreads the mandibles.
 */
export const grubHead = defineShape({
  name: 'grub-head',
  about: 'A rounded larva head with two curved chewing mandibles and a small dark eye; open spreads the jaws.',
  params: { open: 0.35, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 h = (q - vec2(-0.13, 0.0)) / vec2(0.98, 0.88);
  float rh = length(h);
  float ang = atan(h.y, h.x + 0.00001);
  float lump = 1.0 + 0.04 * sin(2.0 * ang + 0.4 + p_phase * 5.0);
  float dHead = rh - 0.76 * lump;
  // Two tapered curved mandibles.
  vec2 b1 = q - vec2(0.30, 0.13 + 0.10 * p_open);
  vec2 l1 = rot2(-0.62 - 0.35 * p_open) * b1;
  float d1 = max(abs(l1.y) - (0.085 - 0.055 * clamp(l1.x / 0.52, 0.0, 1.0)), max(l1.x - 0.52, -l1.x - 0.04));
  vec2 b2 = q - vec2(0.30, -0.13 - 0.10 * p_open);
  vec2 l2 = rot2(0.62 + 0.35 * p_open) * b2;
  float d2 = max(abs(l2.y) - (0.085 - 0.055 * clamp(l2.x / 0.52, 0.0, 1.0)), max(l2.x - 0.52, -l2.x - 0.04));
  float dM = min(d1, d2);
  float d = min(dHead, dM);
  float nz = sqrt(max(0.0, 1.0 - min(1.0, rh * rh)));
  vec3 nrm = normalize(vec3(h * vec2(0.92, 1.0), nz + 0.02));
  float lit = clamp(dot(nrm, normalize(vec3(-0.42, 0.62, 0.66))), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.14, 0.58, lit));
  col = mix(col, c0, smoothstep(0.60, 0.94, lit) * 0.88);
  col = mix(col, c2, (1.0 - smoothstep(-0.70, 0.05, q.y)) * 0.42);
  // Collar fold at the back of the head, where it joins the next segment.
  float collar = abs(q.x + 0.70 + 0.10 * q.y * q.y) - 0.040;
  col = mix(col, c2, fillw(collar, 0.06) * 0.42);
  // Small dark eye.
  float eye = length((q - vec2(0.06, 0.14)) / vec2(1.25, 0.86)) - 0.058;
  col = mix(col, c2, fillw(eye, 0.06) * 0.96);
  // Darker mandible plates.
  vec3 mandCol = mix(c2, c1, 0.22 * (1.0 - smoothstep(0.18, 0.62, length(q - vec2(0.48, 0.0)))));
  col = mix(col, mandCol, fillw(dM, 0.08));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A short jagged fissure ray from a crack origin `c` in direction `ang`, length `reach`, half-width `w`. */
const RAY_GLSL = `float crackRay(vec2 p, vec2 c, float ang, float reach, float w, float ph) {
  vec2 l = rot2(-ang) * (p - c);
  float wob = 0.030 * sin(l.x * 15.0 + ph) + 0.012 * sin(l.x * 33.0 + 1.0);
  float d = abs(l.y - wob) - w * (1.0 - 0.72 * clamp(l.x / max(reach, 0.05), 0.0, 1.0));
  return max(d, max(l.x - reach, -l.x - 0.01));
}
`;

/**
 * The torn soil fissure along the grub's tunnel: a wiggly crevasse with lifted lips that runs from the left
 * edge to `head` (uv x), plus two branching cracks at each of the three root crossings `r1`, `r2`, `r3` that
 * open once the grub passes them. Lifted lip (c0), dark crevasse (c1), bright lifted crest (c2).
 */
export const rootCrack = defineShape({
  name: 'root-crack',
  about: 'A jagged tunnel fissure and branching side cracks in the soil, with lifted lips; open 0 closes it.',
  params: { head: -0.5, open: 1, r1: -0.4, r2: 0, r3: 0.4 },
  glsl: `${RAY_GLSL}vec4 shape(vec2 uv) {
  vec2 p = uv;
  float ph = PLAY * 6.2831853;
  float open = max(p_open, 0.0);
  float yy = 0.055 * sin(p.x * 6.5 + ph) + 0.026 * sin(p.x * 15.0 + 1.3 + ph * 0.5) + 0.012 * sin(p.x * 31.0 + 2.1);
  float jag = 0.55 + 0.45 * sin(p.x * 5.1 + 0.7 + ph) * sin(p.x * 5.1 + 0.7 + ph);
  float wMain = (0.040 * open + 0.028 * open * open) * jag;
  float dMain = abs(p.y - yy) - wMain;
  dMain = max(dMain, p.x - p_head);
  dMain = max(dMain, -0.90 - p.x);
  dMain = max(dMain, 0.12 - open * 0.6);
  float lMain = abs(abs(p.y - yy) - wMain - 0.062 * open) - 0.052 * open;
  lMain = max(lMain, p.x - p_head);
  lMain = max(lMain, -0.90 - p.x);
  lMain = max(lMain, 0.12 - open * 0.6);
  float d = dMain;
  float lip = lMain;
  float wRay = 0.026 + 0.020 * open;
  // Side cracks at the three root crossings.
  for (int i = 0; i < 3; i++) {
    float rc = i == 0 ? p_r1 : (i == 1 ? p_r2 : p_r3);
    float yc = 0.055 * sin(rc * 6.5 + ph) + 0.026 * sin(rc * 15.0 + 1.3 + ph * 0.5) + 0.012 * sin(rc * 31.0 + 2.1);
    float act = smoothstep(0.0, 0.10, p_head - rc) * clamp(open * 1.4, 0.0, 1.0);
    float vary = hash21(vec2(rc * 13.0 + float(i) * 3.7, 4.1 + ph));
    float reach = (0.20 + 0.12 * vary) * act;
    float a1 = 1.22 + 0.34 * vary;
    float a2 = -1.18 - 0.30 * vary;
    float dA = crackRay(p, vec2(rc, yc), a1, reach, wRay, ph + float(i) * 1.7);
    float dB = crackRay(p, vec2(rc, yc), a2, reach * 0.82, wRay, ph + 2.3 + float(i) * 1.3);
    dA = min(dA, dB) + (1.0 - clamp(act, 0.0, 1.0)) * 2.0;
    d = min(d, dA);
  }
  float core = fillw(d, 0.055);
  float crest = fillw(lip, 0.06);
  float cov = max(core, crest);
  vec3 col = mix(c0, c2, crest * 0.76);
  col = mix(col, c1, core);
  return vec4(inked(col, min(d, lip)), cov);
}`,
});

/**
 * A rough lumpy clod of soil lit from the upper left: lit crown (c0), body (c1), shade (c2). `erode` 0..1
 * crumbles it raggedly away.
 */
export const clod = defineShape({
  name: 'clod',
  about: 'A rough clod of thrown soil lit upper-left; erode 0..1 crumbles it away.',
  params: { erode: 0, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  float ang = atan(q.y, q.x + 0.00001);
  float r = length(q);
  float lump = 0.62 + 0.12 * sin(3.0 * ang + 0.9) + 0.07 * sin(5.0 * ang - 1.3)
    + (fbm(q * 3.0 + vec2(PLAY * 17.3, PLAY * 5.1)) - 0.47) * 0.24;
  float d = r - lump * (1.0 - 0.85 * p_erode);
  float rag = fbm(q * 4.0 + vec2(p_erode * 0.7, PLAY * 9.0));
  d = max(d, (rag - (1.04 - 1.22 * p_erode)) * 0.5);
  float lit = clamp(0.5 + 0.55 * dot(normalize(q + vec2(0.00001)), vec2(-0.5, 0.84)), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.18, 0.60, lit));
  col = mix(col, c0, smoothstep(0.62, 0.94, lit) * 0.85);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * Three small clods tumbling up as one burst, used as the flat-host fallback for the chunk mesh: lit crown
 * (c0), body (c1), shade (c2). `erode` 0..1 crumbles them away, `spread` fans them out, `turn` shifts them.
 */
export const clodCluster = defineShape({
  name: 'clod-cluster',
  about: 'Three small rough clods fanning up together; erode 0..1 crumbles them away.',
  params: { erode: 0, spread: 0.85, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 1.0;
  float lit = 0.5;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 c = vec2((fi - 1.0) * 0.46 * p_spread, 0.15 * sin(fi * 2.1 + 0.6 + p_turn * 3.0));
    vec2 q = uv - c;
    float r = length(q);
    float ang = atan(q.y, q.x + 0.00001);
    float lump = 0.30 + 0.06 * sin(3.0 * ang + fi * 1.7 + 0.5) + (fbm(q * 5.0 + vec2(fi * 3.1, PLAY * 8.0)) - 0.47) * 0.12;
    float di = r - lump * (1.0 - 0.86 * p_erode);
    float rag = fbm(q * 6.0 + vec2(p_erode * 0.7, fi * 2.0));
    di = max(di, (rag - (1.04 - 1.24 * p_erode)) * 0.5);
    float li = clamp(0.5 + 0.60 * dot(normalize(q + vec2(0.00001)), vec2(-0.5, 0.84)), 0.0, 1.0);
    if (di < d) lit = li;
    d = min(d, di);
  }
  vec3 col = mix(c2, c1, smoothstep(0.18, 0.60, lit));
  col = mix(col, c0, smoothstep(0.60, 0.94, lit) * 0.86);
  return vec4(inked(col, d), fill(d));
}`,
});
