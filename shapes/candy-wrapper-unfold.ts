import { defineShape } from '../core/define.ts';

export const foilGlint = defineShape({
  name: 'candy-foil-glint',
  about: 'A four-point foil glint with short diagonal needles, a hot centre and a soft fringe.',
  params: { needle: 0.56, thin: 0.62, fringe: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.45;
  vec2 q = abs(p);
  float armX = pow(q.x, p_thin) + pow(q.y, p_thin) - 1.0;
  vec2 dq = abs(vec2(p.x + p.y, p.x - p.y)) * 0.70710678;
  float armD = pow(dq.x, p_thin * 1.35) + pow(dq.y, p_thin * 1.35) - p_needle;
  float d = min(armX, armD);
  float core = length(p * 2.4);
  vec3 rgb = mix(c1, c0, smoothstep(0.16, 0.95, q.x + q.y));
  rgb = mix(rgb, c2, 1.0 - smoothstep(0.1, 0.62, core));
  float glow = EDGE * p_fringe * halo(max(d, 0.0), 0.36);
  return vec4(inked(rgb, d), max(fill(d), glow));
}`,
});

export const foilBloom = defineShape({
  name: 'candy-foil-bloom',
  about: 'A pleated foil wrapper: a closed upright bud that unfolds into a ring of radial petals around the centre.',
  params: { petals: 8, open: 1, turn: 0, core: 0.29, bud: 0.3, budW: 0.29, budH: 0.6, wrapW: 0.95, petalW: 0.28, ruffle: 0.032 },
  glsl: `vec4 shape(vec2 uv) {
  float o = clamp(p_open, 0.0, 1.0);
  float op = smoothstep(0.0, 1.0, o);
  float r = length(uv);
  // Radial petals on the ground around the origin.
  float a = atan(uv.y, uv.x) - p_turn;
  float n = max(1.0, floor(p_petals + 0.5));
  float cell = 6.2831853 / n;
  float rel = a - cell * floor(a / cell + 0.5);
  float side = abs(sin(rel)) * r;
  float rIn = mix(0.0, p_core, smoothstep(0.08, 0.85, op));
  float rOut = mix(p_bud, 0.92, op);
  float t = clamp((r - rIn) / max(1e-3, rOut - rIn), 0.0, 1.0);
  float w = mix(p_wrapW, p_petalW, op) * pow(max(0.0, sin(3.14159 * (t * 0.72 + 0.15))), 0.45);
  float ruffle = p_ruffle * cos(side / max(w, 1e-3) * 9.424778) * smoothstep(0.45, 1.0, t) * op;
  float dPetal = max(max(side - w, rIn - r), r - (rOut + ruffle));
  // Upright pleated bud that wraps the sweet before the petals swing outward.
  float budK = 1.0 - smoothstep(0.12, 0.9, o);
  float bw = max(p_budW * budK, 1e-4);
  float bh = max(p_budH * budK, 1e-4);
  vec2 bc = uv - vec2(0.0, bh * 0.5);
  float e = length(bc / vec2(bw, bh * 0.5));
  float dBud = (e - 1.0) * min(bw, bh * 0.5) * 1.6;
  float d = min(dPetal, dBud);
  // Pleats, folds and a moving foil sheen.
  float foldP = cos(side / max(w, 1e-3) * 7.0 + t * 2.0);
  float foldB = cos(uv.x / bw * 10.053096);
  float isBud = step(dBud, dPetal) * step(0.01, budK);
  float fold = mix(foldP, foldB, isBud);
  float sweep = pow(max(0.0, sin(U * 9.424778 - atan(uv.y, uv.x) * 2.0 - r * 3.0)), 6.0);
  vec3 foil = mix(c1, c0, smoothstep(-0.8, 0.7, fold));
  foil = mix(foil, c2, clamp(0.2 + 0.8 * sweep, 0.0, 1.0) * smoothstep(0.3, 0.95, -fold));
  foil *= 0.74 + 0.26 * smoothstep(-1.0, 0.35, fold);
  return vec4(inked(foil, d), fill(d));
}`,
});

export const sweetCandy = defineShape({
  name: 'candy-sweet-ball',
  about: 'A glossy round sweet with a rim shade and a curved highlight, the 2D projection of the solid candy.',
  params: { radius: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.82, r));
  rgb = mix(rgb, c1, smoothstep(0.6, 0.9, r) * 0.45);
  float spot = 1.0 - smoothstep(0.0, 0.3, length((uv - vec2(-0.3, 0.34)) * vec2(0.8, 1.35)));
  rgb = mix(rgb, c2, spot * 0.9);
  float glint = 1.0 - smoothstep(0.0, 0.12, length(uv - vec2(0.26, 0.52)));
  rgb = mix(rgb, c2, glint * 0.6);
  rgb *= 0.78 + 0.22 * smoothstep(-0.9, 0.25, uv.y);
  return vec4(inked(rgb, d), fill(d));
}`,
});
