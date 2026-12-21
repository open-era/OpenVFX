import { defineShape } from '../core/define.ts';

export const scorePanel = defineShape({
  name: 'score-panel',
  about: 'A beveled score board with a framed face, a starred header strip and three filled tally bars.',
  params: { cut: 0.2, frame: 0.12, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0) / 0.8;
  vec2 b = vec2(ASPECT - 0.06, 0.94);
  vec2 q = abs(p);
  float d = max(max(q.x - b.x, q.y - b.y), (q.x + q.y - (b.x + b.y - p_cut)) * 0.70710678);
  float cx = b.x - p_frame - 0.18;
  // Deep face with a soft vertical shade.
  vec3 rgb = mix(c1 * 0.62, c1, clamp(0.58 + 0.42 * p.y, 0.0, 1.0));
  // Header strip with a five-point star on its left end.
  float hd = max(abs(p.x) - cx * 0.86, abs(p.y - 0.58) - 0.13);
  float hband = fillw(hd, 0.2);
  rgb = mix(rgb, mix(c0 * 0.84, c0, clamp((p.y - 0.45) / 0.26, 0.0, 1.0)), hband);
  vec2 sp = p - vec2(-cx * 0.86 + 0.28, 0.58);
  float sr = length(sp);
  float sa = atan(sp.y, sp.x);
  float fa = abs(mod(sa - 1.5707963 + 0.3141593, 1.2566371) - 0.3141593);
  vec2 sq = sr * vec2(cos(fa), sin(fa));
  vec2 tip = vec2(0.125, 0.0);
  vec2 val = vec2(0.04, 0.029);
  vec2 ed = val - tip;
  float sd = (ed.x * sq.y - ed.y * (sq.x - tip.x)) / length(ed);
  rgb = mix(rgb, c2, fillw(-sd, 0.07) * hband);
  // Three tally bars: track, fill and a bright upper rail.
  float bh = 0.052;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float yc = 0.19 - 0.33 * fi;
    float f = 0.86 - 0.465 * fi + 0.205 * fi * fi;
    float tr = length(vec2(max(abs(p.x) - (cx - bh), 0.0), p.y - yc)) - bh;
    rgb = mix(rgb, mix(c1, c0, 0.42), fillw(tr, 0.1));
    float fl = max(tr, p.x - (-cx + 2.0 * cx * f));
    vec3 bar = mix(c2 * 0.80, c2, clamp((p.y - (yc - bh)) / (2.0 * bh), 0.0, 1.0));
    rgb = mix(rgb, bar, fillw(fl, 0.08));
    rgb = mix(rgb, mix(c0, c2, 0.45), fillw(max(fl, abs(p.y - (yc + bh * 0.42)) - bh * 0.15), 0.05));
  }
  // Diagonal gloss band sweeping over the panel.
  float sw = p.x + 0.55 * p.y - p_shine * (ASPECT + 1.1);
  float gloss = fillw(abs(sw) - 0.21, 0.34);
  float streak = fillw(abs(sw) - 0.052, 0.11);
  rgb = mix(rgb, mix(c1, c2, 0.55), 0.3 * gloss + 0.42 * streak);
  // Outer frame with a lighter top edge and a raised inner rim.
  float fr = fillw(max(d, -d - p_frame), 0.14);
  vec3 frame = mix(c0 * 0.76, c0, clamp(0.46 + 0.54 * (p.y + 0.55 * p.x) / (b.y + 0.55 * b.x), 0.0, 1.0));
  rgb = mix(rgb, frame, fr);
  rgb = mix(rgb, c0, 0.6 * fillw(abs(d + p_frame) - 0.026, 0.06));
  return vec4(inked(rgb, d), max(fill(d), EDGE * 0.45 * halo(max(d, 0.0), 0.15)));
}`,
});

export const tinselGlint = defineShape({
  name: 'tinsel-glint',
  about: 'A four-point flash with concave sides and a hot heart.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv);
  float d = (p.x + 0.10) * (p.y + 0.10) - 0.10;
  float core = length(uv) - 0.22;
  vec3 rgb = mix(c0, c1, fillw(core, 0.2));
  rgb = mix(rgb, c1, 0.65 * fillw(abs(length(uv) - 0.54) - 0.035, 0.1));
  return vec4(inked(rgb, d), fillw(d, 0.12));
}`,
});
