import { defineShape } from '../core/define.ts';

const gloveFields = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float stitchLine(vec2 p, vec2 a, vec2 b) {
  vec2 ba = b - a;
  float h = clamp(dot(p - a, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float d = length(p - (a + ba * h));
  float dash = step(fract(h * 8.0), 0.58) * step(0.06, h) * step(h, 0.94);
  return fillw(d - 0.011, 0.05) * dash;
}
float gloveSdf(vec2 p) {
  float g = p_girth;
  float d = sdRoundBox(p - vec2(-0.27, 0.08), vec2(0.33, 0.24 + 0.05 * g), 0.12);
  d = smin(d, sdRoundBox(p - vec2(0.02, 0.05), vec2(0.066, 0.20 + 0.05 * g), 0.085), 0.05);
  d = smin(d, sdRoundBox(p - vec2(-0.73, 0.08), vec2(0.15, 0.30 + 0.02 * g), 0.07), 0.035);
  float thumb = min(sdSeg(p, vec2(-0.20, 0.30), vec2(-0.11, 0.46)),
                    sdSeg(p, vec2(-0.11, 0.46), vec2(0.02, 0.54))) - 0.088 * g;
  d = smin(d, thumb, 0.05);
  float f1 = min(sdSeg(p, vec2(0.04, 0.275), vec2(0.34, 0.295)),
                 sdSeg(p, vec2(0.34, 0.295), vec2(0.56, 0.245))) - 0.062 * g;
  float f2 = min(sdSeg(p, vec2(0.04, 0.155), vec2(0.36, 0.15)),
                 sdSeg(p, vec2(0.36, 0.15), vec2(0.60, 0.07))) - 0.064 * g;
  float f3 = min(sdSeg(p, vec2(0.035, 0.04), vec2(0.32, 0.04)),
                 sdSeg(p, vec2(0.32, 0.04), vec2(0.47, -0.03))) - 0.056 * g;
  d = smin(d, min(f1, min(f2, f3)), 0.03);
  vec2 K = vec2(0.03, -0.20);
  float th1 = -p_bend;
  float th2 = -p_bend * 1.55;
  vec2 J = K + vec2(cos(th1), sin(th1)) * 0.33;
  vec2 TIP = J + vec2(cos(th2), sin(th2)) * 0.285;
  float rB = 0.082 * g;
  float fb = min(sdSeg(p, K, J), sdSeg(p, J, TIP)) - rB;
  fb = min(fb, length(p - J) - rB * 1.04);
  fb = min(fb, length(p - K) - rB * 1.06);
  return smin(d, fb, 0.035);
}
`;

export const leatherGlove = defineShape({
  name: 'straighten-leather-glove',
  about: 'A stitched leather glove hand with one bent finger, its knuckle folds and top sheen shading as it opens.',
  params: { bend: 1.45, girth: 1, crease: 1 },
  glsl: gloveFields + `
vec4 shape(vec2 uv) {
  float d = gloveSdf(uv);
  float body = fillw(d, 0.3);
  float top = smoothstep(-0.012, 0.06, gloveSdf(uv + vec2(-0.01, 0.07)));
  float bot = smoothstep(-0.012, 0.075, gloveSdf(uv + vec2(0.01, -0.07)));
  float grain = (fbm(uv * 7.5 + PLAY * 11.0) - 0.5) * (EDGE > 0.2 ? 0.18 : 0.05);
  vec3 skin = mix(c0, c1, clamp(0.20 + 0.66 * bot + grain, 0.0, 1.0));
  float cuff = sdRoundBox(uv - vec2(-0.73, 0.08), vec2(0.15, 0.30 + 0.02 * p_girth), 0.07);
  skin = mix(skin, mix(c0, c1, 0.42), 0.72 * fillw(cuff, 0.25));
  float band = sdRoundBox(uv - vec2(-0.675, 0.08), vec2(0.036, 0.255), 0.026);
  skin = mix(skin, c2, 0.9 * fillw(band, 0.12));
  vec2 K = vec2(0.03, -0.20);
  float th1 = -p_bend;
  float th2 = -p_bend * 1.55;
  vec2 dir1 = vec2(cos(th1), sin(th1));
  vec2 dir2 = vec2(cos(th2), sin(th2));
  vec2 J = K + dir1 * 0.33;
  float seam = stitchLine(uv, vec2(0.10, 0.272), vec2(0.53, 0.252));
  seam = max(seam, stitchLine(uv, vec2(0.10, 0.157), vec2(0.57, 0.082)));
  seam = max(seam, stitchLine(uv, vec2(0.09, 0.043), vec2(0.44, -0.022)));
  seam = max(seam, stitchLine(uv, vec2(-0.17, 0.36), vec2(-0.01, 0.50)));
  seam = max(seam, stitchLine(uv, vec2(-0.72, -0.17), vec2(-0.72, 0.33)));
  seam = max(seam, stitchLine(uv, vec2(-0.63, -0.17), vec2(-0.63, 0.33)));
  seam = max(seam, stitchLine(uv, K + dir1 * 0.05, K + dir1 * 0.30));
  seam = max(seam, stitchLine(uv, J + dir2 * 0.04, J + dir2 * 0.26));
  skin = mix(skin, c2, 0.95 * seam);
  float rB = 0.082 * p_girth;
  float fold = clamp(p_bend / 1.15, 0.0, 1.0) * p_crease;
  vec2 rel1 = uv - K;
  float s1 = dot(rel1, dir1);
  float t1 = dot(rel1, vec2(-dir1.y, dir1.x));
  float cur = (t1 * t1) / (rB * rB);
  float lineS = abs(fract((s1 - 0.03 + 0.05 * cur) / 0.058 + 0.5) - 0.5) * 0.058;
  float maskS = smoothstep(0.015, 0.05, s1) * (1.0 - smoothstep(0.19, 0.235, s1))
    * (1.0 - smoothstep(0.72, 1.0, abs(t1) / rB));
  float creaseA = fillw(lineS - 0.011, 0.05) * maskS;
  float ridgeA = fillw(lineS - 0.0045, 0.05) * maskS;
  vec2 rel2 = uv - J;
  float s2 = dot(rel2, dir2);
  float t2 = dot(rel2, vec2(-dir2.y, dir2.x));
  float lineJ = abs(abs(s2) - 0.027);
  float maskJ = fillw(lineJ - 0.010, 0.05) * (1.0 - smoothstep(0.62, 0.95, abs(t2) / rB));
  float ridgeJ = fillw(lineJ - 0.004, 0.05) * (1.0 - smoothstep(0.55, 0.9, abs(t2) / rB));
  float foldAmt = clamp(fold, 0.0, 1.5);
  float valley = clamp(max(creaseA, maskJ) * foldAmt, 0.0, 1.0);
  float ridge = clamp(max(ridgeA, ridgeJ) * foldAmt, 0.0, 1.0);
  skin = mix(skin, c1, 0.85 * valley);
  skin = mix(skin, c2, 0.8 * ridge);
  float gloss = 1.0 - smoothstep(0.0, 0.12, abs(uv.y - 0.24 + 0.06 * uv.x));
  skin = mix(skin, c2, 0.45 * gloss);
  skin = mix(skin, c2, 0.8 * top);
  vec3 rgb = inked(skin, d * 2.8);
  return vec4(rgb, body);
}`,
});

export const leatherSheen = defineShape({
  name: 'straighten-leather-sheen',
  about: 'A tapered glossy streak of light that slides along a stretching leather finger.',
  params: { thick: 0.22, arc: 0.2 },
  glsl: `
vec4 shape(vec2 uv) {
  float ends = smoothstep(-0.98, -0.35, uv.x) * (1.0 - smoothstep(0.35, 0.98, uv.x));
  float mid = uv.y - p_arc * uv.x * uv.x;
  float w = p_thick * ends;
  float d = abs(mid) - w;
  float body = fillw(d, 0.3);
  float inner = fillw(abs(mid) - w * 0.42, 0.3);
  float haloA = EDGE * 0.55 * ends * halo(max(d, 0.0), 0.30);
  vec3 col = mix(c1, c0, inner);
  return vec4(col, clamp(max(body, haloA), 0.0, 1.0));
}`,
});

export const leatherGlint = defineShape({
  name: 'straighten-leather-glint',
  about: 'A four-point star glint with a bright centre and soft halo.',
  params: { thin: 0.19, coreSize: 0.42 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float dh = (q.x / 0.96 + q.y / p_thin - 1.0) * p_thin * 0.9;
  float dv = (q.y / 0.96 + q.x / p_thin - 1.0) * p_thin * 0.9;
  float dc = length(uv) - 0.26;
  float d = min(min(dh, dv), dc);
  float body = fillw(d, 0.3);
  float core = fillw(length(uv) - p_coreSize, 0.3);
  float haze = EDGE * 0.7 * halo(max(length(uv) - 0.15, 0.0), 0.85);
  vec3 col = mix(c1, c0, core);
  return vec4(col, clamp(max(body, haze), 0.0, 1.0));
}`,
});
