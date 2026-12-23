import { defineShape } from '../core/define.ts';

const dist = `
float box2(vec2 q, vec2 b) {
  vec2 d = abs(q) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}`;

export const overheadChain = defineShape({
  name: 'overhead-chain-links',
  about: 'A hanging chain of alternating broad and edge-on oval links with a free shackle and a beam collar.',
  params: { drop: 2.2, links: 6, gauge: 1, sway: 0, shine: 0 },
  glsl: `${dist}
vec4 shape(vec2 uv) {
  if (p_drop < 0.03) return vec4(c0, 0.0);
  float top = SIZE.y * 0.16;
  float s = SIZE.y / 1.75;
  vec2 q = vec2(uv.x * SIZE.x, (1.0 - uv.y) * SIZE.y - top);
  float pitch = p_drop / (p_links + 0.8);
  float x = q.x - p_sway * smoothstep(0.0, p_drop, q.y);
  float d = 1e3;
  float lit = 0.0;
  float face = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float alive = step(fi, p_links - 0.5);
    float cy = (fi + 0.5) * pitch;
    float side = mod(fi, 2.0);
    float r = pitch * mix(0.5, 0.35, side);
    vec2 v = vec2(x, q.y - cy);
    float ring = abs(length(vec2(v.x / mix(0.84, 0.6, side), v.y)) - r) - pitch * 0.15 * p_gauge;
    ring = mix(1e3, ring, alive);
    float g = 0.5 + 0.5 * sin(p_shine + fi * 1.9 + side * 2.1);
    if (ring < d) { lit = g; face = side; }
    d = min(d, ring);
  }
  float endY = p_drop - pitch * 0.46;
  float hook = abs(length(vec2(x, q.y - endY)) - pitch * 0.4) - pitch * 0.14 * p_gauge;
  if (hook < d) { lit = 0.62; face = 0.0; }
  d = min(d, hook);
  float collar = box2(vec2(q.x, q.y - 0.06 * s), vec2(0.065, 0.085) * s) - 0.012 * s;
  if (collar < d) { lit = 0.35; face = 0.0; }
  d = min(d, collar);
  vec3 broad = mix(c1, c0, 0.25 + 0.55 * lit);
  vec3 edgeCol = mix(c0, c2, 0.35 + 0.55 * lit);
  vec3 metal = mix(broad, edgeCol, face);
  metal = mix(metal, c2, 0.35 * smoothstep(0.75, 1.0, lit));
  if (EDGE < 0.2) {
    float edge = fillw(d - 0.03 * s, 0.07);
    return vec4(mix(INK, metal, fillw(d, 0.05)), edge);
  }
  return vec4(metal, fillw(d, 0.05));
}`,
});

export const overheadRig = defineShape({
  name: 'overhead-rig',
  about: 'A riveted overhead steel rail with end plates, two hanger eyebolts and a spoked winding drum.',
  params: { wheel: 0.18, turn: 0, bolt: 0.62, span: 1.28, scale: 1 },
  glsl: `${dist}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / max(p_scale, 0.02);
  float bar = box2(vec2(q.x, q.y - 0.14), vec2(p_span, 0.075)) - 0.012;
  float plate = box2(vec2(abs(q.x) - (p_span - 0.08), q.y - 0.02), vec2(0.07, 0.16)) - 0.012;
  float eye = abs(length(vec2(abs(q.x) - p_bolt, q.y)) - 0.055) - 0.022;
  vec2 c = q - vec2(0.0, 0.14);
  float rr = length(c);
  float rim = abs(rr - p_wheel) - 0.038;
  float hub = rr - 0.055;
  vec2 ax = vec2(cos(p_turn), sin(p_turn));
  vec2 loc = vec2(dot(c, ax), dot(c, vec2(-ax.y, ax.x)));
  float spoke = max(min(abs(loc.x), abs(loc.y)) - 0.016, rr - p_wheel + 0.03);
  float drum = min(rim, min(hub, spoke));
  float body = min(min(bar, plate), eye);
  float all = min(body, drum);
  vec3 steel = mix(c1, c0, clamp(0.45 + 0.55 * smoothstep(-0.05, 0.075, q.y - 0.14), 0.0, 1.0));
  steel = mix(steel, c2, fillw(abs(q.y - 0.205) - 0.012, 0.05) * 0.8);
  vec3 drumCol = mix(c1 * 0.7, c0, 0.5 + 0.35 * smoothstep(p_wheel * 0.2, p_wheel, rr));
  drumCol = mix(drumCol, c2, fillw(rim + 0.014, 0.04) * 0.55);
  vec3 metal = mix(steel, drumCol, fillw(drum - 0.005, 0.06));
  float trim = min(plate, eye);
  metal = mix(metal, c2, fillw(trim + 0.004, 0.06) * 0.85);
  float rivet = length(vec2(abs(q.x) - (p_span - 0.08), q.y + 0.07)) - 0.028;
  metal = mix(metal, c2, fillw(rivet, 0.05) * 0.75);
  if (EDGE < 0.2) {
    float edge = fillw(all - 0.026, 0.07);
    return vec4(mix(INK, metal, fillw(all, 0.05)), edge);
  }
  return vec4(metal, fillw(all, 0.08));
}`,
});

