import { defineShape } from '../core/define.ts';

// Shared signed-distance helpers and the seated passenger's silhouette, in design units (one seat is about two units
// wide). The body, the head and the shadow crossing the figure all read the same layout so they line up exactly when
// the passenger nods, and the effect scales them together by intensity.
const SDF = `float smin2(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sdBox(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - h + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t) - r;
}
float sdEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}`;

// Body local coordinates are centred on the passenger's upright body card (world height 1.12 at intensity 1).
// The head centre sits at (0.02, 0.48); on a nod it drops by 0.17 * nod * dip and tilts by -0.26 * nod radians.
const FIGURE = `float bodySdf(vec2 p) {
  float s = sdBox(p - vec2(0.0, -0.12), vec2(0.30, 0.32), 0.10);
  s = smin2(s, sdBox(p - vec2(0.0, 0.17), vec2(0.39, 0.10), 0.09), 0.05);
  s = smin2(s, sdSeg(p, vec2(-0.38, 0.14), vec2(-0.41, -0.20), 0.085), 0.04);
  s = smin2(s, sdSeg(p, vec2(0.38, 0.14), vec2(0.41, -0.20), 0.085), 0.04);
  s = smin2(s, sdSeg(p, vec2(-0.41, -0.20), vec2(-0.14, -0.46), 0.075), 0.04);
  s = smin2(s, sdSeg(p, vec2(0.41, -0.20), vec2(0.14, -0.46), 0.075), 0.04);
  s = smin2(s, sdBox(p - vec2(0.0, -0.62), vec2(0.44, 0.12), 0.09), 0.05);
  s = smin2(s, sdSeg(p, vec2(0.0, 0.18), vec2(0.0, 0.40), 0.075), 0.04);
  return s;
}
float headSil(vec2 q) {
  return min(sdEllipse(q - vec2(0.0, 0.07), vec2(0.202, 0.175)), sdEllipse(q - vec2(0.0, -0.035), vec2(0.170, 0.190)));
}
float figureSdf(vec2 p, float nod, float dip) {
  vec2 hc = vec2(0.02, 0.48 - 0.17 * nod * dip);
  float hr = -0.26 * nod;
  vec2 qh = rot2(hr) * (p - hc);
  return min(bodySdf(p), headSil(qh));
}`;

// The seated passenger's torso, arms and lap, lit from the window side with a rim on the left edge.
export const passengerBody = defineShape({
  name: 'nodding-passenger-body',
  about: 'The seated body of a dozing bus passenger: jacket, scarf, bag strap, arms resting on the lap.',
  params: { hw: 0.56, hh: 0.81, seed: 0.5 },
  glsl: `${SDF}
${FIGURE}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_hw, p_hh);
  float s = bodySdf(p);
  float side = clamp(0.5 - 0.5 * p.x / 0.42, 0.0, 1.0);
  float up = clamp(0.5 + 0.55 * p.y, 0.0, 1.0);
  float lit = clamp(0.18 + 0.60 * side + 0.22 * up, 0.0, 1.0);
  vec3 col = c0 * (0.56 + 0.44 * lit);
  float fold = vnoise(vec2(p.x * 5.0 + p_seed * 3.0, p.y * 3.2 + p_seed * 2.0));
  col *= 0.90 + 0.14 * fold;
  float aa = fwidth(s) * 0.75 + 0.0005;
  float crease = min(sdSeg(p, vec2(-0.30, -0.12), vec2(-0.27, -0.44), 0.014), sdSeg(p, vec2(0.30, -0.12), vec2(0.27, -0.44), 0.014));
  col = mix(col, c1 * 0.60, (1.0 - smoothstep(-aa, aa, crease)) * 0.65);
  float strap = sdSeg(p, vec2(0.235, 0.20), vec2(-0.195, -0.44), 0.030);
  col = mix(col, c1 * 0.72, 1.0 - smoothstep(-aa, aa, strap));
  float collar = sdBox(rot2(0.06) * (p - vec2(0.0, 0.255)), vec2(0.19, 0.058), 0.05);
  vec3 collarCol = mix(c1, c2, 0.45 + 0.55 * side);
  col = mix(col, collarCol, 1.0 - smoothstep(-aa, aa, collar));
  float rim = smoothstep(-0.055, -0.008, s) * clamp(side * 1.15 + 0.10, 0.0, 1.0);
  col = mix(col, c2, clamp(rim * 0.88, 0.0, 1.0));
  float unit = 1.30;
  return vec4(inked(col, s / unit), fillw(s / unit, 0.35));
}`,
});

