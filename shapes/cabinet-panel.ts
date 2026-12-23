// Shapes for board panels, the seams that flash where they join, the floor ripples and the join flash.
// Every colour comes from c0, c1 and c2 (the layer's roles); no fixed colours in the GLSL.
import { defineShape } from '../core/define.ts';

/** A bevelled board panel: an outer rail frame, a recessed field with grain streaks, a sheen band and an optional pull knob. */
export const cabinetPanel = defineShape({
  name: 'cabinet-panel',
  about: 'A bevelled cabinet panel: c0 face with a recessed field and grain, c1 rails and bevel shade, c2 edge highlight and pull.',
  params: { inset: 0.17, bevel: 0.075, grain: 0.55, gloss: -2.2, edge: 0.6, taper: 0, knobX: 0, knobR: 0 },
  glsl: `float panelBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  // Keystone: the nearer vertical edge of a yawed panel rises above the far edge.
  vec2 qu = vec2(uv.x, uv.y / max(0.42, 1.0 + p_taper * uv.x));
  vec2 q = qu * SIZE;
  vec2 b = SIZE * 0.86;
  float m = max(0.012, min(b.x, b.y));
  vec2 n = q / max(b, vec2(0.001));
  float d0 = panelBox(q, b, min(0.04, m * 0.4));
  float railW = p_inset * m * 1.8;
  vec2 b1 = max(b - railW, vec2(0.006));
  float d1 = panelBox(q, b1, min(0.025, min(b1.x, b1.y) * 0.5));
  float body = fill(d0);
  float field = fill(d1);
  float lit = clamp(0.5 + 0.5 * (n.y * 0.72 + n.x * 0.42), 0.0, 1.0);
  // Bold grain streaks across the recessed field, running along it.
  float gr = fbm(vec2(n.x * 4.2 + SEED * 13.0, q.y * 1.7 + 2.0));
  float grain = (gr - 0.5) * p_grain * 0.9;
  vec3 face = mix(c1, c0, clamp(0.46 + 0.46 * lit + grain, 0.0, 1.0));
  // Bevel inside the field boundary: c2 on the lit top-left, c1 on the shaded bottom-right.
  float bevW = max(0.012, p_bevel * m * 1.6);
  float rim = smoothstep(-bevW, 0.0, d1);
  float side = clamp(0.5 + 0.5 * (n.y * 0.62 + n.x * 0.56), 0.0, 1.0);
  vec3 bevel = mix(c1, c2, smoothstep(0.34, 0.72, side));
  face = mix(face, bevel, rim * 0.95);
  // Outer rail frame: shaded c1, a crease where it meets the field, and a bold c2 highlight on the outer lip.
  vec3 frame = mix(c1, c0, clamp(0.05 + 0.26 * lit, 0.0, 1.0));
  float crease = (1.0 - smoothstep(0.0, 0.03, abs(d1 + 0.012)));
  frame = mix(frame, c1, crease * 0.7);
  float edgeW = min(0.06, m * 0.42);
  float outer = smoothstep(edgeW, 0.0, -d0);
  frame = mix(frame, c2, outer * (0.5 + 0.5 * p_edge));
  vec3 col = mix(frame, face, field);
  // Sheen band sweeping across the whole panel as it locks.
  float band = abs(n.x * 0.64 + n.y * 0.50 - p_gloss);
  float sheen = exp(-band * band * 16.0);
  col = mix(col, c2, sheen * 0.72);
  // Pull knob on a door face.
  if (p_knobR > 0.0) {
    vec2 kc = q - vec2(p_knobX * b.x, -0.18 * b.y);
    float kr = max(0.014, p_knobR * 0.2 * min(b.y, 0.72));
    float kd = length(kc) - kr;
    float kBody = fillw(kd, kr * 1.5);
    float ring = smoothstep(-min(0.014, kr * 0.36), 0.0, kd);
    vec3 kcol = mix(c2, c1, smoothstep(-kr * 0.3, kr * 0.9, kc.y) * 0.5);
    kcol = mix(kcol, c1, ring * 0.85);
    col = mix(col, kcol, kBody);
  }
  // The ink outline is measured in each panel's own frame so thin rails keep a visible line too.
  return vec4(inked(col, d0 / 0.42), body);
}`,
});

