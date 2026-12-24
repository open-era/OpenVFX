import { defineShape } from '../core/define.ts';

export const appleFruit = defineShape({
  name: 'bough-apple',
  about: 'A round orchard apple with a dimpled crown, a short curved stem, a pointed leaf and a bright cheek.',
  params: { lean: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_lean, uv.y);
  float crown = 0.13 * exp(-16.0 * p.x * p.x) * smoothstep(0.0, 0.65, p.y);
  float body = length(vec2(p.x * 1.04, (p.y + 0.08 + crown) * 1.02)) - 0.72;
  float stem = max(abs(p.x - 0.05 - 0.16 * (p.y - 0.62)) - 0.038, abs(p.y - 0.76) - 0.16);
  vec2 l = p - vec2(0.28 * p_lean, 0.80);
  vec2 lr = vec2(0.82 * l.x + 0.57 * l.y, -0.57 * l.x + 0.82 * l.y);
  float leaf = length(vec2(lr.x * 1.75, lr.y + 0.22 * lr.x * lr.x)) - 0.24;
  float d = min(body, min(stem, leaf));
  float side = smoothstep(-0.55, 0.75, p.x * 0.60 + p.y * 0.40 + 0.25);
  vec3 skin = mix(c1, c0, side);
  float cheek = length(vec2(p.x + 0.30, p.y - 0.22)) - 0.17;
  skin = mix(skin, c2, 0.82 * fillw(cheek, 0.2));
  float glint = length(vec2(p.x + 0.40, p.y - 0.32)) - 0.055;
  skin = mix(skin, c2, fillw(glint, 0.1));
  vec3 leafCol = mix(c1 * 0.72, mix(c0, c2, 0.35), smoothstep(0.0, 0.12, abs(lr.y)));
  vec3 stemCol = mix(c1 * 0.70, c2, 0.28);
  vec3 tint = mix(stemCol, leafCol, fillw(leaf, 0.35));
  tint = mix(tint, skin, fillw(body, 0.5));
  return vec4(inked(tint, d), fillw(d, 0.38));
}`,
});

export const wickerBasket = defineShape({
  name: 'bough-basket',
  about: 'A flared woven basket with a broad rim, a dark mouth and an arched carry handle.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float y0 = -0.806;
  float y1 = -0.111;
  float incl = clamp((uv.y - y0) / (y1 - y0), 0.0, 1.0);
  float flare = 1.0 - pow(1.0 - incl, 1.9);
  float halfW = 0.40 + 0.52 * flare;
  float under = y0 + 0.085 * (uv.x * uv.x) / 0.16;
  float body = max(max(under - uv.y, uv.y - y1), abs(uv.x) - halfW);
  float rows = (uv.y - y0) * 7.5;
  float cols = uv.x * 8.0 + 0.5 * mod(floor(rows), 2.0);
  float over = mod(floor(rows) + floor(cols), 2.0);
  float across = abs(fract(rows) - 0.5);
  float along = abs(fract(cols) - 0.5);
  float weave = mix(across, along, over);
  vec3 cane = mix(c0, c2, 0.16 + 0.52 * over - 0.24 * weave);
  cane = mix(cane, c1 * 0.56, 0.90 * smoothstep(0.29, 0.47, weave));
  cane *= 0.97 - 0.17 * uv.x * uv.x - 0.21 * incl;
  float lip = max(abs(uv.y - (y1 - 0.020)) - 0.055, abs(uv.x) - 0.945);
  vec3 trim = mix(c0, c2, 0.30 + 0.42 * abs(uv.x) / 0.945);
  trim = mix(trim, c1 * 0.66, 0.55 * smoothstep(-0.03, 0.03, uv.y - (y1 - 0.020)));
  float mouth = length(vec2(uv.x / 0.86, (uv.y - (y1 + 0.010)) / 0.10)) - 1.0;
  vec3 inside = mix(c1 * 0.36, c1 * 0.70, smoothstep(-0.09, 0.06, uv.y - (y1 + 0.010)));
  vec3 bowl = mix(cane, inside, fillw(mouth, 0.25));
  bowl = mix(bowl, trim, fillw(lip, 0.22));
  float arc = abs(length(vec2(uv.x, uv.y - y1)) - 0.833) - 0.062;
  arc = max(arc, y1 + 0.02 - uv.y);
  float wrap = 0.5 + 0.5 * sin(26.0 * atan(uv.y - y1, uv.x + 0.0001) + 4.0);
  vec3 handleCol = mix(c0, c2, 0.24 + 0.44 * wrap);
  handleCol = mix(handleCol, c1 * 0.62, 0.42 * smoothstep(0.50, 0.92, abs(uv.x) / 0.833));
  float d = min(body, arc);
  vec3 tint = mix(bowl, handleCol, fillw(arc, 0.22));
  return vec4(inked(tint, d), fillw(d, 0.20));
}`,
});

export const leafSpray = defineShape({
  name: 'bough-leaves',
  about: 'A fan of pointed leaves on a thin twig, each with a bright central rib.',
  params: {},
  glsl: `float leafBlade(vec2 p, vec2 base, float ang, float len, float wid) {
  vec2 d = p - base;
  float ca = cos(ang), sa = sin(ang);
  vec2 q = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
  float u = clamp(q.x / len, 0.0, 1.0);
  float w = wid * pow(max(0.0, sin(u * 3.14159265)), 0.62);
  return max(abs(q.y) - w, max(-q.x, q.x - len) * 0.45);
}
float leafRib(vec2 p, vec2 base, float ang, float len) {
  vec2 d = p - base;
  float ca = cos(ang), sa = sin(ang);
  vec2 q = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
  float t = clamp(q.x / len, 0.0, 1.0);
  return abs(q.y) - 0.018 * (1.0 - 0.62 * t);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float d0 = leafBlade(p, vec2(0.0, -0.06), 1.57, 0.84, 0.25);
  float d1 = leafBlade(p, vec2(-0.03, -0.18), 2.32, 0.68, 0.22);
  float d2 = leafBlade(p, vec2(0.03, -0.16), 0.80, 0.72, 0.23);
  float d3 = leafBlade(p, vec2(-0.02, -0.38), 2.74, 0.54, 0.19);
  float d4 = leafBlade(p, vec2(0.02, -0.40), 0.42, 0.56, 0.20);
  float stem = max(abs(p.x + 0.04 * p.y) - (0.045 - 0.025 * p.y), max(-0.94 - p.y, p.y + 0.04));
  float d = min(min(min(d0, d1), min(d2, d3)), min(d4, stem));
  float r0 = leafRib(p, vec2(0.0, -0.06), 1.57, 0.84);
  float r1 = leafRib(p, vec2(-0.03, -0.18), 2.32, 0.68);
  float r2 = leafRib(p, vec2(0.03, -0.16), 0.80, 0.72);
  float r3 = leafRib(p, vec2(-0.02, -0.38), 2.74, 0.54);
  float r4 = leafRib(p, vec2(0.02, -0.40), 0.42, 0.56);
  float rib = min(min(min(r0, r1), min(r2, r3)), min(r4, 0.5));
  float tv = clamp((p.y + 0.9) / 1.8, 0.0, 1.0);
  vec3 leaf = mix(c1, c0, smoothstep(0.15, 0.90, tv) * 0.82 + 0.10);
  leaf = mix(leaf, c2, 0.55 * fillw(rib, 0.14));
  vec3 bark = mix(c1 * 0.72, c2, 0.28);
  vec3 tint = mix(leaf, bark, fillw(stem, 0.30));
  return vec4(inked(tint, d), fillw(d, 0.30));
}`,
});