// The passenger's head in its own upright card, centred on the face, with hair, closed eyes and a slack mouth.
export const passengerHead = defineShape({
  name: 'nodding-passenger-head',
  about: 'The head of a dozing passenger: hair with a rim light, closed eyelids, relaxed brows and a slack mouth.',
  params: { hw: 0.24, hh: 0.27, nod: 0, dip: 1, seed: 0.5 },
  glsl: `${SDF}
${FIGURE}
vec4 shape(vec2 uv) {
  vec2 q0 = uv * vec2(p_hw, p_hh);
  vec2 q = vec2(q0.x * (1.0 + 0.03 * p_nod), q0.y * (1.0 - 0.05 * p_nod));
  float hairD = sdEllipse(q - vec2(0.0, 0.07), vec2(0.202, 0.175));
  float tuft = sdEllipse(q - vec2(0.115 + 0.03 * (p_seed - 0.5), -0.03), vec2(0.055, 0.085));
  hairD = min(hairD, tuft);
  float faceD = sdEllipse(q - vec2(0.0, -0.035), vec2(0.170, 0.190));
  float sil = min(hairD, faceD);
  float side = clamp(0.5 - 0.5 * q.x / 0.18, 0.0, 1.0);
  vec3 face = c0 * (0.62 + 0.38 * side);
  vec3 hair = c1 * (0.50 + 0.50 * side);
  float aa = fwidth(sil) * 0.75 + 0.0005;
  float hairMask = 1.0 - smoothstep(-aa, aa, hairD);
  vec3 col = mix(face, hair, hairMask);
  vec3 dark = c1 * 0.28;
  float shift = 0.008 * (p_seed - 0.5);
  float eyes = min(sdSeg(q, vec2(-0.108 + shift, 0.030), vec2(-0.048 + shift, 0.010), 0.017),
                   sdSeg(q, vec2(0.048 + shift, 0.010), vec2(0.108 + shift, 0.030), 0.017));
  float brows = min(sdSeg(q, vec2(-0.114 + shift, 0.100), vec2(-0.050 + shift, 0.112), 0.013),
                    sdSeg(q, vec2(0.050 + shift, 0.112), vec2(0.114 + shift, 0.100), 0.013));
  float nose = sdSeg(q, vec2(0.004, 0.005), vec2(-0.008, -0.048), 0.014);
  float mouth = sdEllipse(q - vec2(0.0, -0.118), vec2(0.040, 0.019));
  float features = min(min(eyes, brows), min(nose, mouth));
  float onFace = 1.0 - hairMask;
  col = mix(col, dark, (1.0 - smoothstep(-aa, aa, features)) * onFace);
  float rim = smoothstep(-0.055, -0.008, hairD) * side * clamp(0.45 + 0.55 * q.y / 0.24, 0.0, 1.0);
  col = mix(col, c2, clamp(rim * 0.9, 0.0, 1.0));
  float unit = 1.30;
  return vec4(inked(col, sil / unit), fillw(sil / unit, 0.35));
}`,
});