/** Every join of the cabinet front in one quad: a silhouette outline, four inner joins, the centre seam and the shelf. */
export const cabinetSeam = defineShape({
  name: 'cabinet-seam',
  about: 'Cabinet joins flashing together: outer outline, inner rails, centre seam and shelf, each lit by its own input, with a bead running up the centre.',
  params: {
    halfW: 0.62, halfH: 0.85, thick: 0.13, shelfY: 0.12, width: 0.05,
    iBottom: 0, iTop: 0, iLeft: 0, iRight: 0, iCentre: 0, iShelf: 0, iOuter: 0, bead: 0, flare: 0.9,
  },
  glsl: `float seamSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float w = p_halfW, h = p_halfH, t = p_thick;
  float iw = max(0.01, w - t), ih = max(0.01, h - t);
  float baseW = max(0.004, p_width);
  float d = 1e3;
  float lit = 0.0;
  if (p_iOuter > 0.01) {
    float e = min(min(seamSeg(q, vec2(-w, -h), vec2(w, -h)), seamSeg(q, vec2(-w, h), vec2(w, h))),
                  min(seamSeg(q, vec2(-w, -h), vec2(-w, h)), seamSeg(q, vec2(w, -h), vec2(w, h))));
    d = min(d, e - baseW * p_iOuter);
    lit = max(lit, p_iOuter);
  }
  if (p_iBottom > 0.01) { d = min(d, seamSeg(q, vec2(-iw, -ih), vec2(iw, -ih)) - baseW * p_iBottom); lit = max(lit, p_iBottom); }
  if (p_iTop > 0.01) { d = min(d, seamSeg(q, vec2(-iw, ih), vec2(iw, ih)) - baseW * p_iTop); lit = max(lit, p_iTop); }
  if (p_iLeft > 0.01) { d = min(d, seamSeg(q, vec2(-iw, -ih), vec2(-iw, ih)) - baseW * p_iLeft); lit = max(lit, p_iLeft); }
  if (p_iRight > 0.01) { d = min(d, seamSeg(q, vec2(iw, -ih), vec2(iw, ih)) - baseW * p_iRight); lit = max(lit, p_iRight); }
  if (p_iCentre > 0.01) { d = min(d, seamSeg(q, vec2(0.0, -ih), vec2(0.0, ih)) - baseW * p_iCentre); lit = max(lit, p_iCentre); }
  if (p_iShelf > 0.01) { d = min(d, seamSeg(q, vec2(-iw, p_shelfY), vec2(iw, p_shelfY)) - baseW * p_iShelf); lit = max(lit, p_iShelf); }
  float core = clamp(-d / max(baseW * 0.85, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.28 + 0.72 * core, 0.0, 1.0));
  if (p_iCentre > 0.01) {
    float bd = length(q - vec2(0.0, p_bead * ih));
    float r = baseW * 2.6;
    float hot = exp(-(bd * bd) / max(r * r, 1e-5));
    col = mix(col, c2, clamp(hot * 1.5, 0.0, 1.0) * min(1.0, p_iCentre));
  }
  float guard = (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(fillw(d, baseW * 1.5), EDGE * p_flare * halo(max(d, 0.0), baseW * 3.0 + 0.05) * guard * clamp(lit, 0.0, 1.0));
  float inkD = d * max(1.0, 0.08 / max(baseW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** Three expanding floor rings drawn in one ground quad. Widths of 0 switch a ring off. */
export const cabinetRipples = defineShape({
  name: 'cabinet-ripples',
  about: 'Up to three floor rings on the ground plane in one quad: c0 ring core, c1 outer shade and c2 hot sparkle.',
  params: { r1: 0, w1: 0, r2: 0, w2: 0, r3: 0, w3: 0, bloom: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float R = length(q);
  float d = 1e3;
  float coreF = 0.0;
  float wMax = 0.0001;
  float dd, c;
  if (p_w1 > 0.0001) {
    dd = abs(R - p_r1); c = clamp(1.0 - dd / max(p_w1, 1e-4), 0.0, 1.0); dd -= p_w1;
    if (dd < d) { d = dd; coreF = c; }
    wMax = max(wMax, p_w1);
  }
  if (p_w2 > 0.0001) {
    dd = abs(R - p_r2); c = clamp(1.0 - dd / max(p_w2, 1e-4), 0.0, 1.0); dd -= p_w2;
    if (dd < d) { d = dd; coreF = c; }
    wMax = max(wMax, p_w2);
  }
  if (p_w3 > 0.0001) {
    dd = abs(R - p_r3); c = clamp(1.0 - dd / max(p_w3, 1e-4), 0.0, 1.0); dd -= p_w3;
    if (dd < d) { d = dd; coreF = c; }
    wMax = max(wMax, p_w3);
  }
  vec3 col = mix(c1, c0, clamp(0.2 + 0.8 * coreF, 0.0, 1.0));
  col = mix(col, c2, clamp(coreF * coreF, 0.0, 1.0) * 0.65);
  float guard = (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(fillw(d, max(wMax * 1.3, 0.02)), EDGE * p_bloom * halo(max(d, 0.0), wMax * 2.2 + 0.04) * guard);
  return vec4(col, a);
}`,
});

/** The join flash: a spiked star burst and an expanding ring in one quad. */
export const cabinetFlash = defineShape({
  name: 'cabinet-flash',
  about: 'A spiked star burst with an expanding ring in one quad: c0 body, c1 ring shade and c2 white-hot heart.',
  params: { radius: 0.4, ringR: 0.5, ringW: 0.03, spikes: 8, sharp: 2, inner: 0.22, jitter: 0.5, bloom: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float r = length(q);
  float turn = atan(q.y, q.x) / 6.2831853 + SEED;
  float cell = floor(turn * p_spikes);
  float s = abs(fract(turn * p_spikes) - 0.5) * 2.0;
  float len = 1.0 - p_jitter * hash21(vec2(cell, floor(SEED * 91.0)));
  float edge = mix(p_inner, len, pow(1.0 - s, p_sharp)) * p_radius;
  float d1 = r - edge;
  float d2 = abs(r - p_ringR) - p_ringW * 0.5;
  float dB = min(d1, d2);
  float share = clamp(1.0 - r / max(edge, 0.001), 0.0, 1.0);
  vec3 burstCol = mix(c0, c2, share * share);
  float ringCore = clamp(1.0 - abs(r - p_ringR) / max(p_ringW * 0.5, 1e-4), 0.0, 1.0);
  vec3 ringCol = mix(c1, c0, ringCore);
  vec3 col = d1 < d2 ? burstCol : ringCol;
  float guard = (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(fillw(dB, 0.06), EDGE * p_bloom * halo(max(dB, 0.0), 0.07 + p_ringW * 1.6) * guard);
  return vec4(inked(col, dB * 1.4), a);
}`,
});