export const chainShade = defineShape({
  name: 'chain-shade',
  about: 'A flat cast shadow of oval chain links and an end shackle, soft or crisp with the style.',
  params: { len: 1.9, links: 6, gauge: 1, soft: 0.55, bend: 0.05 },
  glsl: `${dist}
vec4 shape(vec2 uv) {
  if (p_len < 0.03) return vec4(c0, 0.0);
  vec2 q = uv * SIZE;
  float sc = SIZE.y / 0.62;
  float xs = q.x + SIZE.x;
  float x = xs - 0.13 * sc;
  float y = q.y - p_bend * sin(xs * 2.1 / max(sc, 0.05) + PLAY * 6.283);
  float pitch = p_len / (p_links + 0.8);
  float d = 1e3;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float alive = step(fi, p_links - 0.5);
    float cx = (fi + 0.5) * pitch;
    float side = mod(fi, 2.0);
    float r = pitch * mix(0.56, 0.4, side);
    vec2 v = vec2(x - cx, y);
    float ring = abs(length(vec2(v.x, v.y / mix(0.85, 0.68, side))) - r) - pitch * 0.17 * p_gauge;
    ring = mix(1e3, ring, alive);
    d = min(d, ring);
  }
  float endX = p_len - pitch * 0.42;
  float hook = abs(length(vec2(x - endX, y)) - pitch * 0.4) - pitch * 0.18 * p_gauge;
  float hub = length(vec2(x - 0.05 * sc, y)) - (0.06 + 0.03 * p_gauge) * sc;
  d = min(d, min(hook, hub));
  float clip = fillw(x - (p_len + 0.08 * sc), 0.12) * fillw(0.02 * sc - x, 0.06);
  float core = fillw(d, 0.09);
  if (EDGE < 0.2) {
    return vec4(c0, core * clip);
  }
  float softR = sc * (0.02 + 0.075 * p_soft);
  float pen = halo(max(d, 0.0), softR * 1.9);
  float cov = max(core * 0.9, pen * 0.45) * clip;
  vec3 rgb = mix(mix(c1, c0, 0.45), c0, core);
  return vec4(rgb, cov);
}`,
});

export const lampPool = defineShape({
  name: 'lamp-pool',
  about: 'A soft overhead lamp pool on the floor with faint spokes and a bright ripple ring.',
  params: { ring: 0.6 },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float glow = halo(r, 1.0);
  float ring = abs(r - p_ring) - 0.024;
  float ang = atan(uv.y, uv.x + 1e-4);
  float spokes = 0.5 + 0.5 * cos(ang * 8.0 + r * 2.5);
  vec3 rgb = mix(c2, c1, (1.0 - smoothstep(0.25, 0.5, r)));
  rgb = mix(rgb, c0, (1.0 - smoothstep(0.0, 0.32, r)));
  rgb = mix(rgb, c0, 0.25 * spokes * glow);
  rgb = mix(rgb, c2, fillw(ring, 0.04) * 0.55);
  if (EDGE < 0.2) {
    vec3 solid = mix(c1, c2, fillw(r - 0.68, 0.2));
    solid = mix(solid, c0, fillw(r - 0.42, 0.2));
    solid = mix(solid, c2, 0.25 * spokes * step(r, 0.86));
    solid = mix(solid, c2, fillw(ring, 0.07) * 0.5);
    return vec4(solid, fillw(r - 0.86, 0.14));
  }
  return vec4(rgb, clamp(glow * 1.25, 0.0, 0.82));
}`,
});