// The blue shadow band sliding across the seated passenger, clipped to the figure's own silhouette.
export const figureShade = defineShape({
  name: 'nodding-passenger-shadow',
  about: 'A dark shadow band with a lighter penumbra sliding across the nodding passenger, clipped to their outline.',
  params: { hw: 0.56, hh: 0.81, nod: 0, dip: 1, sweep: 0, band: 1, slant: 0.3, gy: 1.12, shade: 1, seed: 0.5 },
  glsl: `${SDF}
${FIGURE}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_hw, p_hh);
  float fig = figureSdf(p, p_nod, p_dip);
  float qx = p.x - p_sweep + p_slant * (p.y + p_gy);
  float bw = max(p_band * 0.42, 0.05);
  float dBand = abs(qx) - bw * 0.5;
  float depth = clamp(-dBand / max(bw * 0.5, 1e-3), 0.0, 1.0);
  float sh = clamp(p_shade, 0.0, 1.0);
  float softK = smoothstep(0.2, 0.6, EDGE);
  float unit = 1.30;
  float pen = 0.04;
  float figSoft = 1.0 - smoothstep(-0.012, 0.012, fig);
  float figHard = fillw(fig / unit, 0.4);
  float cover = mix(figHard, figSoft, softK);
  float hardA = fillw(dBand / unit, 0.4);
  float softA = (1.0 - smoothstep(-pen, pen, dBand)) * (0.46 + 0.44 * sh);
  float a = mix(hardA, softA, softK) * cover;
  vec3 col = mix(c0, c1, clamp((1.0 - depth) * (1.0 - 0.35 * sh) * 0.62, 0.0, 1.0));
  return vec4(col, a);
}`,
});

// Window light panes on a surface: two slanted lit bands separated by the gap the shadow band fills. Clipped to a
// rounded rectangle (backrest) or an ellipse (floor light pool).
export const windowPanes = defineShape({
  name: 'nodding-passenger-window-panes',
  about: 'Two slanted sunlit window panes with a dark mullion gap, sliding across the backrest or the floor.',
  params: { hw: 0.97, hh: 0.48, bx: 0.93, by: 0.45, br: 0.12, ell: 0, cy: 0, gy: 0.91, sweep: 0, band: 1, slant: 0.3, pane: 0.42, light: 1, seed: 0.5 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_hw, p_hh);
  float clip;
  if (p_ell > 0.5) { clip = sdEllipse(p - vec2(0.0, p_cy), vec2(p_bx, p_by)); }
  else { clip = sdBox(p - vec2(0.0, p_cy), vec2(p_bx, p_by), p_br); }
  float qx = p.x - p_sweep + p_slant * (p.y - p_cy + p_gy);
  float gap = max(p_band * 0.42, 0.04);
  float pw = max(p_pane * (0.92 + 0.16 * p_seed), 0.10);
  float ax = abs(qx);
  float dLit = max(gap * 0.5 - ax, ax - (gap * 0.5 + pw));
  float inner = clamp(-dLit / max(pw * 0.5, 1e-3), 0.0, 1.0);
  float softK = smoothstep(0.2, 0.6, EDGE);
  float unit = 1.30;
  float pen = 0.032;
  float clipSoft = 1.0 - smoothstep(-0.012, 0.012, clip);
  float clipHard = fillw(clip / unit, 0.35);
  float cover = mix(clipHard, clipSoft, softK);
  float d = max(dLit, clip);
  float hardA = fillw(d / unit, 0.35);
  float softA = (1.0 - smoothstep(-pen, pen, dLit)) * (0.30 + 0.26 * clamp(p_light, 0.0, 1.6));
  float a = mix(hardA, softA, softK) * cover;
  float hot = clamp(pow(inner, 1.5) * (0.30 + 0.46 * clamp(p_light, 0.0, 1.6)), 0.0, 1.0);
  vec3 col = mix(c1, c0, hot);
  col = mix(col, c1, 0.42 * (1.0 - softK));
  return vec4(col, a);
}`,
});

// The shadow band on the backrest face, clipped to its rounded rectangle.
export const surfaceShade = defineShape({
  name: 'nodding-passenger-surface-shadow',
  about: 'A dark shadow band with a lighter penumbra sliding across the seat backrest.',
  params: { hw: 0.97, hh: 0.48, bx: 0.93, by: 0.45, br: 0.12, sweep: 0, band: 1, slant: 0.3, gy: 0.91, shade: 1, seed: 0.5 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_hw, p_hh);
  float clip = sdBox(p, vec2(p_bx, p_by), p_br);
  float qx = p.x - p_sweep + p_slant * (p.y + p_gy);
  float bw = max(p_band * 0.42, 0.04);
  float dBand = abs(qx) - bw * 0.5;
  float depth = clamp(-dBand / max(bw * 0.5, 1e-3), 0.0, 1.0);
  float sh = clamp(p_shade, 0.0, 1.0);
  float softK = smoothstep(0.2, 0.6, EDGE);
  float unit = 1.30;
  float pen = 0.035;
  float clipSoft = 1.0 - smoothstep(-0.012, 0.012, clip);
  float clipHard = fillw(clip / unit, 0.4);
  float cover = mix(clipHard, clipSoft, softK);
  float d = max(dBand, clip);
  float hardA = fillw(d / unit, 0.4);
  float softA = (1.0 - smoothstep(-pen, pen, dBand)) * (0.46 + 0.44 * sh);
  float a = mix(hardA, softA, softK) * cover;
  vec3 col = mix(c0, c1, clamp((1.0 - depth) * (1.0 - 0.35 * sh) * 0.62, 0.0, 1.0));
  return vec4(col, a);
}`,
});

