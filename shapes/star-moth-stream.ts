import { defineShape } from '../core/define.ts';

// Five-point star built by folding one wedge: the boundary is a straight line from an outer tip to an inner notch.
export const mothStar = defineShape({
  name: 'star-moth-star',
  about: 'A plump five-point star with a lighter rim and a hollow centre for a glowing heart.',
  params: { points: 5, inner: 0.47, round: 0.025, bloom: 0.36 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(floor(p_points + 0.5), 3.0);
  float sector = 6.2831853 / n;
  float mid = sector * 0.5;
  vec2 q = uv / 0.78;
  float r = max(length(q), 1e-5);
  float a = atan(q.y, q.x) - 1.5707963;
  float phi = abs(mod(a + mid, sector) - mid);
  vec2 p = r * vec2(cos(phi), sin(phi));
  vec2 A = vec2(1.0, 0.0);
  vec2 B = vec2(p_inner * cos(mid), p_inner * sin(mid));
  vec2 e = B - A;
  vec2 nrm = normalize(vec2(e.y, -e.x));
  float d = (dot(p - A, nrm) - p_round) * 0.78;
  vec3 body = mix(c1, c0, smoothstep(0.0, 0.55, r));
  body = mix(body, c2, 0.85 * smoothstep(-0.17, -0.025, d));
  float aFill = fillw(d, 0.55);
  float aura = EDGE * p_bloom * halo(max(d, 0.0), 0.15);
  return vec4(inked(body, d), max(aFill, aura));
}`,
});

// Heart from two rounded lobes joined to a pointed base, with a hot middle and a small glint.
export const starHeart = defineShape({
  name: 'star-moth-heart',
  about: 'A rounded heart-shaped core, hottest in the middle with a soft ring of light.',
  params: { bloom: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.18 - vec2(0.0, 0.075);
  float hl = length(p - vec2(-0.27, 0.24)) - 0.35;
  float hr = length(p - vec2(0.27, 0.24)) - 0.35;
  vec2 a = vec2(-0.62, 0.14);
  vec2 b = vec2(0.0, -0.72);
  vec2 c = vec2(0.62, 0.14);
  float tri = max(max(dot(p - a, normalize(vec2(b.y - a.y, a.x - b.x))),
    dot(p - b, normalize(vec2(c.y - b.y, b.x - c.x)))),
    dot(p - c, normalize(vec2(a.y - c.y, c.x - a.x))));
  float d = min(min(hl, hr), tri) / 1.18;
  float heat = clamp(-d / 0.21, 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.35, heat));
  col = mix(col, c0, smoothstep(0.28, 0.86, heat));
  float glint = fillw(length(p - vec2(-0.26, 0.34)) - 0.07, 0.14);
  col = mix(col, c0, glint);
  float aFill = fillw(d, 0.5);
  float aura = EDGE * p_bloom * halo(max(d, 0.0), 0.16);
  return vec4(inked(col, d), max(aFill, aura));
}`,
});

// Swept forewings and rounded hindwings open and fold around a bright banded body.
export const starMoth = defineShape({
  name: 'star-moth',
  about: 'A glowing moth with long swept forewings, tailed hindwings, paired eyespots and curved feelers.',
  params: { open: 1, shine: 0.9, grow: 1 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float live = clamp(p_grow, 0.0, 1.0);
  vec2 u0 = uv / max(live, 0.02);
  float open = clamp(p_open, 0.12, 1.0);
  vec2 q = vec2(abs(u0.x), u0.y);
  vec2 w = vec2(q.x / open, q.y + (1.0 - open) * 0.26 * q.x);
  vec2 f = rot2(-0.58) * (w - vec2(0.38, 0.22));
  float fore = length(f * vec2(0.68, 1.55)) - 0.36;
  vec2 h = rot2(0.35) * (w - vec2(0.29, -0.16));
  float hind = length(h * vec2(0.72, 1.35)) - 0.30;
  vec2 tl = rot2(0.95) * (w - vec2(0.43, -0.42));
  float tail = length(tl * vec2(1.0, 5.0)) - 0.30;
  float rear = min(hind, tail);
  float wing = min(fore, rear);
  float bodyD = length(vec2(q.x * 4.4, q.y + 0.02)) - 0.40;
  float headD = length(q - vec2(0.0, 0.45)) - 0.10;
  float feeler = min(segDist(q, vec2(0.04, 0.50), vec2(0.18, 0.75)),
    segDist(q, vec2(0.18, 0.75), vec2(0.34, 0.78))) - 0.022;
  float spine = min(bodyD, headD);
  float d = min(min(wing, spine), feeler);
  vec3 foreCol = mix(c1, c0, smoothstep(-0.24, 0.32, f.y));
  float band = 1.0 - smoothstep(0.02, 0.07, abs(length(f * vec2(0.68, 1.55)) - 0.265));
  foreCol = mix(foreCol, c1, 0.5 * band);
  foreCol = mix(foreCol, c2, fillw(length(f) - 0.092, 0.14));
  foreCol = mix(foreCol, c1, fillw(length(f) - 0.044, 0.08));
  vec3 hindCol = mix(c1, c0, smoothstep(-0.34, 0.26, h.y));
  hindCol = mix(hindCol, c2, fillw(length(h) - 0.072, 0.12));
  hindCol = mix(hindCol, c2, 0.65 * fillw(tail, 0.10));
  vec3 wingCol = mix(hindCol, foreCol, fillw(fore, 0.18));
  vec3 bodyCol = mix(c1, c2, smoothstep(-0.40, 0.36, q.y));
  float ring = 1.0 - smoothstep(0.02, 0.05, abs(fract(q.y * 7.0) - 0.5));
  bodyCol = mix(bodyCol, c1, 0.55 * ring);
  vec3 col = mix(wingCol, bodyCol, fillw(spine, 0.35));
  col = mix(col, c2, fillw(feeler, 0.07));
  float aFill = fillw(d, 0.5);
  float aura = EDGE * p_shine * halo(max(d, 0.0), 0.10);
  float on = step(0.015, live);
  return vec4(inked(col, d), max(aFill, aura) * on);
}`,
});