// The floor under the seat: its contact shadow pool plus the moving shadow band crossing the lit floor.
export const floorShade = defineShape({
  name: 'nodding-passenger-floor-shadow',
  about: 'A soft contact shadow pooling under the seat with the moving shadow band sliding across the lit floor.',
  params: { hw: 1.45, hd: 1.15, cy: 0.08, sweep: 0, band: 1, slant: 0.3, shade: 1, seed: 0.5 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_hw, p_hd);
  vec2 c = vec2(0.0, p_cy);
  float outer = sdEllipse(p - (c - vec2(0.0, 0.02)), vec2(1.30, 0.80));
  float contact = sdEllipse(p - c, vec2(1.06, 0.52));
  float qx = p.x - p_sweep + p_slant * (p.y - p_cy);
  float bw = max(p_band * 0.42, 0.05);
  float dBand = abs(qx) - bw * 0.5;
  float depth = clamp(-dBand / max(bw * 0.5, 1e-3), 0.0, 1.0);
  float sh = clamp(p_shade, 0.0, 1.0);
  float softK = smoothstep(0.2, 0.6, EDGE);
  float unit = 1.30;
  float outerSoft = 1.0 - smoothstep(-0.012, 0.012, outer);
  float outerHard = fillw(outer / unit, 0.4);
  float outerCover = mix(outerHard, outerSoft, softK);
  float d = max(dBand, outer);
  float bandHard = fillw(d / unit, 0.4);
  float bandSoft = (1.0 - smoothstep(-0.05, 0.05, dBand)) * (0.44 + 0.42 * sh);
  float bandA = mix(bandHard, bandSoft, softK) * outerCover;
  float contactHard = fillw(contact / unit, 0.45);
  float contactSoft = (1.0 - smoothstep(-0.04, 0.10, contact)) * (0.34 + 0.30 * sh);
  float contactA = mix(contactHard, contactSoft, softK);
  float a = clamp(max(contactA, bandA), 0.0, 1.0);
  vec3 bandCol = mix(c0, c1, clamp((1.0 - depth) * (1.0 - 0.35 * sh) * 0.62, 0.0, 1.0));
  float w = clamp(bandA / max(contactA + bandA, 1e-3), 0.0, 1.0);
  vec3 col = mix(c0, bandCol, w);
  return vec4(col, a);
}`,
});
